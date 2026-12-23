# EZ Wear Store 0.1.0 release review

Reviewed 2026-12-23 with EZ Apps Store 0.24.3-ez2. This is a self-review, not an
independent certification. Grades are engineering judgments, not guarantees.

## Review rounds

| Round | Grade | Outcome |
| --- | --- | --- |
| Initial code/flow review | 7.5/10 | Not ready: cancellation/session race, potentially blocking socket cancellation, bundle downgrade risk, recovery/cache timestamp and size-label issues. |
| Repeat review and final-APK emulator checks | 9/10 | No known critical/high-severity defects remaining in reviewed paths. Publication candidate, with physical-device limitations below. |

Fixed issues include cancellation-aware session copying, serialized commit/cancel,
off-main-thread network disconnection, bounded APK size/download duration, Android
foreground-service timeout cleanup, correct cached-catalog timestamps, persistent
confirmation recovery, package-change status refresh, preventing the phone bundle
from downgrading a newer watch store, small-APK KB labels and compact watch layout.

The build rejects source changes during compilation, checks compiled watch sources
against the public overlay and exports matching GPL source. Delivery gates require
final APK/source hashes to match the emulator receipts, not a prototype's receipt.
New test runs remove old receipts before starting.

## Completed checks

- 13 watch catalog unit tests: signed catalog, published watch-only app set,
  changed/missing signature data, bounded reads/cache, repository paths, OS/CPU
  compatibility, file hashing and readable APK sizes. Zero failures/errors.
- HTTP regression suite: 14 passed, one upstream test skipped, zero failures/errors.
- Six shared publication-guard tests and four privacy tests passed.
- Final release on a round Wear OS emulator: live four-app catalog; face guidance;
  scroll/navigation; offline Refresh keeps saved apps; cold restart; revoked install
  permission gives an action; pending confirmation survives background process
  reclamation; cancellation does not install the app; retry downloads and installs
  the real EZ Watch Monitor APK through Android's confirmation UI. Package Manager
  attributes the installation to EZ Wear Store. No observed runtime crash.
- Phone release updated in place: exactly one pinned/enabled EZ Apps repository,
  all ten current packages, and retained configuration after cold restart. Initial
  edition fresh-install coverage is retained; the edition-2 run was an upgrade.
- Separate watch APK equals the companion bundled in the phone APK. Original
  package/signing identities and repository pin are preserved. Complete shared GPL
  source passes archive/privacy checks. Public verification checks all advertised
  APKs, sizes, identities, signed metadata and source links.

The website and both stores use the same reviewed catalog publication. Watch apps
are discovered by their watch feature rather than an APK-embedded allowlist.
Ordinary app additions/updates do not require rebuilding either store. The publisher
rejects duplicate enrollment, path-like APK filenames, unknown platforms, package/
signing identity changes, version rollback, changed bytes at an existing version,
duplicate actual packages and watch APKs above the client's 100 MiB limit.

## Limits before a physical-device production sign-off

OnePlus-specific unknown-app permission UI, the phone-to-watch bootstrap/Bluetooth
transport, vendor power management and installation on a PIN-locked physical watch
have not been validated for this release. Emulator success is not proof of those
behaviors. One-time setup may require the documented phone/ADB permission grant.
The store does not bypass system installation approval or grant individual apps'
privileged permissions. Watch faces still need selection in the system picker.

The 9/10 grade covers reviewed implementation and emulator evidence. A full
physical-device production sign-off remains pending; it is not implied by this
grade. New store editions are downloaded from the website/phone bundle, while
catalog-app updates are available from the stores.

## Phone edition 0.24.3-ez3 — branding and self-update review

Reviewed 2026-12-23. The previous paragraph describes edition 2; edition 3
adds the phone store itself to the same signed catalog.

| Round | Grade | Outcome |
| --- | --- | --- |
| Initial branding/catalog review | 7/10 | Launcher/themed and several in-app icons and labels still belonged to Myzel; the store was not enrolled for self-updates. A first replacement also exposed opaque-badge tinting in small navigation/favourite icons. |
| Repeat code review and final-APK checks | 9/10 | Separate full-colour badges and tintable letter-only symbols; adaptive, round, monochrome, notification and fallback icon paths checked. No known critical/high defect in the changed paths. |

- Four branding regressions, six publication rules and four privacy tests pass.
  The HTTP suite and 13 watch catalog tests pass (one existing HTTP test skipped).
- Final signed APK updates edition 2 in place on the emulator, retains exactly
  the intended pinned repository after cold restart and loads all ten pre-release
  catalog packages without a runtime crash. Header, About, navigation and Android
  app-info artwork were inspected; phone and head-unit-sized layouts were checked.
