# EZ Apps website audit

## Shared IP counter in v1.2.18

Checked duplicate visits on both catalog addresses, concurrent submissions,
translations, narrow layouts and an unreachable counter. The historical
badge counted page loads. Deduplication begins at migration.

## Russian watch setup links in v1.2.17

Checked both «Справка» links at 320 px in Chrome, including their accessible
names and setup destinations. No physical phone test.

## Watch installer icons and localized download text in v1.2.16

Checked both installation methods and their separate guide links.
Checked each language’s complete second instruction and download link against
the watch download button, including the Russian quotation marks.

Checked the local File Browser and GeminiMan icons against their Play listings,
including the download card and setup instructions. Reviewed English, Hebrew and
Russian layouts in desktop Chrome at phone and desktop widths. Physical browsers
were not tested.

## GeminiMan alternative in v1.2.15

Checked the alternative setup link, Play destination and expandable guide in
English, Hebrew and Russian. Used desktop Chrome with phone and desktop viewports.
The GeminiMan installation flow was not tested on physical devices.

## Highlighted watch setup links in v1.2.14

Checked the grouped links on the watch download card in light and dark Chrome,
including 320 px Russian and 360 px Hebrew layouts. Verified both tap targets
and guide navigation in browser emulation. Physical devices were not tested.

## File Browser watch setup in v1.2.13

Checked the Google Play destination and matching installer links, guide navigation,
and English, Russian and Hebrew layouts in desktop Chrome with narrow and wide
viewports. The user confirmed APK transfer and installation on a OnePlus Watch. Wireless networks,
permission dialogs on other watches and physical phone browsers were not tested.

## Phone icon in v1.2.12

Checked the blue frame and pale blue screen on the download card in desktop Chrome.
Catalog and download cards use the same SVG. Phone hardware was not tested.

## App Store download wording

The phone download keeps its platform and minimum Android version. The
English, Russian and Hebrew labels use the singular App Store name. The
separate watch download and setup instructions are available below.

## Browser tab theme switching

Checked both initial themes and live switches in both directions on the
catalog and privacy pages in Chrome. Sampled the E in each selected PNG.
The standard layout, accessibility and degraded network checks passed.
Browser-specific theme overrides and physical devices were untested.

## Website v1.2.4 and EZ Apps Store 0.24.6

Captured the home preview and listing on Android 10 with the new app grid.
Verified the Apps Store header in English, Hebrew and Russian.

The site header, footer, favicon and phone store listing use the same
rounded-square artwork. The four white tiles distinguish the phone store
from the watch store's chevron.

## EZ Wear Store 0.1.9

Updated the watch icon and both watch store screenshots from the signed
release on a round 466 × 466 Wear OS emulator. Checked that the watch app
uses the same artwork in its launcher and its own store listing. The
phone and watch editions share one package in the signed repository,
which has one package icon. The site can show a different icon for each
edition. No physical watch was used for this release.

Verified the watch icon, screenshot decoding and localized captions in
Chrome for English, Hebrew and Russian. All 54 localized dialogs, the
12-width layout suite, accessibility, offline fallback, installer and
counter checks passed. Physical browser devices were not tested.

## Website v1.2.3

Captured the ten-app catalog and Store settings on EZ Wear Store 0.1.8.
Replaced the previous example that opened another app's update page.
The homepage uses the current catalog image within the existing watch frame.

Captured EZ Watch Monitor 0.5.7 on a separate Wear OS emulator using the
published APK. The overview and the three battery graphs show accelerated
emulator readings. The captions distinguish total history, screen-on samples
and idle samples. No battery endurance claim follows from these readings.
The graph's point selection sometimes landed earlier than the tap in this
short simulated history. The website update leaves app behavior unchanged.

Reviewed captions and image loading in English, Hebrew and Russian. Checks
include the Chrome layout and accessibility suites, original PNG dimensions
and the signed catalog. The images show the English app interfaces. Physical
watches and real power consumption were outside this review.

