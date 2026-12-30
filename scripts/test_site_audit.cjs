// Additional read-only browser QA: degraded networks, metadata and tight layouts.
const playwright = require(process.env.PLAYWRIGHT_MODULE || "../.private/node/node_modules/playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

(async () => {
  const base = process.env.CATALOG_URL || "http://127.0.0.1:8765/";
  const engine = process.env.BROWSER_ENGINE || "chromium";
  const channel = engine === "chromium" ? process.env.BROWSER_CHANNEL || "chrome" : undefined;
  const browser = await playwright[engine].launch({headless:true, ...(channel ? {channel} : {})});
  try {
    const context = await browser.newContext({viewport:{width:1365,height:900}});
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(base);
    await page.waitForSelector(".app-card");
    const catalog = await (await page.request.get(new URL("catalog.json",base).href)).json();
    const budget = await page.evaluate(() => {
      const resources = performance.getEntriesByType("resource");
      return {transferBytes:resources.reduce((sum,item)=>sum+item.transferSize,0),
        external:resources.filter(item=>new URL(item.name).origin!==location.origin).map(item=>item.name),
        screenshots:resources.filter(item=>item.name.includes("/screenshots/") || item.name.endsWith("/store-phone-blue.png?v=blue2")).map(item=>item.name).sort()};
    });
    const published = ["https://ezapp.store/", "https://silvershadow321.github.io/EZApps/"].includes(base);
    const counter = "https://hits.sh/ezapp.store/catalog.svg?style=flat-square&label=%20&color=193451&labelColor=193451";
    assert.ok(budget.external.length === 0 ||
      (published && budget.external.length === 1 && budget.external[0] === counter),
      "Only the production counter image may load from another origin");
    const hero = ["store-phone-blue.png?v=blue2", "screenshots/EZWearStore/watch-apps.png"]
      .map(file => new URL(file,base).href).sort();
    assert.deepEqual(budget.screenshots,hero,"Only the two store previews should load before opening details");
    assert.deepEqual(await page.locator(".device-art img").evaluateAll(async images => {
      await Promise.all(images.map(img => img.decode()));
      return images.map(img => img.currentSrc).sort();
    }),hero);
    assert.ok(budget.transferBytes<750000,`Initial resource budget exceeded: ${budget.transferBytes}`);
    assert.deepEqual(await context.cookies(),[],"Browsing should not set cookies");
    await page.locator("#search").fill("Shizuku");
    const found = await page.locator(".app-card h3").allTextContents();
    assert.ok(found.includes("EZ System Monitor") && found.includes("EZ ScreenShot"),
      "Search must include setup requirements, not just marketing copy");
    await page.locator("#search").fill("");
    assert.equal(await page.evaluate(() => {
      const copy=document.createElement("div");
      copy.append(formattedCopy('Heading\n<img src=x onerror="alert(1)">'));
      return !copy.querySelector("img") && copy.textContent.includes("<img");
    }),true,"Catalog copy must remain literal text, not HTML");
    const invalid = await page.evaluate(data => {
      const cases = [
        d=>d.fingerprint="invalid", d=>d.apps=[], d=>d.apps[0].project=undefined,
        d=>d.apps.push(d.apps[0]), d=>d.apps[0].download="javascript:void(0)",
        d=>d.apps[0].download="https://example.org/app.apk", d=>d.apps[0].bytes=-1,
        d=>d.apps[0].setup=null, d=>d.apps[0].access.adb.status="unknown",
        d=>d.apps[0].icon="../private.png", d=>d.apps[0].source="javascript:void(0)",
        d=>d.apps[0].screenshots=[{src:"../private.png"}]
      ];
      return cases.map(change=>{const item=structuredClone(data);change(item);
        try{validateCatalog(item);return false;}catch{return true;}});
    }, catalog);
    assert.ok(invalid.every(Boolean),"Malformed catalog fields must be rejected");

    let dialogs = 0;
    for (const viewport of [{width:320,height:480},{width:568,height:320}]) {
      await page.setViewportSize(viewport);
      await page.evaluate(()=>document.documentElement.style.fontSize="200%");
      for (const app of catalog.apps) {
        const trigger = app.showInCollection === false
          ? page.locator(`[data-store-details="${app.project}"]`)
          : page.locator(`#${app.project} .details-button`);
        await trigger.click();
        const setup = page.locator(".access-details:not([hidden]):not([open]) > summary");
        if (await setup.count()) await setup.click();
        const layout = await page.locator("#app-details").evaluate(dialog => {
          const body=dialog.querySelector(".dialog-body"), footer=dialog.querySelector(".dialog-footer");
          return {width:dialog.scrollWidth<=dialog.clientWidth,body:body.scrollWidth<=body.clientWidth,
            bodyHeight:body.clientHeight,footer:footer.getBoundingClientRect().bottom<=innerHeight,
            footerWidth:footer.scrollWidth<=footer.clientWidth};
        });
        assert.ok(layout.width && layout.body && layout.footer && layout.footerWidth && layout.bodyHeight>=32,
          `${app.name} at ${viewport.width}x${viewport.height}, 200%: ${JSON.stringify(layout)}`);
        await page.keyboard.press("Escape");
        dialogs++;
      }
    }
    await page.setViewportSize({width:390,height:844});
    await page.goto(new URL("privacy.html",base).href);
    await page.locator(".skip-link").focus();
    await page.keyboard.press("Enter");
    await page.waitForURL(url => url.hash === "#main", {timeout:3000});
    assert.equal(new URL(page.url()).hash,"#main","Privacy needs a working skip link");
    assert.ok((await page.locator("main").innerText()).includes("EZ ScreenShot"));
    for (const link of await page.locator("[data-app-source]").all()) {
      const project = await link.getAttribute("data-app-source");
      const app=catalog.apps.find(item=>item.project===project);
      const expected="sources/"+app.source.split("/").at(-1);
      assert.equal(await link.getAttribute("href"), expected);
      assert.equal((await page.request.head(new URL(expected,base).href)).status(),200);
    }

    const noJS=await browser.newContext({javaScriptEnabled:false});
    const staticPage=await noJS.newPage();
    await staticPage.goto(new URL("privacy.html",base).href);
    for (const link of await staticPage.locator("[data-app-source]").all()) {
      const project=await link.getAttribute("data-app-source");
      const app=catalog.apps.find(item=>item.project===project);
      assert.equal(await link.getAttribute("href"),"sources/"+app.source.split("/").at(-1));
    }
    await noJS.close();

    for (const broken of ["syntax", "download", "empty"]) {
      await page.route("**/catalog.json",route=> {
        if(broken==="syntax") return route.fulfill({contentType:"application/json",body:"{"});
        const data=structuredClone(catalog);
        if(broken==="empty") data.apps=[];
        else data.apps[0].download="javascript:void(0)";
        return route.fulfill({json:data});
      });
      await page.goto(base);
      await page.locator("#error").waitFor({state:"visible"});
      assert.equal(await page.locator(".app-card").count(),0,"Invalid catalog must not produce partial cards");
      assert.equal(await page.locator("#download-store").isVisible(),true,"Installer fallback must survive");
      assert.equal(await page.locator("#app-grid").getAttribute("aria-busy"),"false");
      await page.unroute("**/catalog.json");
    }
    // Leave the request pending: the site's own bounded timeout must recover.
    await page.route("**/catalog.json",()=>{});
    await page.goto(base);
    await page.locator("#error").waitFor({state:"visible",timeout:16000});
    assert.equal(await page.locator("#app-grid").getAttribute("aria-busy"),"false");
    await page.unroute("**/catalog.json");
    await page.locator("#retry-catalog").click();
    await page.waitForSelector(".app-card");
    assert.deepEqual(errors,[],"No uncaught browser errors");
    const report={engine,channel:channel||engine,apps:catalog.apps.length,
      zoomedDialogChecks:dialogs,invalidMetadataChecks:invalid.length,budget,
      degradedNetworkCases:4,uncaughtErrors:errors.length};
    fs.writeFileSync(path.join(__dirname,`../.private/website-audit-${channel||engine}.json`),JSON.stringify(report,null,2));
    console.log("PASS: "+JSON.stringify(report));
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exit(1)});
