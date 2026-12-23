"""Publication guards shared by website, phone/car store and watch store."""
import unittest
from catalog_rules import validate_enrollment, validate_update


class CatalogWorkflowTest(unittest.TestCase):
    def app(self, **changes):
        return {"project": "EZExample", "apk": "EZExample-1.0.0.apk", "platform": "Watch", **changes}

    def test_valid_enrollment(self):
        validate_enrollment([self.app()])

    def test_duplicate_project_and_apk(self):
        for change in [{"apk": "other.apk"}, {"project": "Other"}]:
            with self.assertRaises(ValueError):
                validate_enrollment([self.app(), self.app(**change)])

    def test_paths_and_unknown_platform_rejected(self):
        for change in [{"apk": "../private.apk"}, {"apk": "folder/app.apk"},
                       {"project": "../Other"}, {"platform": "Unknown"}]:
            with self.assertRaises(ValueError):
                validate_enrollment([self.app(**change)])

    def previous(self):
        return {"package": "example.app", "signer": "certificate", "versionCode": 7, "sha256": "original"}

    def test_unchanged_apk_and_higher_version_allowed(self):
        validate_update(self.previous(), "example.app", 7, "certificate", "original")
        validate_update(self.previous(), "example.app", 8, "certificate", "new")
        validate_update(None, "new.app", 1, "new certificate", "new")

    def test_identity_changes_rejected(self):
        for package, certificate in [("other.app", "certificate"), ("example.app", "other certificate")]:
            with self.assertRaises(ValueError):
                validate_update(self.previous(), package, 8, certificate, "new")

    def test_version_rollback_and_same_version_replacement_rejected(self):
        for code in [6, 7]:
            with self.assertRaises(ValueError):
                validate_update(self.previous(), "example.app", code, "certificate", "changed")


if __name__ == "__main__":
    unittest.main()