## Website v1.2.2

Reviewed all 18 listings against the app guides, settings, watch face
layouts and available release screenshots. Updated 14 listings in English,
Hebrew and Russian. Watch Faces 2, 3, 4 and 7 already covered their controls,
appearance and always-on behavior.

The review covered the capture shortcuts and private gallery, QF audio source
limits, four writing options, caller lookup filters, market data and refresh
choices, fixed locations and timed routes, battery history on both devices,
the DevSwitch Tile and timer, both stores and watch face settings. Feature
checks in the catalog tests cover translated descriptions and setup steps.

Validation covers localized dialog text, narrow layouts, zoom, keyboard and
touch interaction, accessibility and the signed download catalog. This was
a content review with Chrome viewport tests. It did not retest Android
hardware, third-party services or vendor-specific behavior.

## Website v1.2.1

Shortened the listings for EZ ScreenShot, EZ Volume Slider and Watch Faces
3, 5, 6 and 7 in English, Hebrew and Russian. Retained their setup guides.
Updated DevSwitch Wear separately to cover adding the Tile, reading the two
independent controls and setting the optional Keep awake timer.

Captured the Tile editor and two operating states on the Wear OS 6 emulator
with DevSwitch Wear 0.1.2. Confirmed the Tile opened that version before
capturing it. Switched the temporary session off and restored the emulator's
battery setting. The screenshots show the English watch UI and have localized
captions and alternative text. Their controls may vary by watch.

Review scope includes catalog and signature checks, four-image galleries,
all localized listings and the Chrome layout and accessibility suites.
The watch review did not cover physical hardware or connection endurance.

## Website v1.2.0

Reviewed the product pages against Google Play examples for phone apps and
watch faces. Each listing leads with a short summary, download information
and screenshots. Installation guides retain permissions, compatibility,
upgrade warnings and commands needed for setup. The privacy and licenses
page provides the corresponding source downloads.

Checked all 18 listings in English, Hebrew and Russian, including the order
of the content, required and optional setup steps, and the Hebrew layout.
Chrome tests covered responsive widths, zoomed dialogs, keyboard and touch
controls, accessibility, counter behavior and network failures. Verified the
signed catalog and checked that the APKs and source archives were unchanged.
Browser checks used simulated viewports. Physical phones and watches, other
browser engines and on-device installation were outside this review.

## Website v1.1.4

Restored the illustration's sizing container for the phone and watch borders
and shadows. The responsive suite checks the container and caption removal.
The comparison baseline is v1.1.2 with both captions hidden in Chrome.
Physical devices were outside the browser review.

## 2026-12-29 — Website v1.1.3

Removed the two device captions from the homepage artwork. The responsive
browser check now verifies that both store images appear without overlay
text. Device filters retain their translations. Testing used desktop Chrome
and simulated mobile viewports. Physical devices were outside this check.

## 2026-12-29 — Website v1.1.2

The homepage uses a blue variation of the phone store illustration. The
gallery retains the original release screenshot. Reviewed English desktop
in light mode and Hebrew mobile in dark mode with Chrome. The site audit
verified both header images and the initial download budget. Physical
devices were outside this check.

## 2026-12-29 — Website v1.1.1 store artwork

The homepage now shows the phone and watch stores together using the original
Discover and Catalog screenshots. The device labels follow the site language.
The screenshots retain their original English text. The gallery and header
share the same files. The audit requires both images to decode and checks that
no other gallery images load initially. The 750,000-byte limit still applies.

Chrome checks covered the catalog at 12 widths, eight widths per language,
light and dark layouts and 36 zoomed dialogs. The artwork was also checked
at 320, 390, 600 and 1440 px. All 41 Python tests and the signed repository
verifier passed. The checks used desktop browsers with simulated viewports,
without physical phones or watches. No app or download changed.

