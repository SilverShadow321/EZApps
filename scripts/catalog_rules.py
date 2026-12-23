"""Dependency-free enrollment/update rules for the shared public catalog."""
import re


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
