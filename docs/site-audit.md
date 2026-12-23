# EZ Apps website audit

Reviewed on 2026-12-23. Scope: the shared public website served on ezapp.store and GitHub Pages. No APKs, app identities, signing keys, catalog entries or signed repository files were changed.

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

Both accept CATALOG_URL for local or published-site checks. The main script uses the existing ignored Playwright installation (or PLAYWRIGHT_MODULE). The accessibility script additionally uses @axe-core/playwright 4.10.2 under .private/a11y/node_modules (or AXE_PLAYWRIGHT_MODULE). Test dependencies and screenshots are not deployed.

## Review assessment

Internal design/functional assessment: **9/10 after fixes and repeat testing**. This is a maintainer assessment, not a Lighthouse score, security certification or accessibility certification. Browser QA used Chrome/Chromium and touch/device emulation; physical phones, car browsers and Safari were not separately tested. Keep those compatibility limits explicit.

Publication must deploy the same reviewed public directory to both hosts, retain the canonical signed repository URL, verify HTTPS and compare live asset/download hashes after deployment.
