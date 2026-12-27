# EZ Apps Store — Myzel edition

This is a modified Myzel 0.24.3, published by Silver Shadow. It starts with only
the public EZ Apps repository, pinned to the existing repository certificate.
It does not add the upstream default, extra or vendor-ROM repositories. Users
can still add repositories themselves in Settings.

Myzel is made by needanapp.de and based on F-Droid. Myzel and this modification
are licensed under GPL-3.0-or-later; the F-Droid libraries retain their Apache-2.0
license. All upstream copyright and license notices are retained in the source.
The EZ apps offered by the repository retain their individual licenses.

Phone package: `com.silvershadow.ezappsstore`, version `0.24.3-ez11`. It installs beside
regular Myzel. Phone/head unit requires Android 10+. The bundled watch app is now
**EZ Wear Store 0.1.8**, requiring Wear OS 3+ (watch faces require Wear OS 5+).
It keeps the companion's package and signing identity, so existing installations
can update without uninstalling or losing their phone pairing.

EZ Wear Store browses the pinned signed EZ Apps catalog directly from the watch,
filters it to watch apps and offers downloads, system-confirmed installs, installed
version checks and updates. App cards show the actual installed version and, when
an update exists, its target version. Compact details group versions directly above
the install/update action; download progress does not repeat the selected app name.
It shows EZ Watch Face 1, EZ Watch Face 2,
DevSwitch Wear, EZ Watch Monitor and EZ Wear Store itself. Future published watch apps appear after
refresh without hard-coding a new list into the APK. Installing a face never
changes the selected watch face. Individual app permissions still need their
documented setup; the store cannot grant DevSwitch's secure-settings permission.

All three destinations share the root `catalog.json` maintainer workflow: one
local reviewed app record/release generates the website catalog and the signed
repository used by both stores. Runtime clients read GitHub Pages, not this PC.
Publishing another app or APK does not require rebuilding either store. The watch
checks the live catalog on startup and offers manual Refresh, retaining verified
cached data offline. See the root README for enrollment and publication steps.

## First watch installation

Install the phone edition and use its Watch page once, or sideload the watch APK
with Android's normal ADB installation tools. The phone setup installs EZ Wear Store
and grants installation access. Some watches do not expose an on-watch
"Allow unknown apps" settings page; in that case the one-time ADB app-op is:

```
adb shell appops set com.silvershadow.ezappsstore REQUEST_INSTALL_PACKAGES allow
```

After setup, open EZ Wear Store on the watch, refresh, select an app and tap Install
or Update. Normal downloads do not require a PC or wireless debugging. Android may
ask for confirmation. Phone-to-watch Bluetooth installation remains available
under Settings -> Phone link. OnePlus-specific permission and installation behavior
still needs physical-device testing; emulator results are not a OnePlus guarantee.

## Integrity and recovery

App icons are discovered from the verified signed catalog, not a compiled watch-app list. Visible cards load bounded PNGs from the pinned repository, verify the signed size and SHA-256, and cache them by content hash. Decoding and downloads run off the UI thread, with dimension limits and downsampling. New apps and changed icons therefore do not require a new store APK. Bundled icons remain available offline as a fallback; no background icon polling is added.

The store uses F-Droid's existing `EntryVerifier`, pinned to the established EZ
repository certificate, then checks index and APK sizes/hashes and APK identity.
It rejects older catalogs, incompatible APKs and downgrades. Offline refresh retains
the last verified catalog and its actual last-check time. A signed bundled catalog
is available on first launch, even offline. User-started downloads use a temporary
foreground service; confirmation and installation results survive process recreation.
No user data, installed-app inventory or analytics are uploaded by the store.

The release includes the signed watch companion, so no additional repository is
needed for watch setup. The companion uses the same package and signing identity
as the phone edition. This edition uses its own Bluetooth service identifier to
avoid selecting the regular Myzel companion when both are installed.
Metadata HEAD requests negotiate uncompressed responses to avoid Ktor 3.5's
bodyless-gzip bug (KTOR-9934) on GitHub Pages. Normal GET downloads keep compression.
EZ Apps Store is listed in its own signed catalog, so new EZ editions can update
from inside the store, with Android confirmation when required. Its package and
signing identity remain separate from upstream Myzel. Settings are preserved by
installing updates over the existing app, without uninstalling.

## Build

Install Python 3.11+, Git, JDK 21 and Android SDK 37, and set `JAVA_HOME` and
`ANDROID_HOME`. From the EZApps checkout run:

```
python scripts/build_store.py
```

