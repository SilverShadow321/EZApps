"""Reviewed privilege requirements remain explicit across the single catalog."""
import copy
import json
from pathlib import Path
import unittest

from catalog_rules import validated_access


class AccessSetupTest(unittest.TestCase):
    def setUp(self):
        self.apps = json.loads((Path(__file__).resolve().parents[1] / "catalog.json").read_text(encoding="utf-8"))["apps"]

    def test_every_app_has_explicit_reviewed_requirements(self):
        for app in self.apps:
            self.assertEqual(validated_access(app), app["access"])

    def test_missing_or_invalid_status_is_not_assumed_unnecessary(self):
        for access in [None, {}, {"adb": {"status": "unknown"}, "shizuku": {"status": "none"}}]:
            with self.assertRaises(ValueError):
                validated_access({"project": "Example", "access": access})

    def test_required_adb_has_commands_and_none_has_no_commands(self):
        example = next(app for app in self.apps if app["project"] == "DevSwitchWear")
        for status, commands in [("required", []), ("none", ["adb shell example"])]:
            app = copy.deepcopy(example)
            app["access"]["adb"] = {"status": status, "commands": commands}
            with self.assertRaises(ValueError):
                validated_access(app)

    def test_commands_only_authorize_the_documented_app(self):
        for app in self.apps:
            for command in app["access"]["adb"].get("commands", []):
                self.assertIn(app["package"], command)
                self.assertNotIn("reset", command)
                self.assertNotIn("batterystats --", command)

    def test_watch_monitor_and_faces_do_not_require_shizuku(self):
        for app in self.apps:
            if app["platform"] == "Watch":
                self.assertEqual(app["access"]["shizuku"]["status"], "none")
            if app["project"].startswith("EZWatchFace"):
                self.assertEqual(app["access"]["adb"]["status"], "none")


if __name__ == "__main__":
    unittest.main()
