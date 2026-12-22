"""Deterministic privacy export; never edit a validated private delivery archive."""
import hashlib
from pathlib import Path
import re
import zipfile

PUBLIC_NAME = "Silver Shadow"
PUBLIC_EMAIL = "287698938+SilverShadow321@users.noreply.github.com"
PERSONAL_EMAIL = re.compile(r"\b[A-Z0-9._%+-]+@(?:gmail|hotmail|outlook|yahoo|icloud)\.[A-Z]{2,}\b", re.I)
PRIVATE_IPV4 = re.compile(r"(?<![\d.])(?:192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3})(?![\d.])")
TEXT_SUFFIXES = {".md", ".txt", ".ps1", ".psm1", ".kt", ".kts", ".java", ".json", ".xml", ".properties", ".yml", ".yaml", ".py", ".js", ".html", ".css"}


def assert_public_text(text, location, *, source_archive=False):
    if PERSONAL_EMAIL.search(text):
        raise ValueError(f"Personal email address in {location}")
    if source_archive and PRIVATE_IPV4.search(text):
        raise ValueError(f"Private network address in {location}")


def export_source(original, destination):
    """Retain all files/licenses/runtime code; anonymize only docs/deployment/tests."""
    changed = []
    with zipfile.ZipFile(original) as source, zipfile.ZipFile(destination, "w") as target:
        for info in source.infolist():
            content = source.read(info)
            path = Path(info.filename)
            if path.suffix.lower() in TEXT_SUFFIXES:
                text = content.decode("utf-8")
                clean = PERSONAL_EMAIL.sub("maintainer@example.invalid", text)
                # RFC 5737 documentation ranges: never publish real LAN addresses.
                clean = PRIVATE_IPV4.sub(lambda m: ("192.0.2." if m[0].startswith("192.168.") else "198.51.100.") + m[0].rsplit(".", 1)[1], clean)
                if clean != text:
                    allowed = path.suffix.lower() == ".md" or info.filename == "scripts/Publish-Firebase.ps1" or "/src/test/" in info.filename or info.filename.startswith("scripts/Test-")
                    if not allowed:
                        raise ValueError(f"Privacy change would touch unreviewed executable source: {info.filename}")
                    content = clean.encode("utf-8")
                    changed.append(info.filename)
                assert_public_text(clean, info.filename, source_archive=True)
            target.writestr(info, content)
        note = ("# Public source privacy export\n\n"
                "Original app implementation, build inputs, dependencies, licenses and upstream notices are retained.\n"
                "Only maintainer email addresses in documentation/distribution scripts and LAN addresses in documentation/test fixtures were replaced with examples.\n"
                "Configure your own Firebase recipients before using the optional distribution workflow.\n"
                "No APK bytes or app signing identities were changed.\n\n"
                "Original validated source SHA-256: " + hashlib.sha256(Path(original).read_bytes()).hexdigest() + "\n\n"
                "Changed files:\n" + "".join(f"- `{name}`\n" for name in changed))
        info = zipfile.ZipInfo("PUBLIC-SOURCE-NOTICE.md", date_time=(2026, 12, 22, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = 0o100644 << 16
        target.writestr(info, note.encode("utf-8"))
    return changed
