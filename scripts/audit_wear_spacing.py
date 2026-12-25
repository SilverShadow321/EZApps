"""Measure native round-emulator store layouts; never installs or touches real watches."""
import argparse
import json
from pathlib import Path
import re
import subprocess
import time
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
PACKAGE = "com.silvershadow.ezappsstore"
ACTIVITY = PACKAGE + "/de.needanapp.myzel.wear.MainActivity"


def main():
    parser = argparse.ArgumentParser(__doc__)
    parser.add_argument("--serial", required=True)
    parser.add_argument("--adb", default="adb")
    parser.add_argument("--name", required=True)
    parser.add_argument("--compact", action="store_true")
    parser.add_argument("--large-text", action="store_true", help="Temporarily test font scale 1.3")
    parser.add_argument("--small-watch", action="store_true", help="Temporarily test a 192dp round viewport")
    parser.add_argument("--smoke", action="store_true", help="Skip the expanded long-description checks")
    args = parser.parse_args()
    assert args.serial.startswith("emulator-"), "Emulator only"
    assert re.fullmatch(r"[a-zA-Z0-9_-]+", args.name)
    output = ROOT / ".private/wear-spacing" / args.name
    output.mkdir(parents=True, exist_ok=True)

    def adb(*command):
        return subprocess.run([args.adb, "-s", args.serial, *map(str, command)],
                              capture_output=True, check=True, timeout=45).stdout

    def shell(*command):
        return adb("shell", *command).decode(errors="replace")

    original_density = shell("wm", "density")
    original_font = shell("settings", "get", "system", "font_scale").strip()
    width, height = map(int, re.findall(r"(\d+)x(\d+)", shell("wm", "size"))[-1])
    density = int(re.findall(r"\d+", original_density)[-1]) / 160
    original_timeout = shell("settings", "get", "system", "screen_off_timeout").strip()

    def tree(name=None):
        for _ in range(5):
            if "dumped" in shell("uiautomator", "dump", "/sdcard/ez-spacing.xml"):
                raw = adb("exec-out", "cat", "/sdcard/ez-spacing.xml")
                root = ET.fromstring(raw)
                if name:
                    (output / (name + ".xml")).write_bytes(raw)
                    (output / (name + ".png")).write_bytes(adb("exec-out", "screencap", "-p"))
                return root
        raise AssertionError("UI hierarchy unavailable")

    def bounds(node):
        return list(map(int, re.findall(r"\d+", node.get("bounds", ""))))

    def match(root, label, partial=False):
        return next((node for node in root.iter() if
                     (label in node.get("text", "") if partial else node.get("text") == label)), None)

    def swipe(up=False):
        start, end = (.28, .78) if up else (.78, .28)
        shell("input", "swipe", width // 2, int(height * start), width // 2, int(height * end), 350)
        time.sleep(.25)

    def seek(label, click=False, partial=False, up=False):
        for count in range(18):
            root = tree()
            node = match(root, label, partial)
            if node is not None:
                x1, y1, x2, y2 = bounds(node)
                if x2 > x1 and y2 > y1 and .12 * height < (y1 + y2) / 2 < .88 * height:
                    if click:
                        shell("input", "tap", (x1 + x2) // 2, (y1 + y2) // 2)
                        time.sleep(.4)
                    return count
            swipe(up)
        raise AssertionError("Could not reach " + label)

    def launch():
        shell("am", "force-stop", PACKAGE)
        shell("am", "start", "-W", "-n", ACTIVITY)
        time.sleep(1)

    report = {"serial": args.serial, "screen": [width, height], "density": density,
              "fontScale": original_font, "compact": args.compact}
    try:
        if args.small_watch:
            test_density = round(width / 192 * 160)
            shell("wm", "density", test_density)
            density = test_density / 160
            report["density"] = density
        if args.large_text:
            shell("settings", "put", "system", "font_scale", "1.3")
            report["fontScale"] = "1.3"
        shell("settings", "put", "system", "screen_off_timeout", "600000")
        shell("input", "keyevent", "KEYCODE_WAKEUP")
        launch()
        root = tree("home")
        first = match(root, "DevSwitch Wear")
        assert first is not None, "First catalog card missing"
        report["firstCardLabelTopPx"] = bounds(first)[1]
        parents = {child: parent for parent in root.iter() for child in parent}
        card = first
        while card.get("clickable") != "true" and card in parents:
            card = parents[card]
        x1, y1, x2, y2 = bounds(card)
        report["firstCardTopPx"] = y1
        report["firstCardHeightDp"] = round((y2 - y1) / density, 1)
        assert (y2 - y1) / density >= 48, "Central card touch target smaller than 48dp"
        print("Captured home", flush=True)
        report["homeSettingsSwipes"] = seek("Settings", click=True)
        tree("settings")
        report["settingsBackSwipes"] = seek("Back to apps", click=True)
        if args.compact and not args.smoke:
            seek("Settings", click=True)
            seek("About & help", click=True)
            seek("Signed EZ Apps catalog", partial=True)
            tree("about")
            seek("Hide help", click=True, up=True)
            seek("Back to apps", click=True)
        print("Checked settings/help/back", flush=True)
        seek("EZ Watch Face 3", click=True)
        root = tree("face-detail")
        report["faceDetailVisibleText"] = [n.get("text") for n in root.iter() if n.get("text")]
        report["faceBackSwipes"] = seek("Back to apps", click=True)
        if args.compact and not args.smoke:
            seek("EZ Watch Face 3", click=True)
            seek("Details", click=True)
            tree("face-expanded")
            seek("Hide details", click=True, up=True)
            shell("input", "keyevent", "KEYCODE_BACK")
        print("Checked face detail/back", flush=True)
        launch()
        seek("DevSwitch Wear", click=True)
        tree("app-detail")
        report["appBackSwipes"] = seek("Back to apps", click=True)
        if args.compact and not args.smoke:
            seek("DevSwitch Wear", click=True)
            seek("Details", click=True)
            tree("app-expanded")
            seek("Hide details", click=True, up=True)
            shell("input", "keyevent", "KEYCODE_BACK")
        report["passed"] = True
        print(json.dumps(report, indent=2), flush=True)
        (output / "measurements.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    finally:
        shell("settings", "put", "system", "screen_off_timeout", original_timeout)
        if args.large_text:
            if original_font == "null":
                shell("settings", "delete", "system", "font_scale")
            else:
                shell("settings", "put", "system", "font_scale", original_font)
        if args.small_watch:
            overrides = re.findall(r"Override density:\s*(\d+)", original_density)
            shell("wm", "density", overrides[-1] if overrides else "reset")


if __name__ == "__main__":
    main()
