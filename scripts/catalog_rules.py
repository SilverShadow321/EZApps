"""Dependency-free enrollment/update rules for the shared public catalog."""
import re


def validated_access(app):
    """Require an explicit reviewed answer, never infer that access is unnecessary."""
    access = app.get("access")
    if not isinstance(access, dict) or set(access) != {"adb", "shizuku"}:
        raise ValueError(f"Missing reviewed ADB/Shizuku setup: {app['project']}")
    for kind, entry in access.items():
        if not isinstance(entry, dict) or entry.get("status") not in {"none", "optional", "required"}:
            raise ValueError(f"Invalid {kind} access status: {app['project']}")
        commands = entry.get("commands", [])
        if not isinstance(commands, list) or any(not isinstance(c, str) or not c.startswith("adb shell ") or "\n" in c for c in commands):
            raise ValueError(f"Invalid setup commands: {app['project']}")
        if kind == "adb" and entry["status"] == "required" and not commands:
            raise ValueError(f"Required ADB setup needs commands: {app['project']}")
        if entry["status"] == "none" and commands:
            raise ValueError(f"Unnecessary access cannot require commands: {app['project']}")
    return access


def validate_package_variants(apps):
    """Only the reviewed phone/watch store pair may share a package identity."""
    packages = {}
    for app in apps:
        packages.setdefault(app["package"], []).append(app)
    for package, variants in packages.items():
        if len(variants) == 1:
            continue
        if (package != "com.silvershadow.ezappsstore" or len(variants) != 2 or
                {a["project"] for a in variants} != {"EZAppsStore", "EZWearStore"} or
                {a["platform"] for a in variants} != {"Phone", "Watch"} or
                len({a["signer"] for a in variants}) != 1):
            raise ValueError("Unreviewed duplicate package or mismatched signing identity")
        phone = next(a for a in variants if a["project"] == "EZAppsStore")
        watch = next(a for a in variants if a["project"] == "EZWearStore")
        if phone["platform"] != "Phone" or watch["platform"] != "Watch" or not 0 < watch["versionCode"] < phone["versionCode"]:
            raise ValueError("Store variant classification/version codes are inconsistent")


def validate_enrollment(apps):
    for field in ["project", "apk"]:
        values = [app[field] for app in apps]
        if len(values) != len(set(values)):
            raise ValueError(f"Duplicate catalog {field}")
    for app in apps:
        if "package" in app and not re.fullmatch(r"com\.silvershadow\.[a-z][a-z0-9]*", app["package"]):
            raise ValueError("Published apps must use com.silvershadow.<appname>")
        if not re.fullmatch(r"[A-Za-z][A-Za-z0-9]*", app["project"]):
            raise ValueError("Invalid project directory")
        if not re.fullmatch(r"[A-Za-z0-9_.+\-]+\.apk", app["apk"]):
            raise ValueError("Use a release APK filename, not a path")
        if app["platform"] not in {"Phone", "Car", "Watch"}:
            raise ValueError("Unknown app platform")


# Owner-reviewed replacements only; this is not a general identity-change switch.
PACKAGE_REPLACEMENTS = {
    "EZTranslate": ("com.companyname.FloatingTranslator", "com.silvershadow.eztranslate",
                    18, "2e75dcd8887f867912579ac75f79c5c5d91a8120c8ee1271e60f317a17c0f3fc"),
    "DevSwitchWear": ("app.devswitch.wear", "com.silvershadow.devswitchwear",
                      35, "01787264b07112909e1b8a2cf1c3e0c1fd9fd3a1c4f9a5a7e17ae334b8b54894"),
}


def validate_update(previous, package, code, certificate, digest, *, project=None, replacement=None):
    if previous is None:
        return
    if previous["signer"] != certificate:
        raise ValueError("Enrolled app signing identity changed")
    if previous["package"] != package:
        approved = PACKAGE_REPLACEMENTS.get(project)
        observed = (previous["package"], package, previous["versionCode"], previous["sha256"])
        if (approved != observed or code <= previous["versionCode"] or
                replacement != {"from": previous["package"], "approvedOn": "2026-12-23"}):
            raise ValueError("Enrolled app package changed without an exact reviewed replacement")
        return
    if code < previous["versionCode"] or (code == previous["versionCode"] and digest != previous["sha256"]):
        raise ValueError("Version rollback or changed APK bytes at the same version code")
