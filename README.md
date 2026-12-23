# EZ Apps

Public Android app catalog for phone, standalone car head unit and Wear OS watch.

- Website: https://silvershadow321.github.io/EZApps/
- Myzel/F-Droid repository: https://silvershadow321.github.io/EZApps/repo
- The website's **Copy repository link** button includes the signing fingerprint.

Install **EZ Apps Store** from the website. It is a customized Myzel edition for Android 12+ that starts with only the pinned EZ Apps catalog and includes its signed watch companion. It installs alongside upstream Myzel. No repository setup is needed. Watch setup uses wireless debugging once, followed by Bluetooth transfer through its phone companion. Watch faces require Wear OS 5+; physical OnePlus installation through this edition has not yet been verified.

Existing Myzel/F-Droid users can still add the repository using the website's optional repository link. A link can add a repository but cannot remove the client's other defaults. The custom edition and complete corresponding GPL source are hosted separately under `public/installers/` and `public/sources/`; the ten app APKs and their signatures remain unchanged. See [store/README.md](store/README.md) for source provenance and build instructions.

This catalog hosts original signed release APKs. App source repositories remain private except for explicitly published corresponding source such as GPL DevSwitch Wear. Existing Firebase delivery continues separately. Device-specific validation limits remain documented.

## Maintainer workflow

The source of public app descriptions, APK filenames and signing pins is `catalog.json`. Build tools copy only these allowlisted releases from sibling project `artifacts/` directories. Verified APK hashes and package IDs are pinned on first enrollment.

Dependencies in WSL Ubuntu: `fdroidserver aapt apksigner default-jre-headless python3-qrcode python3-cairosvg` (fdroidserver supplies YAML/Pillow dependencies).

```powershell
wsl -d Ubuntu -- python3 '/mnt/c/Users/Silver Shadow/EZApps/scripts/build_catalog.py'
wsl -d Ubuntu -- python3 '/mnt/c/Users/Silver Shadow/EZApps/scripts/verify_public.py'
```

For an updated app, first complete its existing build, tests and Firebase distribution. Then run `scripts/Publish-App.ps1 -Project PROJECT -Apk FULL_APK_PATH` from PowerShell. It rejects package/signature changes and version regressions, rebuilds the signed catalog, checks all public files, commits the update and pushes it to this repository. A failed catalog publication must be reported separately from a successful Firebase release.

The repository signing key and its password configuration are generated once under `.private/`. Keep a secure private backup of that entire directory. Do not upload it, add it to Git, or regenerate it for routine updates. No repository/app signing credentials are sent to GitHub Actions.

Public commits use the Silver Shadow alias and GitHub no-reply email. The build verifies the original private GPL source receipt, then creates a privacy-cleaned public archive without changing app implementation or licensing. Its `PUBLIC-SOURCE-NOTICE.md` lists the documentation, distribution-script and test-fixture substitutions. Private release workflows and recipient lists are unchanged.

`public/` is the only deployed directory. The workflow verifies the signed index, APK hashes and identities before deployment. The site has no external fonts, JavaScript dependencies, analytics or account system.

## Checks and limitations

Each advertised APK is signature-verified, checked against its original certificate, non-debuggable, and matched to its signed index entry. The catalog retains one current APK per app. Back up old delivery APKs in their original private project artifacts.

The EZ Translate historical signing certificate has an Android Debug distinguished name; this catalog preserves that existing update identity. The APK itself is non-debuggable. No new signing identity is introduced by rehosting it.

The app-specific license and setup requirements appear in the catalog. Third-party licenses remain in the packages. Public availability does not imply that every APK works on every phone, car or watch.