## 2026-12-29 — Website v1.1.0 visit counter

The English, Hebrew and Russian catalog footer shows a shared page-load
total for the two production addresses. One low-priority Hits image loads
when the page becomes visible after load. It has a fixed URL and sends no
referrer. Reloads and automated visits can increase this public count.
Blocked requests and visits without JavaScript may go uncounted. No
additional storage, scripts from other sites or app changes are involved.
All three privacy pages describe the external image.

Chrome passed the main site, language, accessibility and audit suites.
The privacy skip-link test now waits for fragment navigation to complete.
The new counter test simulates both production addresses with a stub badge
and checks 320, 390 and 1440 px layouts, translated labels, reloads,
local preview exclusion, request headers and blocked images. Chrome also
decoded a real badge on a separate test URL. All 41 Python tests and the
signed public repository verifier passed. Physical devices and long-term
third-party service availability were outside this review.

## 2026-12-29 — Website v1.0.0 and multilingual catalog

All 18 entries have revised English summaries and descriptions. The site also
offers Hebrew and Russian summaries, feature sections, installation notes,
permission explanations and captions for all 26 screenshots. English is the
default. Use `?lang=en`, `?lang=he` or `?lang=ru` to override the language saved
in this browser for this origin. The language selector updates the current URL
and retains the search, filter and fragment. It needs no cookies or IP lookup.

The website version under EZ Apps is independent of both installers. The phone
version label omits the build suffix. APK filenames, version names and codes,
signatures, source archives and installer metadata remain unchanged. The
signed repository was regenerated to carry the revised English product copy.

### Findings and verification

- The earlier header occupied three rows on small phones. Shorter navigation
  labels and a full-width language selector keep it to two rows at 390 px.
- Hebrew uses right-to-left layout with left-to-right commands, fingerprints,
  version numbers and package identifiers. Product names remain searchable.
- The catalog test suite passed all 41 tests. The public verifier confirmed
  package identities, all 18 APKs, the repository signature and index hashes.
- Chrome passed the main, accessibility and audit browser suites, including
  36 zoomed dialogs, 12 invalid metadata cases and four network failure cases.
- Chrome, Firefox and WebKit each passed `scripts/test_site_languages.cjs`
  with 54 localized dialogs, eight widths per language from 320 to 1440 px,
  nine automated accessibility scans, saved and blocked storage, language
  links, navigation, privacy and the repository landing page.

These are desktop browser and emulated viewport checks. Physical device,
screen reader and independent native-language reviews remain outside this run.
The site requires JavaScript for interactive translations. With scripting
disabled, the original English installer and source links remain available.

## 2026-12-29: content, resilience and browser follow-up

Scope: all 18 catalog entries (16 collection cards and two dedicated store
previews), website navigation, descriptions, setup, privacy/licenses, downloads
and corresponding source links. This is a website audit, not a new APK release
or a certification of app behavior on every Android device.

### Findings and fixes

| Finding | Fix and regression coverage |
| --- | --- |
| Several screenshot captions still read like internal test logs. | Reviewed all 26 captions and shortened 21, preserving clear sample-data disclosures. Clarified the QF head-unit and Israeli-caller summaries. Existing sectioned product descriptions remain intact. |
| Privacy/licenses omitted EZ ScreenShot. | Added its local-storage behavior, Android-sandbox limitation, upstream credit and matching GPL source download. Added a direct DevSwitch Wear source link and a keyboard skip link. |
| Searching Shizuku missed System Monitor because setup was excluded. | Search now includes setup text; the browser test checks both matching apps. |
| Stalled catalog requests could leave loading unresolved. | A 12-second abort reaches the accessible error/retry state. Installer/source metadata requests are bounded too; static download links survive failure. A deliberately stalled request and successful retry are tested. |
| Malformed catalog values could create unusable or unexpected download links. | Validate required fields, local APK/icon/screenshot paths, source filenames, sizes, hashes and setup metadata before rendering. Twelve malformed-data cases and end-to-end invalid JSON/download/empty-catalog cases are tested. This is defensive input validation, not an independent security assessment. |
| Future releases could leave no-JavaScript installer/source links stale. | The catalog build now synchronizes marked HTML links from generated metadata. Publication rejects drift or missing files. Python tests cover update idempotence, both attribute orders, invalid paths, missing files and static-link availability. |
| Copy consistency was not checked across every output. | Verification now compares root, website and signed-index descriptions/setup, plus individual app summaries. The stores retain their intentional shared-package summary. |

