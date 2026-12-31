"""Store copy remains concise, structured and explicit about setup limits."""
import json
from pathlib import Path
import unittest


class CatalogCopyTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.apps = json.loads((Path(__file__).resolve().parents[1] / "catalog.json").read_text(encoding="utf-8"))["apps"]
        cls.by_project = {app["project"]: app for app in cls.apps}

    def test_all_summaries_are_short_plain_sentences(self):
        for app in self.apps:
            with self.subTest(app=app["project"]):
                summary = app["summary"]
                self.assertLessEqual(len(summary), 80)
                self.assertNotIn("\n", summary)
                self.assertNotIn("<", summary)
                self.assertTrue(summary.endswith("."))

    def test_every_description_and_setup_has_readable_sections(self):
        for app in self.apps:
            for field in ("description", "setup"):
                with self.subTest(app=app["project"], field=field):
                    sections = app[field].split("\n\n")
                    self.assertGreaterEqual(len(sections), 2)
                    for section in sections:
                        heading, separator, paragraph = section.partition("\n")
                        self.assertTrue(separator, "Each section needs a heading")
                        self.assertGreater(len(heading), 2)
                        self.assertLessEqual(len(heading), 48)
                        self.assertTrue(paragraph.strip())
                        self.assertLessEqual(len(paragraph.split()), 80, "Avoid walls of text")
                        self.assertNotIn("<", section, "Catalog copy is plain text, not HTML")

    def test_site_translations(self):
        for app in self.apps:
            for lang in ("he", "ru"):
                with self.subTest(app=app["project"], lang=lang):
                    copy = app["translations"][lang]
                    self.assertTrue(0 < len(copy["summary"]) <= 80)
                    self.assertEqual(set(copy["screenshots"]), {Path(s["src"]).name for s in app.get("screenshots", [])})
                    for shot in copy["screenshots"].values():
                        self.assertTrue(shot["alt"] and shot["caption"])
                    for kind, entry in app["access"].items():
                        if entry["status"] != "none" and entry.get("note"):
                            self.assertTrue(copy["notes"][kind])
                    for field in ("description", "setup"):
                        blocks = copy[field].split("\n\n")
                        self.assertGreaterEqual(len(blocks), 2)
                        for block in blocks:
                            title, body = block.split("\n", 1)
                            self.assertTrue(title.strip() and body.strip())
                            self.assertNotIn("<", block)

    def test_screenshot_requirements_and_limitations_stay_explicit(self):
        app = self.by_project["EZScreenShot"]
        self.assertIn("Protected screenshots", app["summary"])
        for required in ("Android 12+", "Android 14+", "Wireless Debugging", "Shizuku",
                         "does not capture protected screens", "DRM-protected", "without adding extra encryption"):
            self.assertIn(required, app["setup"])

    def test_distinctive_features_survive_localization(self):
        # Each row covers a user decision that was easy to lose when trimming copy.
        checks = {
            "EZScreenShot": [("Auto Capture", "צילום אוטומטי", "автозахват"), ("0–10", "0–10", "от 0 до 10")],
            "EZVolumeSlider": [("calls", "שיחות", "звонками"), ("Bluetooth",) * 3],
            "EZTranslate": [("four versions", "ארבע גרסאות", "четыре варианта"), ("OpenRouter",) * 3],
            "EZCallerId": [("contacts", "אנשי קשר", "контактов")],
            "EZFloatingStocks": [("VIX",) * 3, ("chart", "גרף", "график")],
            "EZRoute": [("50",) * 3, ("six hours", "שש שעות", "шести часов")],
            "EZSystemMonitor": [("overnight", "בלילה", "за ночь")],
            "EZWatchMonitor": [("temperature", "טמפרטורה", "температур")],
            "EZWatchFace1": [("heart rate", "דופק", "пульс")],
            "EZWatchFace5": [("step goal", "יעד הצעדים", "цели по шагам")],
            "EZWatchFace6": [("Google Weather",) * 3],
            "EZAppsStore": [("Android 10",) * 3],
            "EZWearStore": [("Phone link",) * 3],
        }
        for project, features in checks.items():
            app = self.by_project[project]
            for i, lang in enumerate(("en", "he", "ru")):
                with self.subTest(project=project, language=lang):
                    entry = app if lang == "en" else app["translations"][lang]
                    text = (entry["description"] + "\n" + entry["setup"]).casefold()
                    for words in features:
                        self.assertIn(words[i].casefold(), text)

    def test_devswitch_tile_guide_and_views(self):
        app = self.by_project["DevSwitchWear"]
        names = {Path(shot["src"]).name for shot in app["screenshots"]}
        self.assertEqual(names, {"controls.png", "tile-edit.png", "tile-off.png", "tile-hold.png"})
        for copy in [app, *app["translations"].values()]:
            for label in ("Refresh", "Keep awake", "Open app"):
                self.assertIn(label, copy["description"])
            for label in ("DevSwitch", "Power & auto-off", "Needs setup"):
                self.assertIn(label, copy["setup"])

    def test_preview_captions_are_concise_product_copy(self):
        for app in self.apps:
            for shot in app.get("screenshots", []):
                with self.subTest(app=app["project"], image=shot["src"]):
                    self.assertLessEqual(len(shot["caption"]), 180)
                    self.assertNotRegex(shot["caption"], r"(?i)exact (?:release|delivery) APK|test fixture|[0-9]+x[0-9]+|pixel")

    def test_watch_and_provider_limits_stay_explicit(self):
        for number in (1, 2, 4, 5, 6, 7):
            app = self.by_project[f"EZWatchFace{number}"]
            self.assertIn("Wear OS 5", app["setup"])
            self.assertIn("select this one", app["setup"])
            for entry in [app, *app["translations"].values()]:
                self.assertNotRegex(entry["setup"], r"STEP_COUNT|GOAL_PROGRESS|Watch Face Format")
        self.assertIn("Celsius", self.by_project["EZWatchFace6"]["description"])
        self.assertIn("probability", self.by_project["EZWatchFace6"]["description"])
        self.assertIn("not GPS", self.by_project["EZWatchFace7"]["description"])

    def test_account_and_identity_warnings_stay_explicit(self):
        self.assertIn("unofficial", self.by_project["EZCallerId"]["setup"])
        self.assertIn("charges", self.by_project["EZTranslate"]["setup"])
        self.assertIn("do not transfer", self.by_project["EZTranslate"]["setup"])
        self.assertIn("do not transfer", self.by_project["DevSwitchWear"]["setup"])
        self.assertIn("not Android Auto", self.by_project["EZVolumeSlider"]["description"])


if __name__ == "__main__":
    unittest.main()
