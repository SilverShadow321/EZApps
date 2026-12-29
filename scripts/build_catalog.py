"""Build the public site using existing APKs; keep repository signing keys local."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import xml.etree.ElementTree as ET
import zipfile

import yaml
import qrcode
from public_privacy import export_source
from catalog_rules import validate_enrollment, validate_update, validate_package_variants, validated_access
from site_screenshots import validated_screenshots, sanitize_repository_landing
from site_content import sync_static_links

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
WORK = ROOT / ".private" / "fdroid"
ANDROID = "{http://schemas.android.com/apk/res/android}"


def run(args, cwd=None):
    result = subprocess.run(args, cwd=cwd, text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if result.returncode:
        # Never print signing command arguments or config values.
        raise RuntimeError(f"{Path(args[0]).name} failed: {result.stderr[-3000:]}")
    return result.stdout


def sha(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def vector_svg(path):
    root = ET.parse(path).getroot()
    w, h = root.get(ANDROID + "viewportWidth"), root.get(ANDROID + "viewportHeight")
    svg = ET.Element("svg", xmlns="http://www.w3.org/2000/svg", viewBox=f"0 0 {w} {h}")
    defs = ET.SubElement(svg, "defs")
    # Convert the existing vector artwork, including its gradients.
    for node in root:
        if node.tag != "path":
            raise ValueError(f"Unsupported vector node in {path.name}: {node.tag}")
        attrs = {"d": node.get(ANDROID + "pathData"), "fill": node.get(ANDROID + "fillColor", "none")}
        for source, target in [("strokeColor", "stroke"), ("strokeWidth", "stroke-width"), ("fillAlpha", "fill-opacity"), ("strokeLineCap", "stroke-linecap"), ("strokeLineJoin", "stroke-linejoin")]:
            if node.get(ANDROID + source) is not None:
                attrs[target] = node.get(ANDROID + source)
        if attrs["fill"].startswith("#") and len(attrs["fill"]) == 9:
            attrs["fill-opacity"] = str(int(attrs["fill"][1:3], 16) / 255)
            attrs["fill"] = "#" + attrs["fill"][3:]
        for color in ["fill", "stroke"]:
            if attrs.get(color) == "@android:color/transparent":
                attrs[color] = "none"
        for child in node:
            gradient = child.find("gradient")
            if gradient is None:
                raise ValueError("Unsupported vector paint")
            paint = "stroke" if child.get("name") == "android:strokeColor" else "fill"
            gid = f"g{len(defs)}"
            g = ET.SubElement(defs, "linearGradient", id=gid, gradientUnits="userSpaceOnUse", **{
                "x1": gradient.get(ANDROID + "startX", "0"), "y1": gradient.get(ANDROID + "startY", "0"),
                "x2": gradient.get(ANDROID + "endX", w), "y2": gradient.get(ANDROID + "endY", h)})
            for position, field in [("0%", "startColor"), ("50%", "centerColor"), ("100%", "endColor")]:
                value = gradient.get(ANDROID + field)
                if value:
                    ET.SubElement(g, "stop", offset=position, **{"stop-color": value})
            attrs[paint] = f"url(#{gid})"
        ET.SubElement(svg, "path", attrs)
    return ET.tostring(svg, encoding="unicode")


def icon_for(app, home, target):
    project = home / app["project"]
    if app["project"] == "EZWearStore":
        import cairosvg
        artwork = ROOT / "store/wear/src/main/res/drawable/ic_ez_wear.xml"
        cairosvg.svg2png(bytestring=vector_svg(artwork).encode(), write_to=str(target),
                        output_width=256, output_height=256)
        return
    if app["project"] == "EZAppsStore":
        import cairosvg
        cairosvg.svg2png(url=str(ROOT / "public/logo.svg"), write_to=str(target),
                        output_width=256, output_height=256)
        return
    if app["project"] == "EZTranslate":
        import cairosvg
        foreground = project / "EZTranslate/Resources/drawable/eztranslate_foreground.xml"
        svg = ET.fromstring(vector_svg(foreground))
        svg.insert(0, ET.Element("rect", x="0", y="0", width="108", height="108", rx="22", fill="#173655"))
        cairosvg.svg2png(bytestring=ET.tostring(svg), write_to=str(target), output_width=256, output_height=256)
        return
    pngs = [project / "art/icon-rounded.png",
            project / "watchface/src/main/res/drawable-nodpi/preview.png"]
    for path in pngs:
        if path.is_file():
            shutil.copy2(path, target)
            return
    paths = [project / app["project"] / "Resources/drawable/app_icon.xml",
             project / "app/src/main/res/drawable/app_icon.xml"]
    for path in paths:
        if path.is_file():
            import cairosvg
            cairosvg.svg2png(bytestring=vector_svg(path).encode(), write_to=str(target), output_width=256, output_height=256)
            return
    raise RuntimeError(f"No reviewed icon for {app['project']}")


def signing_config(base):
    private = ROOT / ".private"
    private.mkdir(exist_ok=True)
    signing = private / "repo-signing.yml"
    key = private / "repo-signing.p12"
    if (PUBLIC / "catalog.json").exists() and (not signing.exists() or not key.exists()):
        raise RuntimeError("Existing catalog signing material is missing. Restore it; do not create a replacement key.")
    if not signing.exists():
        if key.exists():
            raise RuntimeError("Key exists without configuration; restore the existing signing config.")
        secret = secrets.token_urlsafe(40)
        signing.write_text(yaml.safe_dump({"keystorepass": secret, "keypass": secret}), encoding="utf-8")
        signing.chmod(0o600)
    config = yaml.safe_load(signing.read_text())
    config.update({"repo_name": "EZ Apps", "repo_description": "Android apps for your phone and Wear OS watch.",
                   "repo_url": base + "/repo", "repo_icon": "repo-icon.png",
                   "repo_keyalias": "ezapps", "keydname": "CN=EZ Apps, OU=App Distribution, O=Silver Shadow",
                   "keystore": str(key), "sdk_path": "/usr/lib/android-sdk", "archive_older": 0,
                   "make_current_version_link": False})
    (WORK / "config.yml").write_text(yaml.safe_dump(config), encoding="utf-8")
    (WORK / "config.yml").chmod(0o600)
    return key


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--projects", default="/mnt/c/Users/Silver Shadow")
    args = parser.parse_args()
    home = Path(args.projects)
    catalog = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8-sig"))
    apps = [a for a in catalog["apps"] if a.get("enabled", True)]
    validate_enrollment(apps)
    prior = json.loads((PUBLIC / "catalog.json").read_text(encoding="utf-8"))["apps"] if (PUBLIC / "catalog.json").exists() else []
    previous = {app["project"]: app for app in prior}
    metadata = {}
    PUBLIC.mkdir(exist_ok=True)
    WORK.mkdir(parents=True, exist_ok=True)
    import cairosvg
    cairosvg.svg2png(url=str(ROOT / "assets/repo-icon.svg"), write_to=str(ROOT / "assets/repo-icon.png"), output_width=256, output_height=256)
    shutil.copy2(ROOT / "assets/repo-icon.png", WORK / "repo-icon.png")
    for folder in ["repo", "metadata"]:
        path = WORK / folder
        # Only generated, exact subdirectories of this catalog's private workspace.
        if path.exists():
            shutil.rmtree(path)
        path.mkdir()
    (PUBLIC / "icons").mkdir(exist_ok=True)
    output = []
    for app in apps:
        store = app["project"] in {"EZAppsStore", "EZWearStore"}
        if store:
            # A store release must pass its delivery gates before catalog enrollment.
            from verify_store import main as verify_store
            verify_store()
            release = json.loads((PUBLIC / "installers/store.json").read_text(encoding="utf-8"))
            field = "wearDownload" if app["project"] == "EZWearStore" else "download"
            hash_field = "wearSha256" if app["project"] == "EZWearStore" else "sha256"
            assert release[field] == "installers/" + app["apk"]
            assert release[hash_field] == app["sha256"]
        apk = (PUBLIC / "installers" if store else home / app["project"] / "artifacts") / app["apk"]
        cert = run(["apksigner", "verify", "--print-certs", str(apk)])
        signer = re.search(r"Signer #1 certificate SHA-256 digest: ([a-f0-9]+)", cert).group(1)
        if signer != app["signer"]:
            raise RuntimeError(f"Signing identity changed: {app['name']}")
        badging = run(["aapt", "dump", "badging", str(apk)])
        pkg, code, version = re.search(r"package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", badging).groups()
        if "application-debuggable" in badging:
            raise RuntimeError(f"Debuggable APK rejected: {pkg}")
        if (app["platform"] == "Watch") != ("android.hardware.type.watch" in badging):
            raise RuntimeError(f"Watch classification mismatch: {pkg}")
        digest = sha(apk)
        validate_update(previous.get(app["project"]), pkg, int(code), signer, digest,
                        project=app["project"], replacement=app.get("packageReplacement"))
        if app["platform"] == "Watch" and apk.stat().st_size > 100 * 1024 * 1024:
            raise ValueError("Watch APK exceeds EZ Wear Store's 100 MiB download limit")
        # Once an APK is enrolled, publishing cannot silently change its bytes/version identity.
        if app.get("sha256") and app["sha256"] != digest:
            raise RuntimeError(f"APK hash changed: {app['name']}")
        if app.get("package") and app["package"] != pkg:
            raise RuntimeError(f"Package identity changed: {app['name']}")
        app.update({"sha256": digest, "package": pkg, "versionCode": int(code), "version": version})
        shutil.copy2(apk, WORK / "repo" / app["apk"])
        icon = PUBLIC / "icons" / (app["project"] + ".png")
        icon_for(app, home, icon)
        localized = WORK / "metadata" / pkg / "en-US" / "images"
        localized.mkdir(parents=True, exist_ok=True)
        # Both stores share a package-level icon in F-Droid. Keep the phone
        # artwork there. Wear uses its own launcher vector and website image.
        if app["project"] != "EZWearStore":
            shutil.copy2(icon, localized / "icon.png")
        description = app["description"] + "\n\nSetup: " + app["setup"]
        access = validated_access(app)
        for kind, label in [("adb", "ADB"), ("shizuku", "Shizuku")]:
            entry = access[kind]
            status = {"none": "Not required", "optional": "Optional", "required": "Required"}[entry["status"]]
            description += f"\n\n{label}: {status}."
            if entry.get("note"):
                description += " " + entry["note"]
            for command in entry.get("commands", []):
                description += "\n" + command
        if app["preview"]:
            description += "\n\nTesting preview. Device-specific behavior may require further validation."
        meta = {"Categories": ["System" if app["platform"] == "Watch" else "Utilities"],
                "License": app["license"], "Name": app["name"], "Summary": app["summary"],
                "Description": description, "WebSite": catalog["baseUrl"] + "/#" + (app["project"] if app.get("showInCollection", True) else "install"),
                "IssueTracker": "https://github.com/SilverShadow321/EZApps/issues",
                "CurrentVersion": version, "CurrentVersionCode": int(code),
                "AllowedAPKSigningKeys": [signer], "AutoUpdateMode": "None", "UpdateCheckMode": "None"}
        source_url = None
        if app.get("sourceArchive"):
            source = (PUBLIC / "sources" if store else home / app["project"] / "artifacts") / app["sourceArchive"]
            if sha(source) != app["sourceSha256"]:
                raise RuntimeError("Corresponding source hash mismatch")
            (PUBLIC / "sources").mkdir(exist_ok=True)
            # Keep the exact private receipt input; export a documented privacy-only derivative.
            if store:
                # The store archive is already public-reviewed complete source, not
                # DevSwitch's privacy derivative. Preserve it byte for byte.
                assert release["source"] == "sources/" + source.name
                assert release["sourceSha256"] == app["sourceSha256"]
            else:
                export_source(source, PUBLIC / "sources" / source.name)
            source_url = catalog["baseUrl"] + "/sources/" + source.name
            meta["SourceCode"] = source_url
            description += "\n\nCorresponding source: " + source_url
            meta["Description"] = description
        if pkg in metadata:
            # F-Droid has one metadata record per package, with phone/watch APK
            # versions below it. Keep the phone's canonical name and both setups.
            other = metadata[pkg]
            primary, secondary = (meta, other) if meta["CurrentVersionCode"] > other["CurrentVersionCode"] else (other, meta)
            primary["Categories"] = sorted(set(primary["Categories"] + secondary["Categories"]))
            primary["Summary"] = "EZ Apps Store for phones; EZ Wear Store for watches."
            primary["Description"] += "\n\nWatch edition: " + secondary["Description"]
            metadata[pkg] = primary
        else:
            metadata[pkg] = meta
        result = {k: app[k] for k in ["project", "name", "platform", "preview", "summary", "description", "setup", "license", "signer", "package", "versionCode", "version", "sha256"]}
        result.update({"showInCollection": app.get("showInCollection", True),
                       "access": access,
                       "download": "repo/" + app["apk"], "bytes": apk.stat().st_size,
                       "minSdk": int(re.search(r"sdkVersion:'(\d+)'", badging).group(1)),
                       "icon": "icons/" + icon.name, "source": source_url,
                       "screenshots": validated_screenshots(app),
                       "translations": app.get("translations", {})})
        output.append(result)
        print(f"Verified {app['name']} {version}: {digest[:12]}", flush=True)
    validate_package_variants(output)
    for pkg, meta in metadata.items():
        (WORK / "metadata" / (pkg + ".yml")).write_text(yaml.safe_dump(meta, allow_unicode=True, sort_keys=False), encoding="utf-8")
    key = signing_config(catalog["baseUrl"])
    command = ["fdroid", "update", "--pretty"]
    if not key.exists():
        command.append("--create-key")
    result = subprocess.run(command, cwd=WORK, text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    # fdroid can log its config in verbose mode: do not expose unfiltered output.
    (ROOT / ".private/build.log").write_text(result.stdout + result.stderr, encoding="utf-8")
    if result.returncode:
        raise RuntimeError("fdroid update failed; inspect .private/build.log with secrets filtered")
    index = json.loads((WORK / "repo/index-v2.json").read_text())
    if set(index["packages"]) != {a["package"] for a in output}:
        raise RuntimeError(f"Repository omitted APKs; found {len(index['packages'])} of {len(output)}")
    for app in output:
        entry = index["packages"][app["package"]]
        versions = list(entry["versions"].values())
        expected = {a["sha256"] for a in output if a["package"] == app["package"]}
        if {v["file"]["sha256"] for v in versions} != expected:
            raise RuntimeError("Index APK hash mismatch")
        manifest = next(v["manifest"] for v in versions if v["file"]["sha256"] == app["sha256"])
        features = [feature["name"] for feature in manifest.get("features", [])]
        if (app["platform"] == "Watch") != ("android.hardware.type.watch" in features):
            raise RuntimeError("Watch metadata missing from signed index")
    repo = PUBLIC / "repo"
    if repo.exists():
        shutil.rmtree(repo)
    shutil.copytree(WORK / "repo", repo, ignore=shutil.ignore_patterns("status"))
    sanitize_repository_landing()
    jar = repo / "entry.jar"
    info = run(["keytool", "-printcert", "-jarfile", str(jar)])
    fingerprint = re.search(r"SHA256:\s*([A-Fa-f0-9:]+)", info).group(1).replace(":", "").upper()
    pin = ROOT / "repo-fingerprint.txt"
    if pin.exists() and pin.read_text().strip() != fingerprint:
        raise RuntimeError("Repository signing fingerprint changed")
    pin.write_text(fingerprint + "\n", encoding="ascii")
    address = catalog["baseUrl"] + "/repo?fingerprint=" + fingerprint
    public_catalog = {"name": catalog["name"], "repoUrl": catalog["baseUrl"] + "/repo", "addUrl": address, "fingerprint": fingerprint, "apps": output}
    (PUBLIC / "catalog.json").write_text(json.dumps(public_catalog, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    sync_static_links()
    qrcode.make(address).save(PUBLIC / "repo-qr.png")
    (PUBLIC / ".nojekyll").touch()
    # Persist verified public identity/hash pins; no secrets or machine paths.
    (ROOT / "catalog.json").write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    total = sum(p.stat().st_size for p in PUBLIC.rglob("*") if p.is_file())
    if total > 900 * 1024 * 1024:
        raise RuntimeError("Catalog exceeds the configured Pages size budget")
    print(f"Built {len(output)} apps, {total / 1024 / 1024:.1f} MiB. Repository fingerprint: {fingerprint}")


if __name__ == "__main__":
    main()
