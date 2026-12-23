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
