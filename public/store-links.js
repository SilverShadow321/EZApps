"use strict";

// Keep store and GPL source links in sync with the published installer metadata.
// Verified HTML links remain available if this optional request fails.
function fetchLinkMetadata(path) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  return fetch(path, { cache: "no-cache", signal: controller.signal })
  .then((response) => {
    if (!response.ok) throw new Error("Installer metadata unavailable");
    return response.json();
  })
  .finally(() => clearTimeout(timeout));
}

fetchLinkMetadata("installers/store.json")
  .then((store) => {
    document.querySelectorAll("[data-store-field]").forEach((link) => {
      const value = store[link.dataset.storeField];
      if (
        typeof value === "string" &&
        /^(installers|sources)\/[a-zA-Z0-9._-]+\.(apk|zip)$/.test(value)
      )
        link.href = value;
    });
    for (const line of document.querySelectorAll("[data-store-release]")) {
      const wear = line.dataset.storeRelease === "wear";
      const version = wear ? store.wearVersion : store.version;
      const bytes = wear ? store.wearBytes : store.bytes;
      if (typeof version !== "string" || !version.trim() ||
          !Number.isSafeInteger(bytes) || bytes <= 0) continue;
      const size = (bytes / 1048576).toFixed(bytes < 1048576 ? 2 : 1);
      line.textContent = `v${version.replace(/-ez\d+$/i, "")} · ${size} MB`;
      line.hidden = false;
    }
  })
  .catch(() => {});

// GPL source links on the privacy page use the same reviewed catalog as cards.
// Static links remain usable without JavaScript or when metadata is unavailable.
if (document.querySelector("[data-app-source]")) {
  fetchLinkMetadata("catalog.json")
    .then(data => {
      if (!Array.isArray(data.apps)) return;
      for (const link of document.querySelectorAll("[data-app-source]")) {
        const app = data.apps.find(item => item.project === link.dataset.appSource);
        const filename = typeof app?.source === "string" ? app.source.split("/").at(-1) : "";
        if (/^[A-Za-z0-9][A-Za-z0-9._-]*\.zip$/.test(filename))
          link.href = "sources/" + filename;
      }
    })
    .catch(() => {});
}
