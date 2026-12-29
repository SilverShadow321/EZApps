// Read-only browser audit. Test dependencies live outside the public deployment.
const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE || "../.private/node/node_modules/playwright",
);
const AxeBuilder = require(
  process.env.AXE_PLAYWRIGHT_MODULE ||
    "../.private/a11y/node_modules/@axe-core/playwright",
).default;
const assert = require("node:assert/strict");
const path = require("node:path");

(async () => {
  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  try {
    const base = process.env.CATALOG_URL || "http://127.0.0.1:8765/";
    const context = await browser.newContext({
      viewport: { width: 1440, height: 960 },
    });
    let page = await context.newPage();
    const findings = [];
    page.on("pageerror", (error) => findings.push(error.message));
    async function audit(label) {
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      assert.deepEqual(
        result.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.map((n) => n.target),
        })),
        [],
        label,
      );
    }
    await page.goto(base);
    await page.waitForSelector(".app-card");
    await audit("Desktop light accessibility");
    await page.locator("#apps").screenshot({
      path: path.join(__dirname, "../.private/site-catalog-desktop.png"),
    });
    await page.locator("#install").screenshot({
      path: path.join(__dirname, "../.private/site-install-desktop.png"),
    });
    await page.locator(".details-button").first().click();
    await audit("Desktop modal accessibility");
    for (let index = 0; index < 12; index++) {
      await page.keyboard.press("Tab");
      assert.equal(
        await page.evaluate(
          () => document.activeElement.closest("#app-details") !== null,
        ),
        true,
        "Tab must stay in the modal",
      );
    }
    await page.keyboard.press("Escape");
    await page.emulateMedia({ colorScheme: "dark" });
    await audit("Desktop dark accessibility");
    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    page = await mobile.newPage();
    page.on("pageerror", (error) => findings.push(error.message));
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(
      await page.evaluate(
        () => getComputedStyle(document.documentElement).scrollBehavior,
      ),
      "auto",
    );
    await page.goto(base + "#apps");
    await page.waitForSelector(".app-card");
    await audit("Mobile light accessibility");
    const controls = await page
      .locator(
        "nav a,.filter,.download,.details-button,.store-download>.button",
      )
      .evaluateAll((nodes) =>
        nodes.map((node) => ({
          text: node.textContent,
          h: node.getBoundingClientRect().height,
        })),
      );
    assert.ok(
      controls.every((control) => control.h >= 44),
      JSON.stringify(controls),
    );
    await page.screenshot({
      path: path.join(__dirname, "../.private/site-catalog-mobile.png"),
    });
    await page.locator("#EZTranslate .details-button").tap();
    await audit("Mobile sheet accessibility");
    await page.screenshot({
      path: path.join(__dirname, "../.private/site-details-mobile.png"),
    });
    await page.locator(".close-icon").tap();
    await page.emulateMedia({ colorScheme: "dark" });
    await audit("Mobile dark accessibility");
    await page.goto(new URL("privacy.html", base).href);
    await audit("Privacy dark accessibility");
    await page.emulateMedia({ colorScheme: "light" });
    await audit("Privacy light accessibility");
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
      "Privacy must fit mobile",
    );
    // 200% desktop zoom is approximated with its reduced CSS viewport.
    await page.setViewportSize({ width: 640, height: 480 });
    await page.goto(base + "#apps");
    await page.waitForSelector(".app-card");
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
      "Zoomed layout must reflow",
    );
    await page.locator(".details-button").first().click();
    const footer = await page.locator(".dialog-footer").boundingBox();
    assert.ok(
      footer.y >= 0 && footer.y + footer.height <= 480,
      "Dialog actions remain reachable in short/zoomed view",
    );
    await page.keyboard.press("Escape");
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
      "200% text must reflow without horizontal scrolling",
    );
    await page.locator(".details-button").first().click();
    assert.equal(
      await page
        .locator("#app-details")
        .evaluate((node) => node.scrollWidth <= node.clientWidth),
      true,
      "200% dialog text must not clip horizontally",
    );
    await page.keyboard.press("Escape");
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "";
    });
    // A catalog failure must leave both installers and the repository fallback usable.
    await page.route("**/catalog.json", (route) =>
      route.fulfill({ status: 503, body: "Unavailable" }),
    );
    await page.goto(base);
    await page.locator("#error").waitFor({ state: "visible" });
    assert.equal(
      await page.locator("#app-grid").getAttribute("aria-busy"),
      "false",
    );
    assert.equal(await page.locator("#download-store").isVisible(), true);
    await audit("Catalog failure accessibility");
    await page.unroute("**/catalog.json");
    await page.locator("#retry-catalog").click();
    await page.waitForSelector(".app-card");
    await page.locator("#search").fill("nothing-matches-this");
    await page.locator("#reset-search").click();
    assert.equal(await page.locator("#empty").isVisible(), false);
    assert.equal(await page.locator("#search").inputValue(), "");
    const currentHtml = await (
      await page.request.get(new URL("index.html?rollout-fixture=2", base).href)
    ).text();
    const cachedMarkup = currentHtml
      .replace(/\s*<dialog\b[\s\S]*?<\/dialog>/, "")
      .replace(
        /<button\b[^>]*id="(?:reset-search|retry-catalog)"[^>]*>[\s\S]*?<\/button>/g,
        "",
      );
    const rolloutUrl = new URL("rollout-audit.html", base).href;
    await page.route(rolloutUrl, (route) =>
      route.fulfill({ contentType: "text/html", body: cachedMarkup }),
    );
    await page.goto(rolloutUrl);
    await page.waitForSelector(".app-card");
    assert.equal(
      await page.locator("#app-details").count(),
      1,
      "Mixed-version markup creates exactly one dialog",
    );
    await page.locator(".details-button").first().click();
    assert.equal(
      await page.locator("#app-details").evaluate((node) => node.open),
      true,
    );
    await page.keyboard.press("Escape");
    await page.unroute(rolloutUrl);
    const currentCss = await (
      await page.request.get(new URL("style.css?rollout-fixture=2", base).href)
    ).text();
    const cachedCss = currentCss.replace(
      /[^{}]*\.screenshot[^{}]*\{[^}]*\}/g,
      "",
    );
    await page.route("**/style.css*", (route) =>
      route.fulfill({ contentType: "text/css", body: cachedCss }),
    );
    await page.goto(base);
    await page.waitForSelector(".app-card");
    await page.locator("#EZVolumeSlider .details-button").click();
    await page
      .locator(".screenshot-gallery img")
      .evaluateAll((images) =>
        Promise.all(images.map((image) => image.decode())),
      );
    assert.equal(
      await page
        .locator(".dialog-body")
        .evaluate((node) => node.scrollWidth <= node.clientWidth),
      true,
      "Original screenshots must fit even when the cached stylesheet lacks gallery rules",
    );
    await page.keyboard.press("Escape");
    await page.unroute("**/style.css*");
    await page.goto(base);
    await page.waitForSelector(".app-card");
    await page.locator("#existing-store > summary").click();
    await page.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: undefined,
        configurable: true,
      }),
    );
    await page.locator("#copy-repo").click();
    assert.ok(
      (await page.locator("#copy-status").textContent()).includes(
        "Select and copy",
      ),
    );
    assert.equal(
      await page
        .locator("#repo-url")
        .evaluate(
          (node) =>
            document.activeElement === node &&
            node.selectionStart === 0 &&
            node.selectionEnd === node.value.length,
        ),
      true,
      "Clipboard fallback must select the repository link",
    );
    const publicContext = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
    });
    const staticPage = await publicContext.newPage();
    await staticPage.goto(base);
    assert.equal(
      await staticPage.locator("#download-store").isVisible(),
      true,
      "Installers work without JavaScript",
    );
    assert.equal(
      await staticPage.locator("noscript a").getAttribute("href"),
      "repo/index.html",
    );
    const release = await (await page.request.get(new URL("installers/store.json", base).href)).json();
    for (const [selector, field] of [["#download-store", "download"],
      ["#download-wear-store", "wearDownload"], ["#store-source", "source"]]) {
      assert.equal(await staticPage.locator(selector).getAttribute("href"), release[field],
        "JavaScript-disabled downloads must point to the current release");
    }
    await staticPage.goto(new URL("privacy.html", base).href);
    const source = await staticPage
      .locator('[data-store-field="source"]')
      .getAttribute("href");
    assert.equal(
      source, release.source,
      "Static privacy fallback points at the current source",
    );
    await publicContext.close();
    assert.deepEqual(findings, [], "No runtime errors in audit scenarios");
    console.log(
      "PASS: 9 axe WCAG 2.2 AA scans; touch-emulated mobile sheet, focus trap, 44px controls, reduced motion, short viewport/200% text, actual retry, clipboard fallback, empty-state reset and JavaScript-disabled installers/source.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
