# Owner-approved package replacements

| App | New release | Old package | New package |
| --- | --- | --- | --- |
| EZ Translate | 1.0.18 (19) | com.companyname.FloatingTranslator | com.silvershadow.eztranslate |
| DevSwitch Wear | 0.1.2 (36) | app.devswitch.wear | com.silvershadow.devswitchwear |

These are fresh installations, not automatic updates. The owner approved replacing the two old public releases. Original signing certificates are retained; each new package has its own Android registration in the existing Firebase project. Old APKs are removed from the current feed; previous public files remain recoverable through Git history. No physical-device data is deleted automatically.

EZ Translate needs provider/preferences setup again. Keep the old copy until the new setup is verified. For DevSwitch, stop the old Keep awake mode before removing the old app, re-grant settings access for the new package, configure optional notification/battery access and add the new Tile. The shared Wi-Fi developer setting can otherwise remain enabled by the old app.

The publisher's identity guard permits only these exact source-package/version/hash mappings, with explicit dated approval, an unchanged signer and a strictly higher version code. Other identity changes and all rollbacks remain rejected. Both stores continue to read the same signed catalog; the store APKs themselves are unchanged.

## Final scoped software review

Grade: **9/10**. Initial review found that DevSwitch's old battery-exemption ownership record must not be reused for a new package, and that Translate publication should verify the APK and require explicit Firebase tester-distribution confirmation. Both were fixed and reviewed again. No severe unresolved migration bug was found. Physical-device behavior is not newly validated by emulator evidence.

- EZ Translate: 154 core/resource tests, 27 native Android integration groups, four exact signed-release checks on API31, original signature, correct icon/package/version, test-free/non-debug manifest and 16KB ZIP alignment passed. In-package update preserves synthetic settings/encrypted provider records byte-for-byte; cross-package transfer is not claimed. Firebase release `6qil9g2os3kr8` confirmed tester distribution.
- DevSwitch Wear: 60 unit tests, architecture gate, debug/release lint (zero errors; 17 pre-existing warnings), 800 native/Tile composition cases, live-state lifecycle, real emulator power/Doze and five backup-duration/alarm checks passed on API36. Reviewed exact signed-release UI, original signature, unchanged permissions, watch classification, test-free/non-debug manifest and 16KB ZIP alignment. All 58 Java files match the prior implementation except reviewed namespace/action IDs. All 84 current source/test/script files match the corresponding source archive. Firebase release `229q1qaga0468` confirmed tester distribution.
- Catalog: regression tests reject unapproved package changes, changed signers, stale/wrong replacement approvals, rollbacks and same-version changed bytes. Every published app now must use `com.silvershadow.<appname>`. Both store APKs remain unchanged.

Source commits: [EZ Translate db12bea](https://github.com/SilverShadow321/EZTranslate/commit/db12bea), [DevSwitch Wear 51e40b5](https://github.com/SilverShadow321/DevSwitchWear/commit/51e40b5). Private repository access may be required. Firebase inbox delivery was not independently verified.

Final publication preparation passed all 20 catalog/privacy unit tests, full signed-index/APK/source/privacy verification and browser checks at four viewport widths in light/dark modes. The repository signing fingerprint is unchanged. All ten unrelated app entries retain their exact identity/version/APK bytes. Superseded public Translate 1.0.17 and DevSwitch 0.1.1 APKs and the two obsolete DevSwitch source archives were removed from the current deployment, recoverable in Git history.
