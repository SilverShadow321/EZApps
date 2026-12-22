const { chromium } = require(process.env.PLAYWRIGHT_MODULE || '../.private/node/node_modules/playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({headless:true, channel:'chrome'});
  try {
  const context = await browser.newContext({viewport:{width:1365,height:950}, permissions:['clipboard-read','clipboard-write']});
  const page = await context.newPage();
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('response', response => { if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`); });
  const base = process.env.CATALOG_URL || 'http://127.0.0.1:8765/';
  await page.goto(base);
  await page.waitForSelector('.app-card');
  await page.evaluate(()=>Promise.all([...document.images].map(image=>image.decode().catch(()=>{}))));
  const catalog = await (await page.request.get(new URL('catalog.json', base).href)).json();
  assert.equal(await page.locator('.app-card').count(), catalog.apps.length);
  await page.screenshot({path:path.join(__dirname,'../.private/site-desktop.png'),fullPage:true});
  for (const type of ['Phone','Car','Watch']) {
    await page.locator(`[data-filter="${type}"]`).click();
    assert.equal(await page.locator('.app-card').count(), catalog.apps.filter(app=>app.platform===type).length);
  }
  await page.locator('[data-filter="All"]').click();
  await page.locator('#search').fill('Volume');
  assert.equal(await page.locator('.app-card').count(),1);
  await page.locator('#search').fill('no-such-ez-app-1729');
  assert.equal(await page.locator('#empty').isVisible(),true);
  await page.locator('#search').fill('');
  await page.locator('#copy-repo').click();
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),catalog.addUrl);
  for (const app of catalog.apps) {
    const response = await page.request.head(new URL(app.download, base).href);
    assert.equal(response.status(),200,app.name);
    assert.equal(Number(response.headers()['content-length']),app.bytes,app.name);
    const icon = await page.request.get(new URL(app.icon,base).href);
    assert.equal(icon.status(),200);
  }
  for (const width of [360,390,768,1280]) {
    await page.setViewportSize({width,height:900});
    const overflow = await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>`${e.tagName}.${e.className}: ${e.getBoundingClientRect().right}`));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`Overflow at ${width}: ${overflow.join(', ')}`);
    if(width===390) await page.screenshot({path:path.join(__dirname,'../.private/site-mobile.png'),fullPage:true});
  }
  await page.emulateMedia({colorScheme:'dark'});
  await page.screenshot({path:path.join(__dirname,'../.private/site-dark.png'),fullPage:true});
  await page.goto(new URL('privacy.html',base).href);
  assert.equal(await page.locator('h1').innerText(),'Privacy & licenses');
  assert.deepEqual(failures,[]);
  console.log(`PASS: ${catalog.apps.length} apps; filters/search/empty state, copy link, APK sizes, icons, 4 viewport widths, dark mode, privacy page; no browser errors.`);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exit(1)});
