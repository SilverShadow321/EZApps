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
  async function checkTheme() {
    const colors = await page.evaluate(() => {
      const s = getComputedStyle(document.documentElement);
      return Object.fromEntries(['bg','surface','ink','muted','soft','accent'].map(k=>[k,s.getPropertyValue('--'+k).trim()]));
    });
    const rgb = hex => (hex.length===4 ? [...hex.slice(1)].map(v=>v+v).join('') : hex.slice(1)).match(/../g).map(v=>parseInt(v,16));
    const luminance = hex => rgb(hex).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
    const accent = rgb(colors.accent);
    assert.ok(accent[2]>accent[1] && accent[1]>accent[0], 'Catalog accent must be blue');
    for (const [fg,bg] of [['ink','bg'],['muted','bg'],['muted','surface'],['muted','soft']]) {
      const a=luminance(colors[fg]), b=luminance(colors[bg]);
      assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5, `Insufficient ${fg}/${bg} text contrast`);
    }
  }
  await checkTheme();
  async function checkDeviceLabels() {
    const tags = await page.locator('.art-tag').evaluateAll(nodes => nodes.map(node => {
      const s = getComputedStyle(node), r = node.getBoundingClientRect(), art = node.parentElement.getBoundingClientRect();
      return {text:node.textContent, size:parseFloat(s.fontSize), weight:Number(s.fontWeight), color:s.color, bg:s.backgroundColor,
        x:r.left,y:r.top,right:r.right,bottom:r.bottom,within:r.left>=art.left-1&&r.right<=art.right+1&&r.top>=art.top-1&&r.bottom<=art.bottom+1};
    }));
    assert.deepEqual(tags.map(t=>t.text),['Phone','Car','Watch']);
    const lum = color => color.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
    for (const tag of tags) {
      assert.ok(tag.size>=14 && tag.weight>=700 && tag.within, `Device label too small or clipped: ${tag.text}`);
      const a=lum(tag.color), b=lum(tag.bg);
      assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5, `Device label contrast: ${tag.text}`);
    }
    for(let i=0;i<tags.length;i++) for(let j=i+1;j<tags.length;j++) {
      const a=tags[i], b=tags[j];
      assert.ok(a.right<=b.x||b.right<=a.x||a.bottom<=b.y||b.bottom<=a.y, 'Device labels overlap');
    }
  }
  await checkDeviceLabels();
  const headerGap = await page.evaluate(()=>({height:document.querySelector('header').getBoundingClientRect().height,gap:document.querySelector('.device-art').getBoundingClientRect().top-document.querySelector('header').getBoundingClientRect().bottom}));
  assert.ok(headerGap.height<=76 && headerGap.gap<=10,'Header must not leave a large blank band before the hero');
  await page.evaluate(()=>Promise.all([...document.images].map(image=>image.decode().catch(()=>{}))));
  const catalog = await (await page.request.get(new URL('catalog.json', base).href)).json();
  const visibleApps = catalog.apps.filter(app=>app.showInCollection!==false);
  assert.equal(await page.locator('.app-card').count(), visibleApps.length);
  assert.equal(await page.locator('#EZAppsStore, #EZWearStore, #installation-notes, .hero-actions').count(),0,'Duplicate store cards, help block and hero buttons must be removed');
  const names = await page.locator('.app-card h3').allTextContents();
  assert.deepEqual(names,[...names].sort((a,b)=>a.localeCompare(b,'en',{sensitivity:'base'})),'Catalog must be alphabetical');
  assert.equal(await page.locator('.badge.preview').count(), visibleApps.filter(app=>app.preview).length);
  await page.screenshot({path:path.join(__dirname,'../.private/site-desktop.png'),fullPage:true});
  for (const type of ['Phone','Car','Watch']) {
    await page.locator(`[data-filter="${type}"]`).click();
    assert.equal(await page.locator('.app-card').count(), visibleApps.filter(app=>app.platform===type).length);
  }
  await page.locator('[data-filter="All"]').click();
  await page.locator('#search').fill('Volume');
  assert.equal(await page.locator('.app-card').count(),1);
  await page.locator('#search').fill('no-such-ez-app-1729');
  assert.equal(await page.locator('#empty').isVisible(),true);
  await page.locator('#search').fill('');
  await page.locator('#existing-store > summary').click();
  await page.locator('#copy-repo').click();
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),catalog.addUrl);
  const store = await (await page.request.get(new URL('installers/store.json',base).href)).json();
  async function checkSetupSpacing() {
    const rows = await page.locator('.store-details > details').evaluateAll(nodes=>nodes.map(n=>({top:n.getBoundingClientRect().top,bottom:n.getBoundingClientRect().bottom})));
    assert.equal(rows.length,3,'All three setup rows must share the same layout');
    for (let i=1;i<rows.length;i++) assert.ok(Math.abs(rows[i].top-rows[i-1].bottom-8)<1,'Setup rows must have equal 8px spacing');
  }
  await checkSetupSpacing();
  assert.equal(await page.locator('#download-store').getAttribute('href'),store.download);
  assert.equal(await page.locator('#store-source').getAttribute('href'),store.source);
  assert.equal(await page.locator('#download-wear-store').getAttribute('href'),store.wearDownload);
  assert.equal(store.wearStandalone,true);
  assert.equal(await page.locator('#install .qr-card, #store-qr').count(),0,'Installer QR panel must be removed');
  const downloadGeometry = [];
  for (const selector of ['#download-store','#download-wear-store']) {
    const geometry = await page.locator(selector).evaluate(node => ({
      button:node.getBoundingClientRect().width,
      row:node.parentElement.getBoundingClientRect().width,
      block:node.closest('#install').firstElementChild.getBoundingClientRect().width,
      x:node.getBoundingClientRect().left,
      y:node.getBoundingClientRect().top,
      bottom:node.getBoundingClientRect().bottom,
      captionTop:node.nextElementSibling.getBoundingClientRect().top
    }));
    assert.ok(Math.abs(geometry.button-geometry.row)<2 && geometry.button<=280 && geometry.button<geometry.block/2,'Download buttons must be compact');
    assert.ok(geometry.captionTop>=geometry.bottom,'Description must sit below its own button');
    downloadGeometry.push(geometry);
  }
  assert.ok(Math.abs(downloadGeometry[0].y-downloadGeometry[1].y)<2 && downloadGeometry[1].x>downloadGeometry[0].x,'Desktop download buttons must sit side by side');
  const self = catalog.apps.find(app=>app.project==='EZAppsStore');
  if (self) {
    for (const field of ['package','versionCode','version','sha256','signer','bytes']) assert.equal(self[field],store[field]);
    await page.locator('#search').fill('EZ Apps Store');
    assert.equal(await page.locator('#EZAppsStore').count(),0);
    await page.locator('#search').fill('');
  }
  assert.deepEqual(await page.locator('main > section').evaluateAll(nodes=>nodes.map(n=>n.id||n.className)),
    ['hero','install','apps']);
  assert.deepEqual(await page.locator('a[href^="#"]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')).filter(href=>href.length>1&&!document.getElementById(decodeURIComponent(href.slice(1))))),[], 'Internal links must retain their targets');
  for (const file of [{name:store.download,bytes:store.bytes},{name:store.source,bytes:store.sourceBytes},{name:store.wearDownload,bytes:store.wearBytes}]) {
    const response=await page.request.head(new URL(file.name,base).href);
    assert.equal(response.status(),200,file.name);
    assert.equal(Number(response.headers()['content-length']),file.bytes,file.name);
  }
  for (const app of catalog.apps) {
    const response = await page.request.head(new URL(app.download, base).href);
    assert.equal(response.status(),200,app.name);
    assert.equal(Number(response.headers()['content-length']),app.bytes,app.name);
    const icon = await page.request.get(new URL(app.icon,base).href);
    assert.equal(icon.status(),200);
  }
  for (const width of [360,390,768,1280]) {
    await page.setViewportSize({width,height:900});
    await page.locator('#wear-setup').evaluate(node=>{node.open=true});
    const overflow = await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>`${e.tagName}.${e.className}: ${e.getBoundingClientRect().right}`));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`Overflow at ${width}: ${overflow.join(', ')}`);
    await checkDeviceLabels();
    if(width===390) await page.screenshot({path:path.join(__dirname,'../.private/site-mobile.png'),fullPage:true});
    await page.locator('#wear-setup').evaluate(node=>{node.open=false});
    await checkSetupSpacing();
  }
  await page.emulateMedia({colorScheme:'dark'});
  await checkTheme();
  await checkDeviceLabels();
  await page.screenshot({path:path.join(__dirname,'../.private/site-dark.png'),fullPage:true});
  await page.goto(new URL('privacy.html',base).href);
  assert.equal(await page.locator('h1').innerText(),'Privacy & licenses');
  assert.deepEqual(failures,[]);
  console.log(`PASS: ${catalog.apps.length} apps; filters/search/empty state, copy link, APK sizes, icons, 4 viewport widths, dark mode, privacy page; no browser errors.`);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exit(1)});
