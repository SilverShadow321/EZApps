# EZ Apps Store — Myzel edition

This is a modified Myzel 0.24.3, published by Silver Shadow. It starts with only
the public EZ Apps repository, pinned to the existing repository certificate.
It does not add the upstream default, extra or vendor-ROM repositories. Users
can still add repositories themselves in Settings.

Myzel is made by needanapp.de and based on F-Droid. Myzel and this modification
are licensed under GPL-3.0-or-later; the F-Droid libraries retain their Apache-2.0
license. All upstream copyright and license notices are retained in the source.
The EZ apps offered by the repository retain their individual licenses.

Package: `com.silvershadow.ezappsstore`, version `0.24.3-ez1`. It installs beside
regular Myzel. Phone/head unit requires Android 12+; the bundled companion requires
Wear OS 3+. Set up the watch once from this edition's Watch page. Companion
installation and later Bluetooth transfers follow the upstream Myzel workflow.
Real OnePlus watch compatibility remains a device check.

The release includes the signed watch companion, so no additional repository is
needed for watch setup. The companion uses the same package and signing identity
as the phone edition. This edition uses its own Bluetooth service identifier to
avoid selecting the regular Myzel companion when both are installed.
Metadata HEAD requests negotiate uncompressed responses to avoid Ktor 3.5's
bodyless-gzip bug (KTOR-9934) on GitHub Pages. Normal GET downloads keep compression.
This edition does not receive the upstream Myzel app's own updates; download new
EZ editions from the EZ Apps website. Apps in the catalog update through the store.

## Build

Install Python 3.11+, Git, JDK 21 and Android SDK 37, and set `JAVA_HOME` and
`ANDROID_HOME`. From the EZApps checkout run:

```
python scripts/build_store.py
```

The script checks out the pinned upstream and design commits, applies
`store/myzel-ez.patch`, generates the pinned repository asset, and builds the
release phone APK with its signed companion after running the HTTP request tests.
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
