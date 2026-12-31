const playwright = require(process.env.PLAYWRIGHT_MODULE || "../.private/node/node_modules/playwright");
const Axe = require(process.env.AXE_PLAYWRIGHT_MODULE || "../.private/a11y/node_modules/@axe-core/playwright").default;
const assert = require("node:assert/strict");
const path = require("node:path");
const base = process.env.CATALOG_URL || "http://127.0.0.1:8765/";
(async () => {
  const engine = process.env.BROWSER_ENGINE || "chromium";
  const browser = await playwright[engine].launch(engine === "chromium" ? {channel:process.env.BROWSER_CHANNEL || "chrome"} : {});
  try {
    const context = await browser.newContext({reducedMotion:"reduce"});
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.setDefaultTimeout(8000);
    const catalog = (await (await page.request.get(base+"catalog.json")).json()).apps;
    let dialogs = 0, scans = 0;
    async function scan() {
      const result = await new Axe({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]).analyze();
      assert.deepEqual(result.violations.map(v => [v.id,v.nodes.map(n=>n.target)]), []);
      scans++;
    }
    async function noOverflow(label) {
      const overflow = await page.evaluate(() => [...document.querySelectorAll("html,header,nav,.languages,.button,.app-card,.filter,.dialog-body,.dialog-footer,main,footer,summary")].filter(el=>el.clientWidth && el.scrollWidth > el.clientWidth+1).map(el=>[el.className||el.tagName,el.scrollWidth,el.clientWidth]));
      assert.deepEqual(overflow,[],label+JSON.stringify(overflow));
    }
    for(const lang of ["he","ru","en"]) {
      await page.goto(base+"?lang="+lang);
      await page.waitForSelector(".app-card");
      assert.equal(await page.locator("html").getAttribute("lang"),lang);
      assert.equal(await page.locator("html").getAttribute("dir"),lang==="he"?"rtl":"ltr");
      assert.equal(await page.locator(".languages [aria-pressed=true]").getAttribute("data-lang"),lang);
      assert.match(await page.locator(".site-version").innerText(),/^v\d+\.\d+\.\d+$/);
      assert.doesNotMatch(await page.locator("body").innerText(),/-ez\d+/);
      const downloadStep = page.locator("#watch-phone-steps li:nth-child(2)");
      assert.equal(await downloadStep.textContent(), {
        en: "On your phone, tap Download EZ Wear Store and save the APK.",
        he: "בטלפון לחצו על הורדת EZ Wear Store ושמרו את קובץ ה־APK.",
        ru: "На телефоне нажмите «Скачать EZ Wear Store» и сохраните APK.",
      }[lang]);
      assert.equal(await downloadStep.locator("a").textContent(), await page.locator("#download-wear-store").textContent());
      for(const width of [1440,900,780,600,412,390,360,320]) {
        await page.setViewportSize({width,height:width===320?540:940});
        await noOverflow(lang+" "+width);
        if([1440,390].includes(width)) await page.screenshot({path:path.join(__dirname,"../.private/"+lang+width+".png")});
      }
      await scan();
      for (const app of catalog) {
        const translated = app.translations[lang] || app;
        const trigger = page.locator(app.showInCollection === false ? '[data-store-details="'+app.project+'"]' : "#"+app.project+" .details-button");
        await trigger.click();
        assert.equal(await page.locator(".technical, .detail-metadata").count(),0);
        await noOverflow(lang+" "+app.project);
        const text = await page.locator("#detail-body").textContent();
        for (const k of ["summary","description","setup"]) assert.ok(text.includes(translated[k]),app.project+" "+lang+" "+k);
        assert.equal(await page.locator("#detail-download").getAttribute("href"),app.download);
        assert.deepEqual(await page.locator(".access-details code").allTextContents(), app.access.adb.commands||[]);
        for(const [i,shot] of app.screenshots.entries()){
          const copy = lang==="en"?shot:translated.screenshots[shot.src.split("/").at(-1)];
          assert.equal(await page.locator(".screenshots img").nth(i).getAttribute("alt"),copy.alt);
          assert.ok(text.includes(copy.caption));
        }
        if(app.project==="EZSystemMonitor") await scan();
        await page.keyboard.press("Escape");
        dialogs++;
      }
      await page.locator("#search").fill({ru:"громкость",he:"עוצמת הקול",en:"volume"}[lang]);
      assert.ok(await page.locator("#EZVolumeSlider").count());
      await page.goto(base+"privacy.html");
      assert.equal(await page.locator("html").getAttribute("lang"),lang);
      assert.equal(await page.locator(".legal a").count(),8);
      assert.match(await page.locator("#visit-notice p").textContent(), /IP/);
      assert.doesNotMatch(await page.locator("#visit-notice").textContent(), /hits\.sh/i);
      await noOverflow(lang+" privacy");
      await scan();
      await page.goto(base+"repo/index.html");
      assert.equal(await page.locator("html").getAttribute("lang"),lang);
      await noOverflow(lang+" repo");
      assert.equal(await page.locator("blockcode").count(), 0);
      assert.ok((await page.locator("#intro a").getAttribute("href")).includes("fingerprint="));
    }
    await page.goto(base+"?lang=he&source=test#apps");
    await page.waitForSelector(".app-card");
    await page.locator("[data-filter=Watch]").click();
    await page.locator("#search").fill("Face 6");
    for(const lang of ["ru","he","en"]) {
      await page.locator("[data-lang="+lang+"]").click();
      const url = new URL(page.url());
      assert.equal(url.searchParams.get("lang"),lang);
      assert.equal(url.hash,"#apps");
      assert.equal(url.searchParams.get("source"),"test");
      assert.equal(await page.locator(".app-card").count(),1);
      assert.equal(await page.locator("[data-filter=Watch]").getAttribute("aria-pressed"),"true");
      assert.equal(await page.locator("#search").inputValue(),"Face 6");
    }
    await page.goto(base+"?lang=invalid");
    assert.equal(await page.locator("html").getAttribute("lang"),"en");
    await page.addInitScript(()=>Object.defineProperty(window,"localStorage",{get(){throw Error("blocked")}}));
    await page.goto(base+"?lang=ru");
    await page.locator("[data-lang=he]").click();
    assert.ok((await page.locator("footer a[href*=privacy]").getAttribute("href")).includes("lang=he"));
    assert.deepEqual(await context.cookies(),[]);
    assert.deepEqual(errors,[]);
    console.log("PASS",dialogs,"localized dialogs,",scans,"axe scans, 8 widths per language, explicit links, filters, persistence and blocked storage");
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
