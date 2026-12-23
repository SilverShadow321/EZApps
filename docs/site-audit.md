# EZ Apps website audit

Reviewed on 2026-12-24. Scope: the shared public website served on ezapp.store and GitHub Pages. APK bytes, app identities, signing keys and signed repository files are unchanged. Website-only screenshot metadata and the unsigned repository landing page were updated.

## Screenshot and privacy follow-up

- Representative-image revision: replaced Translate's provider setup with its native results sheet, System Monitor's appearance settings with its native floating CPU list, and both Volume Slider settings images with horizontal/vertical floating controls. Isolated emulator-only test packages linked unchanged production UI, with local responses/readings and the existing QF test interface. Captions explicitly identify these as demos, not live AI, car audio or diagnostic measurements. Translate's actual Replace action and both native slider interactions were exercised. Test APKs and fixtures remain private and are not downloads or new releases. Existing representative galleries and unavailable-data disclosures remain intact.

- Opened all 12 current release variants in Android emulators: phone/car apps, Wear apps, both Watch Face Format designs and both stores. Captured and visually reviewed 15 original PNGs, about 2 MiB combined. No physical device was contacted.
- Added one or two thumbnails per app inside its Details dialog, with descriptive alternative text, original-resolution links, captions and the captured app version. Store previews use the same dialog without restoring duplicate collection cards. Galleries load only when their dialog is opened; cards do not grow.
- Account-dependent apps use setup screens or a built-in no-lookup sample. No paid AI request was made. Example routes, quote snapshots and simulated watch steps are identified; unavailable sensors, car hardware and diagnostic readings are not represented as working physical-device integrations.
- Removed visible personal branding, personal GitHub issue/profile links and the Contact block. Corresponding-source downloads and repository joining instructions use the branded site. Required upstream license credits remain. Existing canonical signed update URLs, package/certificate identities and published source history remain intact; this is not an anonymity or history-erasure claim.
- Screenshot paths/captions/version/dimensions belong to the single root `catalog.json`, not a second screenshot catalog. `python scripts/site_screenshots.py --refresh` validates the original PNGs and refreshes only website metadata/unsigned landing HTML. The normal catalog build uses the same validation. Existing screenshots retain their captured version label after later APK updates until replaced.
- Publishing checks reject nonlocal/duplicate paths, missing or oversized PNGs, dimension mismatches, embedded text/EXIF chunks, unadvertised files and metadata drift. Every thumbnail was decoded and its original-resolution link tested in the browser. Both stores' preview buttons, two-image portrait/landscape layouts at all 12 widths, focus restoration and private-profile-link absence have regression coverage.
- A live rollout check caught an intermittent landscape-gallery overflow. Added critical image-containment sizing in JavaScript and a regression with gallery rules removed from a simulated cached stylesheet, alongside the existing mixed-version HTML test.

## Findings and changes

| Finding | Resolution |
| --- | --- |
| Installer controls occupy only one side of a large panel. | Balanced desktop copy/download columns, equal download groups, compact buttons and aligned captions. Stack the groups on phones. |
| App cards are tall and only three fit a wide desktop. | Compact icon/title headers, reduced gaps and four columns at 1200 CSS pixels and above; three/two/one at smaller widths. |
| Opening one card stretches its entire row. | Move setup and verification into one accessible modal, presented as a bottom sheet on phones. Card rectangles remain unchanged. |
| Small text and controls make mobile use unnecessarily difficult. | Readable body copy, responsive typography, at least 44px primary controls, visible keyboard focus and a skip link. |
| Privacy page links to an older store source archive. | Correct the fallback and resolve both pages' installer/source links from the same store.json metadata. |
| A malformed encoded URL fragment makes a loaded catalog appear unavailable. | Decode defensively, preserving the working catalog. |
| Catalog errors have no reliable inline retry; an empty search has no reset action. | Add actual reload-based retry, repository fallback and a show-all action. |
| Initial dialog implementation allows Tab to leave its control loop. | Add explicit forward/reverse Tab wrapping while retaining Escape, close controls and focus restoration. Repeat the audit after correction. |
| Live CDN rollout serves an earlier HTML page alongside newer JavaScript, stopping catalog initialization. | Create the interactive panel in JavaScript and tolerate missing optional newer controls. Add a mixed-version-markup regression before repeating local/live checks. |

## Verification

- Existing browser regression suite extended to 12 widths: 320, 360, 390, 599, 600, 768, 899, 900, 1199, 1200, 1440 and 1920 pixels.
- Every visible app: correct title, setup, APK link and verification hash in the dialog; no card movement/resizing; closing restores the originating button's focus.
- Search, alphabetical device filters, no-results reset, setup sections, repository-copy success/fallback and mixed-version CDN markup.
- All 12 catalog APK URLs, icon responses, installer sizes and current corresponding-source links.
- Light/dark themes, phone touch emulation, short viewport, 200% text resizing, reduced motion and JavaScript-disabled installer/source access.
- Nine axe scans using WCAG A/AA rule tags through WCAG 2.2; zero reported violations in the tested desktop, dialog, mobile, privacy and catalog-failure states. Automated scans do not establish complete WCAG conformance.
- Public privacy tests, catalog workflow tests, signature/hash/source verification and public identity checks.

Browser scripts:

```text
node scripts/test_site.cjs
node scripts/test_site_accessibility.cjs
```

Both accept CATALOG_URL for local or published-site checks. The main script uses the existing ignored Playwright installation (or PLAYWRIGHT_MODULE). The accessibility script additionally uses @axe-core/playwright 4.10.2 under .private/a11y/node_modules (or AXE_PLAYWRIGHT_MODULE). Test dependencies and browser-audit captures are not deployed; the reviewed app screenshots under public/screenshots are deployed.

## Review assessment

Internal design/functional assessment: **9/10 after fixes and repeat testing**. This is a maintainer assessment, not a Lighthouse score, security certification or accessibility certification. Browser QA used Chrome/Chromium and touch/device emulation; physical phones, car browsers and Safari were not separately tested. Keep those compatibility limits explicit.

Publication must deploy the same reviewed public directory to both hosts, retain the canonical signed repository URL, verify HTTPS and compare live asset/download hashes after deployment.
