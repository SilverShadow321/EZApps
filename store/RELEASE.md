# EZ Apps Store 0.24.3-ez6 / EZ Wear Store 0.1.3

Released after repeat software/emulator audits, both graded 9/10.

## Phone and car

- Fixed crashes in Show all, Other Utilities/All and other app-list routes.
- Fixed atomic watch-profile persistence, failed-save reporting and a concurrent
  metadata-update race; existing settings and pairing identities are retained.
- Compact landscape navigation keeps More accessible above the system bar.
- Password-visibility icons now have accessible action labels.
- Requires Android 10+, unchanged from edition 5.

## Watch

- Start requests missing Nearby devices permission instead of crashing.
- Service-start rejection is reported, and an unconfigured watch does not start
  an unused phone listener after an update.
- Cancel tolerates an operation that has already finished.

## Verification

The exact signed delivery APKs passed 264 phone JVM tests, sixteen watch tests,
fourteen HTTP tests (one existing upstream skip), required lint and twenty public
publication/privacy/branding tests. Android 10 landscape and Android 12 portrait
each passed fifteen navigation cases (177 and 199 actual actions); six compact
landscape cases also passed. Download/install, installer attribution, cold restart,
upgrade persistence, watch offline cache and permission-denial/recovery checks
passed on emulators.

No physical device was modified. Real OnePlus/car firmware, camera scanning,
Bluetooth setup/transfer and vendor installer behavior remain device checks.
A 9/10 software grade is not independent certification or a no-bugs guarantee.

Package IDs, signing identities, the single default repository and its certificate
pin are unchanged. The embedded watch APK and standalone download are identical.
Matching complete GPL source accompanies the phone and watch editions.

Phone APK SHA-256:
`5598fe652b710348fb7c9acafde37d9996ff5b2702251a4599ada6856bd3621d`

Watch APK SHA-256:
`20b50218599993d3dfeb0c5d1c80f9c513d5352df267aa51c0086d2151507ad6`

Complete corresponding source SHA-256:
`3b1383b80a6b7b6a0f9557a18874d7e63a6be21b6156e4a310765b039755eed4`

Installer identities are recorded in `public/installers/store.json`. Signing keys,
runtime logs, emulator data and private test receipts remain under ignored
`.private/`. Upstream licenses and copyright notices are retained.
