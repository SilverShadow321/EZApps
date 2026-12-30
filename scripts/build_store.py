"""Build the pinned EZ-only Myzel edition; all signing material stays private."""
import hashlib
import json
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ROOT / ".private"
WORK = PRIVATE / "myzel-upstream"
CONFIG = json.loads((ROOT / "store/source.json").read_text(encoding="utf-8"))


def run(args, cwd=None, **kwargs):
    result = subprocess.run([str(x) for x in args], cwd=cwd, check=False, **kwargs)
    if result.returncode:
        raise RuntimeError(f"{Path(str(args[0])).name} failed ({result.returncode}); see private build log")
    return result


def output(args, cwd=None):
    return run(args, cwd, stdout=subprocess.PIPE, stderr=subprocess.PIPE).stdout.decode().strip()


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def source_inputs_digest():
    files = [ROOT / name for name in ["store/source.json", "store/README.md", "store/myzel-ez.patch", "store/design-ez.patch",
                                      "scripts/build_store.py", "repo-fingerprint.txt",
                                      "public/repo/entry.jar", "public/repo/index-v2.json", "public/catalog.json"]]
    files += [path for folder in ["store/wear", "store/phone", "store/phone-tests"]
              for path in (ROOT / folder).rglob("*") if path.is_file()]
    digest = hashlib.sha256()
    for path in sorted(files):
        digest.update(path.relative_to(ROOT).as_posix().encode())
        digest.update(path.read_bytes())
    return digest.hexdigest()


def prepare():
    PRIVATE.mkdir(exist_ok=True)
    os.environ["GIT_LFS_SKIP_SMUDGE"] = "1"
    if not WORK.exists():
        run(["git", "clone", "--no-checkout", CONFIG["upstream"], WORK])
        run(["git", "checkout", CONFIG["commit"]], WORK)
    if output(["git", "rev-parse", "HEAD"], WORK) != CONFIG["commit"]:
        raise RuntimeError("Unexpected Myzel revision; use the pinned source")
    run(["git", "submodule", "update", "--init", "--depth", "1"], WORK)
    design = WORK / "myzel/needanapp-design"
    if output(["git", "rev-parse", "HEAD"], design) != CONFIG["designCommit"]:
        raise RuntimeError("Unexpected design revision")
    patch = ROOT / "store/myzel-ez.patch"
    applied = subprocess.run(["git", "apply", "--reverse", "--check", str(patch)], cwd=WORK, capture_output=True)
    if applied.returncode:
        run(["git", "apply", "--check", patch], WORK)
        run(["git", "apply", patch], WORK)
    actual = output(["git", "diff", "--binary", "--no-ext-diff", "--ignore-submodules=dirty"], WORK)
    if actual.replace("\r\n", "\n") != patch.read_text(encoding="utf-8").strip():
        raise RuntimeError("Unexpected tracked source changes in build checkout")
    # Delivery filenames must never disguise an old compiled version. Versions
    # live in the reviewed upstream patch as well as the release configuration.
    phone_gradle = (WORK / "app/myzel.gradle").read_text(encoding="utf-8")
    phone_properties = (WORK / "myzel/version.properties").read_text(encoding="utf-8")
    wear_gradle = (WORK / "myzel/wear/build.gradle.kts").read_text(encoding="utf-8")
    if ("versionName myzelVersionName" not in phone_gradle or
            f'versionName={CONFIG["version"]}' not in phone_properties.splitlines() or
            f'versionCode={CONFIG["versionCode"]}' not in phone_properties.splitlines() or
            f'versionCode = testCode ?: {CONFIG["wearVersionCode"]}' not in wear_gradle or
            f'versionName = if (testCode == null) "{CONFIG["wearVersion"]}"' not in wear_gradle):
        raise RuntimeError("Canonical patch versions differ from release configuration")
    design_patch = ROOT / "store/design-ez.patch"
    applied = subprocess.run(["git", "apply", "--reverse", "--check", str(design_patch)], cwd=design, capture_output=True)
    if applied.returncode:
        run(["git", "apply", "--check", design_patch], design)
        run(["git", "apply", design_patch], design)
    if output(["git", "diff", "--binary", "--no-ext-diff"], design).replace("\r\n", "\n") != design_patch.read_text(encoding="utf-8").strip():
        raise RuntimeError("Unexpected tracked design source changes")
    certificate = ET.parse(ROOT / "public/repo/index.xml").getroot().find("repo").attrib["pubkey"]
    fingerprint = (ROOT / "repo-fingerprint.txt").read_text().strip()
    if hashlib.sha256(bytes.fromhex(certificate)).hexdigest().upper() != fingerprint:
        raise RuntimeError("Repository certificate differs from the published trust pin")
    asset = WORK / "app/src/ez/assets"
    asset.mkdir(parents=True, exist_ok=True)
    (asset / "default_repos.json").write_text(json.dumps([{
        "name": "EZ Apps", "address": "https://silvershadow321.github.io/EZApps/repo",
        "description": "EZ apps for Android phones, car head units and Wear OS watches.",
        "certificate": certificate, "enabled": True,
    }], indent=2) + "\n", encoding="utf-8")
    (asset / "needanapp_repos.json").write_text("[]\n", encoding="utf-8")
    for source in (ROOT / "store/phone").rglob("*"):
        if source.is_file():
            target = WORK / "app/src/ez" / source.relative_to(ROOT / "store/phone")
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target)
    for source in (ROOT / "store/phone-tests").rglob("*"):
        if source.is_file():
            target = WORK / "app/src/test" / source.relative_to(ROOT / "store/phone-tests")
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target)
    # Standalone watch additions are maintained in this public overlay, not a private fork.
    for source in (ROOT / "store/wear").rglob("*"):
        if source.is_file():
            target = WORK / "myzel/wear" / source.relative_to(ROOT / "store/wear")
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target)
    assets = WORK / "myzel/wear/src/main/assets"
    fixtures = WORK / "myzel/wear/src/test/resources/catalog"
    for directory in [assets / "catalog", fixtures]:
        directory.mkdir(parents=True, exist_ok=True)
        for name in ["entry.jar", "index-v2.json"]:
            shutil.copy2(ROOT / "public/repo" / name, directory / name)
    catalog = json.loads((ROOT / "public/catalog.json").read_text(encoding="utf-8"))
    (fixtures / "expected-watch-packages.txt").write_text("\n".join(sorted(
        app["package"] for app in catalog["apps"] if app["platform"] == "Watch"
    )) + "\n", encoding="utf-8")
    for app in catalog["apps"]:
        if app["platform"] != "Watch":
            continue
        icon = assets / "watch-icons" / (app["package"] + ".png")
        icon.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / "public" / app["icon"], icon)


