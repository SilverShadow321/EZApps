"""Stage a tested store release for Pages; run with Android tools available (WSL)."""
import json
import shutil
import xml.etree.ElementTree as ET
from verify_store import ROOT, SITE, badging, digest, main as verify, signer
from catalog_rules import validate_update


def main():
    config = json.loads((ROOT / "store/source.json").read_text(encoding="utf-8"))
    delivery = ROOT / ".private/store-delivery"
    name = "EZAppsStore-" + config["version"]
    apk, source = delivery / (name + ".apk"), delivery / (name + "-source.zip")
    receipt = json.loads((delivery / "emulator-tests.json").read_text(encoding="utf-8"))
    assert receipt["result"] == "passed" and receipt["apkSha256"] == digest(apk)
    assert receipt["sourceSha256"] == digest(source)
    if config["minSdk"] < 31:
        for report in ["myzel/design/build/reports/lint-results-release.xml",
                       "myzel/link/build/reports/lint-results-release.xml",
                       "myzel/wear/build/reports/lint-results-release.xml",
                       "app/build/reports/lint-results-basicDefaultRelease.xml"]:
            lint = ET.parse(ROOT / ".private/myzel-upstream" / report).getroot()
            assert not any(issue.get("severity") in {"Error", "Fatal"} for issue in lint.findall("issue")), "Compatibility lint errors remain"
        legacy = json.loads((delivery / "emulator-tests-api29.json").read_text(encoding="utf-8"))
        assert legacy["result"] == "passed" and legacy["androidApi"] == 29
        assert legacy["apkSha256"] == digest(apk) and legacy["sourceSha256"] == digest(source)
        assert legacy["coldRestartVerified"] and legacy["freshInstallVerified"]
        legacy_install = json.loads((ROOT / ".private/store-android10-tests/tests.json").read_text())
        assert legacy_install["result"] == "passed" and legacy_install["androidApi"] == 29
        assert legacy_install["apkSha256"] == digest(apk) and legacy_install["selfInstaller"]
    assert receipt["repositories"] == ["https://silvershadow321.github.io/EZApps/repo"]
    catalog = json.loads((SITE / "catalog.json").read_text(encoding="utf-8"))
    assert receipt["catalogPackages"] == len({app["package"] for app in catalog["apps"]}) and receipt["coldRestartVerified"]
    http = ET.parse(ROOT / ".private/myzel-upstream/libs/download/build/test-results/jvmTest/TEST-org.fdroid.download.HttpManagerTest.xml").getroot()
    assert http.get("failures") == "0" and http.get("errors") == "0"
    assert int(http.get("tests")) >= 15
    presenter = ET.parse(ROOT / ".private/myzel-upstream/app/build/test-results/testBasicDefaultDebugUnitTest/TEST-org.fdroid.ui.lists.AppListPresenterTest.xml").getroot()
    assert presenter.get("failures") == "0" and presenter.get("errors") == "0"
    assert presenter.get("skipped") == "0" and int(presenter.get("tests")) >= 11
    phone_reports = list((ROOT / ".private/myzel-upstream/app/build/test-results/testBasicDefaultDebugUnitTest").glob("TEST-*.xml"))
    assert phone_reports, "Full phone unit suite is required"
    phone_count = 0
    for path in phone_reports:
        suite = ET.parse(path).getroot()
        assert suite.get("failures") == "0" and suite.get("errors") == "0", path.name
        assert suite.get("skipped") == "0", path.name
        phone_count += int(suite.get("tests"))
    assert phone_count >= 264, "Full phone regression suite did not run"
    persistence = ET.parse(ROOT / ".private/myzel-upstream/app/build/test-results/testBasicDefaultDebugUnitTest/TEST-de.needanapp.myzel.watch.WatchStoreAtomicTest.xml").getroot()
    assert int(persistence.get("tests")) >= 2
    navigation = {}
    for path in (ROOT / ".private").glob("store-navigation-emulator-*-release/tests.json"):
        check = json.loads(path.read_text(encoding="utf-8"))
        if check.get("result") == "passed" and check.get("apkSha256") == digest(apk):
            assert int(check["versionCode"]) == config["versionCode"]
            assert len(check["cases"]) >= 15 and all(case["result"] == "passed" for case in check["cases"])
            assert len(check["actions"]) >= 100
            navigation[check["api"]] = check
    assert {29, 31}.issubset(navigation), "Exact APK needs complete phone/head-unit button audits"
    compact = json.loads((ROOT / ".private/store-navigation-emulator-5556-compact/tests.json").read_text())
    assert compact["result"] == "passed" and compact["apkSha256"] == digest(apk)
    assert len(compact["cases"]) >= 6 and all(case["result"] == "passed" for case in compact["cases"])
    if config["versionCode"] >= 1054:
        assert compact["viewport"][0] > compact["viewport"][1] and compact["viewport"][1] <= 480
    info = badging(apk)
    assert "application-debuggable" not in info and "application-label:'EZ Apps Store'" in info
    assert signer(apk) == config["signer"], "Release signing identity changed"
    previous_release = json.loads((SITE / "installers/store.json").read_text(encoding="utf-8")) if (SITE / "installers/store.json").exists() else None
    validate_update(previous_release, config["package"], config["versionCode"], config["signer"], digest(apk))
    installers = SITE / "installers"
    installers.mkdir(exist_ok=True)
    shutil.copy2(apk, installers / apk.name)
    shutil.copy2(source, SITE / "sources" / source.name)
    shutil.copy2(ROOT / ".private/myzel-upstream/LICENSE", installers / "COPYING.txt")
    wear = delivery / ("EZWearStore-" + config["wearVersion"] + ".apk")
    if previous_release is not None:
        old_wear = {"package": previous_release["package"], "signer": previous_release["signer"],
                    "versionCode": previous_release["wearVersionCode"], "sha256": previous_release["wearSha256"]}
        validate_update(old_wear, config["package"], config["wearVersionCode"], config["signer"], digest(wear))
    wear_receipt = json.loads((ROOT / ".private/wear-store-tests/tests.json").read_text(encoding="utf-8"))
    assert wear_receipt["result"] == "passed" and wear_receipt["apkSha256"] == digest(wear)
    if config["wearVersionCode"] >= 53:
        assert wear_receipt.get("versionLabelsTested") and wear_receipt.get("compactUpdateTested")
        versions = ET.parse(ROOT / ".private/myzel-upstream/myzel/wear/build/test-results/testDebugUnitTest/TEST-de.needanapp.myzel.wear.store.AppVersionsTest.xml").getroot()
        assert versions.get("failures") == "0" and versions.get("errors") == "0" and versions.get("skipped") == "0"
        assert int(versions.get("tests")) >= 6
    permission_receipt = json.loads((ROOT / ".private/store-navigation-emulator-5554-wear-permissions/tests.json").read_text())
    assert permission_receipt["result"] == "passed" and permission_receipt["apkSha256"] == digest(wear)
    assert len(permission_receipt["checks"]) >= 6
    wear_tests = ET.parse(ROOT / ".private/myzel-upstream/myzel/wear/build/test-results/testDebugUnitTest/TEST-de.needanapp.myzel.wear.store.CatalogTest.xml").getroot()
    assert wear_tests.get("failures") == "0" and wear_tests.get("errors") == "0" and wear_tests.get("skipped") == "0" and int(wear_tests.get("tests")) >= 13
    wear_model = ET.parse(ROOT / ".private/myzel-upstream/myzel/wear/build/test-results/testDebugUnitTest/TEST-de.needanapp.myzel.wear.store.StoreModelTest.xml").getroot()
    assert wear_model.get("failures") == "0" and wear_model.get("errors") == "0" and wear_model.get("skipped") == "0"
    assert int(wear_model.get("tests")) >= 1
    if config["wearVersionCode"] >= 56:
        approval = ET.parse(ROOT / ".private/myzel-upstream/myzel/wear/build/test-results/testDebugUnitTest/TEST-de.needanapp.myzel.wear.store.StoreInstallFlowTest.xml").getroot()
        assert approval.get("failures") == "0" and approval.get("errors") == "0" and approval.get("skipped") == "0"
        assert int(approval.get("tests")) >= 3
        assert any("without Android dialog or redundant store confirmation" in check for check in wear_receipt["checks"])
    shutil.copy2(wear, installers / wear.name)
    metadata = {
        "name": "EZ Apps Store", "version": config["version"], "package": config["package"],
        "versionCode": config["versionCode"], "minSdk": config["minSdk"],
        "download": "installers/" + apk.name, "sha256": digest(apk), "bytes": apk.stat().st_size,
        "signer": signer(apk), "source": "sources/" + source.name,
        "sourceSha256": digest(source), "sourceBytes": source.stat().st_size,
        "wearSha256": digest(wear), "wearVersionCode": config["wearVersionCode"],
        "wearName": "EZ Wear Store", "wearVersion": config["wearVersion"], "wearMinSdk": 30,
        "wearDownload": "installers/" + wear.name, "wearBytes": wear.stat().st_size,
        "wearStandalone": True, "wearEmulatorTested": True, "wearPhysicalWatchTested": False,
        "upstream": config["upstream"], "upstreamCommit": config["commit"],
        "license": "GPL-3.0-or-later", "licenseFile": "installers/COPYING.txt",
    }
    (installers / "store.json").write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    verify()
    # One maintainer catalog also carries the phone store's own compatible updates.
    path = ROOT / "catalog.json"
    catalog = json.loads(path.read_text(encoding="utf-8"))
    previous = next((app for app in catalog["apps"] if app["project"] == "EZAppsStore"), None)
    validate_update(previous, config["package"], config["versionCode"], config["signer"], digest(apk))
    record = {
        "project": "EZAppsStore", "apk": apk.name, "name": "EZ Apps Store",
        "showInCollection": False,
        "platform": "Phone", "preview": False,
        "summary": "Browse, install and update EZ apps on your phone.",
        "description": "The EZ edition of the open-source Myzel client, preconfigured with only the signed EZ Apps catalog. Includes phone-to-watch setup and installation. The store itself is listed here for compatible in-place updates. EZ Wear Store is available separately for watch browsing.",
        "setup": "Requires Android 10+. Allow app installations from EZ Apps Store when Android asks. Update over your existing installation to keep settings. Watch setup has a one-time wireless-debugging step; later phone-to-watch transfers use Bluetooth.",
        "license": "GPL-3.0-or-later", "signer": config["signer"], "package": config["package"],
        "version": config["version"], "versionCode": config["versionCode"], "sha256": digest(apk),
        "sourceArchive": source.name, "sourceSha256": digest(source),
    }
    if previous and "screenshots" in previous:
        record["screenshots"] = previous["screenshots"]
    if previous and "access" in previous:
        record["access"] = previous["access"]
    catalog["apps"] = [record if app["project"] == "EZAppsStore" else app for app in catalog["apps"]]
    if previous is None:
        catalog["apps"].append(record)
    wear_record = {
        **record, "project": "EZWearStore", "apk": wear.name, "name": "EZ Wear Store",
        "platform": "Watch", "version": config["wearVersion"], "versionCode": config["wearVersionCode"],
        "sha256": digest(wear),
        "summary": "Browse, install and update EZ watch apps directly on your wrist.",
        "description": "A standalone Wear OS store using the same signed EZ catalog as the website and phone store. Compact app cards and expandable descriptions/help reduce scrolling while keeping versions and installation controls up front. Eligible user-requested updates avoid an extra approval screen; required Android approval opens directly, without a second store confirmation. Includes its own entry for future on-watch updates. The phone and watch editions keep their existing shared package and signing identity; the watch selects only watch APKs.",
        "setup": "Requires Wear OS 3+. Update version 0.1.0 once through the phone store or direct watch download to enable on-watch self-updates. First-time setup uses the phone store Watch page or ADB to grant install access. Android may ask you to confirm installation.",
    }
    # Store screenshots describe each device variant; do not inherit the phone
    # gallery or silently drop existing screenshot metadata on a routine update.
    wear_record.pop("screenshots", None)
    wear_record.pop("access", None)
    previous_wear = next((app for app in catalog["apps"] if app["project"] == "EZWearStore"), None)
    if previous_wear and "screenshots" in previous_wear:
        wear_record["screenshots"] = previous_wear["screenshots"]
    if previous_wear and "access" in previous_wear:
        wear_record["access"] = previous_wear["access"]
    validate_update(previous_wear, config["package"], config["wearVersionCode"], config["signer"], digest(wear))
    catalog["apps"] = [wear_record if app["project"] == "EZWearStore" else app for app in catalog["apps"]]
    if previous_wear is None:
        catalog["apps"].append(wear_record)
    path.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("Prepared tested store downloads and corresponding source for Pages")
    print("Store self-update enrolled; rebuild and verify the signed catalog before publishing")


if __name__ == "__main__":
    main()
