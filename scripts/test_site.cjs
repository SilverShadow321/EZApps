const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE || "../.private/node/node_modules/playwright",
);
const assert = require("node:assert/strict");
const path = require("node:path");
(async () => {
  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  try {
    const context = await browser.newContext({
      viewport: { width: 1365, height: 950 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const page = await context.newPage();
    const failures = [];
    page.on("pageerror", (error) => failures.push(error.message));
    page.on("response", (response) => {
      if (response.status() >= 400)
        failures.push(`${response.status()} ${response.url()}`);
    });
    const base = process.env.CATALOG_URL || "http://127.0.0.1:8765/";
    await page.goto(base);
    await page.waitForSelector(".app-card");
    async function checkTheme() {
      const colors = await page.evaluate(() => {
        const s = getComputedStyle(document.documentElement);
        return Object.fromEntries(
          ["bg", "surface", "ink", "muted", "soft", "accent"].map((k) => [
            k,
            s.getPropertyValue("--" + k).trim(),
          ]),
        );
      });
      const rgb = (hex) =>
        (hex.length === 4
          ? [...hex.slice(1)].map((v) => v + v).join("")
          : hex.slice(1)
        )
          .match(/../g)
          .map((v) => parseInt(v, 16));
      const luminance = (hex) =>
        rgb(hex)
          .map((v) => v / 255)
          .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
          .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
      const accent = rgb(colors.accent);
      assert.ok(
        accent[2] > accent[1] && accent[1] > accent[0],
        "Catalog accent must be blue",
      );
      for (const [fg, bg] of [
        ["ink", "bg"],
        ["muted", "bg"],
        ["muted", "surface"],
        ["muted", "soft"],
      ]) {
        const a = luminance(colors[fg]),
          b = luminance(colors[bg]);
        assert.ok(
          (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5,
          `Insufficient ${fg}/${bg} text contrast`,
        );
      }
    }
    await checkTheme();
    async function checkStoreArtwork() {
      const art = page.locator(".device-art");
      assert.equal(await art.innerText(), "");
      assert.equal(await art.locator("img").count(), 2);
      assert.equal(await art.evaluate(node => getComputedStyle(node).containerType), "inline-size");
    }
    await checkStoreArtwork();
    const headerGap = await page.evaluate(() => ({
      height: document.querySelector("header").getBoundingClientRect().height,
      gap:
        document.querySelector(".device-art").getBoundingClientRect().top -
        document.querySelector("header").getBoundingClientRect().bottom,
    }));
    assert.ok(
      headerGap.height <= 76 && headerGap.gap <= 10,
      "Header must not leave a large blank band before the hero",
    );
    await page.evaluate(() =>
      Promise.all(
        [...document.images].map((image) => image.decode().catch(() => {})),
      ),
    );
    const catalog = await (
      await page.request.get(new URL("catalog.json", base).href)
    ).json();
    const visibleApps = catalog.apps.filter(
      (app) => app.showInCollection !== false,
    );
    assert.equal(await page.locator(".app-card").count(), visibleApps.length);
    assert.equal(
      await page
        .locator(
          "#EZAppsStore, #EZWearStore, #installation-notes, .hero-actions",
        )
        .count(),
      0,
      "Duplicate store cards, help block and hero buttons must be removed",
    );
    const names = await page.locator(".app-card h3").allTextContents();
    for (const app of visibleApps) {
      const notes = page.locator(`#${app.project} .access-notes`);
      const relevant = Object.values(app.access).some(entry => entry.status === "required");
      assert.equal(await notes.isVisible(), relevant, app.name);
      for (const [kind, label] of [["adb", "ADB"], ["shizuku", "Shizuku"]]) {
        const status = { optional: "Optional", required: "Required" }[app.access[kind].status];
        if (app.access[kind].status !== "required") {
          assert.ok(!(await notes.textContent()).includes(label + ":"), app.name);
        } else {
          assert.ok((await notes.innerText()).includes(`${label}: ${status}`), app.name);
        }
      }
      for (const line of await notes.locator("strong").all())
        assert.ok(Number(await line.evaluate(n => getComputedStyle(n).fontWeight)) >= 700);
      assert.equal(await notes.evaluate(n => getComputedStyle(n).color),
        await page.locator(".dot").first().evaluate(n => getComputedStyle(n).backgroundColor),
        "Access requirements must use the blue theme accent");
    }
    assert.deepEqual(
      names,
      [...names].sort((a, b) =>
        a.localeCompare(b, "en", { sensitivity: "base" }),
      ),
      "Catalog must be alphabetical",
    );
    assert.equal(
      await page.locator(".badge.preview").count(),
      visibleApps.filter((app) => app.preview).length,
    );
    await page.screenshot({
      path: path.join(__dirname, "../.private/site-desktop.png"),
      fullPage: true,
    });
    assert.equal(await page.locator('[data-filter="Car"], .device.car, .tag-car').count(), 0,
      "Car filter and illustration must be removed");
    assert.ok(catalog.apps.every(app => ["Phone", "Watch"].includes(app.platform)));
    for (const type of ["Phone", "Watch"]) {
      await page.locator(`[data-filter="${type}"]`).click();
      assert.equal(
        await page.locator(".app-card").count(),
        visibleApps.filter((app) => app.platform === type).length,
      );
    }
    await page.locator('[data-filter="All"]').click();
    await page.locator("#search").fill("Volume");
    assert.equal(await page.locator(".app-card").count(), 1);
    await page.locator("#search").fill("no-such-ez-app-1729");
    assert.equal(await page.locator("#empty").isVisible(), true);
    await page.locator("#search").fill("");
    await page.locator("#existing-store > summary").click();
    await page.locator("#copy-repo").click();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      `https://ezapp.store/repo?fingerprint=${catalog.fingerprint}`,
    );
    const store = await (
      await page.request.get(new URL("installers/store.json", base).href)
    ).json();
    async function checkSetupSpacing() {
      const rows = await page
        .locator(".store-details > details")
        .evaluateAll((nodes) =>
          nodes.map((n) => ({
            top: n.getBoundingClientRect().top,
            bottom: n.getBoundingClientRect().bottom,
          })),
        );
      assert.equal(
        rows.length,
        3,
        "All three setup rows must share the same layout",
      );
      for (let i = 1; i < rows.length; i++)
        assert.ok(
          Math.abs(rows[i].top - rows[i - 1].bottom - 8) < 1,
          "Setup rows must have equal 8px spacing",
        );
    }
    await checkSetupSpacing();
    assert.equal(
      await page.locator("#download-store").getAttribute("href"),
      store.download,
    );
    assert.equal(await page.locator("#store-source, #fingerprint, .hero-foot").count(), 0);
    assert.equal(
      await page.locator("#download-wear-store").getAttribute("href"),
      store.wearDownload,
    );
    assert.equal(store.wearStandalone, true);
    for (const [variant, version, bytes] of [
      ["phone", store.version, store.bytes],
      ["wear", store.wearVersion, store.wearBytes],
    ]) {
      const line = page.locator(`[data-store-release="${variant}"]`);
      await line.waitFor({ state: "visible" });
      assert.equal(await line.innerText(),
        `v${version.replace(/-ez\d+$/i, "")} · ${(bytes / 1048576).toFixed(bytes < 1048576 ? 2 : 1)} MB`);
      const app = catalog.apps.find(item => item.project ===
        (variant === "wear" ? "EZWearStore" : "EZAppsStore"));
      assert.equal(version, app.version, "Store label must match catalog version");
      assert.equal(bytes, app.bytes, "Store label must match catalog APK size");
    }
    assert.equal(
      await page.locator("#install .qr-card, #store-qr").count(),
      0,
      "Installer QR panel must be removed",
    );
    const playLink = "https://play.google.com/store/apps/details?id=com.orienlabs.filebrowser.wear";
    const watchSetup = page.locator("#wear-setup");
    await page.locator("#watch-guide-link").click();
    assert.equal(await watchSetup.evaluate(el => el.open), true);
    assert.equal(await page.locator("#watch-phone-steps li").count(), 4);
    assert.deepEqual(await page.locator(".file-browser-link").evaluateAll(
      links => links.map(link => link.href)), [playLink, playLink]);
    assert.equal(await page.locator("#watch-phone-steps [download]").getAttribute("href"), store.wearDownload);
    const managerLink = "https://play.google.com/store/apps/details?id=com.geminiman.wearosmanager";
    assert.deepEqual(await page.locator(".geminiman-link").evaluateAll(
      links => links.map(link => link.href)), [managerLink, managerLink]);
    for (const [selector, icon] of [[".file-browser-link", "file-browser"], [".geminiman-link", "geminiman"]]) {
      const images = page.locator(selector + " img");
      await images.evaluateAll(nodes => Promise.all(nodes.map(node => node.decode())));
      assert.deepEqual(await images.evaluateAll(nodes => nodes.map(node => node.getAttribute("src"))),
        Array(2).fill("images/" + icon + "-wear.png"));
    }
    assert.equal(await page.locator(".watch-method").count(), 2);
    await page.locator(".watch-guide[href='#watch-adb-phone']").click();
    assert.ok(await page.locator("#watch-adb-phone").evaluate(el => el.open));
    await page.locator("#watch-guide-link").click();
    assert.ok(await page.locator("#watch-adb-phone").evaluate(el => !el.open));
    await page.locator("#watch-adb-phone > summary").click();
    assert.equal(await page.locator("#watch-adb-phone li").count(), 4);
    await watchSetup.locator(":scope > summary").click();
    await page.locator("#download-store").scrollIntoViewIfNeeded();
    const downloadGeometry = [];
    for (const selector of ["#download-store", "#download-wear-store"]) {
      const geometry = await page.locator(selector).evaluate((node) => ({
        button: node.getBoundingClientRect().width,
        row: node.parentElement.getBoundingClientRect().width,
        block: node
          .closest("#install")
          .firstElementChild.getBoundingClientRect().width,
        x: node.getBoundingClientRect().left,
        y: node.getBoundingClientRect().top,
        bottom: node.getBoundingClientRect().bottom,
        captionTop: node.nextElementSibling.getBoundingClientRect().top,
      }));
      assert.ok(
        geometry.button <= geometry.row &&
          geometry.button <= 280 &&
          geometry.button < geometry.block / 2,
        "Download buttons must be compact within equal store groups",
      );
      assert.ok(
        geometry.captionTop >= geometry.bottom,
        "Description must sit below its own button",
      );
      downloadGeometry.push(geometry);
    }
    assert.ok(
      Math.abs(downloadGeometry[0].y - downloadGeometry[1].y) < 2 &&
        downloadGeometry[1].x > downloadGeometry[0].x,
      "Desktop download buttons must sit side by side",
    );
    assert.ok(
      Math.abs(downloadGeometry[0].button - downloadGeometry[1].button) < 2,
      "Store buttons must have equal widths",
    );
    const cardRects = () =>
      page.locator(".app-card").evaluateAll((nodes) =>
        nodes.map((node) => {
          const r = node.getBoundingClientRect();
          return {
            id: node.id,
            x: r.x,
            y: r.y + scrollY,
            width: r.width,
            height: r.height,
          };
        }),
      );
    assert.equal(
      await page
        .locator(".app-grid")
        .evaluate(
          (node) =>
            getComputedStyle(node).gridTemplateColumns.split(" ").length,
        ),
      4,
      "Wide desktop must show four columns",
    );
    for (const app of visibleApps) {
      const trigger = page.locator(`#${app.project} .details-button`);
      await trigger.scrollIntoViewIfNeeded();
      const before = await cardRects();
      assert.ok(
        before.every((card) => card.height <= 365),
        "Compact desktop cards must not contain large blank blocks",
      );
      await trigger.click();
      assert.equal(
        await page.locator("#app-details").evaluate((node) => node.open),
        true,
      );
      assert.equal(await page.locator("#detail-title").textContent(), app.name);
      assert.ok(
        (await page.locator("#detail-body").textContent()).includes(app.setup),
      );
      assert.ok(
        (await page.locator("#detail-body").textContent()).includes(app.description),
        "Structured description must preserve every word of the plain-text catalog",
      );
      for (const [field, tag] of [["description", "h3"], ["setup", "h4"]]) {
        const headings = app[field].split("\n\n").filter(block => block.includes("\n"))
          .map(block => block.split("\n")[0]);
        assert.deepEqual(await page.locator(`${tag}.detail-copy-heading`).allTextContents(),
          headings, `${app.name}: ${field} headings`);
      }
      assert.equal(await page.locator(".detail-metadata, .technical, .source-link").count(), 0);
      if (app.project === "EZScreenShot") {
        assert.match(await page.locator(`#${app.project} .summary`).innerText(), /Protected screenshots/);
        assert.deepEqual(await page.locator("h3.detail-copy-heading").allTextContents(),
          ["Capture without leaving your app", "Restricted screens and video", "Choose where to save"]);
        assert.match(await page.locator("#detail-body").innerText(), /Auto Capture/);
        assert.match(await page.locator("#detail-body").innerText(), /up to two minutes of silent video/);
        assert.deepEqual(await page.locator("h4.detail-copy-heading").allTextContents(),
          ["Standard mode - Android 12+", "Advanced modes - Android 14+", "Permissions and private storage",
           "Start the floating toolbar"]);
        assert.match(await page.locator("#detail-body").innerText(), /DRM-protected streaming content is unsupported/);
        await page.locator("#app-details").screenshot({
          path: path.join(__dirname, "../.private/structured-details-desktop.png"),
        });
      }
      assert.deepEqual(await page.locator(".access-details code").allTextContents(),
        [...(app.access.adb.commands || []), ...(app.access.shizuku.commands || [])], app.name);
      assert.ok(!(await page.locator(".access-details").textContent()).includes("Not required"));
      assert.equal(await page.locator(".access-details").isVisible(),
        Object.values(app.access).some(entry => entry.status !== "none" &&
          Boolean(entry.note || entry.commands?.length)), app.name);
      const extra = page.locator(".access-details");
      if (await extra.isVisible()) {
        const required = Object.values(app.access).some(entry => entry.status === "required");
        assert.equal(await extra.evaluate(el => el.open), required);
        if (!required) await extra.locator("summary").click();
      }
      for (const block of await page.locator(".command-block").all()) {
        assert.equal(await block.evaluate(n => getComputedStyle(n).backgroundColor), "rgb(16, 16, 16)");
        assert.equal(await block.locator("code").evaluate(n => getComputedStyle(n).color), "rgb(255, 255, 255)");
      }
      for (const note of await page.locator(".access-details p").all())
        assert.equal(await note.evaluate(n => getComputedStyle(n).color),
          await page.locator(`#${app.project} .access-notes`).evaluate(n => getComputedStyle(n).color),
          "Detailed setup notes must remain blue");
      assert.equal(
        await page.locator("#detail-download").getAttribute("href"),
        app.download,
      );
      await checkScreenshots(app);
      const copy = await page.locator("#detail-body").textContent();
      assert.ok(!copy.includes(app.sha256) && !copy.includes(app.signer));
      assert.deepEqual(
        await cardRects(),
        before,
        "Opening details must not move or resize any app card",
      );
      await page.keyboard.press("Escape");
      assert.equal(
        await page.locator("#app-details").evaluate((node) => node.open),
        false,
      );
      assert.equal(
        await trigger.evaluate((node) => node === document.activeElement),
        true,
        "Closing details must restore focus",
      );
    }
    async function checkScreenshots(app) {
      assert.ok(
        Array.isArray(app.screenshots) && app.screenshots.length <= 4,
        app.name,
      );
      const images = page.locator(".screenshot-gallery img");
      assert.equal(await images.count(), app.screenshots.length, app.name);
      await images.evaluateAll((nodes) =>
        Promise.all(nodes.map((node) => node.decode())),
      );
      if (app.screenshots.length) {
        assert.ok(await page.locator("#detail-body").evaluate(body =>
          [...body.children].findIndex(node => node.matches(".detail-copy-heading")) >
          [...body.children].findIndex(node => node.matches(".screenshots"))),
        "Preview images should follow the summary and precede the full description");
      }
      for (const [index, shot] of app.screenshots.entries()) {
        assert.equal(await images.nth(index).getAttribute("src"), shot.src);
        assert.equal(await images.nth(index).getAttribute("alt"), shot.alt);
        assert.deepEqual(
          await images
            .nth(index)
            .evaluate((image) => [image.naturalWidth, image.naturalHeight]),
          [shot.width, shot.height],
        );
        assert.ok(
          (
            await page
              .locator(".screenshot-gallery figcaption")
              .nth(index)
              .textContent()
          ).includes(shot.caption),
        );
        const link = page.locator(".screenshot-link").nth(index);
        assert.equal(await link.getAttribute("href"), shot.src);
        assert.equal(await link.getAttribute("target"), "_blank");
        assert.equal(await link.getAttribute("rel"), "noopener");
      }
      assert.equal(
        await page
          .locator(".dialog-body")
          .evaluate((node) => node.scrollWidth <= node.clientWidth),
        true,
        `Gallery overflow: ${app.name}`,
      );
    }
    for (const project of ["EZAppsStore", "EZWearStore"]) {
      const trigger = page.locator(`[data-store-details="${project}"]`);
      await trigger.click();
      const app = catalog.apps.find((item) => item.project === project);
      assert.equal(await page.locator("#detail-title").textContent(), app.name);
      await checkScreenshots(app);
      await page.keyboard.press("Escape");
      assert.equal(
        await trigger.evaluate((node) => node === document.activeElement),
        true,
      );
    }
    // The thumbnail opens the actual full-resolution PNG, not another app/download.
    await page.locator("#EZCallerId .details-button").click();
    const popupPromise = page.waitForEvent("popup");
    await page.locator(".screenshot-link").first().click();
    const popup = await popupPromise;
    await popup.waitForLoadState();
    assert.ok(popup.url().endsWith("screenshots/EZCallerId/sample.png"));
    await popup.close();
    await page.keyboard.press("Escape");
    async function checkPublicLinks() {
      assert.equal(
        await page
          .locator(
            'a[href*="github.com/SilverShadow321" i],a[href*="silvershadow321.github.io" i]',
          )
          .count(),
        0,
      );
      assert.equal(
        /Silver Shadow|[A-Z0-9._%+-]+@(?:gmail|hotmail|outlook|yahoo|icloud)\.[A-Z]{2,}/i.test(
          await page.locator("body").innerText(),
        ),
        false,
      );
    }
    await checkPublicLinks();
    const self = catalog.apps.find((app) => app.project === "EZAppsStore");
    if (self) {
      for (const field of [
        "package",
        "versionCode",
        "version",
        "sha256",
        "signer",
        "bytes",
      ])
        assert.equal(self[field], store[field]);
      await page.locator("#search").fill("EZ App Store");
      assert.equal(await page.locator("#EZAppsStore").count(), 0);
      await page.locator("#search").fill("");
    }
    assert.deepEqual(
      await page
        .locator("main > section")
        .evaluateAll((nodes) => nodes.map((n) => n.id || n.className)),
      ["hero", "install", "apps"],
    );
    assert.deepEqual(
      await page
        .locator('a[href^="#"]')
        .evaluateAll((nodes) =>
          nodes
            .map((n) => n.getAttribute("href"))
            .filter(
              (href) =>
                href.length > 1 &&
                !document.getElementById(decodeURIComponent(href.slice(1))),
            ),
        ),
      [],
      "Internal links must retain their targets",
    );
    for (const file of [
      { name: store.download, bytes: store.bytes },
      { name: store.source, bytes: store.sourceBytes },
      { name: store.wearDownload, bytes: store.wearBytes },
    ]) {
      const response = await page.request.head(new URL(file.name, base).href);
      assert.equal(response.status(), 200, file.name);
      assert.equal(
        Number(response.headers()["content-length"]),
        file.bytes,
        file.name,
      );
    }
    for (const app of catalog.apps) {
      const response = await page.request.head(
        new URL(app.download, base).href,
      );
      assert.equal(response.status(), 200, app.name);
      assert.equal(
        Number(response.headers()["content-length"]),
        app.bytes,
        app.name,
      );
      const icon = await page.request.get(new URL(app.icon, base).href);
      assert.equal(icon.status(), 200);
    }
    for (const width of [
      320, 360, 390, 599, 600, 768, 899, 900, 1199, 1200, 1440, 1920,
    ]) {
      await page.setViewportSize({ width, height: 900 });
      const expectedColumns =
        width >= 1200 ? 4 : width >= 900 ? 3 : width >= 600 ? 2 : 1;
      assert.equal(
        await page
          .locator(".app-grid")
          .evaluate(
            (node) =>
              getComputedStyle(node).gridTemplateColumns.split(" ").length,
          ),
        expectedColumns,
        `Wrong column count at ${width}`,
      );
      await page.locator("#wear-setup").evaluate((node) => {
        node.open = true;
      });
      const overflow = await page.evaluate(() =>
        [...document.querySelectorAll("body *")]
          .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
          .map(
            (e) =>
              `${e.tagName}.${e.className}: ${e.getBoundingClientRect().right}`,
          ),
      );
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `Overflow at ${width}: ${overflow.join(", ")}`,
      );
      await checkStoreArtwork();
      const detailProjects = width === 320 || width === 390
        ? catalog.apps.map(app => app.project) : ["EZCallerId", "EZVolumeSlider"];
      for (const project of detailProjects) {
        const app = catalog.apps.find(item => item.project === project);
        const trigger = app.showInCollection === false
          ? page.locator(`[data-store-details="${project}"]`)
          : page.locator(`#${project} .details-button`);
        await trigger.click();
        await checkScreenshots(
          app,
        );
        if (project === "EZScreenShot" && width === 320)
          await page.locator("#app-details").screenshot({
            path: path.join(__dirname, "../.private/structured-details-mobile.png"),
          });
        await page.keyboard.press("Escape");
      }
      if (width === 390) {
        await page.locator("#wear-setup").evaluate((node) => {
          node.open = false;
        });
        await page.locator("#existing-store").evaluate((node) => {
          node.open = false;
        });
        await page.screenshot({
          path: path.join(__dirname, "../.private/site-mobile.png"),
          fullPage: true,
        });
        const trigger = page.locator(".details-button").first();
        await trigger.click();
        const mobileDialog = await page.locator("#app-details").boundingBox();
        assert.ok(
          mobileDialog.x >= 0 &&
            mobileDialog.x + mobileDialog.width <= width &&
            mobileDialog.y >= 0 &&
            mobileDialog.y + mobileDialog.height <= 900,
          "Mobile details must fit the viewport",
        );
        await page
          .locator("#app-details .dialog-footer [data-close-dialog]")
          .click();
      }
      await page.locator("#wear-setup").evaluate((node) => {
        node.open = false;
      });
      await checkSetupSpacing();
    }
    await page.emulateMedia({ colorScheme: "dark" });
    await checkTheme();
    await checkStoreArtwork();
    await page.screenshot({
      path: path.join(__dirname, "../.private/site-dark.png"),
      fullPage: true,
    });
    await page.goto(new URL("privacy.html", base).href);
    await checkPublicLinks();
    assert.equal(await page.locator("h1").innerText(), "Privacy & licenses");
    assert.equal(
      await page.locator('[data-store-field="source"]').getAttribute("href"),
      store.source,
      "Privacy source must match the current store",
    );
    assert.deepEqual(failures, []);
    await page.goto(new URL("#%E0%A4%A", base).href);
    await page.waitForSelector(".app-card");
    assert.equal(
      await page.locator("#error").isVisible(),
      false,
      "Malformed URL fragment must not break a loaded catalog",
    );
    console.log(
      `PASS: ${catalog.apps.length} apps; all screenshot galleries decoded, original-image popup, both store previews, branded links/no personal branding, compact grid, every dialog/content/focus/no resize, filters/search/empty state, copy link, APK sizes/icons, 12 viewport widths, mobile sheet, dark mode, current privacy source, malformed hash; no browser errors.`,
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
