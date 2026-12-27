"""Exercise the release watch store on an existing emulator; never touches a physical watch."""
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
MONITOR = "com.silvershadow.ezwatchmonitor"
ACTIVITY = PACKAGE + "/de.needanapp.myzel.wear.MainActivity"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--serial", required=True)
    parser.add_argument("--apk", required=True, type=Path)
    parser.add_argument("--adb", default="adb")
    parser.add_argument("--older-monitor", type=Path,
                        help="Verified older monitor APK for real installed/available version and update layout tests")
    args = parser.parse_args()
    catalog = json.loads((ROOT / "public/catalog.json").read_text(encoding="utf-8"))
    watch_count = len([app for app in catalog["apps"] if app["platform"] == "Watch"])
    count_label = f"{watch_count} watch apps"
    assert args.serial.startswith("emulator-"), "Physical-device testing is not authorized by this script"
    output = ROOT / ".private/wear-store-tests"
    output.mkdir(exist_ok=True)
    (output / "tests.json").unlink(missing_ok=True)

    def adb(*command, check=True):
        return subprocess.run([args.adb, "-s", args.serial, *map(str, command)], capture_output=True, check=check, timeout=45)

    def shell(*command, check=True):
        return adb("shell", *command, check=check).stdout.decode(errors="replace")

    def tree(name="screen", allow_busy=False):
        # A download/installer transition can keep accessibility busy. During
        # deadline-bound polling, an unavailable fresh tree means "not ready",
        # not failure or success. UI actions/text assertions still need a tree.
        for _ in range(1 if allow_busy else 8):
            capture = adb("shell", "uiautomator", "dump", "/sdcard/ez-wear-store.xml", check=False)
            result = (capture.stdout + capture.stderr).decode(errors="replace")
            if "dumped" in result:
                xml = adb("exec-out", "cat", "/sdcard/ez-wear-store.xml").stdout
                try:
                    root = ET.fromstring(xml)
                    (output / (name + ".xml")).write_bytes(xml)
                    return root
                except ET.ParseError:
                    pass
            with (output / "ui-capture.log").open("a", encoding="utf-8") as log:
                log.write(result + "\n")
            time.sleep(.4)
        if allow_busy:
            return ET.Element("hierarchy")
        raise AssertionError("Could not capture a fresh watch UI hierarchy")

    def texts(root):
        return "\n".join(n.get("text", "") + " " + n.get("content-desc", "") for n in root.iter())

    size = shell("wm", "size")
    width, height = map(int, re.findall(r"(\d+)x(\d+)", size)[-1])

    def scroll(down=True):
        start, end = ((0.78, 0.28) if down else (0.28, 0.78))
        shell("input", "swipe", str(width // 2), str(int(height * start)), str(width // 2), str(int(height * end)), "350")

    def tap(label, exact=False, seek=True):
        for attempt in range(14 if seek else 1):
            root = tree()
            parents = {c: p for p in root.iter() for c in p}
            for node in root.iter():
                values = [node.get("text", ""), node.get("content-desc", "")]
                if not any(value == label if exact else label in value for value in values):
                    continue
                target = node
                while target.get("clickable") != "true" and target in parents:
                    target = parents[target]
                if target.get("clickable") != "true" or target.get("enabled") != "true":
                    continue
                # TransformingLazyColumn may expose a clipped/look-ahead card's
                # parent bounds. Touch the actually visible label, not a parent
                # centre that can overlap a neighbouring transformed card.
                coords = list(map(int, re.findall(r"\d+", node.get("bounds", ""))))
                if len(coords) == 4 and coords[2] > coords[0] and coords[3] > coords[1]:
                    x, y = (coords[0] + coords[2]) // 2, (coords[1] + coords[3]) // 2
                    if 0.12 * height < y < 0.88 * height:
                        shell("input", "tap", x, y)
                        time.sleep(.35)
                        return True
            if seek:
                scroll(attempt < 7)
        return False

    def wait_text(value, seconds=45):
        deadline = time.monotonic() + seconds
        while time.monotonic() < deadline:
            if value in texts(tree()):
                return True
            time.sleep(0.5)
        return False

    def see(value):
        for _ in range(9):
            if value in texts(tree()):
                return True
            scroll()
        return False

    def launch():
        shell("am", "start", "-W", "-f", "0x10008000", "-n", ACTIVITY)
        time.sleep(1)

    def screenshot(name):
        (output / (name + ".png")).write_bytes(adb("exec-out", "screencap", "-p").stdout)

    original_timeout = shell("settings", "get", "system", "screen_off_timeout").strip()
    original_airplane = shell("settings", "get", "global", "airplane_mode_on").strip()
    animation_scales = {key: shell("settings", "get", "global", key).strip()
                        for key in ["window_animation_scale", "transition_animation_scale", "animator_duration_scale"]}
    backup = None
    monitor_removed = False
    results = []
    try:
        # UIAutomator waits for idle; continuous progress/system-install animations
        # can prevent capture despite a healthy app. This fixture is emulator-only.
        for key in animation_scales:
            shell("settings", "put", "global", key, "0")
        shell("settings", "put", "system", "screen_off_timeout", "600000")
        shell("input", "keyevent", "KEYCODE_WAKEUP")
        shell("wm", "dismiss-keyguard")
        assert "Success" in adb("install", "-r", args.apk).stdout.decode()
        adb("logcat", "-c")
        launch()
        assert wait_text(count_label), "Watch-only catalog did not load"
        assert wait_text("Checked", 60), "Live signed catalog refresh did not complete"
        screenshot("home")
        results.append(f"exactly {watch_count} watch apps; signed live catalog refreshed")
        watch_apps = sorted([app for app in catalog["apps"] if app["platform"] == "Watch"],
                            key=lambda app: app["name"].casefold())
        for target in watch_apps:
            assert tap(target["name"], exact=True), "Missing card: " + target["name"]
            installed_info = shell("dumpsys", "package", target["package"])
            installed_code = re.search(r"versionCode=(\d+)", installed_info)
            if installed_code and int(installed_code.group(1)) > target["versionCode"]:
                installed_name = re.search(r"versionName=([^\r\n]+)", installed_info).group(1).strip()
                assert see("Installed v" + installed_name), "Actual newer installed version missing"
                assert see("Newer version installed"), "Missing newer-installed status"
                detail = texts(tree("newer-installed"))
                assert "Catalog v" not in detail and "Update v" not in detail, detail
                screenshot("newer-installed")
                results.append("newer installed version hides older Catalog and Update lines")
            else:
                assert see("v" + target["version"]), "Wrong detail version: " + target["name"]
            shell("input", "keyevent", "KEYCODE_BACK")
            assert wait_text(count_label, 5), "System Back did not return to apps"
            print("PASS card/version/Back: " + target["name"], flush=True)
        results.append(f"all {watch_count} alphabetically ordered app cards, version details and system Back actions")
        assert tap("EZ Watch Face 1"), "Face 1 card missing"
        assert see("After installing"), "Face setup guidance missing"
        screenshot("face-detail")
        assert tap("Back to apps", exact=True), "Scrollable detail Back to apps action missing"
        assert tap("Settings", exact=True)
        screenshot("settings")
        assert tap("Install permission", exact=True), "Settings permission action missing"
        time.sleep(1)
        shell("input", "keyevent", "KEYCODE_BACK")
        launch()
        # Permission-screen availability is vendor-specific; opening/cancelling it must not crash.
        if not see("Store settings"):
            assert tap("Settings", exact=True)
        shell("pm", "grant", PACKAGE, "android.permission.BLUETOOTH_CONNECT")
        assert tap("Phone link", exact=True), "Phone-link navigation missing"
        assert see("Back to store"), "Phone-link page did not open"
        assert tap("Back to store", exact=True)
        results.append("settings install-permission action and optional phone-link/back navigation")
        # Returning from the optional phone companion opens the store home.
        if wait_text(count_label, 5):
            assert tap("Settings", exact=True)
        assert tap("Back to apps", exact=True)
        results.append("round-screen app details, face guidance, scrollable settings and navigation")

        # Offline refresh must retain the verified catalog rather than replacing it with an empty list.
        shell("cmd", "connectivity", "airplane-mode", "enable")
        assert tap("Refresh", exact=True)
        launch()
        assert wait_text("Could not refresh", 65), "Offline error did not finish correctly"
        launch()
        assert wait_text(count_label), "Cached apps disappeared offline"
        screenshot("offline")
        results.append(f"offline refresh retains {watch_count} watch apps and reports failure")
        shell("cmd", "connectivity", "airplane-mode", "disable")
        time.sleep(3)
        assert tap("Refresh", exact=True)
        launch()
        assert wait_text("Checked", 60)

        # Match the upstream one-time permission grant, explicitly restricted to this emulator.
        shell("appops", "set", PACKAGE, "REQUEST_INSTALL_PACKAGES", "allow")
        shell("pm", "grant", PACKAGE, "android.permission.POST_NOTIFICATIONS", check=False)
        shell("am", "force-stop", PACKAGE)
        launch()
        assert wait_text(count_label)
        results.append("cold restart retains catalog and refreshed permission state")

        existing = shell("pm", "path", MONITOR, check=False).strip()
        if existing.startswith("package:"):
            backup = output / "monitor-before-test.apk"
            adb("pull", existing.split("package:", 1)[1], backup)
            assert "Success" in adb("uninstall", MONITOR).stdout.decode()
            monitor_removed = True
        shell("am", "force-stop", PACKAGE)
        launch()
        assert tap("EZ Watch Monitor"), "Monitor card missing"
        shell("appops", "set", PACKAGE, "REQUEST_INSTALL_PACKAGES", "deny")
        shell("am", "force-stop", PACKAGE)
        launch()
        assert tap("EZ Watch Monitor")
        assert see("Allow installs"), "Missing install-permission action"
        screenshot("permission-required")
        shell("appops", "set", PACKAGE, "REQUEST_INSTALL_PACKAGES", "allow")
        shell("am", "force-stop", PACKAGE)
        launch()
        assert tap("EZ Watch Monitor")
        assert tap("Install", exact=True)
        deadline = time.monotonic() + 100
        pending = False
        while time.monotonic() < deadline:
            # Detect the actual focused system activity rather than waiting for
            # accessibility idle while the download transitions to confirmation.
            windows = shell("dumpsys", "window")
            if re.search(r"mCurrentFocus=[^\n]*(?:com\.google\.android\.packageinstaller|com\.android\.packageinstaller)/", windows):
                pending = True
                (output / "pending-confirmation-focus.txt").write_text(windows, encoding="utf-8")
                screenshot("pending-confirmation")
                break
            time.sleep(0.5)
        assert pending, "First download did not reach system confirmation"
        # Simulate process reclamation, not force-stop (which intentionally revokes PendingIntents).
        shell("input", "keyevent", "KEYCODE_HOME")
        time.sleep(1)
        shell("am", "kill", PACKAGE)
        time.sleep(1)
        assert not shell("pidof", PACKAGE, check=False).strip(), "Store was not eligible for background process reclamation"
        launch()
        assert wait_text("Android approval needed"), "Pending session did not survive process recreation"
        screenshot("recovered-installation")
        assert tap("Cancel", exact=True), "Recovered session cannot be cancelled"
        assert wait_text("Installation cancelled"), "Cancel did not clear pending installation"
        assert not shell("pm", "path", MONITOR, check=False).strip().startswith("package:"), "Cancelled app was installed"
        results.append("install-permission denial is actionable; pending confirmation survives process death and cancels cleanly")
        launch()
        assert tap("EZ Watch Monitor")
        assert tap("Install", exact=True), "Install action missing"
        deadline = time.monotonic() + 100
        installed = False
        while time.monotonic() < deadline:
            if shell("pm", "path", MONITOR, check=False).strip().startswith("package:"):
                installed = True
                break
            root = tree("install-progress", allow_busy=True)
            if "com.google.android.packageinstaller" in ET.tostring(root, encoding="unicode") or "com.android.packageinstaller" in ET.tostring(root, encoding="unicode"):
                if not tap("Install", exact=True, seek=False):
                    scroll()
            elif "Open Android installer" in texts(root):
                tap("Open Android installer", exact=True, seek=False)
            time.sleep(0.5)
        assert installed, "Direct download/system installation did not finish; inspect private artifacts"
        owner = shell("pm", "list", "packages", "-i", MONITOR)
        assert "installer=" + PACKAGE in owner, owner
        launch()
        assert wait_text("installed", 15) or wait_text("Installed", 15)
        screenshot("installed")
        results.append("direct HTTPS APK download, package/hash/signer validation, system confirmation and installer attribution")
        services = shell("dumpsys", "activity", "services", PACKAGE)
        assert "StoreDownloadService" not in services, "Download service leaked after completion"
        power = shell("dumpsys", "power")
        active_locks = re.search(r"Wake Locks:.*?(?=Suspend Blockers:)", power, re.S)
        assert active_locks and "EZWearStore:download" not in active_locks.group(), "Download wake lock leaked"
        results.append("download service stops and temporary wake lock is released")
        versions_tested = False
        if args.older_monitor:
            # Deliberately reset only this synthetic emulator app, never the watch.
            target = next(app for app in catalog["apps"] if app["project"] == "EZWatchMonitor")
            assert "Success" in adb("uninstall", MONITOR).stdout.decode()
            monitor_removed = True
            assert "Success" in adb("install", args.older_monitor).stdout.decode()
            info = shell("dumpsys", "package", MONITOR)
            old_name = re.search(r"versionName=([^\r\n]+)", info).group(1).strip()
            old_code = int(re.search(r"versionCode=(\d+)", info).group(1))
            assert old_code < target["versionCode"]
            shell("am", "force-stop", PACKAGE)
            launch()
            assert tap("EZ Watch Monitor", exact=True)
            initial = texts(tree("compact-update"))
            assert "Installed v" + old_name in initial, "Actual installed version missing above fold"
            assert "Update v" + target["version"] in initial, "Available update version missing above fold"
            buttons = [node for node in tree().iter() if node.get("text") == "Update"]
            assert any((bounds := list(map(int, re.findall(r"\d+", node.get("bounds", ""))))) and
                       len(bounds) == 4 and bounds[3] > bounds[1] and
                       height * .12 < (bounds[1] + bounds[3]) / 2 < height * .88
                       for node in buttons), "Update action is too far below versions"
            screenshot("compact-update")
            assert tap("Update", exact=True, seek=False)
            deadline = time.monotonic() + 100
            android_approval_seen = False
            while time.monotonic() < deadline:
                info = shell("dumpsys", "package", MONITOR)
                if f"versionCode={target['versionCode']} " in info:
                    break
                root = tree("compact-update-progress", allow_busy=True)
                assert "Confirm install" not in texts(root), "Redundant store confirmation returned"
                if any("packageinstaller" in node.get("package", "") for node in root.iter()):
                    android_approval_seen = True
                    if not tap("Update", exact=True, seek=False) and not tap("Install", exact=True, seek=False):
                        scroll()
                elif "Open Android installer" in texts(root):
                    tap("Open Android installer", exact=True, seek=False)
                time.sleep(.5)
            else:
                raise AssertionError("Version-labelled update did not install")
            assert android_approval_seen, "Externally installed fixture did not exercise Android approval fallback"
            launch()
            assert see("Installed v" + target["version"]), "Installed version did not refresh after update"
            # Reopening after system installation may restore home instead of
            # details. Both surfaces must agree; Up to date belongs to details.
            if not any(node.get("text") == "Up to date" for node in tree().iter()):
                assert tap("EZ Watch Monitor", exact=True)
            assert see("Up to date"), "Updated app status incorrect"
            screenshot("versions-current")
            versions_tested = True
            results.append("actual older/new versions, above-fold compact Update action and installed-version refresh after real update")

            # Controlled eligibility fixture: Android's shell sets installer-of-record
            # on an older, originally signed APK. The fresh-install test above already
            # verifies that real store sessions establish this same attribution.
            # This is emulator setup, not a product installation mechanism.
            assert "Success" in adb("uninstall", MONITOR).stdout.decode()
            assert "Success" in adb("install", "-i", PACKAGE, args.older_monitor).stdout.decode()
            assert "installer=" + PACKAGE in shell("pm", "list", "packages", "-i", MONITOR)
            shell("am", "force-stop", PACKAGE)
            launch()
            assert tap("EZ Watch Monitor", exact=True)
            assert tap("Update", exact=True, seek=False)
            deadline = time.monotonic() + 100
            while time.monotonic() < deadline:
                windows = shell("dumpsys", "window")
                assert not re.search(r"mCurrentFocus=[^\n]*packageinstaller/", windows), \
                    "Eligible store-owned update unexpectedly opened Android confirmation"
                info = shell("dumpsys", "package", MONITOR)
                if f"versionCode={target['versionCode']} " in info:
                    break
                time.sleep(.25)
            else:
                raise AssertionError("Store-owned update did not finish without another approval")
            assert wait_text("installed", 15) or wait_text("Installed", 15)
            current = texts(tree("unattended-update-complete"))
            assert "Confirm install" not in current and "Open Android installer" not in current
            screenshot("unattended-update-complete")
            results.append("eligible store-attributed update completes without Android dialog or redundant store confirmation (emulator fixture)")
        log = adb("logcat", "-d", "-s", "AndroidRuntime:E").stdout
        (output / "runtime.log").write_bytes(log)
        assert ("Process: " + PACKAGE).encode() not in log, "Store runtime crash"
        receipt = {"result": "passed", "apkSha256": hashlib.sha256(args.apk.read_bytes()).hexdigest(),
                   "checks": results, "serial": args.serial, "physicalWatchTested": False,
                   "versionLabelsTested": versions_tested, "compactUpdateTested": versions_tested}
        (output / "tests.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
        print("PASS: " + "; ".join(results))
    finally:
        for key, value in animation_scales.items():
            if value == "null":
                shell("settings", "delete", "global", key, check=False)
            else:
                shell("settings", "put", "global", key, value, check=False)
        if original_airplane != "1":
            shell("cmd", "connectivity", "airplane-mode", "disable", check=False)
        shell("settings", "put", "system", "screen_off_timeout", original_timeout, check=False)
        if monitor_removed and backup and backup.is_file():
            adb("install", "-r", backup, check=False)


if __name__ == "__main__":
    main()
