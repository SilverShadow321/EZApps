"""Fresh-install and cold-restart checks for the prepared store (emulator only)."""
import argparse
import hashlib
import json
from pathlib import Path
import sqlite3
import subprocess
import time
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
PACKAGE = "com.silvershadow.ezappsstore"
OUTPUT = ROOT / ".private/store-delivery"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--serial", required=True)
    parser.add_argument("--adb", default="adb")
    parser.add_argument("--reuse", action="store_true")
    parser.add_argument("--installed-only", action="store_true",
                        help="Verify a real store-driven update without replacing its install attribution")
    args = parser.parse_args()
    assert args.serial.startswith("emulator-"), "This test must not change a physical device"
    config = json.loads((ROOT / "store/source.json").read_text(encoding="utf-8"))
    apk = OUTPUT / ("EZAppsStore-" + config["version"] + ".apk")
    source = OUTPUT / ("EZAppsStore-" + config["version"] + "-source.zip")
    (OUTPUT / "emulator-tests.json").unlink(missing_ok=True)

    def adb(*command, check=True):
        return subprocess.run([args.adb, "-s", args.serial, *command], capture_output=True, check=check,
                              timeout=180 if command[0] == "install" else 70)

    existing = adb("shell", "pm", "path", PACKAGE, check=False).stdout
    assert args.reuse or not existing.strip(), "Fresh test requires a previously unused store package"
    if args.installed_only:
        assert existing.strip(), "No installed store to verify"
        installed_path = existing.decode().strip().removeprefix("package:")
        installed_apk = adb("exec-out", "su", "0", "cat", installed_path).stdout
        assert hashlib.sha256(installed_apk).digest() == hashlib.sha256(apk.read_bytes()).digest()
    else:
        install = adb("install", "-r", str(apk)).stdout.decode()
        assert "Success" in install
    # Normalize the launch even when installed-only verification starts on a
    # different retained tab; never clear app data or replace install attribution.
    adb("shell", "am", "force-stop", PACKAGE)
    for attempt in range(3):
        cleared = adb("logcat", "-c", check=False)
        if cleared.returncode == 0:
            break
        time.sleep(.6)
    else:
        raise AssertionError("Could not clear emulator logs: " + cleared.stderr.decode(errors="replace")[:180])

    def launch():
        adb("shell", "am", "start", "-W", "-n", PACKAGE + "/org.fdroid.MainActivity")

    def capture(name):
        result = adb("shell", "uiautomator", "dump", "/sdcard/ez-store-" + name + ".xml", check=False)
        if result.returncode or b"ERROR" in result.stdout + result.stderr:
            return ""
        xml = adb("exec-out", "cat", "/sdcard/ez-store-" + name + ".xml").stdout.decode()
        (OUTPUT / (name + ".xml")).write_text(xml, encoding="utf-8")
        return xml

    def snapshot(name):
        adb("shell", "am", "force-stop", PACKAGE)
        directory = OUTPUT / name
        directory.mkdir(exist_ok=True)
        for suffix in ["", "-wal", "-shm"]:
            result = adb("exec-out", "su", "0", "cat", f"/data/user/0/{PACKAGE}/databases/fdroid_db{suffix}", check=False)
            if result.returncode == 0 and result.stdout:
                (directory / ("fdroid_db" + suffix)).write_bytes(result.stdout)
        with sqlite3.connect(directory / "fdroid_db") as db:
            repos = db.execute("SELECT address, certificate FROM CoreRepository").fetchall()
            enabled = db.execute("SELECT enabled FROM RepositoryPreferences").fetchall()
            packages = {r[0] for r in db.execute("SELECT packageName FROM AppMetadata")}
        assert [r[0] for r in repos] == ["https://silvershadow321.github.io/EZApps/repo"], repos
        assert enabled == [(1,)], enabled
        assert hashlib.sha256(bytes.fromhex(repos[0][1])).hexdigest().upper() == (ROOT / "repo-fingerprint.txt").read_text().strip()
        expected = {a["package"] for a in json.loads((ROOT / "public/catalog.json").read_text(encoding="utf-8"))["apps"]}
        assert packages == expected, f"Catalog packages differ: {packages ^ expected}"
        return packages

    launch()
    deadline = time.monotonic() + 300
    loaded = False
    while time.monotonic() < deadline:
        xml = capture("fresh")
        if any(title in xml for title in ["EZ Volume Slider", "EZ Watch Monitor", "EZ Translate", "EZ Caller ID"]):
            loaded = True
            break
        time.sleep(2)
    assert loaded, "Catalog did not load on a fresh install; inspect private screenshot/XML and logcat"
    texts = [node.get("text", "") for node in ET.fromstring(xml).iter("node")]
    # The catalog card still uses the full product name. Only the wordmark is shortened.
    assert "Apps Store" in texts and "myzel" not in texts, "Old product wordmark"
    installed = adb("shell", "dumpsys", "package", PACKAGE).stdout.decode()
    assert "versionCode=" + str(config["versionCode"]) + " " in installed
    if config["versionCode"] >= 1051:
        preferences = adb("exec-out", "su", "0", "cat",
                          f"/data/user/0/{PACKAGE}/shared_prefs/{PACKAGE}_preferences.xml").stdout
        prefs = {node.get("name"): node.text for node in ET.fromstring(preferences).findall("string")}
        assert prefs["appListSortOrder"] == "name" and prefs["myAppsSortOrder"] == "name", "Alphabetical upgrade/default missing"
    (OUTPUT / "fresh.png").write_bytes(adb("exec-out", "screencap", "-p").stdout)
    packages = snapshot("fresh-db")
    launch()
    time.sleep(5)
    capture("cold-restart")
    snapshot("restart-db")
    log = adb("logcat", "-d", "-s", "AndroidRuntime:E").stdout.decode(errors="replace")
    (OUTPUT / "android-runtime.log").write_text(log, encoding="utf-8")
    assert "FATAL EXCEPTION" not in log, "Runtime crash during store checks"
    receipt = {"result": "passed", "apkSha256": hashlib.sha256(apk.read_bytes()).hexdigest(),
               "sourceSha256": hashlib.sha256(source.read_bytes()).hexdigest(),
               "repositories": ["https://silvershadow321.github.io/EZApps/repo"],
               "catalogPackages": len(packages), "coldRestartVerified": True,
               "freshInstallVerified": not bool(existing.strip()), "testInstalledApk": not args.installed_only,
               "serial": args.serial,
               "androidApi": int(adb("shell", "getprop", "ro.build.version.sdk").stdout.decode().strip())}
    (OUTPUT / "emulator-tests.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    (OUTPUT / f"emulator-tests-api{receipt['androidApi']}.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    launch()
    kind = "installed-byte verification" if args.installed_only else "update" if existing.strip() else "fresh install"
    print(f"PASS: release APK {kind}; exactly one pinned EZ Apps repository; all {len(packages)} packages loaded; cold restart retained only that repository; no runtime crash")


if __name__ == "__main__":
    main()
