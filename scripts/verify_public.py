"""Check the public deployment, signed index and every advertised file."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import zipfile
from public_privacy import assert_public_text
from catalog_rules import validate_package_variants, validated_access
from site_screenshots import validated_screenshots
from site_content import validate_static_links

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "public"
REPO = SITE / "repo"


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def check_file(entry, parent=REPO):
    path = (parent / entry["name"].lstrip("/")).resolve()
    assert path.is_relative_to(parent.resolve()), "Path outside repository"
    assert path.is_file(), f"Missing {path.name}"
    assert path.stat().st_size == entry["size"], f"Size mismatch: {path.name}"
    assert digest(path) == entry["sha256"], f"Hash mismatch: {path.name}"


def main():
    catalog = json.loads((SITE / "catalog.json").read_text(encoding="utf-8"))
    source_catalog = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
    sources = {app["project"]: app for app in source_catalog["apps"]}
    validate_static_links()
    advertised_screenshots = set()
    index = json.loads((REPO / "index-v2.json").read_text(encoding="utf-8"))
    validate_package_variants(catalog["apps"])
    result = subprocess.run(["jarsigner", "-verify", str(REPO / "entry.jar")], capture_output=True, text=True)
    assert result.returncode == 0 and "jar verified" in result.stdout.lower(), "Repository signature failed"
    cert = subprocess.run(["keytool", "-printcert", "-jarfile", str(REPO / "entry.jar")], capture_output=True, text=True, check=True).stdout
    fingerprint = re.search(r"SHA256:\s*([A-Fa-f0-9:]+)", cert).group(1).replace(":", "").upper()
    assert fingerprint == catalog["fingerprint"], "Repository key changed"
    assert fingerprint == (ROOT / "repo-fingerprint.txt").read_text().strip(), "Repository trust pin changed"
    with zipfile.ZipFile(REPO / "entry.jar") as signed:
        entry = json.loads(signed.read("entry.json"))
    check_file(entry["index"])
    assert set(index["packages"]) == {app["package"] for app in catalog["apps"]}, "Catalog/index mismatch"
    for app in catalog["apps"]:
        assert app.get("translations", {}) == sources[app["project"]].get("translations", {}), "Website translations diverged"
        for field in ("name", "summary", "description", "setup", "license"):
            assert app[field] == sources[app["project"]][field], "Website product copy diverged from maintainer catalog"
        assert app.get("access") == validated_access(sources[app["project"]]), "Website access setup diverged from maintainer catalog"
        screenshots = validated_screenshots(sources[app["project"]])
        assert app.get("screenshots", []) == screenshots, "Website screenshots diverged from maintainer catalog"
        advertised_screenshots.update(shot["src"] for shot in screenshots)
        assert re.fullmatch(r"com\.silvershadow\.[a-z][a-z0-9]*", app["package"]), "Unreviewed app namespace"
        path = SITE / app["download"]
        assert digest(path) == app["sha256"]
        assert (SITE / app["icon"]).is_file()
        package = index["packages"][app["package"]]
        description = package["metadata"]["description"]["en-US"]
        # Both variants share a single package listing. The signed index shows the
        # phone listing, while the website checks both device listings above.
        if app["project"] == "EZWearStore":
            assert app["package"] == sources["EZAppsStore"]["package"]
            assert "EZ Wear Store" not in description and "Watch page" not in description
        else:
            assert app["description"] in description and app["setup"] in description, "Signed repository product copy diverged"
            assert package["metadata"]["summary"]["en-US"] == app["summary"], "Signed repository summary diverged"
        versions = list(package["versions"].values())
        expected = {a["sha256"] for a in catalog["apps"] if a["package"] == app["package"]}
        assert {v["file"]["sha256"] for v in versions} == expected
        version = next(v for v in versions if v["file"]["sha256"] == app["sha256"])
        check_file(version["file"])
        assert version["file"]["sha256"] == app["sha256"]
        assert version["manifest"]["versionCode"] == app["versionCode"]
        assert app["signer"] in version["manifest"]["signer"]["sha256"]
        features = [feature["name"] for feature in version["manifest"].get("features", [])]
        assert (app["platform"] == "Watch") == ("android.hardware.type.watch" in features)
        if app["source"]:
            assert (SITE / "sources" / app["source"].split("/")[-1]).is_file()
    forbidden_names = re.compile(r"(^|/)(\.private|\.env|firebase-debug\.log|config\.yml)(/|$)|\.(jks|keystore|p12|pem)$", re.I)
    token_patterns = re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|1//[A-Za-z0-9_-]{50,}")
    for path in SITE.rglob("*"):
        if not path.is_file():
            continue
        relative = path.relative_to(SITE).as_posix()
        assert not forbidden_names.search(relative), f"Private file in deployment: {relative}"
        if path.suffix in {".json", ".html", ".js", ".css", ".txt", ".yml", ".md"}:
            assert_public_text(path.read_text(encoding="utf-8"), relative)
            assert not token_patterns.search(path.read_text(encoding="utf-8")), f"Credential-like content in {relative}"
        if path.suffix == ".zip":
            if path.name.startswith("EZAppsStore-") and path.name.endswith("-source.zip"):
                from verify_store import verify_source
                verify_source(path)
                continue
            with zipfile.ZipFile(path) as source:
                for item in source.infolist():
                    assert item.filename == ".github/ISSUE_TEMPLATE/config.yml" or not forbidden_names.search(item.filename), "Private file in source archive"
                    assert not item.filename.startswith("/") and ".." not in Path(item.filename).parts
                    if Path(item.filename).suffix in {".kt", ".kts", ".java", ".json", ".xml", ".yml", ".properties", ".ps1", ".md", ".txt"}:
                        assert_public_text(source.read(item).decode("utf-8", errors="replace"), item.filename, source_archive=True)
                        assert not token_patterns.search(source.read(item).decode("utf-8", errors="replace")), "Credential-like content in source archive"
    if (SITE / "installers/store.json").exists():
        from verify_store import main as verify_store
        verify_store()
        installer = json.loads((SITE / "installers/store.json").read_text(encoding="utf-8"))
        store = next((app for app in catalog["apps"] if app["project"] == "EZAppsStore"), None)
        if store is not None:
            for field in ["package", "versionCode", "version", "sha256", "signer", "bytes"]:
                assert store[field] == installer[field], "Store/catalog self-update metadata mismatch"
            assert (SITE / store["download"]).read_bytes() == (SITE / installer["download"]).read_bytes()
            assert store["source"].endswith("/" + installer["source"]), "Store/catalog source mismatch"
        wear = next((app for app in catalog["apps"] if app["project"] == "EZWearStore"), None)
        if wear is not None:
            assert wear["platform"] == "Watch" and wear["versionCode"] == installer["wearVersionCode"]
            assert wear["sha256"] == installer["wearSha256"] and wear["version"] == installer["wearVersion"]
            assert (SITE / wear["download"]).read_bytes() == (SITE / installer["wearDownload"]).read_bytes()
    actual_screenshots = {path.relative_to(SITE).as_posix() for path in (SITE / "screenshots").rglob("*") if path.is_file()}
    assert actual_screenshots == advertised_screenshots, "Unreviewed or missing screenshot files"
    for page in (SITE / "index.html", SITE / "privacy.html", SITE / "repo/index.html"):
        text = page.read_text(encoding="utf-8")
        assert not re.search(r'Silver Shadow|(?:https?://)?(?:github\.com|silvershadow321\.github\.io)/SilverShadow321|silvershadow321\.github\.io', text, re.I), "Personal branding/link in website HTML"
    assert sum(p.stat().st_size for p in SITE.rglob("*") if p.is_file()) < 900 * 1024 * 1024
    print(f"PASS: {len(catalog['apps'])} APKs, pinned repository signature, index hashes, app identities, watch metadata and public-file checks.")


if __name__ == "__main__":
    main()
