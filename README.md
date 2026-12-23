# EZ Apps

Public Android app catalog for phone, standalone car head unit and Wear OS watch.

- Website: https://ezapp.store/ (original address remains available: https://silvershadow321.github.io/EZApps/)
- Domain setup and keeping both deployments current: [CUSTOM-DOMAIN.md](CUSTOM-DOMAIN.md)
- Myzel/F-Droid repository: https://silvershadow321.github.io/EZApps/repo
- The website's **Copy repository link** button includes the signing fingerprint.

Install **EZ Apps Store** from the website. It is a customized Myzel edition for Android 10+ that starts with only the pinned EZ Apps catalog and includes **EZ Wear Store**, a standalone Wear OS 3+ client. It installs alongside upstream Myzel. No repository setup is needed. Watch setup uses wireless debugging once to install the watch store and allow app installation; later watch downloads and system-confirmed installs can run directly on the watch. Optional Bluetooth transfer through the phone remains available. Watch faces require Wear OS 5+; physical OnePlus installation through this edition has not yet been verified.

Existing Myzel/F-Droid users can still add the repository using the website's optional repository link. A link can add a repository but cannot remove the client's other defaults. The custom edition and complete corresponding GPL source are hosted separately under `public/installers/` and `public/sources/`; the existing app APKs and their signatures remain unchanged. Both store editions are enrolled in the shared catalog for in-place updates, as separate Phone/Watch variants of their existing shared package. F-Droid groups the two APKs under one package; the website offers both device editions in the dedicated Get EZ Apps Store section, without duplicate app cards. See [store/README.md](store/README.md) for source provenance and build instructions.

The watch store's release checks, review grades and physical-device limitations are recorded in [store/AUDIT.md](store/AUDIT.md).

This catalog hosts original signed release APKs. App source repositories remain private except for explicitly published corresponding source such as GPL DevSwitch Wear. Existing Firebase delivery continues separately. Device-specific validation limits remain documented.

## Maintainer workflow

The source of public app descriptions, APK filenames and signing pins is `catalog.json`. Build tools copy only these allowlisted releases from sibling project `artifacts/` directories. Verified APK hashes and package IDs are pinned on first enrollment.

### One catalog, three consumers

Keep the editable `catalog.json` in this PC checkout. Publish its generated outputs to GitHub Pages, not a server on the PC. The website reads `public/catalog.json`; EZ Apps Store and EZ Wear Store read the corresponding signed F-Droid repository under `public/repo/`. Both outputs are generated together from the same allowlist, never hand-maintained independently. The PC can be off while people browse or install.

Routine maintenance is part of the Codex release workflow, not a separate task for the owner:

- Existing app: complete its verified release/Firebase workflow, then invoke `scripts/Publish-App.ps1 -Project PROJECT -Apk FULL_APK_PATH`. This updates all three consumers with one publication; no store rebuild is required.
- New app: review and add one `catalog.json` record with platform, package, original signing certificate, release artifact, license, description and setup. Supply a reviewed icon through `icon_for` in `build_catalog.py` when needed. Run the same catalog build and verification before committing/pushing. GPL apps must include matching authorized source.
- New watch apps must declare `android.hardware.type.watch` in their APK. The build checks this against platform `Watch`; EZ Wear Store discovers them automatically on refresh. It checks OS/CPU compatibility before installation. Unknown icons have a text fallback.
- The site fetches on page load. The watch store loads its verified cache/bundled catalog immediately and checks online on startup (and on resume when older than five minutes), with manual Refresh. The phone client retains its upstream repository refresh controls. Offline browsing uses cached data; downloads still require connectivity.

Set `showInCollection: false` on a catalog record to hide only its website card; the app remains in the signed store catalog for updates. Both store editions use this setting because their downloads already appear in the installer section.

Do not edit `public/catalog.json` or signed indexes by hand. Additions/removals and first enrollment remain deliberate reviewed publications, not automatic discovery of arbitrary files. Store installer updates use `scripts/build_store.py`, emulator checks and `scripts/prepare_store_delivery.py`; they do not belong among the catalog's regular app APKs.

Dependencies in WSL Ubuntu: `fdroidserver aapt apksigner default-jre-headless python3-qrcode python3-cairosvg` (fdroidserver supplies YAML/Pillow dependencies).

```powershell
wsl -d Ubuntu -- python3 '/mnt/c/Users/Silver Shadow/EZApps/scripts/build_catalog.py'
wsl -d Ubuntu -- python3 '/mnt/c/Users/Silver Shadow/EZApps/scripts/verify_public.py'
```

For an updated app, first complete its existing build, tests and Firebase distribution. Then run `scripts/Publish-App.ps1 -Project PROJECT -Apk FULL_APK_PATH` from PowerShell. It rejects package/signature changes and version regressions, rebuilds the signed catalog, checks all public files, commits the update, pushes it to this repository and queues the identical ezapp.store deployment. Check both Pages runs and live hashes. A failed catalog publication must be reported separately from a successful Firebase release.

The repository signing key and its password configuration are generated once under `.private/`. Keep a secure private backup of that entire directory. Do not upload it, add it to Git, or regenerate it for routine updates. No repository/app signing credentials are sent to GitHub Actions.

Public commits use the Silver Shadow alias and GitHub no-reply email. The build verifies the original private GPL source receipt, then creates a privacy-cleaned public archive without changing app implementation or licensing. Its `PUBLIC-SOURCE-NOTICE.md` lists the documentation, distribution-script and test-fixture substitutions. Private release workflows and recipient lists are unchanged.

`public/` is the only deployed directory. The workflow verifies the signed index, APK hashes and identities before deployment. The site has no external fonts, JavaScript dependencies, analytics or account system.

## Checks and limitations

Each advertised APK is signature-verified, checked against its original certificate, non-debuggable, and matched to its signed index entry. The catalog retains one current APK per app. Back up old delivery APKs in their original private project artifacts.

The EZ Translate historical signing certificate has an Android Debug distinguished name; this catalog preserves that existing update identity. The APK itself is non-debuggable. No new signing identity is introduced by rehosting it.

The app-specific license and setup requirements appear in the catalog. Third-party licenses remain in the packages. Public availability does not imply that every APK works on every phone, car or watch.