- The generated signed catalog now has eleven apps, including EZ Apps Store.
  Installer/catalog APK bytes, source hash, version, package and signer agree.
  All ten existing catalog APKs remain unchanged. The repository pin is unchanged.
- The watch companion remains byte-identical to released 0.1.0. Watch selection
  checks the watch feature, preventing the phone self-update entry being offered
  to the watch. Phone and watch release version codes are independent.
- Publication rejects rollback and different APK bytes under an existing phone
  or watch version code. Both public overlays are exported with corresponding
  compiled source, checked for accidental private files and included in build guards.
- Public-file verification and browser checks pass with eleven apps, APK/source
  links, filters/search, four viewport widths and light/dark appearance.

Post-deployment smoke test also passed: restored emulator edition 2 (code 1049),
refreshed its live signed catalog, found EZ Apps Store with an Update action,
and downloaded/installed edition 3 (code 1050) from inside the store. Android
reports `installerPackageName=com.silvershadow.ezappsstore`. The installed APK
bytes match the published release; one pinned repository, all eleven packages
and a favourite saved before updating survive the update and cold restart.
Android did not require a confirmation dialog for this self-update, so that
particular permission/prompt branch was not exercised in this run.

Nova-specific cache behaviour and physical-phone UI were not tested. No physical
watch change is needed for this phone-only release. Upstream Myzel/F-Droid
attribution remains.

## Phone edition 0.24.3-ez4 and watch 0.1.1 review

Reviewed 2026-12-23. Scope: alphabetical browsing, watch-store self-discovery,
shared phone/watch package publication and the full-width installation block.

| Round | Grade | Outcome |
| --- | --- | --- |
| Initial review | 7/10 | The watch excluded itself, publication assumed one APK per package, existing phone sort preferences overrode alphabetical defaults, and cached discovery cards retained their old order. |
| Repeat review and final-APK emulator checks | 9/10 | Device selection precedes version comparison; only the reviewed same-signer store pair may share a package; every variant is matched by its own hash. Alphabetical ordering covers the phone lists, cached discovery cards, watch list and website. No known critical/high defect in the changed paths. |

- Fifteen watch catalog tests, eight publication-rule tests, five branding/sort
  regressions and four privacy tests pass. Mixed phone code 1051/watch code 50
  selection and alphabetical order have explicit regression coverage.
- The final phone APK updates in place, migrates only the two sort preferences
  once, retains the single pinned repository and loads all eleven unique packages
  after a cold restart. Other preferences are not cleared; later user-selected
  sorting remains respected.
- The final watch APK passes live catalog refresh, round-screen navigation,
  offline cache retention, permission denial, pending-install process reclamation,
  cancellation, retry and actual system-confirmed installation. Android attributes
  the install to the store. No observed runtime crash or leaked download service
  or temporary wake lock. These prepublication tests used the then-live four-app
  watch catalog; publication adds the store itself as the fifth watch entry.
- A separate fdroidserver integration probe retains both signed APK variants
  under the existing package. The generator checks each advertised variant, and
  the website keeps separate phone/watch download records. Package names,
  signing identities, repository pin and the ten other APKs are unchanged.
- The watch self-entry uses its watch-specific name and EZ artwork. Existing
  0.1.0 hides itself and needs one initial update through phone setup or the
  direct watch installer. Version 0.1.1 enables subsequent on-watch self-updates.
- The QR installation panel is removed; buttons and descriptions use the full
  block width. The complete corresponding GPL source remains available. Previous
  source archives are retained.

The 9/10 grade is for code review and emulator evidence, not a physical-device
production certification. No physical watch was changed for this release.

Post-publication verification passed against GitHub Pages: twelve website APK
records, all download/source links and sizes, alphabetical filtering/search,
four viewport widths, full-width buttons, no installation QR panel, light/dark
contrast and no browser errors. The phone refreshed the new signed catalog and
its Watch category showed all five entries alphabetically, with EZ Wear Store
named correctly. Installed-byte/cold-restart verification still passes.

A separate emulator self-update test used a private code-49 predecessor built
with the new self-discovery code (not the old public 0.1.0). It downloaded the
published code-50 watch APK, completed Android's Update confirmation, reopened
with five catalog entries and displayed "Installed · up to date". Installed APK
bytes equal the public watch SHA-256 and Package Manager attributes installation
to the store itself. No leaked download service or runtime crash was observed in
the clean repeat. Test tooling required waking the emulator; an earlier parallel
UI-automation collision and snapshot/ADB interruption were isolated to the test
environment. They were not app crashes. This test validates the future on-watch
update path; it does not remove the documented one-time 0.1.0 bootstrap requirement.

Final website review also corrected the privacy page's corresponding-source link
and added browser cache versioning for the changed alphabetical website script.
Previous installer APKs and the installation QR image were replaced/removed;
their Git history remains recoverable and all previous GPL source archives remain.