The script checks out the pinned upstream and design commits, applies
`store/myzel-ez.patch` and the reviewed `store/design-ez.patch`, copies the public `store/wear` and `store/phone` source overlays and generates
the pinned catalog assets. It builds the release phone APK and watch APK after the
HTTP request tests and watch catalog unit tests. `--check-wear` runs the watch tests
and lint plus the release build without staging a delivery.
The initial build creates a separate
local release key in `.private/store-signing/`; retain this folder privately for
future compatible updates. No key or password is part of the source archive.

The source download contains the complete pinned upstream sources, design
submodule, modifications and this build tooling. Inside the archive, `upstream/`
is already patched; build it with JDK 21/Android SDK 37 using
`./gradlew :app:assembleBasicDefaultRelease -Pneedanapp.signingDir=/your/signing/folder`.
That folder follows the signing format described in `upstream/app/myzel.gradle`.
For local development you can build an unsigned release without that property,
or supply your own signing files. Git LFS screenshot reference pointers are
retained as upstream published them; they are not used in the release build.

The public website provides the APK, corresponding source, license and hashes.
Both stores are enrolled as device-specific versions of their existing shared
package, with the same signing identity. The watch always selects the watch-feature
APK, never the higher-code phone version. Version 0.1.0 hid its own catalog entry:
update it once from the phone store or watch download to enable on-watch self-updates.
Android 10/11 use a generated accent palette instead of Android 12 system colours.
Legacy Bluetooth permissions are declared only through API 30; modern Bluetooth
permission prompts are used only on API 31+. The watch minimum stays API 30.

An emulator-only predecessor can be built with -Pez.wear.testVersionCode=49; it is
not a delivery and is rejected by release identity/version verification.
The shared corresponding-source archive includes both editions, the complete
watch overlay, bundled signed catalog and test fixtures. The watch APK is also
published separately as `EZWearStore-0.1.8.apk`. Existing GPL source archives are
retained when delivery APKs are replaced.

## Navigation regression gates

List presenters run in Molecule without an Android UI tree, so they must not read Android UI CompositionLocal values. Regression tests compose all seven list types, loading/empty/filter states and late repository metadata. The phone JVM suite runs in the same serialized build invocation. Short-screen navigation reserves the bottom system bar so the last rail action remains reachable. `scripts/test_store_navigation.py` exercises actual release buttons on emulators and saves private per-APK coverage receipts; destructive confirmations and physical Bluetooth pairing require separate bounded checks.

### Watch layout audit

The compact layout retains scaffold round-screen insets and the existing
font sizes. Headings no longer add a second layer of list-header padding; app
cards have a 56dp minimum and action buttons retain a 48dp minimum. Content grows
when text wraps or the system font scale increases. Explicit proportional line
heights avoid oversized inherited typography around small text.

Installed/available versions and installation actions remain above app summaries.
Face-picker instructions remain visible. Full descriptions are expandable under
Details; Settings keeps permission controls and Phone link up front, with legal,
source and one-time setup notes under About & help. No catalog, installation,
permission or icon-verification behavior changes.

`scripts/audit_wear_spacing.py` measures native UI geometry and swipe counts on an
existing emulator, captures the home/detail/settings/help screens and exercises
expand/collapse and Back navigation. It never installs an APK or touches a physical
watch. Use `--compact` for the new disclosure controls. `--large-text` temporarily
tests font scale 1.3; `--small-watch` temporarily tests a 192dp round viewport.
Both settings and the screen timeout are restored in `finally`. Evidence stays
under ignored `.private/wear-spacing/`. A `build_store.py --check-wear` build is
for local review only: it stages no delivery and does not publish a new release.

### Update approval flow (Wear 0.1.7)

A tap on Update requests Android's supported no-additional-approval path for
existing apps on API 31+. Android still checks installer/update ownership,
permission and the updated app's target API. First installs always request Android
approval, and an ineligible update falls back to the system installer directly.
The store does not show a second Confirm button before or after that screen.
Installation state is persisted separately from approval recovery; only a failed
handoff, background approval or process-recovery case offers Open Android installer.
No periodic update installation, permission bypass or app-data removal is added.

The emulator regression script covers both Android's approval fallback and a
store-attributed update fixture that must complete without another prompt. The
fixture's installer attribution is set by the emulator shell, while the separate
fresh-install test verifies attribution from an actual store-owned session.

### Version labels (Wear 0.1.8)

Installed apps show Installed vX. Only a genuinely newer available release adds
Update vY. Equal or newer installed versions retain their status without showing
an older Catalog version line, on both app cards and the detail screen. Version
comparison and downgrade protection are unchanged. The phone edition bundles the
matching updated watch companion.