### Repeated verification

- Main Chrome regression: all 18 app entries, screenshots/original links,
  filters/search, dialog content and focus restoration, download responses,
  installer sizes, privacy/source links, dark mode and 12 viewport widths from
  320 to 1920 CSS pixels.
- Additional audit passed on installed Chrome and Edge, plus Playwright Firefox
  and WebKit. Each engine exercised all 18 dialogs at 200% text in both 320x480
  portrait and 568x320 landscape, including expanded technical details: 144
  combined tight-layout checks, with a usable scroll area and reachable footer.
- Each engine passed 12 malformed-metadata checks and four degraded catalog
  scenarios: invalid JSON, invalid download, empty catalog and stalled request.
  Recovery/retry works and no uncaught browser errors were observed.
- Nine axe scans with WCAG A/AA rule tags through WCAG 2.2 passed for tested
  desktop, dialog, mobile, dark, privacy and failure states. Keyboard, 44px
  primary controls, reduced motion, 200% text and no-JavaScript links passed.
- Initial local page resource transfer stayed below the 750,000-byte regression
  budget in each engine. No screenshot gallery loaded before opening Details,
  no third-party resource request was observed during initial browsing, and the
  test browser received no cookies. These are controlled local observations,
  not a real-world performance benchmark or a claim about hosting access logs.
- 34 Python tests passed across privacy, catalog workflow, access requirements,
  product copy, screenshots and static content. The signed repository, all 18
  APK identities/hashes, source archives, privacy checks and trust pin passed
  verification. Existing APK bytes, versions, signing keys and permissions are
  unchanged.
- Visually inspected the desktop catalog and mobile product dialog. Browser
  captures and machine-readable test results remain ignored under `.private/`.

### Assessment

Expanded-scope baseline: **8.3/10**. After fixes and repeat testing:
**9.2/10**, an internal maintainer assessment using this weighted rubric:

| Area | Weight | Final grade |
| --- | ---: | ---: |
| Content clarity and accuracy | 25% | 9.2 |
| Layout and navigation | 25% | 9.2 |
| Functional behavior | 20% | 9.4 |
| Accessibility checks | 20% | 9.2 |
| Resilience and publication consistency | 10% | 9.0 |

The weighted result is 9.22, rounded to 9.2. This is not a Lighthouse score,
penetration test or accessibility/legal certification. Remaining polish includes
an approved EZ ScreenShot product preview. Physical phones, actual iOS Safari,
screen-reader sessions and long-term slow-network/hosting behavior were not
separately certified; automated WebKit is not a substitute for an iPhone test.

Browser commands (use `CATALOG_URL` for live-site repetition):

```text
node scripts/test_site.cjs
node scripts/test_site_accessibility.cjs
node scripts/test_site_audit.cjs
```

The additional audit accepts `BROWSER_CHANNEL=msedge`, or
`BROWSER_ENGINE=firefox` / `BROWSER_ENGINE=webkit`, with matching local
Playwright browser builds. Initial missing test-browser binaries were installed
locally and those checks were rerun successfully. Test binaries are not site
dependencies or public downloads.

Publication requires both Pages deployments to succeed, followed by live
catalog, HTML/JS/CSS, signed-index and delivery-asset hash checks. Record the
deployment outcome separately after these checks finish.

## Historical review: 2026-12-24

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
