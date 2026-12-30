"""Real release-APK button/navigation audit. Only synthetic emulator state is allowed."""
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


class Audit:
    def __init__(self, serial, adb, name):
        assert re.fullmatch(r"emulator-\d+", serial), "Never run on a physical device"
        self.serial, self.adb_path = serial, adb
        self.output = ROOT / ".private" / ("store-navigation-" + serial + "-" + name)
        self.output.mkdir(parents=True, exist_ok=True)
        (self.output / "tests.json").unlink(missing_ok=True)
        self.cases, self.actions, self.inventory = [], [], set()
        self.snapshot = None
        self.snapshot_time = 0
        self.dumps = 0
        self.reused = 0
        self.width, self.height = map(int, re.findall(r"(\d+)x(\d+)", self.shell("wm", "size"))[-1])

    def adb(self, *args, check=True):
        return subprocess.run([self.adb_path, "-s", self.serial, *map(str, args)],
                              capture_output=True, check=check, timeout=70)

    def shell(self, *args, check=True):
        # An input, activity launch or device change invalidates all coordinates.
        self.snapshot = None
        return self.adb("shell", *args, check=check).stdout.decode(errors="replace")

    def clear_logs(self):
        for _ in range(3):
            result = self.adb("logcat", "-c", check=False)
            if result.returncode == 0:
                return
            time.sleep(.6)
        raise AssertionError("Could not clear emulator logs: " + result.stderr.decode(errors="replace")[:180])

    def healthy(self):
        log = self.adb("logcat", "-d", "-s", "AndroidRuntime:E", "ActivityManager:E").stdout.decode(errors="replace")
        if "Process: " + PACKAGE in log or "ANR in " + PACKAGE in log:
            (self.output / "runtime.log").write_text(log, encoding="utf-8")
            raise AssertionError("Store runtime crash/ANR; see private runtime.log")

    def tree(self):
        # Reuse only consecutive read-only observations within one settled frame.
        if self.snapshot is not None and time.monotonic() - self.snapshot_time < .8:
            self.reused += 1
            return self.snapshot
        self.healthy()
        for _ in range(9):
            self.dumps += 1
            result = self.shell("uiautomator", "dump", "/sdcard/ez-store-navigation.xml", check=False)
            if "dumped to:" in result:
                raw = self.adb("exec-out", "cat", "/sdcard/ez-store-navigation.xml").stdout
                try:
                    root = ET.fromstring(raw)
                    (self.output / "last-screen.xml").write_bytes(raw)
                    for node in root.iter("node"):
                        if self.bounds(node):
                            self.inventory.update(v for v in [node.get("text"), node.get("content-desc")] if v)
                    self.snapshot, self.snapshot_time = root, time.monotonic()
                    return root
                except ET.ParseError:
                    pass
            time.sleep(.5)
        raise AssertionError("No fresh UI hierarchy")

    def bounds(self, node):
        values = list(map(int, re.findall(r"\d+", node.get("bounds", ""))))
        if len(values) == 4 and values[2] > values[0] and values[3] > values[1]:
            return values
        return None

    def labels(self):
        return [v for n in self.tree().iter("node") for v in [n.get("text", ""), n.get("content-desc", "")] if v and self.bounds(n)]

    def find(self, label, root=None, prefix=False):
        root = root if root is not None else self.tree()
        return [n for n in root.iter("node") if self.bounds(n) and n.get("enabled") == "true"
                and any(v.casefold().startswith(label.casefold()) if prefix else v.casefold() == label.casefold()
                        for v in [n.get("text", ""), n.get("content-desc", "")])]

    def tap(self, label, *, scroll=False, prefix=False, last=False, optional=False, centered=False, body=False):
        for attempt in range(7 if scroll else 3):
            root = self.tree()
            found = self.find(label, root, prefix)
            parents = {child: parent for parent in root.iter() for child in parent}
            if body and self.width > self.height:
                content = []
                for candidate in found:
                    target = candidate
                    while target.get("clickable") != "true" and target in parents:
                        target = parents[target]
                    b = self.bounds(target)
                    if b and b[2] >= self.width * .25:
                        content.append(candidate)
                found = content
            if found:
                node = found[-1] if last else found[0]
                target = node
                while target.get("clickable") != "true" and target in parents:
                    target = parents[target]
                if target.get("clickable") != "true":
                    if optional:
                        return False
                    raise AssertionError("Label is not an actionable control: " + label)
                if target.get("enabled") == "false":
                    if optional:
                        return False
                    raise AssertionError("Control unexpectedly disabled: " + label)
                b = self.bounds(target) or self.bounds(node)
                if centered and not self.height * .12 < (b[1] + b[3]) / 2 < self.height * .86:
                    if scroll:
                        self.swipe()
                        continue
                    if optional:
                        return False
                    raise AssertionError("Control is clipped at the round-screen edge: " + label)
                self.shell("input", "tap", (b[0] + b[2]) // 2, (b[1] + b[3]) // 2)
                self.actions.append(label)
                time.sleep(.35)
                self.healthy()
                return True
            if label != "Got it" and self.find("Got it", root):
                self.tap("Got it")
                continue
            if not scroll:
                break
            self.swipe()
        if optional:
            return False
        raise AssertionError(f"Visible control missing: {label}; {self.labels()}")

    def swipe(self, up=True, home=False):
        x = int(self.width * (.24 if home and self.width > self.height else .72 if self.width > self.height else .5))
        y1, y2 = int(self.height * .76), int(self.height * .3)
        self.shell("input", "swipe", x, y1 if up else y2, x, y2 if up else y1, 330)
        time.sleep(.25)

    def back(self):
        self.shell("input", "keyevent", "KEYCODE_BACK")
        self.actions.append("Back")
        time.sleep(.35)
        self.healthy()

    def home(self):
        self.shell("am", "force-stop", PACKAGE)
        self.shell("input", "keyevent", "KEYCODE_WAKEUP")
        self.shell("wm", "dismiss-keyguard")
        self.shell("am", "start", "-W", "-n", PACKAGE + "/org.fdroid.MainActivity")
        self.healthy()
        self.tree()

    def destination(self, label):
        self.home()
        root = self.tree()
        direct = label in {"Search", "My apps"} or (
            self.width > self.height and any(self.bounds(n)[2] < self.width * .12 for n in self.find(label, root)))
        if not direct:
            self.tap("More")
        self.tap(label)

    def expect(self, *labels):
        visible = self.labels()
        assert any(v.casefold() in {text.casefold() for text in visible} for v in labels), f"Expected {labels}, saw {visible}"

    def list_check(self):
        self.tap("Got it", optional=True)
        self.expect("Filter", "Filters")
        self.tap("Filter", optional=True) or self.tap("Filters")
        if self.height <= 480:
            # Material's filter sheet initially opens half-height. Expand its
            # actual drag handle before testing controls below the first row.
            handles = self.find("Drag handle")
            if handles:
                bounds = self.bounds(handles[0])
                x = (bounds[0] + bounds[2]) // 2
                self.shell("input", "swipe", x, (bounds[1] + bounds[3]) // 2, x, 40, 400)
        self.expect("Sort by", "Sort", "Name")
        self.tap("Updated")
        self.tap("Name")
        self.tap("Apps compatible with this device", scroll=True)
        self.tap("Apps compatible with this device", scroll=True)
        if self.tap("Categories", optional=True):
            for category in ["Utilities", "System"]:
                if self.tap(category, optional=True):
                    self.tap(category)
                    break
            self.tap("Categories", optional=True)
        self.tap("Save as default", scroll=True)
        self.tap("Clear all filters", optional=True)
        self.back()
        self.healthy()

    def phone_catalog(self):
        self.home()
        self.check_phone_ui()
        self.destination("All apps")
        self.tap("Got it", optional=True)
        self.expect("Filter", "Filters")
        self.assert_phone_results()

    def assert_phone_results(self):
        labels = self.labels()
        assert not any(label.startswith(("EZ Watch Face", "EZ Watch Monitor", "DevSwitch Wear", "EZ Wear Store"))
                       for label in labels), "Wear-only result in phone catalog"

    def check_phone_ui(self):
        labels = self.labels()
        for label in ("Watch", "On watch", "EZ Wear Store", "Set up watch", "Categories", "Device", "Other"):
            assert label not in labels, f"Unexpected phone control: {label}"

    def recent_apps(self):
        self.home()
        self.tap("New and updated")
        self.assert_phone_results()
        self.check_phone_ui()

    def phone_menu(self):
        self.home()
        self.tap("More")
        self.expect("Favorites" if self.height <= 480 else "About")
        self.check_phone_ui()
        self.back()

    def phone_updates(self):
        self.home()
        self.tap("EZ Apps Store", optional=True) or self.tap("EZ App Store")
        self.check_phone_ui()
        self.back()

    def phone_home(self):
        self.home()
        self.expect("App Store")
        self.check_phone_ui()
        self.assert_phone_results()

    def show_all(self):
        self.home()
        for _ in range(12):
            if self.tap("Show all", optional=True):
                self.list_check()
                return
            root = self.tree()
            rows = [self.bounds(n) for n in root.iter("node") if n.get("scrollable") == "true"
                    and self.bounds(n) and self.bounds(n)[3] - self.bounds(n)[1] < self.height * .4]
            assert rows, "Horizontal app carousel missing"
            x1, y1, x2, y2 = rows[0]
            self.shell("input", "swipe", x2 - 25, (y1+y2)//2, x1 + 25, (y1+y2)//2, 350)
        raise AssertionError("Carousel Show all could not be reached")

    def search(self):
        self.destination("Search")
        root = self.tree()
        fields = [n for n in root.iter("node") if n.get("class") == "android.widget.EditText" and self.bounds(n)]
        assert fields, "Search text field missing"
        b = self.bounds(fields[0])
        self.shell("input", "tap", (b[0]+b[2])//2, (b[1]+b[3])//2)
        self.shell("input", "text", "EZ")
        # A reused device can show old watch queries until search results replace history.
        deadline = time.monotonic() + 90
        while time.monotonic() < deadline:
            labels = self.labels()
            if "Recent searches" not in labels and any(label in labels for label in ("EZ Caller ID", "EZ Floating Stocks", "EZ System Monitor")):
                break
            time.sleep(.5)
        else:
            raise AssertionError("Phone search results did not load")
        self.assert_phone_results()
        self.tap("Clear search", optional=True)
        self.back()

    def settings(self):
        self.destination("Settings")
        self.tap("Appearance")
        self.tap("Collapse all", optional=True)
        for label in ["Mode", "Accent color", "Palette", "Surfaces", "Effects", "Size and shape", "Font", "Behavior", "Language"]:
            self.tap(label, scroll=True)
            self.tree()
            if label == "Mode":
                for theme in ["Dark", "Light", "System"]:
                    self.tap(theme)
                for style in ["Classic", "NeedAnApp"]:
                    self.tap(style)
            self.tap(label, optional=True)
        self.back()
        self.tap("Notifications")
        self.tree()
        self.back()
        if self.tap("App icon", optional=True):
            self.tree()
            self.back()
        for label in ["Install and update", "Network", "Privacy", "Backup"]:
            self.tap(label, scroll=True, body=True)
            self.tree()
            children = {
                "Install and update": ["Check for updates", "Automatically install updates", "Installation"],
                "Network": ["Download mirror selection", "Connect via SOCKS proxy"],
                "Backup": ["Create backup", "Restore backup"],
            }.get(label, [])
            for child in children:
                self.tap(child, scroll=True)
                self.tree()
                self.back()
            if label == "Privacy":
                for child in ["Use DNS cache", "Prevent screenshots"]:
                    self.tap(child)
                    self.tap(child)
            self.tap(label, scroll=True, body=True)
        self.tap("Debug log", scroll=True)
        self.tree()
        self.back()

    def repository(self):
        self.destination("Repositories")
        self.tap("EZ Apps")
        self.tap("Got it", optional=True)
        self.expect("Show apps")
        self.tap("Copy", scroll=True)
        self.tap("Show repository QR code")
        self.tree()
        self.back()
        self.tap("Share repository")
        self.tree()
        self.back()
        # Login is an inline form, not a button/dialog.
        if self.tap("Show password", scroll=True, optional=True):
            self.tap("Hide password")
        if self.tap("More options", optional=True):
            self.expect("Delete")
            self.tap("Delete")
            self.tap("Cancel")
        self.destination("Repositories")
        self.tap("EZ Apps")
        self.tap("Show apps")
        self.list_check()
        self.destination("Repositories")
        self.tap("New repository")
        self.tap("With login")
        self.tree()
        self.tap("With login")
        self.back()

    def my_apps(self):
        self.destination("My apps")
        for label in ["Search installed apps", "Sort search", "More options"]:
            if self.tap(label, optional=True):
                self.tree()
                self.back()

    def detail(self):
        self.home()
        self.tap("EZ Caller ID")
        self.expect("EZ Caller ID")
        for _ in range(3):
            self.swipe()
            self.tree()
        for _ in range(3):
            self.swipe(up=False)
        for label in ["Add to favorites", "Remove from favorites"]:
            self.tap(label, optional=True)
        for label in ["More options", "More"]:
            if self.tap(label, optional=True):
                self.tree()
                self.back()
                break

    def compact_destination(self, label):
        self.home()
        root = self.tree()
        node = self.find("More", root)[0]
        parents = {child: parent for parent in root.iter() for child in parent}
        while node.get("clickable") != "true" and node in parents:
            node = parents[node]
        b = self.bounds(node)
        density = int(re.findall(r"(\d+)", self.shell("wm", "density"))[-1])
        assert b and b[3] - b[1] >= 44 * density / 160, "More touch target is clipped on a short screen"
        self.tap("More")
        self.expect("Favorites")
        # Each destination is exercised in its own case; a small-screen menu
        # may legitimately scroll instead of showing every row at once.
        self.tap(label, scroll=True)
        if label == "All apps":
            self.list_check()
        else:
            self.tree()

    def run(self, routes_only=False, compact_only=False, selected=()):
        # This synthetic head-unit fixture also contains the slider project.
        # Its boot-restored overlay must not intercept unrelated store buttons.
        self.shell("am", "force-stop", "com.silvershadow.ezvolumeslider", check=False)
        self.clear_logs()
        cases = [("Phone home", self.phone_home),
                 ("Phone menu", self.phone_menu),
                 ("Phone settings", lambda: (self.destination("Settings"), self.check_phone_ui())),
                 ("More All apps", lambda: (self.destination("All apps"), self.list_check())),
                 ("New apps Show all", self.show_all),
                 ("New and updated", self.recent_apps),
                 ("Phone catalog only", self.phone_catalog)]
        if not routes_only:
            cases += [("Search", self.search), ("My apps", self.my_apps),
                      ("Favorites", lambda: (self.destination("Favorites"), self.tree())),
                      ("Phone store details", self.phone_updates),
                      ("Repositories", self.repository), ("Settings", self.settings),
                      ("About", lambda: (self.destination("About"), self.expect("Version " + json.loads((ROOT / "store/source.json").read_text())["version"]))),
                      ("App details", self.detail)]
        if compact_only:
            assert self.width > self.height and self.height <= 480, "Compact audit needs a short landscape viewport (for example 1280x400)"
            cases = [("Compact " + label, lambda label=label: self.compact_destination(label))
                     for label in ["Favorites", "Repositories", "Settings", "All apps", "About"]]
            cases.append(("Compact phone menu", self.phone_menu))
        if selected:
            missing = set(selected) - {name for name, _ in cases}
            if missing:
                raise ValueError("Unknown navigation checks: " + ", ".join(sorted(missing)))
            cases = [(name, fn) for name, fn in cases if name in selected]
        for name, function in cases:
            self.snapshot = None
            began = time.monotonic()
            self.clear_logs()
            try:
                function()
                self.healthy()
                self.cases.append({"name": name, "result": "passed"})
                print("PASS " + name, flush=True)
            except Exception as error:
                self.cases.append({"name": name, "result": "failed", "error": str(error)})
                (self.output / (re.sub(r"\W+", "-", name) + ".png")).write_bytes(self.adb("exec-out", "screencap", "-p", check=False).stdout)
                print("FAIL " + name + ": " + str(error)[:160], flush=True)
            self.cases[-1]["seconds"] = round(time.monotonic() - began, 2)
        installed = self.shell("pm", "path", PACKAGE).strip().removeprefix("package:")
        info = self.shell("dumpsys", "package", PACKAGE)
        apk = self.adb("exec-out", "su", "0", "cat", installed, check=False)
        result = {"result": "passed" if all(c["result"] == "passed" for c in self.cases) else "failed",
                  "uiDumps": self.dumps, "reusedReads": self.reused,
                  "serial": self.serial, "api": int(self.shell("getprop", "ro.build.version.sdk")),
                  "viewport": [self.width, self.height],
                  "cases": self.cases, "actions": self.actions, "inventory": sorted(self.inventory),
                  "apkSha256": hashlib.sha256(apk.stdout).hexdigest() if apk.returncode == 0 else None,
                  "versionCode": re.search(r"versionCode=(\d+)", info).group(1)}
        (self.output / "runtime-final.log").write_bytes(self.adb("logcat", "-d", "-s", "AndroidRuntime:E", "ActivityManager:E").stdout)
        (self.output / "tests.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
        assert result["result"] == "passed", "One or more actual button/navigation cases failed"
        print(f"PASS: {len(self.cases)} cases, {len(self.actions)} actual actions; no store crash/ANR", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--serial", required=True)
    parser.add_argument("--adb", default="adb")
    parser.add_argument("--name", default="release")
    parser.add_argument("--routes-only", action="store_true")
    parser.add_argument("--compact-only", action="store_true")
    parser.add_argument("--case", action="append", default=[], help="Run one named case. Repeat for more checks.")
    options = parser.parse_args()
    if (options.case or options.routes_only) and options.name in ("release", "compact"):
        options.name = "focused"
    audit = Audit(options.serial, options.adb, options.name)
    # Standard functional-test fixture: avoid transition-idle waits. Restore
    # the emulator's own values even if a button assertion fails.
    scales = {key: audit.shell("settings", "get", "global", key).strip()
              for key in ["window_animation_scale", "transition_animation_scale", "animator_duration_scale"]}
    try:
        for key in scales:
            audit.shell("settings", "put", "global", key, "0")
        audit.run(options.routes_only, options.compact_only, options.case)
    finally:
        for key, value in scales.items():
            if value == "null":
                audit.shell("settings", "delete", "global", key)
            else:
                audit.shell("settings", "put", "global", key, value)
