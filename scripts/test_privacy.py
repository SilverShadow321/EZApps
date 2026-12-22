import tempfile
from pathlib import Path
import unittest
import zipfile
from public_privacy import assert_public_text, export_source


class PublicPrivacyTests(unittest.TestCase):
    def test_personal_email_rejected(self):
        with self.assertRaises(ValueError):
            assert_public_text("owner" + "@" + "gmail.com", "fixture")

    def test_no_reply_allowed(self):
        assert_public_text("287698938+SilverShadow321@users.noreply.github.com", "fixture")

    def test_export_is_deterministic_and_preserves_implementation(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            original, one, two = [root / name for name in ("original.zip", "one.zip", "two.zip")]
            with zipfile.ZipFile(original, "w") as source:
                source.writestr("README.md", "Contact owner" + "@" + "gmail.com; host " + "192.168." + "1.42")
                source.writestr("LICENSE", "License and upstream notice")
                source.writestr("wear/src/main/java/Implementation.java", "class Implementation {}")
            export_source(original, one)
            export_source(original, two)
            self.assertEqual(one.read_bytes(), two.read_bytes())
            with zipfile.ZipFile(original) as source, zipfile.ZipFile(one) as output:
                self.assertTrue(set(source.namelist()).issubset(output.namelist()))
                for name in ("LICENSE", "wear/src/main/java/Implementation.java"):
                    self.assertEqual(source.read(name), output.read(name))
                self.assertIn("PUBLIC-SOURCE-NOTICE.md", output.namelist())
                assert_public_text(output.read("README.md").decode(), "fixture", source_archive=True)

    def test_runtime_source_change_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            with zipfile.ZipFile(root / "original.zip", "w") as source:
                source.writestr("wear/src/main/java/Implementation.java", 'String contact = "owner' + '@' + 'gmail.com";')
            with self.assertRaises(ValueError):
                export_source(root / "original.zip", root / "public.zip")


if __name__ == "__main__":
    unittest.main()
