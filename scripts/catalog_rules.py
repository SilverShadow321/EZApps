"""Dependency-free enrollment/update rules for the shared public catalog."""
import re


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
        if not re.fullmatch(r"[A-Za-z][A-Za-z0-9]*", app["project"]):
            raise ValueError("Invalid project directory")
        if not re.fullmatch(r"[A-Za-z0-9_.+\-]+\.apk", app["apk"]):
            raise ValueError("Use a release APK filename, not a path")
        if app["platform"] not in {"Phone", "Car", "Watch"}:
            raise ValueError("Unknown app platform")


def validate_update(previous, package, code, certificate, digest):
    if previous is None:
        return
    if previous["package"] != package or previous["signer"] != certificate:
        raise ValueError("Enrolled app package/signing identity changed")
    if code < previous["versionCode"] or (code == previous["versionCode"] and digest != previous["sha256"]):
        raise ValueError("Version rollback or changed APK bytes at the same version code")
