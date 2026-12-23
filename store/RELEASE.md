# EZ Apps Store 0.24.3-ez1

Reviewed changes: one default repository with the existing EZ Apps certificate;
empty extra-repository asset; no vendor-ROM repository injection or upstream
repository migrations; distinct application ID and Bluetooth service; matching
signed companion embedded in the release; English/German watch setup prompts
refer to this edition. Upstream licenses and attribution remain intact.

The first clean-start test exposed KTOR-9934: the metadata HEAD response from
GitHub Pages advertised gzip but had no body, and Ktor attempted decompression.
HEAD now requests identity encoding; GET downloads retain compression. The HTTP
test suite passed 14 tests, with one pre-existing ignored test. The new bodyless
metadata test and separate HEAD/GET negotiation assertions passed.

The corrected signed APK was installed fresh on the Android 12 emulator. The live
catalog loaded all ten packages. Direct inspection of its local database confirmed
exactly one enabled repository, the expected address and certificate, and exactly
the ten catalog package IDs. A cold process restart retained this state. No runtime
fatal exception occurred during those checks.

An additional user-interface test downloaded EZ Caller ID through the store,
completed Android's unknown-source approval and installation confirmation, and
verified Android recorded `com.silvershadow.ezappsstore` as the installer. The watch
companion installed and opened on the Wear OS emulator with correctly named setup
instructions. Real OnePlus Bluetooth transfer remains a hardware check.

Website checks passed in light/dark themes at four viewport widths; the installer
section was visually reviewed on desktop and a 390px mobile viewport. APK/source
sizes, hashes, release identity, embedded companion signature, repository pin,
complete source and public-file checks passed. The ten existing catalog APKs and
signed repository files were not rebuilt or changed.

Phone APK SHA-256:
`13093d161630148de5183e208af2baedeea701e36c9af520e58dc9affd325462`

Complete corresponding source SHA-256:
`97faff34c623f073180020071e42c87d3928cf259b942254d554ae8b89ca013f`

Installer and source download identities are recorded in `public/installers/store.json`.
Signing keys, runtime logs, emulator database captures and test receipts remain
under ignored `.private/`. The source retains upstream's existing public test
fixtures and verified third-party copyright notice; no local signing properties,
credentials, diagnostics or machine paths are exported.
