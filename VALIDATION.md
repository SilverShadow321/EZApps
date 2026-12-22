# Catalog validation

Validated on 2026-12-22 using the actual public GitHub Pages deployment and Myzel 0.24.3.

- Ten existing delivery APKs, approximately 109 MiB total site content, including the matching DevSwitch Wear source archive.
- Every APK passes Android signature verification, retains its enrolled package/certificate and is non-debuggable. Original APK bytes are preserved; no app rebuild or version change was performed.
- Standard fdroidserver 2.4.3 generates the repository. The signed entry binds the version-2 index to the repository fingerprint; the index binds package IDs, versions, signers and APK hashes. GitHub Actions independently verifies these before deployment.
- All four watch packages retain the required `android.hardware.type.watch` feature. Myzel labels them Watch. The two watch faces require Wear OS 5+ / Watch Face Format 2.
- Public-file checks exclude signing material, private files and credential patterns, including inside the DevSwitch source ZIP. Its hash matches the validated preview34 source delivery. Source publication was explicitly approved by the owner.
- Browser checks passed locally and against the HTTPS site: all ten APK URLs and sizes, all icons, Phone/Car/Watch filters, search and empty state, fingerprint-bearing copy link, 360/390/768/1280 px widths, dark mode and privacy page. No page errors or failed resources.
- Myzel successfully fetched the HTTPS repository using its pinned fingerprint, displayed **10 apps**, and added the repository through its normal interface.
- An actual Myzel download and standard Android installer flow installed **EZ Translate 1.0.17 (18)** on the existing API-31 Android emulator. Android reported `installerPackageName=de.needanapp.myzel`; Myzel changed its action to Open.
- Existing EZ Volume Slider was recognized as installed. Its data was not reset.

No physical phone, car or watch was modified. Bluetooth delivery and watch-face selection through Myzel still require real-watch testing. No claim is made that all apps work on all devices. The repository key stays local; existing Firebase distribution remains unchanged.

One preconfigured third-party Myzel repository showed a connection failure during testing. EZ Apps itself loaded and installed successfully.

During checks, a narrow-screen decorative overflow and an obsolete launcher artwork selection were corrected. The publishing checks also caught a metadata-path issue and an overly broad source-file rule before deployment; final deployed files passed.
