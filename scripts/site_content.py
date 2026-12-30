"""Keep no-JavaScript download/source links tied to the generated catalog."""
import json
from pathlib import Path
import re
from site_version import sync_version

PUBLIC = Path(__file__).resolve().parents[1] / "public"


def updated_links(text, store, apps, public):
    def update(match):
        anchor = match.group()
        store_field = re.search(r'\bdata-store-field="([A-Za-z]+)"', anchor)
        app_source = re.search(r'\bdata-app-source="([A-Za-z0-9]+)"', anchor)
        if not store_field and not app_source:
            return anchor
        if store_field:
            path = store.get(store_field.group(1))
        else:
            app = apps.get(app_source.group(1), {})
            source = app.get("source")
            path = "sources/" + source.rsplit("/", 1)[-1] if isinstance(source, str) else None
        if not isinstance(path, str) or not re.fullmatch(
            r"(?:installers|sources)/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:apk|zip)", path
        ) or not (public / path).is_file():
            raise ValueError("Missing or invalid static download/source target")
        replaced, count = re.subn(r'\bhref="[^"]*"', f'href="{path}"', anchor, count=1)
        if count != 1:
            raise ValueError("Static download link needs an href")
        return replaced
    return re.sub(r"<a\b[^>]*>", update, text)


def process_static_links(public=PUBLIC, *, write=False):
    store = json.loads((public / "installers/store.json").read_text(encoding="utf-8"))
    apps = {app["project"]: app for app in json.loads((public / "catalog.json").read_text(encoding="utf-8"))["apps"]}
    for name in ("index.html", "privacy.html"):
        page = public / name
        text = page.read_text(encoding="utf-8")
        updated = updated_links(text, store, apps, public)
        if write:
            page.write_text(updated, encoding="utf-8", newline="\n")
        elif text != updated:
            raise ValueError(f"Outdated static download/source link in {name}")


def sync_static_links(public=PUBLIC):
    process_static_links(public, write=True)
    sync_version(public, write=True)


def validate_static_links(public=PUBLIC):
    process_static_links(public)
    sync_version(public)
