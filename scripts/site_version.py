"""Version site content independently of generated app releases."""
import hashlib
import json
import re
from pathlib import Path

PUBLIC = Path(__file__).resolve().parents[1] / "public"
PAGES = ("index.html", "privacy.html")
FOOTER = re.compile(r'(<small class="site-version"[^>]*>v)\d+\.\d+\.\d+(</small>)')
ASSET = re.compile(r'((?:style\.css|language\.js|store-links\.js|app\.js)\?v=)[\w.-]+')
LINK = re.compile(r'<a\b[^>]*\bdata-(?:store-field|app-source)="[^"]+"[^>]*>')


def site_digest(public):
    digest = hashlib.sha256()
    # App versions, images, metadata, APKs and generated repository indexes are
    # release inputs. Only include the website code and its own artwork.
    files = [p for p in public.iterdir() if p.suffix in {".js", ".css", ".html", ".svg", ".png"}
             and p.name != "repo-qr.png"]
    for path in sorted(files):
        data = path.read_bytes()
        if path.suffix in {".html", ".css", ".js", ".svg"}:
            text = data.decode("utf-8").replace("\r\n", "\n")
            if path.name in PAGES:
                text = LINK.sub(lambda m: re.sub(r'\bhref="[^"]*"', 'href="RELEASE"', m.group()), text)
                text = FOOTER.sub(r'\1VERSION\2', text)
                text = ASSET.sub(r'\1VERSION', text)
            data = text.encode()
        digest.update(path.name.encode() + b"\0" + hashlib.sha256(data).digest())
    return digest.hexdigest()


def sync_version(public=PUBLIC, *, write=False):
    state = public.parent / "store/website.json"
    current = json.loads(state.read_bytes())
    version = current["version"]
    fingerprint = site_digest(public)
    changed = current["siteSha256"] != fingerprint
    if changed:
        if not write:
            raise ValueError("Website content changed: run python scripts/site_version.py")
        major, minor, patch = map(int, version.split("."))
        version = f"{major}.{minor}.{patch+1}"
    for path in [public / page for page in (*PAGES, "repo/index.html")]:
        original = path.read_text(encoding="utf-8")
        updated = ASSET.sub(lambda m: m[1] + version, original)
        if path.parent == public:
            updated, count = FOOTER.subn(lambda m: m[1] + version + m[2], updated)
            if count != 1:
                raise ValueError(f"Missing or duplicate site version in {path}")
        if original != updated:
            if not write:
                raise ValueError(f"Website version mismatch in {path}")
            path.write_text(updated, encoding="utf-8", newline="\n")
    if changed:
        state.write_text(json.dumps(dict(version=version, siteSha256=fingerprint), indent=2) + "\n",
                         encoding="utf-8", newline="\n")
    return version


if __name__ == "__main__":
    print("Website v" + sync_version(write=True))
