"""Exercise actual catalog download/system installation on an Android 10 emulator."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import time
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
PACKAGE = "com.silvershadow.ezappsstore"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--serial", required=True)
    parser.add_argument("--adb", default="adb")
    args = parser.parse_args()
    assert args.serial.startswith("emulator-"), "Never run this test on a physical device"
    output = ROOT / ".private/store-android10-tests"
    output.mkdir(exist_ok=True)
    (output / "tests.json").unlink(missing_ok=True)

    def adb(*command, check=True):
        return subprocess.run([args.adb, "-s", args.serial, *map(str, command)],
                              capture_output=True, check=check, timeout=60)

    def shell(*command, check=True):
        return adb("shell", *command, check=check).stdout.decode(errors="replace")

    assert shell("getprop", "ro.build.version.sdk").strip() == "29"
    release = json.loads((ROOT / "store/source.json").read_text())
    apk = ROOT / ".private/store-delivery" / ("EZAppsStore-" + release["version"] + ".apk")
    installed_store = shell("pm", "path", PACKAGE).strip().removeprefix("package:")
    assert hashlib.sha256(adb("exec-out", "su", "0", "cat", installed_store).stdout).hexdigest() == hashlib.sha256(apk.read_bytes()).hexdigest()
    app = next(a for a in json.loads((ROOT / "public/catalog.json").read_text(encoding="utf-8"))["apps"]
               if a["project"] == "EZSystemMonitor")
    assert not shell("pm", "path", app["package"], check=False).strip(), "Use an emulator without the test app installed"

    def tree():
        result = shell("uiautomator", "dump", "/sdcard/ez-android10.xml", check=False)
        if "dumped" not in result:
            return ET.Element("hierarchy")
        raw = adb("exec-out", "cat", "/sdcard/ez-android10.xml").stdout
        (output / "screen.xml").write_bytes(raw)
        return ET.fromstring(raw)

    def tap(label=None, field=False):
        root = tree()
        parents = {c:p for p in root.iter() for c in p}
        for node in root.iter():
            if field:
                if node.get("class") != "android.widget.EditText":
                    continue
            elif not any(value == label or (label == "Install" and value.startswith("Install ·"))
                         for value in [node.get("text", ""), node.get("content-desc", "")]):
                continue
            target = node
            while target.get("clickable") != "true" and target in parents:
                target = parents[target]
            if target.get("clickable") != "true":
                target = node
            coords = list(map(int, re.findall(r"\d+", target.get("bounds", ""))))
            if len(coords) == 4 and target.get("enabled") == "true" and coords[3] > coords[1]:
                shell("input", "tap", (coords[0]+coords[2])//2, (coords[1]+coords[3])//2)
                return True
        return False

    def wait_tap(label=None, field=False, seconds=45):
        deadline = time.monotonic()+seconds
        while time.monotonic()<deadline:
            if tap(label, field):
                return True
            time.sleep(.5)
        return False

    def launch():
        shell("am", "start", "-W", "-n", PACKAGE + "/org.fdroid.MainActivity")

    shell("appops", "set", PACKAGE, "REQUEST_INSTALL_PACKAGES", "allow")
    shell("wm", "size", "1280x720")
    shell("wm", "density", "160")
    shell("am", "force-stop", PACKAGE)
    shell("input", "keyevent", "KEYCODE_WAKEUP")
    shell("wm", "dismiss-keyguard")
    adb("logcat", "-c")
    launch()
    assert wait_tap("Search"), "Search navigation missing"
    tap("Clear search")
    assert wait_tap(field=True), "Search field missing"
    shell("input", "text", "EZ%sSystem%sMonitor")
    if "mInputShown=true" in shell("dumpsys", "input_method"):
        shell("input", "keyevent", "KEYCODE_BACK")
    assert wait_tap("EZ System Monitor"), "Signed catalog search result missing"
    # Dismiss the upstream one-time filter hint if it appears.
    tap("Got it")
    assert wait_tap("Install"), "Install action missing"
    deadline = time.monotonic()+150
    while time.monotonic()<deadline:
        if shell("pm", "path", app["package"], check=False).strip().startswith("package:"):
            break
        root = tree()
        if any("packageinstaller" in node.get("package", "") for node in root.iter()):
            tap("Install")
        time.sleep(.5)
    else:
        raise AssertionError("Android 10 download/installation did not finish; inspect private UI artifacts")

    installed = shell("pm", "path", app["package"]).strip().removeprefix("package:")
    assert hashlib.sha256(adb("exec-out", "su", "0", "cat", installed).stdout).hexdigest() == app["sha256"]
    assert "installer=" + PACKAGE in shell("pm", "list", "packages", "-i", app["package"])
    (output / "installed.png").write_bytes(adb("exec-out", "screencap", "-p").stdout)
    # A system dark-mode change must not require Android 12 palette resources.
    original_night = shell("settings", "get", "secure", "ui_night_mode").strip()
    try:
        for mode in ["yes", "no"]:
            shell("cmd", "uimode", "night", mode)
            launch()
            time.sleep(1)
            assert PACKAGE in shell("dumpsys", "activity", "activities")
    finally:
        if original_night in {"0", "1", "2"}:
            shell("cmd", "uimode", "night", {"0":"auto", "1":"no", "2":"yes"}[original_night])
    runtime = adb("logcat", "-d", "-s", "AndroidRuntime:E").stdout
    (output / "runtime.log").write_bytes(runtime)
    assert b"FATAL EXCEPTION" not in runtime, "Runtime crash during Android 10 installation/theme test"
    receipt = {"result":"passed", "androidApi":29, "apkSha256":hashlib.sha256(apk.read_bytes()).hexdigest(),
               "installedPackage":app["package"], "installedApkSha256":app["sha256"],
               "selfInstaller":True, "lightDarkTested":True, "physicalCarTested":False}
    (output / "tests.json").write_text(json.dumps(receipt, indent=2)+"\n")
    print("PASS: Android 10 signed-catalog search/download, system-confirmed installation, exact APK bytes, installer attribution and light/dark startup; no runtime crash")


if __name__ == "__main__":
    main()
