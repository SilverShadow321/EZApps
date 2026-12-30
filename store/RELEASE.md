# EZ App Store 0.24.11

The default accent is sapphire blue. Existing custom colors are preserved.
The new-app badge counts the same phone apps as the catalog. About links to
the current site, source code and license, with the original author credits.

Discover now shows phone apps and recent updates without a category grid.
The phone edition removes watch setup, watch badges, installation controls for
watches and watch settings. Install the separate EZ Wear Store APK on Wear OS
with ADB. The phone update preserves the existing package and signing identity.

# EZ App Store 0.24.10

The phone app and website now show **App Store** beside the EZ icon.
Android labels the installer and launcher **EZ App Store**. The package ID,
signing identity and update path stay the same. The phone catalog and search show only apps with a phone build. EZ Wear Store 0.1.13 lists watch apps and faces.

## EZ Apps Store 0.24.8

The Android home screen reads **Apps Store** beside the EZ mark. The
launcher, installation dialogs and catalog retain **EZ Apps Store**.
The phone package includes the existing signed EZ Wear Store 0.1.12 APK.

For this phone-only update, run `python scripts/build_store.py --reuse-published-wear`
from the catalog checkout with the previous signed installer and matching
source archive present. This keeps the watch catalog snapshot and watch
installer tied to the existing watch version code. Check the bundled APK
against the standalone download before publication.

## EZ Apps Store 0.24.6 / EZ Wear Store 0.1.11

The phone store uses the outlined EZ mark with four white tiles on cyan.
Android supplies the launcher mask. The legacy launcher and About page use
the rounded square, and themed launchers use the EZ silhouette. The watch
companion includes the refreshed signed catalog snapshot.

## EZ Wear Store 0.1.10 / EZ Apps Store 0.24.5

Added a sky-blue rim for dark watch launchers and shortened the middle
bar of the E. Checked the installed icon in the Wear OS emulator and
matched the watch APK hash against the phone bundle. This artwork update
used a focused review. The full navigation suite last ran on 0.1.9.

## EZ Wear Store 0.1.9 / EZ Apps Store 0.24.4

EZ Wear Store now uses a round navy and cyan EZ icon in the watch launcher,
its own app listing and the website. The phone store keeps its original
artwork and includes the same signed watch APK for first-time setup.
Both editions retain their package ID and signing certificate.

Checked the launcher and installed app card on a round Wear OS emulator.
All 33 watch and 264 phone unit tests passed. Watch checks covered all ten
listings, offline access, install confirmation and recovery, an actual
update, permission handling and phone-link cleanup. The physical watch
launcher and OEM-specific icon masks were not tested.

The Android 10 fresh install and Android 12 upgrade each retained the
single signed catalog after a cold restart. Both passed all 15 navigation
cases (179 and 178 actions). The compact 1280 × 400 layout passed six
additional cases with 21 actions.

## Earlier release 0.24.3-ez8 / 0.1.5

Fixes the generic EZ icon shown for newly enrolled apps such as Watch Face 3. Icons now follow authenticated live catalog metadata, with bounded downloads, content-hash caching, dimension limits, off-main-thread decoding and offline bundled fallback. The phone edition includes the updated signed watch companion.

### Verification of 0.24.3-ez8 / 0.1.5

The exact signed APKs passed 264 phone JVM tests, 30 watch tests (including seven
icon integrity/cache regressions), 14 HTTP tests with one existing upstream skip,
and required lint. Android 10 and Android 12 each passed all 15 navigation cases
(179 and 200 actual actions). Six 1280 x 400 compact-screen cases passed with
21 actions. Fresh-install/cold-restart repository checks, real download/install
and installer attribution, watch offline recovery, process-death cancellation,
version-labelled update, denied permission and Start/Pause cleanup all passed.
The public tooling suite contains 29 passing tests. Native watch UI inspection
confirmed Face 3 uses its watch image rather than the generic EZ fallback.

Only emulators were changed; physical phone/watch installation and vendor-specific
Bluetooth/installer behavior remain separate device checks. Package IDs, release
signers and the repository trust pin are unchanged. Complete matching GPL source
is supplied; the standalone watch APK is identical to the signed phone companion.

Phone APK SHA-256:
`190971964c456a51fb721eb44e89298def129b324c1c5bcb8ab09821faf481e9`

Watch APK SHA-256:
`9d9f80ca2aa3286adb4fc871b303dac910fab53bd54dbc796efd2c472e9c15be`

Complete corresponding source SHA-256:
`75cc6457467b9ac8cc887724381b209ca20a6ee1c6363f0db05967e9d70c1ebf`

## Historical 0.24.3-ez6 / 0.1.3 audit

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
