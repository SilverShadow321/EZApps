"""Website-only screenshots and translations from the single maintainer catalog.

Refresh galleries without rebuilding/re-signing unchanged APK or F-Droid files:
    python scripts/site_screenshots.py --refresh
The normal catalog build uses the same validator.
"""
import argparse
import copy
import json
from pathlib import Path
import re
import struct

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
PUBLIC_REPOSITORY = "https://ezapp.store/repo"


def sanitize_repository_landing(public=PUBLIC):
    """The unsigned HTML landing page is not part of repository/app identities."""
    path = public / "repo/index.html"
    if not path.exists():
        return
    text = path.read_text(encoding="utf-8")
    text = text.replace(" Published by Silver Shadow.", "")
    # Keep the pinned installation link intact and omit the separate key display.
    text = re.sub(r"<p>\s*If you would like to manually verify.*?</p>", "", text, flags=re.S)
    version = json.loads((ROOT / "store/website.json").read_bytes())["version"]
    text = text.replace('href="index.css"', f'href="../style.css?v={version}"')
    text = text.replace('<body>', '<body class="repository-page">')
    text = re.sub(r'<meta content="width=device-width[^"]+" name="viewport">',
                  '<meta content="width=device-width, initial-scale=1" name="viewport">', text)
    if 'data-repo-language' not in text:
        text = text.replace("</head>", f'  <script data-repo-language src="../language.js?v={version}" defer></script>\n  </head>')
    text = text.replace("https://silvershadow321.github.io/EZApps/repo", PUBLIC_REPOSITORY)
    text = re.sub(r'<span style="float:right;width:100px;margin-left:.5em;">.*?</span>', "", text, flags=re.S)
    text = text.replace("scan the QR code (click it to enlarge) or use this link:", "use this link:")
    text = "\n".join(line.rstrip() for line in text.splitlines()) + "\n"
    path.write_text(text, encoding="utf-8", newline="\n")


def validated_screenshots(app, public=PUBLIC):
    shots = app.get("screenshots", [])
    if not isinstance(shots, list) or len(shots) > 4:
        raise ValueError("Use at most four screenshots per app")
    seen = set()
    for shot in shots:
        if set(shot) != {"src", "alt", "caption", "width", "height", "version"}:
            raise ValueError("Unexpected screenshot metadata")
        src = shot["src"]
        if not isinstance(src, str) or not re.fullmatch(
            r"screenshots/" + re.escape(app["project"]) + r"/[a-z0-9-]+\.png", src
        ) or src in seen:
            raise ValueError("Invalid or duplicate local screenshot path")
        seen.add(src)
        image = (public / src).read_bytes()
        if len(image) > 2 * 1024 * 1024 or image[:16] != b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR":
            raise ValueError("Expected a PNG screenshot under 2 MiB")
        dimensions = struct.unpack(">II", image[16:24])
        if any(type(shot[k]) is not int for k in ("width", "height")) or dimensions != (shot["width"], shot["height"]):
            raise ValueError("Screenshot dimensions do not match the original PNG")
        for key in ("alt", "caption", "version"):
            if not isinstance(shot[key], str) or not shot[key].strip() or len(shot[key]) > 300:
                raise ValueError("Missing or oversized screenshot description")
        # ADB captures should not carry embedded text, locations or EXIF data.
        offset = 8
        while offset < len(image):
            length = struct.unpack(">I", image[offset:offset + 4])[0]
            kind = image[offset + 4:offset + 8]
            if kind in {b"tEXt", b"zTXt", b"iTXt", b"eXIf"}:
                raise ValueError("Remove private embedded metadata before publication")
            offset += length + 12
        if offset != len(image):
            raise ValueError("Malformed PNG structure")
    return copy.deepcopy(shots)


def refresh():
    source = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
    destination = PUBLIC / "catalog.json"
    website = json.loads(destination.read_text(encoding="utf-8"))
    inputs = {app["project"]: app for app in source["apps"] if app.get("enabled", True)}
    if set(inputs) != {app["project"] for app in website["apps"]}:
        raise ValueError("App inventory changed; use the full catalog build")
    count = 0
    for app in website["apps"]:
        original = inputs[app["project"]]
        if any(original[k] != app[k] for k in ("sha256", "version", "versionCode", "package", "signer")):
            raise ValueError("APK identity changed; use the full catalog build")
        app["screenshots"] = validated_screenshots(original)
        app["translations"] = original.get("translations", {})
        count += len(app["screenshots"])
    destination.write_text(json.dumps(website, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    sanitize_repository_landing()
    print(f"Refreshed {count} screenshots; APKs and signed repository unchanged.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh", action="store_true", required=True)
    parser.parse_args()
    refresh()
