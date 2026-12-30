"""Release updates must not leave stale installer or GPL-source fallbacks."""
from pathlib import Path
import tempfile
import json
from site_version import sync_version
import unittest
from site_content import updated_links, validate_static_links


class SiteContentTest(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.root = Path(self.folder.name)
        self.store = {"download": "installers/current.apk", "source": "sources/store.zip"}
        self.apps = {"Example": {"source": "https://example.org/sources/current.zip"}}
        for name in ("installers/current.apk", "sources/store.zip", "sources/current.zip"):
            path = self.root / name
            path.parent.mkdir(exist_ok=True)
            path.touch()

    def test_updates_both_attribute_orders(self):
        text = '<a href="old.apk" data-store-field="download">Install</a><a data-app-source="Example" href="old.zip">Source</a>'
        actual = updated_links(text, self.store, self.apps, self.root)
        self.assertIn('href="installers/current.apk"', actual)
        self.assertIn('href="sources/current.zip"', actual)
        self.assertEqual(actual, updated_links(actual, self.store, self.apps, self.root))

    def test_does_not_change_other_links_or_text(self):
        text = '<a href="privacy.html">Privacy</a>Download information'
        self.assertEqual(text, updated_links(text, self.store, self.apps, self.root))

    def test_rejects_missing_unknown_and_unsafe_targets(self):
        for field, value in (("download", "../private.apk"), ("download", "https://example.org/file.apk"),
                             ("download", "installers/missing.apk"), ("unknown", "installers/current.apk")):
            store = dict(self.store)
            if field != "unknown":
                store[field] = value
            with self.subTest(field=field, value=value), self.assertRaises(ValueError):
                updated_links(f'<a data-store-field="{field}" href="old.apk">Install</a>', store, self.apps, self.root)
        with self.assertRaises(ValueError):
            updated_links('<a data-app-source="Missing" href="old.zip">Source</a>', self.store, self.apps, self.root)

    def test_requires_static_href(self):
        with self.assertRaises(ValueError):
            updated_links('<a data-store-field="download">Install</a>', self.store, self.apps, self.root)

    def test_website_follows_design_and_not_package_updates(self):
        with tempfile.TemporaryDirectory() as tmp:
            site = Path(tmp) / "public"
            (site / "repo").mkdir(parents=True)
            (site.parent / "store").mkdir()
            (site.parent / "store/website.json").write_text(json.dumps({"version": "1.2.4", "siteSha256": ""}))
            (site / "repo/index.html").write_text('<link href="../style.css?v=1.2.4">')
            for page in ("index.html", "privacy.html"):
                (site / page).write_text('<small class="site-version" dir="ltr">v1.2.4</small>'
                                        '<a href="installers/a.apk" data-store-field="download">Install</a>')
            self.assertEqual(sync_version(site, write=True), "1.2.5")
            for page in ("index.html", "privacy.html"):
                f = site / page
                f.write_text(f.read_text().replace("a.apk", "b.apk"))
            (site / "catalog.json").write_text('{"version":"2.0"}')
            self.assertEqual(sync_version(site, write=True), "1.2.5")
            (site / "style.css").write_text("body { color: blue }")
            with self.assertRaises(ValueError):
                sync_version(site)
            self.assertEqual(sync_version(site, write=True), "1.2.6")
            self.assertEqual(sync_version(site), "1.2.6")

    def test_published_fallbacks_match_release_metadata(self):
        validate_static_links()


if __name__ == "__main__":
    unittest.main()
