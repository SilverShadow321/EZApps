// Serve the local build under both production origins. Never increment live totals in QA.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "../.private/node/node_modules/playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const local = "http://127.0.0.1:8765/";
const hosts = ["https://ezapp.store/", "https://silvershadow321.github.io/EZApps/"];
const counter = "https://ezapp-visits.ezapp-store.workers.dev/v1/visits";

(async () => {
  const browser = await chromium.launch({channel:"chrome"});
  try {
    const context = await browser.newContext({reducedMotion:"reduce"});
    const page = await context.newPage();
    const calls = [], unexpected = [];
    let blocked = false;
    page.setDefaultTimeout(8000);
    await context.route("**/*", async route => {
      const req = route.request();
      const url = req.url();
      const root = hosts.find(base => url.startsWith(base));
      if (root || url.startsWith(local)) {
        const response = await context.request.get(root ? local + url.slice(root.length) : url);
        await route.fulfill({response});
      } else if (url === counter) {
        const headers = await req.allHeaders();
        calls.push({type:req.resourceType(), headers, method:req.method(), body:req.postData()});
        if (blocked) return route.abort();
        await route.fulfill({contentType:"application/json", headers:{"Access-Control-Allow-Origin":headers.origin},
          json: {count:12345}});
      } else {
        unexpected.push(url);
        await route.abort();
      }
    });
    await page.goto(local);
    await page.waitForSelector(".app-card");
    assert.equal(calls.length,0);
    const visibleCount = await page.locator(".app-card").count();
    assert.ok(visibleCount > 0);
    for (const host of hosts) {
      const start = calls.length;
      await page.goto(host+"?lang=en&source=test#apps");
      await page.waitForSelector("#visit-counter");
      assert.equal(await page.locator("#visit-counter bdi").innerText(),"12,345");
      for (const [lang, name] of [["ru","Посещения"],["he","ביקורים"],["en","Visits"]]) {
        await page.locator('[data-lang="'+lang+'"]').click();
        assert.equal(await page.locator("#visit-counter span").innerText(), name);
        await page.locator("#search").fill("ScreenShot");
        await page.locator("#EZScreenShot .details-button").click();
        await page.keyboard.press("Escape");
        for (const width of [1440,390,320]) {
          await page.setViewportSize({width, height:730});
          assert.ok(await page.locator("footer").evaluate(el => el.scrollWidth <= el.clientWidth));
          if (width===390 && host===hosts[0])
            await page.locator("footer").screenshot({path:path.join(__dirname,"../.private/counter-"+lang+".png")});
        }
      }
      assert.equal(calls.length,start+1);
      await page.reload();
      await page.waitForSelector("#visit-counter");
      assert.equal(calls.length,start+2);
      assert.equal(await page.locator("#visit-counter bdi").innerText(),"12,345");
      await page.goto(host+"privacy.html");
      assert.equal(calls.length,start+2);
      blocked = true;
      const failed = page.waitForEvent("requestfailed", r=>r.url()===counter);
      await page.goto(host+"index.html");
      await page.waitForSelector(".app-card");
      await failed;
      assert.equal(await page.locator("#visit-counter").isVisible(),false);
      assert.equal(await page.locator(".app-card").count(),visibleCount);
      assert.equal(calls.length,start+3);
      blocked = false;
    }
    assert.deepEqual(unexpected,[]);
    for (const {type,headers,method,body} of calls) {
      assert.equal(type,"fetch");
      assert.equal(method,"POST");
      assert.equal(body,null);
      assert.ok(hosts.some(host=>new URL(host).origin===headers.origin));
      assert.equal(headers.referer,undefined);
      assert.equal(headers.cookie,undefined);
    }
    console.log("PASS both live origins simulated, local preview excluded, reload, translations, no referrer, blocked counter and mobile footer");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error); process.exitCode=1;});