def reuse_published_wear():
    """Keep the signed watch release and its source assets together on phone-only updates."""
    site = ROOT / "public"
    previous = json.loads((site / "installers/store.json").read_text(encoding="utf-8"))
    assert (previous["package"], previous["signer"], previous["wearVersion"], previous["wearVersionCode"]) == (
        CONFIG["package"], CONFIG["signer"], CONFIG["wearVersion"], CONFIG["wearVersionCode"])
    apk = site / previous["wearDownload"]
    source = site / previous["source"]
    assert sha(apk) == previous["wearSha256"] and sha(source) == previous["sourceSha256"]
    with zipfile.ZipFile(source) as archive:
        wear = WORK / "myzel/wear"
        for path in (wear / "src/main").rglob("*"):
            if not path.is_file():
                continue
            relative = path.relative_to(wear).as_posix()
            original = archive.read("upstream/myzel/wear/" + relative)
            if relative.startswith(("src/main/assets/catalog/", "src/main/assets/watch-icons/")):
                path.write_bytes(original)
            elif original != path.read_bytes():
                raise RuntimeError(f"Wear source changed: {relative}. Build a new companion version.")
        for name in ["entry.jar", "index-v2.json"]:
            shutil.copy2(wear / "src/main/assets/catalog" / name, wear / "src/test/resources/catalog" / name)
    output_dir = WORK / "myzel/wear/build/outputs/apk/release"
    output_dir.mkdir(parents=True, exist_ok=True)
    shutil.copy2(apk, output_dir / "myzel-wear-release.apk")


