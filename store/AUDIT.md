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
