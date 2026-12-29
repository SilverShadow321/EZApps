"""Regression coverage for the website-only screenshot publishing path."""
import base64
import copy
from pathlib import Path
import tempfile
import unittest
from site_screenshots import validated_screenshots, sanitize_repository_landing


class ScreenshotsTest(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.root = Path(self.folder.name)
        path = self.root / "screenshots/EZExample/home.png"
        path.parent.mkdir(parents=True)
        path.write_bytes(base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="))
        self.app = {"project": "EZExample", "screenshots": [{"src": "screenshots/EZExample/home.png", "width": 1, "height": 1, "alt": "Home screen", "caption": "Emulator screenshot", "version": "1.0"}]}

    def test_optional_screenshots_and_independent_copy(self):
        self.assertEqual([], validated_screenshots({"project": "EZNew"}, self.root))
        shots = validated_screenshots(self.app, self.root)
        shots[0]["caption"] = "changed"
        self.assertEqual("Emulator screenshot", self.app["screenshots"][0]["caption"])

    def test_reject_unreviewed_paths_dimensions_and_descriptions(self):
        for change in [{"src": "../private.png"}, {"src": "https://example.com/image.png"},
                       {"src": "screenshots/Other/home.png"}, {"width": 2}, {"width": True},
                       {"caption": ""}, {"alt": " "}, {"version": ""}, {"extra": "field"}]:
            app = copy.deepcopy(self.app)
            app["screenshots"][0].update(change)
            with self.assertRaises(ValueError):
                validated_screenshots(app, self.root)

    def test_reject_duplicates(self):
        self.app["screenshots"] *= 2
        with self.assertRaises(ValueError):
            validated_screenshots(self.app, self.root)

    def test_four_distinct_views_fit_but_five_do_not(self):
        shots = self.app["screenshots"]
        for i in range(1, 5):
            src = f"screenshots/EZExample/tile-{i}.png"
            (self.root / src).write_bytes((self.root / shots[0]["src"]).read_bytes())
            shots.append(dict(shots[0], src=src))
            if i == 3:
                self.assertEqual(4, len(validated_screenshots(self.app, self.root)))
        with self.assertRaises(ValueError):
            validated_screenshots(self.app, self.root)

    def test_landing_cleanup_is_idempotent(self):
        page = self.root / "repo/index.html"
        page.parent.mkdir()
        page.write_text('Android apps. Published by Silver Shadow. <span style="float:right;width:100px;margin-left:.5em;"><a href="index.png">QR</a></span> scan the QR code (click it to enlarge) or use this link: <a href="https://silvershadow321.github.io/EZApps/repo?fingerprint=PIN">repo</a>', encoding="utf-8")
        sanitize_repository_landing(self.root)
        text = page.read_text(encoding="utf-8")
        self.assertNotIn("Silver Shadow", text)
        self.assertNotIn("github.io", text)
        self.assertNotIn("index.png", text)
        self.assertIn("https://ezapp.store/repo?fingerprint=PIN", text)
        sanitize_repository_landing(self.root)
        self.assertEqual(text, page.read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