def signing(java):
    directory = PRIVATE / "store-signing"
    directory.mkdir(exist_ok=True)
    properties = directory / "keystore.properties"
    key = directory / "release.p12"
    if properties.exists() and key.exists():
        return directory
    if properties.exists() or key.exists() or (ROOT / "public/installers/store.json").exists():
        raise RuntimeError("Restore the existing store signing files; do not replace an established identity")
    password = secrets.token_urlsafe(40)
    environment = os.environ.copy()
    environment["EZ_STORE_KEY_PASSWORD"] = password
    run([java / "bin/keytool", "-genkeypair", "-keystore", key, "-storetype", "PKCS12",
         "-storepass:env", "EZ_STORE_KEY_PASSWORD", "-keypass:env", "EZ_STORE_KEY_PASSWORD",
         "-alias", "ez-apps-store", "-keyalg", "RSA", "-keysize", "3072", "-validity", "10000",
         "-dname", "CN=EZ Apps Store, O=Silver Shadow"], env=environment,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    properties.write_text(f"storeFile=release.p12\nkeyAlias=ez-apps-store\nstorePassword={password}\nkeyPassword={password}\n", encoding="utf-8")
    return directory


def export_source(destination):
    # Track inputs explicitly; never include build caches, local properties or signing files.
    files = output(["git", "ls-files"], WORK).splitlines()
    design = WORK / "myzel/needanapp-design"
    files = [f for f in files if f != "myzel/needanapp-design"]
    files += ["myzel/needanapp-design/" + f for f in output(["git", "ls-files"], design).splitlines()]
    files += ["app/src/ez/assets/default_repos.json", "app/src/ez/assets/needanapp_repos.json"]
    files += ["app/src/ez/" + path.relative_to(ROOT / "store/phone").as_posix()
              for path in (ROOT / "store/phone").rglob("*") if path.is_file()]
    files += ["myzel/wear/" + path.relative_to(ROOT / "store/wear").as_posix()
              for path in (ROOT / "store/wear").rglob("*") if path.is_file()]
    files += ["app/src/test/" + path.relative_to(ROOT / "store/phone-tests").as_posix()
              for path in (ROOT / "store/phone-tests").rglob("*") if path.is_file()]
    for directory in [WORK / "myzel/wear/src/main/assets", WORK / "myzel/wear/src/test/resources"]:
        files += [path.relative_to(WORK).as_posix() for path in directory.rglob("*") if path.is_file()]
    with zipfile.ZipFile(destination, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for relative in sorted(set(files)):
            path = WORK / relative
            if path.is_symlink():
                # Preserve upstream locale-directory links as links, not missing files.
                info = zipfile.ZipInfo("upstream/" + relative, (2026, 12, 23, 0, 0, 0))
                info.create_system = 3
                info.external_attr = 0o120777 << 16
                repository = design if relative.startswith("myzel/needanapp-design/") else WORK
                tracked = relative.removeprefix("myzel/needanapp-design/") if repository == design else relative
                target = output(["git", "show", "HEAD:" + tracked], repository)
                if Path(target).is_absolute() or ".." in Path(target).parts:
                    raise RuntimeError("Unexpected upstream source link target")
                archive.writestr(info, target)
                continue
            if not path.is_file():
                raise RuntimeError(f"Missing tracked source: {relative}")
            info = zipfile.ZipInfo("upstream/" + relative, (2026, 12, 23, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = (0o100755 if relative == "gradlew" else 0o100644) << 16
            archive.writestr(info, path.read_bytes())
        for relative in ["store/README.md", "store/source.json", "store/myzel-ez.patch", "store/design-ez.patch", "scripts/build_store.py", "repo-fingerprint.txt"]:
            archive.write(ROOT / relative, relative)
        for folder in ["store/wear", "store/phone", "store/phone-tests"]:
            for path in (ROOT / folder).rglob("*"):
                if path.is_file():
                    archive.write(path, path.relative_to(ROOT).as_posix())


def main():
    prepare()
    if "--prepare-only" in sys.argv:
        print("Prepared pinned EZ-only source and repository certificate")
        return
    java = Path(os.environ["JAVA_HOME"])
    inputs_before_build = source_inputs_digest()
    directory = signing(java)
    gradle = os.environ.get("EZ_STORE_GRADLE", str(WORK / "gradlew.bat") if os.name == "nt" else "./gradlew")
    platform_args = []
    if os.name == "nt" and any(c.isspace() for c in str(Path.home())):
        # KSP rejects spaces even in upstream's Room-schema link directory.
        # Use the existing short alias of the same home, without moving user data.
        import ctypes
        buffer = ctypes.create_unicode_buffer(32768)
        if not ctypes.windll.kernel32.GetShortPathNameW(str(Path.home()), buffer, len(buffer)):
            raise RuntimeError("A space-free Java user.home alias is needed by KSP")
        if any(c.isspace() for c in buffer.value):
            raise RuntimeError("KSP needs a space-free home alias on this Windows installation")
        platform_args.append("-Duser.home=" + buffer.value)
    if os.name == "nt" and not shutil.which("sh"):
        git = shutil.which("git")
        shell_dir = Path(git).resolve().parent.parent / "usr/bin" if git else None
        if shell_dir is None or not (shell_dir / "sh.exe").is_file():
            raise RuntimeError("Git for Windows POSIX test tools are required for the full phone suite")
        os.environ["PATH"] = str(shell_dir) + os.pathsep + os.environ.get("PATH", "")
    log = PRIVATE / "store-build.log"
    tasks = [":libs:download:jvmTest", "--tests", "org.fdroid.download.HttpManagerTest",
             ":app:testBasicDefaultDebugUnitTest", ":myzel-wear:testDebugUnitTest", ":myzel-wear:lintRelease", ":myzel-design:lintRelease", ":myzel-link:lintRelease",
             ":app:lintBasicDefaultRelease", ":app:assembleBasicDefaultRelease"]
    if "--check-wear" in sys.argv:
        tasks = [":myzel-wear:testDebugUnitTest", ":myzel-wear:lintRelease", ":myzel-wear:assembleRelease"]
    if "--clean-app" in sys.argv:
        tasks.insert(0, ":app:clean")
        platform_args += ["-Pkotlin.incremental=false", "-Pkotlin.compiler.execution.strategy=in-process"]
    if "--reuse-published-wear" in sys.argv:
        if "--check-wear" in sys.argv:
            raise ValueError("Watch builds require a new watch release")
        reuse_published_wear()
        tasks += ["-x", ":myzel-wear:assembleRelease"]
    with log.open("w", encoding="utf-8") as stream:
        run([gradle, *tasks, "--console=plain", "--max-workers=4",
             "-Pneedanapp.signingDir=" + str(directory), *platform_args], WORK, stdout=stream, stderr=subprocess.STDOUT)
    if "--check-wear" in sys.argv:
        if source_inputs_digest() != inputs_before_build:
            raise RuntimeError("Build inputs changed during compilation; rebuild before emulator review")
        print("Watch unit tests, lint and release build passed; no delivery was staged")
        return
    if source_inputs_digest() != inputs_before_build:
        raise RuntimeError("Build inputs changed during compilation; rebuild before delivery")
    if output(["git", "diff", "--binary", "--no-ext-diff", "--ignore-submodules=dirty"], WORK).replace("\r\n", "\n") != (ROOT / "store/myzel-ez.patch").read_text(encoding="utf-8").strip():
        raise RuntimeError("Tracked build source changed during compilation; rebuild before delivery")
    if output(["git", "diff", "--binary", "--no-ext-diff"], WORK / "myzel/needanapp-design").replace("\r\n", "\n") != (ROOT / "store/design-ez.patch").read_text(encoding="utf-8").strip():
        raise RuntimeError("Design source changed during compilation; rebuild before delivery")
    for overlay, compiled_root in [("store/wear", "myzel/wear"), ("store/phone", "app/src/ez"),
                                   ("store/phone-tests", "app/src/test")]:
        for source in (ROOT / overlay).rglob("*"):
            if source.is_file():
                compiled = WORK / compiled_root / source.relative_to(ROOT / overlay)
                if source.read_bytes() != compiled.read_bytes():
                    raise RuntimeError("Overlay changed during the build; rebuild before staging a delivery")
    destination = PRIVATE / "store-delivery"
    destination.mkdir(exist_ok=True)
    phone = WORK / "app/build/outputs/apk/basicDefault/release/app-basic-default-release.apk"
    wear = WORK / "myzel/wear/build/outputs/apk/release/myzel-wear-release.apk"
    if "--reuse-published-wear" in sys.argv:
        with zipfile.ZipFile(phone) as archive:
            if archive.read("assets/myzel-wear.apk") != wear.read_bytes():
                raise RuntimeError("Phone installer did not embed the published companion")
    for source, name in [(phone, "EZAppsStore-" + CONFIG["version"] + ".apk"),
                         (wear, "EZWearStore-" + CONFIG["wearVersion"] + ".apk")]:
        if not source.is_file():
            raise RuntimeError("Missing expected release output")
        shutil.copy2(source, destination / name)
    export_source(destination / ("EZAppsStore-" + CONFIG["version"] + "-source.zip"))
    print("Built store and companion; outputs require emulator and signature verification before publication")


if __name__ == "__main__":
    main()
