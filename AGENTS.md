# EZ Apps public distribution

This repository is PUBLIC. It hosts an F-Droid-compatible signed binary catalog and static GitHub Pages site for current active EZ apps and approved DevSwitch Wear releases.

- Never copy private app repositories, diagnostics, credentials, signing keys, machine profiles or raw build/Firebase logs here. `.private/` contains the local repository signing identity and must remain ignored. Back it up privately; changing its key breaks trust for existing subscribers.
- Preserve each existing APK's bytes, package ID and signing certificate. Rehosting an already distributed APK is not a new app build; do not increment or re-sign it.
- Use latest verified Firebase delivery APKs, not diagnostics or temporary builds. Existing mandatory Firebase distribution stays in place. EZ Volume Slider retains both owner and car recipients.
- Keep abandoned EZ ChatGPT and EZ Watch Steps out. EZJobHub is not an Android APK project and is not part of this catalog.
- DevSwitch Wear is GPL-3.0-or-later. Only include it after authorization for its matching reviewed source archive. The private input source hash must match its validated delivery receipt. Export it through scripts/public_privacy.py: retain every file, runtime/build implementation and license; replace personal distribution email and LAN addresses only in docs/deployment scripts/test fixtures, and include PUBLIC-SOURCE-NOTICE.md describing the derivative. Never modify the validated private input archive.
- Public commits use Silver Shadow <287698938+SilverShadow321@users.noreply.github.com>. Never inherit a personal global Git identity. Scan public source archives as well as loose files for personal email addresses and private network details before publishing.
- Public app descriptions must accurately identify previews, hardware requirements, manual permission setup and unavailable functionality. Android head units are not Android Auto projection.
- Run build_catalog.py in WSL Ubuntu with fdroidserver, aapt, apksigner, a JDK, python3-yaml, python3-qrcode and python3-cairosvg. Run verify_public.py before publishing.
- Publish only `public/` to Pages. Source tooling/config files in Git must contain no private credentials. GitHub Actions verifies the signed public files before deployment; signing remains local.
- Keep one current APK per app to stay within Pages storage limits. Review any removal or rollback explicitly. Do not regress version codes or change signing pins.
