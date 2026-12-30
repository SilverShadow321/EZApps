"""Verify the separately hosted Myzel edition and complete matching GPL source."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import zipfile
from public_privacy import assert_public_text

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "public"
PACKAGE = "com.silvershadow.ezappsstore"
REPOSITORY = "https://silvershadow321.github.io/EZApps/repo"


def android_tool(name):
    installed = shutil.which(name)
    if installed:
        return installed
    filename = name + (".bat" if name == "apksigner" else ".exe") if os.name == "nt" else name
    for root in [os.environ.get("ANDROID_HOME"), os.environ.get("ANDROID_SDK_ROOT"), "/usr/local/lib/android/sdk"]:
        if not root:
            continue
        candidates = sorted((Path(root) / "build-tools").glob("*/" + filename), reverse=True)
        if candidates:
            return str(candidates[0])
    raise RuntimeError(f"Android SDK tool unavailable: {name}")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def badging(apk):
    return subprocess.run([android_tool("aapt"), "dump", "badging", str(apk)], capture_output=True, text=True, check=True).stdout


def signer(apk):
    text = subprocess.run([android_tool("apksigner"), "verify", "--print-certs", str(apk)], capture_output=True, text=True, check=True).stdout
    return re.search(r"certificate SHA-256 digest: ([a-f0-9]+)", text).group(1)


def check_repositories(repos, extras):
    assert len(repos) == 1 and repos[0]["name"] == "EZ Apps"
    assert repos[0]["address"] == REPOSITORY and repos[0]["enabled"] is True
    assert extras == [], "Unwanted extra repository"
    pin = hashlib.sha256(bytes.fromhex(repos[0]["certificate"])).hexdigest().upper()
    assert pin == (ROOT / "repo-fingerprint.txt").read_text().strip()


def verify_source(path):
    with zipfile.ZipFile(path) as archive:
        assert archive.testzip() is None
        names = archive.namelist()
        assert len(names) == len(set(names))
        for required in ["upstream/LICENSE", "upstream/libs/LICENSE", "upstream/gradlew",
                         "upstream/app/myzel.gradle", "upstream/myzel/wear/build.gradle.kts",
                         "upstream/myzel/needanapp-design/LICENSE", "store/README.md", "store/myzel-ez.patch"]:
            assert required in names, f"Missing corresponding source: {required}"
        for item in archive.infolist():
            assert not item.filename.startswith("/") and ".." not in Path(item.filename).parts
            assert not re.search(r"(^|/)(\.private|\.git|\.gradle|build)(/|$)|\.(jks|keystore|p12|pem)$|(^|/)(local|keystore)\.properties$", item.filename)
            if Path(item.filename).suffix.lower() in {".kt", ".kts", ".java", ".json", ".xml", ".yml", ".yaml", ".properties", ".py", ".patch", ".md", ".txt", ".gradle", ".js", ".html", ".css"}:
                text = archive.read(item).decode("utf-8", errors="replace")
                # Preserve the original third-party copyright notice verbatim.
                # The source is upstream's public fixture data, not local diagnostics.
                if item.filename == "upstream/app/src/full/java/org/fdroid/fdroid/Hasher.java":
                    assert hashlib.sha256(text.replace("\r\n", "\n").encode()).hexdigest() == "d95c4250b1c6f828cb119ada73e1321642fdc7532af3bc6bb67e20356ec59b8a"
                    text = text.replace("tunedal@gmail.com", "upstream-author@example.invalid")
                assert_public_text(text, item.filename)
                assert not re.search(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|C:[/\\]Users[/\\]", text), item.filename
        check_repositories(json.loads(archive.read("upstream/app/src/ez/assets/default_repos.json")),
                           json.loads(archive.read("upstream/app/src/ez/assets/needanapp_repos.json")))
        config = json.loads(archive.read("store/source.json"))
        if config["versionCode"] >= 1050:
            for item in names:
                if item.startswith("store/phone/") and not item.endswith("/"):
                    compiled = "upstream/app/src/ez/" + item.removeprefix("store/phone/")
                    assert archive.read(item) == archive.read(compiled), "Phone overlay differs from compiled source"
            strings = archive.read("upstream/app/src/main/res/values/myzel_strings.xml").decode()
            wordmark = "EZ Apps Store"
            if config["versionCode"] == 1063:
                wordmark = "Apps Store"
            elif config["versionCode"] > 1063:
                wordmark = "App Store"
            assert f'name="myzel_wordmark" translatable="false">{wordmark}</string>' in strings and '>myzel</string>' not in strings
            logo = archive.read("upstream/app/src/main/res/drawable/myzel_logo.xml").decode()
            if config["versionCode"] >= 1062:
                assert '#FFFFFF' in logo and '#4779AD' in logo and 'M151,262' in logo
                foreground = archive.read("upstream/app/src/myzel/res/drawable/ic_launcher_foreground.xml")
                assert b"strokeColor" not in foreground and b"M151,262" in foreground
            elif config["versionCode"] >= 1061:
                assert '#02152F' in logo and 'M83,84H207' in logo and 'M157,268' in logo
            else:
                assert '#173B68' in logo and 'M28,37h30' in logo
            renderer = archive.read("upstream/app/src/main/kotlin/de/needanapp/myzel/ui/MyzelLogo.kt").decode()
            assert ("R.drawable.myzel_logo" if config["versionCode"] >= 1061 else "R.drawable.ez_symbol") in renderer and "MyzelGeometry" not in renderer
            manifest = archive.read("upstream/app/src/myzel/AndroidManifest.xml").decode()
            assert 'android:roundIcon="@mipmap/ic_ez_apps"' in manifest
        if config["versionCode"] >= 1052:
            assert "store/design-ez.patch" in names
            theme = archive.read("upstream/myzel/needanapp-design/design/src/main/kotlin/de/needanapp/design/theme/NeedanappTheme.kt").decode()
            assert "Build.VERSION.SDK_INT >= 31" in theme
        if config["versionCode"] >= 1053:
            for item in names:
                if item.startswith("store/phone-tests/") and not item.endswith("/"):
                    compiled = "upstream/app/src/test/" + item.removeprefix("store/phone-tests/")
                    assert archive.read(item) == archive.read(compiled), "Regression tests differ from compiled tests"
            presenter = archive.read("upstream/app/src/main/kotlin/org/fdroid/ui/lists/AppListPresenter.kt").decode()
            assert "LocalConfiguration.current" not in presenter and "Locale.getDefault()" in presenter
            screen = archive.read("upstream/myzel/wear/src/main/kotlin/de/needanapp/myzel/wear/store/StoreScreen.kt").decode()
            assert "operation!!" not in screen and "StoreModel.cancel()" in screen
        if config.get("wearVersion"):
            for item in names:
                if item.startswith("store/wear/") and not item.endswith("/"):
                    compiled = "upstream/myzel/wear/" + item.removeprefix("store/wear/")
                    assert compiled in names and archive.read(item) == archive.read(compiled), "Watch source overlay differs from compiled source"
            assert "upstream/myzel/wear/src/main/assets/catalog/entry.jar" in names
            assert "upstream/myzel/wear/src/main/kotlin/de/needanapp/myzel/wear/store/StoreScreen.kt" in names


def main():
    metadata = json.loads((SITE / "installers/store.json").read_text(encoding="utf-8"))
    config = json.loads((ROOT / "store/source.json").read_text(encoding="utf-8"))
    assert metadata["signer"] == config["signer"], "Store signing identity changed"
    for field in ["version", "versionCode", "wearVersionCode"]:
        assert metadata[field] == config[field], "Published store version differs from release configuration"
    if metadata.get("wearStandalone"):
        assert metadata["wearVersion"] == config["wearVersion"]
    apk, source = SITE / metadata["download"], SITE / metadata["source"]
    assert digest(apk) == metadata["sha256"] and apk.stat().st_size == metadata["bytes"]
    assert digest(source) == metadata["sourceSha256"] and source.stat().st_size == metadata["sourceBytes"]
    with zipfile.ZipFile(source) as archive:
        for relative in ["store/source.json", "store/myzel-ez.patch"]:
            assert archive.read(relative).decode("utf-8").replace("\r\n", "\n") == (ROOT / relative).read_text(encoding="utf-8"), "Corresponding source differs from release inputs"
    info = badging(apk)
    assert f"package: name='{PACKAGE}' versionCode='{metadata['versionCode']}' versionName='{metadata['version']}'" in info
    assert f"sdkVersion:'{config['minSdk']}'" in info and "application-debuggable" not in info
    label = "EZ App Store" if config["versionCode"] >= 1064 else "EZ Apps Store"
    assert f"application-label:'{label}'" in info
    assert signer(apk) == metadata["signer"]
    if config["versionCode"] >= 1050:
        resources = subprocess.run([android_tool("aapt"), "dump", "resources", str(apk)],
                                   capture_output=True, text=True, check=True).stdout
        icon = re.search(r"spec resource (0x[0-9a-f]+) [^\n]*:mipmap/ic_ez_apps:", resources)
        assert icon, "Rebranded launcher resource missing from final APK"
        manifest = subprocess.run([android_tool("aapt"), "dump", "xmltree", str(apk), "AndroidManifest.xml"],
                                  capture_output=True, text=True, check=True).stdout
        for attr in ["icon", "roundIcon"]:
            assert re.search(r"android:" + attr + r"\([^)]*\)=@" + icon.group(1), manifest), "Final launcher icon differs from reviewed artwork"
        assert ":drawable/ez_symbol:" in resources and ":drawable/myzel_logo:" in resources
    with zipfile.ZipFile(apk) as archive:
        check_repositories(json.loads(archive.read("assets/default_repos.json")),
                           json.loads(archive.read("assets/needanapp_repos.json")))
        wear_bytes = archive.read("assets/myzel-wear.apk")
    assert hashlib.sha256(wear_bytes).hexdigest() == metadata["wearSha256"]
    with tempfile.TemporaryDirectory() as directory:
        companion = Path(directory) / "wear.apk"
        companion.write_bytes(wear_bytes)
        wear_info = badging(companion)
        assert f"package: name='{PACKAGE}' versionCode='{metadata['wearVersionCode']}'" in wear_info
        assert "android.hardware.type.watch" in wear_info and "application-debuggable" not in wear_info
        assert signer(companion) == metadata["signer"], "Phone/companion signing mismatch"
        if metadata["wearVersionCode"] >= 58:
            resources = subprocess.run([android_tool("aapt"), "dump", "resources", str(companion)],
                                       capture_output=True, text=True, check=True).stdout
            icon = re.search(r"spec resource (0x[0-9a-f]+) [^\n]*:drawable/ic_ez_wear:", resources)
            assert icon, "Missing watch launcher drawable"
            manifest = subprocess.run([android_tool("aapt"), "dump", "xmltree", str(companion), "AndroidManifest.xml"],
                                      capture_output=True, text=True, check=True).stdout
            assert re.search(r"android:icon\([^)]*\)=@" + icon.group(1), manifest), "Unexpected watch launcher icon"
        if metadata.get("wearStandalone"):
            published_wear = SITE / metadata["wearDownload"]
            assert published_wear.read_bytes() == wear_bytes, "Standalone download differs from bundled watch app"
            assert published_wear.stat().st_size == metadata["wearBytes"]
            assert "application-label:'EZ Wear Store'" in wear_info and "sdkVersion:'30'" in wear_info
            assert f"versionName='{metadata['wearVersion']}'" in wear_info
            assert "android.permission.INTERNET" in wear_info
    verify_source(source)
    print("PASS: EZ-only store, pinned repository, release identity, signed embedded watch companion and corresponding GPL source")


if __name__ == "__main__":
    import sys
    if len(sys.argv) == 3 and sys.argv[1] == "--source-only":
        verify_source(Path(sys.argv[2]))
        print("PASS: complete store source, repository certificate and public-file checks")
    else:
        main()
