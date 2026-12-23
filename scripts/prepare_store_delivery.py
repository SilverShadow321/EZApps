"""Stage a tested store release for Pages; run with Android tools available (WSL)."""
import json
import shutil
import xml.etree.ElementTree as ET
import qrcode
from verify_store import ROOT, SITE, badging, digest, main as verify, signer


def main():
    config = json.loads((ROOT / "store/source.json").read_text(encoding="utf-8"))
    delivery = ROOT / ".private/store-delivery"
    name = "EZAppsStore-" + config["version"]
    apk, source = delivery / (name + ".apk"), delivery / (name + "-source.zip")
    receipt = json.loads((delivery / "emulator-tests.json").read_text(encoding="utf-8"))
    assert receipt["result"] == "passed" and receipt["apkSha256"] == digest(apk)
    assert receipt["sourceSha256"] == digest(source)
    assert receipt["repositories"] == ["https://silvershadow321.github.io/EZApps/repo"]
    assert receipt["catalogPackages"] == 10 and receipt["coldRestartVerified"]
    http = ET.parse(ROOT / ".private/myzel-upstream/libs/download/build/test-results/jvmTest/TEST-org.fdroid.download.HttpManagerTest.xml").getroot()
    assert http.get("failures") == "0" and http.get("errors") == "0"
    assert int(http.get("tests")) >= 15
    info = badging(apk)
    assert "application-debuggable" not in info and "application-label:'EZ Apps Store'" in info
    assert signer(apk) == config["signer"], "Release signing identity changed"
    installers = SITE / "installers"
    installers.mkdir(exist_ok=True)
    shutil.copy2(apk, installers / apk.name)
    shutil.copy2(source, SITE / "sources" / source.name)
    shutil.copy2(ROOT / ".private/myzel-upstream/LICENSE", installers / "COPYING.txt")
    wear = delivery / ("EZAppsStore-Wear-" + config["version"] + ".apk")
    metadata = {
        "name": "EZ Apps Store", "version": config["version"], "package": config["package"],
        "versionCode": config["versionCode"], "minSdk": config["minSdk"],
        "download": "installers/" + apk.name, "sha256": digest(apk), "bytes": apk.stat().st_size,
        "signer": signer(apk), "source": "sources/" + source.name,
        "sourceSha256": digest(source), "sourceBytes": source.stat().st_size,
        "wearSha256": digest(wear), "wearVersionCode": config["wearVersionCode"],
        "upstream": config["upstream"], "upstreamCommit": config["commit"],
        "license": "GPL-3.0-or-later", "licenseFile": "installers/COPYING.txt",
    }
    (installers / "store.json").write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    qr = qrcode.QRCode(box_size=8, border=3)
    qr.add_data("https://silvershadow321.github.io/EZApps/" + metadata["download"])
    qr.make(fit=True)
    qr.make_image(fill_color="#173b68", back_color="#ffffff").save(installers / "store-qr.png")
    verify()
    print("Prepared tested store download, QR code and corresponding source for Pages")


if __name__ == "__main__":
    main()
