"""Phone-link permission denial and Start/Pause regression, emulator only."""
import argparse
import hashlib
import json
import time

from test_store_navigation import Audit, PACKAGE, ROOT


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--serial", required=True)
    parser.add_argument("--adb", default="adb")
    options = parser.parse_args()
    audit = Audit(options.serial, options.adb, "wear-permissions")
    permission = "android.permission.BLUETOOTH_CONNECT"
    granted_before = permission + ": granted=true" in audit.shell("dumpsys", "package", PACKAGE)
    activity = PACKAGE + "/de.needanapp.myzel.wear.MainActivity"
    receipt = {"result": "failed", "physicalWatchTested": False}

    def launch():
        audit.shell("am", "force-stop", PACKAGE)
        audit.shell("input", "keyevent", "KEYCODE_WAKEUP")
        audit.shell("wm", "dismiss-keyguard")
        audit.shell("am", "start", "-W", "-f", "0x10008000", "-n", activity)
        time.sleep(.8)

    def deny():
        for label in ["Don’t allow", "Don't allow", "Deny"]:
            if audit.tap(label, optional=True):
                return
        raise AssertionError("Expected Android Nearby devices permission dialog")

    try:
        audit.shell("pm", "revoke", PACKAGE, permission)
        audit.shell("pm", "clear-permission-flags", PACKAGE, permission, "user-set", "user-fixed")
        audit.adb("logcat", "-c")
        launch()
        audit.tap("Settings", scroll=True, centered=True)
        audit.tap("Phone link", scroll=True, centered=True)
        deny()
        audit.tap("Start", scroll=True)
        time.sleep(1)
        audit.healthy()
        deny()
        audit.healthy()
        assert any("Nearby devices" in text for text in audit.labels()), "Missing permission guidance"
        audit.tap("Back to store", scroll=True, centered=True)
        audit.healthy()

        audit.shell("pm", "grant", PACKAGE, permission)
        launch()
        audit.tap("Settings", scroll=True, centered=True)
        audit.tap("Phone link", scroll=True, centered=True)
        audit.tap("Start", scroll=True)
        time.sleep(1)
        audit.healthy()
        audit.tap("Pause", scroll=True)
        audit.tap("Back to store", scroll=True, centered=True)
        audit.healthy()
        services = audit.shell("dumpsys", "activity", "services", PACKAGE)
        assert "LinkService" not in services, "Pause left the phone-link service running"
        path = audit.shell("pm", "path", PACKAGE).strip().removeprefix("package:")
        installed = audit.adb("exec-out", "cat", path)
        receipt = {"result": "passed", "apkSha256": hashlib.sha256(installed.stdout).hexdigest(),
                   "checks": ["deny initial Nearby devices request", "Start requests permission again instead of crashing",
                              "denial gives permission guidance", "Start/Pause with granted permission",
                              "Back to store", "Pause releases phone-link service"],
                   "actions": audit.actions, "physicalWatchTested": False}
        (audit.output / "runtime-final.log").write_bytes(audit.adb("logcat", "-d", "-s", "AndroidRuntime:E").stdout)
        print("PASS: denied permission, repeated request, granted Start/Pause, back navigation and service cleanup")
    finally:
        (audit.output / "tests.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
        audit.shell("pm", "grant" if granted_before else "revoke", PACKAGE, permission, check=False)
        launch()


if __name__ == "__main__":
    main()
