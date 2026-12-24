"use strict";

// Keep store and GPL source links in sync with the published installer metadata.
// Verified HTML links remain available if this optional request fails.
fetch("installers/store.json", { cache: "no-cache" })
  .then((response) => {
    if (!response.ok) throw new Error("Installer metadata unavailable");
    return response.json();
  })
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
      line.textContent = `v${version} · ${size} MB`;
      line.hidden = false;
    }
  })
  .catch(() => {});
