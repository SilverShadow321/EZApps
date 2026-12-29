"use strict";

let catalog;
let repositoryLink;
let filter = "All";
const grid = document.querySelector("#app-grid");
const search = document.querySelector("#search");
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
// Keep initialization atomic when a CDN serves a cached page with newer assets.
// The interactive panel is created here, not required from a particular HTML revision.
let dialog = document.querySelector("#app-details");
if (!dialog) {
  dialog = el("dialog");
  dialog.id = "app-details";
  dialog.setAttribute("aria-labelledby", "detail-title");
  dialog.setAttribute("aria-describedby", "detail-summary");
  dialog.innerHTML = `
    <div class="dialog-header">
      <div class="dialog-heading"><img id="detail-icon" width="44" height="44" alt="">
        <div><p id="detail-platform" class="eyebrow"></p><h2 id="detail-title"></h2></div>
      </div>
      <button class="close-icon" type="button" data-close-dialog aria-label="Close app details" autofocus><span aria-hidden="true">×</span></button>
    </div>
    <div id="detail-body" class="dialog-body"></div>
    <div class="dialog-footer"><a id="detail-download" class="button primary" download>Download APK</a><button class="button subtle" type="button" data-close-dialog>Close</button></div>`;
  document.body.append(dialog);
}
const size = (app) =>
  `${(app.bytes / 1048576).toFixed(app.bytes < 1048576 ? 2 : 1)} MB`;

// Reject incomplete/malformed metadata before any link reaches the document.
// This is input validation, not a replacement for the stores' signed-index checks.
function validateCatalog(data) {
  const text = (value, limit = 20000) =>
    typeof value === "string" && value.trim().length > 0 && value.length <= limit;
  const positive = value => Number.isSafeInteger(value) && value > 0;
  const hash = value => typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);
  const projects = new Set();
  if (!data || !hash(data.fingerprint) || !Array.isArray(data.apps) ||
      !data.apps.length || data.apps.length > 1000) throw new Error("Invalid catalog");
  for (const app of data.apps) {
    if (!app || !text(app.project, 100) || !/^[A-Za-z][A-Za-z0-9]*$/.test(app.project) || projects.has(app.project) ||
        !text(app.name, 100) || !["Phone", "Watch"].includes(app.platform) ||
        !text(app.summary, 80) || !text(app.description) || !text(app.setup) ||
        !text(app.version, 100) || !text(app.license, 100) ||
        !positive(app.bytes) || !positive(app.versionCode) || !positive(app.minSdk) ||
        !hash(app.sha256) || !hash(app.signer) ||
        !/^com\.silvershadow\.[a-z][a-z0-9]*$/.test(app.package) ||
        !/^repo\/[A-Za-z0-9][A-Za-z0-9._-]*\.apk$/.test(app.download) ||
        app.icon !== `icons/${app.project}.png` ||
        (app.source != null && (!text(app.source, 500) ||
          !/^(?:https:\/\/[^?#\s]+\/)?sources\/[A-Za-z0-9][A-Za-z0-9._-]*\.zip$/.test(app.source))))
      throw new Error("Invalid app metadata");
    for (const kind of ["adb", "shizuku"]) {
      const entry = app.access?.[kind];
      if (!entry || !["none", "optional", "required"].includes(entry.status) ||
          (entry.note !== undefined && !text(entry.note, 2000)) ||
          (entry.commands !== undefined && (!Array.isArray(entry.commands) ||
            entry.commands.length > 20 || entry.commands.some(command => !text(command, 1000)))))
        throw new Error("Invalid setup metadata");
    }
    if (!Array.isArray(app.screenshots) || app.screenshots.length > 2)
      throw new Error("Invalid screenshots");
    for (const shot of app.screenshots) {
      if (!shot || !text(shot.src, 200) ||
          !shot.src.startsWith(`screenshots/${app.project}/`) ||
          !/^screenshots\/[A-Za-z0-9]+\/[a-z0-9-]+\.png$/.test(shot.src) ||
          !positive(shot.width) || !positive(shot.height) ||
          !text(shot.alt, 300) || !text(shot.caption, 300) || !text(shot.version, 100))
        throw new Error("Invalid screenshot metadata");
    }
    projects.add(app.project);
  }
  return data;
}

function accessNotes(app, detailed = false) {
  const section = el("div", detailed ? "access-notes access-details" : "access-notes");
  const relevant = [["adb", "ADB"], ["shizuku", "Shizuku"]].filter(
    ([kind]) => app.access?.[kind] && app.access[kind].status !== "none",
  );
  section.hidden = relevant.length === 0;
  if (detailed && relevant.length)
    section.append(el("h3", "", `${relevant.map(([, label]) => label).join(" & ")} setup`));
  for (const [kind, label] of relevant) {
    const entry = app.access?.[kind];
    const status = { optional: "Optional", required: "Required" }[entry.status] || "Check setup";
    const line = el("p");
    line.append(el("strong", "", `${label}: ${status}${!detailed && kind === "adb" && entry.commands?.length ? " · Commands in Details" : ""}`));
    section.append(line);
    if (detailed && entry?.note) section.append(el("p", "access-help", entry.note));
    if (detailed) {
      for (const command of entry?.commands || []) {
        const block = el("pre", "command-block");
        block.append(el("code", "", command));
        section.append(block);
      }
    }
  }
  if (detailed && app.access?.adb?.commands?.length)
    section.append(el("p", "access-help", "Run these commands from a computer with ADB connected to the intended device. If several devices are connected, use adb -s DEVICE_SERIAL shell ... instead of adb shell ... . No continuous ADB connection is needed afterward."));
  return section;
}

// Plain-text catalog sections stay readable in F-Droid as well as on the site.
// A first line followed by a newline is a heading, never executable markup.
function formattedCopy(text, headingTag = "h3") {
  const content = document.createDocumentFragment();
  for (const [index, block] of text.split("\n\n").entries()) {
    if (index) content.append(document.createTextNode("\n\n"));
    const newline = block.indexOf("\n");
    if (newline > 0) {
      content.append(
        el(headingTag, "detail-copy-heading", block.slice(0, newline)),
        document.createTextNode("\n"),
        el("p", "", block.slice(newline + 1)),
      );
    } else {
      content.append(el("p", "", block));
    }
  }
  return content;
}

function openDetails(app) {
  document.querySelector("#detail-title").textContent = app.name;
  document.querySelector("#detail-platform").textContent = app.platform;
  document.querySelector("#detail-icon").src = app.icon;
  const body = document.querySelector("#detail-body");
  const summary = el("p", "detail-summary", app.summary);
  summary.id = "detail-summary";
  const metadata = el("dl", "detail-metadata");
  for (const [label, value] of [
    ["Version", `${app.version} · ${size(app)}`],
    ["Minimum Android API", `${app.minSdk}`],
    ["Package", app.package],
    ["License", app.license],
  ])
    metadata.append(el("dt", "", label), el("dd", "", value));
  const installHeading = el("h3", "", "Before you install");
  body.replaceChildren(
    summary,
    formattedCopy(app.description),
    installHeading,
    formattedCopy(app.setup, "h4"),
    accessNotes(app, true),
  );
  const screenshots = app.screenshots || [];
  if (screenshots.length) {
    const section = el("section", "screenshots");
    section.setAttribute("aria-labelledby", "screenshots-title");
    const title = el("h3", "", "Screenshots");
    title.id = "screenshots-title";
    section.append(
      title,
      el(
        "p",
        "screenshot-help",
        "Captured in Android emulators. Tap an image to open the original in a new tab.",
      ),
    );
    const gallery = el("div", "screenshot-gallery");
    for (const shot of screenshots) {
      const figure = el("figure", shot.width > shot.height ? "landscape" : "");
      const link = el("a", "screenshot-link");
      link.href = shot.src;
      link.target = "_blank";
      link.rel = "noopener";
      link.setAttribute(
        "aria-label",
        `Open full-size ${app.name} screenshot: ${shot.alt} (new tab)`,
      );
      const image = el("img");
      image.src = shot.src;
      image.alt = shot.alt;
      image.width = shot.width;
      image.height = shot.height;
      image.decoding = "async";
      // Keep original-resolution images contained even during a mixed-version
      // CDN rollout where the new gallery stylesheet has not arrived yet.
      image.style.maxWidth = "100%";
      image.style.height = "auto";
      link.append(image, el("span", "screenshot-expand", "View full size"));
      figure.append(
        link,
        el("figcaption", "", `${shot.caption} · v${shot.version}`),
      );
      gallery.append(figure);
    }
    section.append(gallery);
    installHeading.before(section);
  }
  if (app.source) {
    const source = el("a", "source-link", "Download corresponding source");
    // Keep downloads on this website, rather than linking to a maintainer profile.
    source.href = "sources/" + app.source.split("/").at(-1);
    source.setAttribute("download", "");
    body.append(source);
  }
  const hashes = el("details", "technical");
  hashes.append(
    el("summary", "", "Technical details and verification"),
    metadata,
    el("p", "", `APK SHA-256: ${app.sha256}`),
    el("p", "", `Signing certificate SHA-256: ${app.signer}`),
  );
  body.append(hashes);
  const download = document.querySelector("#detail-download");
  download.href = app.download;
  download.setAttribute(
    "aria-label",
    `Download ${app.name} ${app.version} APK`,
  );
  dialog.showModal();
  document.body.classList.add("dialog-open");
  body.scrollTop = 0;
}

document
  .querySelectorAll("[data-close-dialog]")
  .forEach((button) => button.addEventListener("click", () => dialog.close()));
dialog.addEventListener("close", () => {
  if (!dialog.open) document.body.classList.remove("dialog-open");
});
dialog.addEventListener("keydown", (event) => {
  if (event.key !== "Tab") return;
  const controls = [
    ...dialog.querySelectorAll(
      'a[href],button:not(:disabled),summary,input:not(:disabled),[tabindex]:not([tabindex="-1"])',
    ),
  ].filter((node) => node.getClientRects().length > 0);
  const first = controls[0],
    last = controls[controls.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
// Do not dismiss after a drag that starts inside the sheet and ends outside it.
let backdropPress = false;
function outsideDialog(event) {
  const box = dialog.getBoundingClientRect();
  return (
    event.target === dialog &&
    (event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom)
  );
}
dialog.addEventListener("pointerdown", (event) => {
  backdropPress = outsideDialog(event);
});
dialog.addEventListener("pointerup", (event) => {
  if (backdropPress && outsideDialog(event)) dialog.close();
  backdropPress = false;
});
dialog.addEventListener("pointercancel", () => {
  backdropPress = false;
});

function render() {
  const term = search.value.trim().toLocaleLowerCase();
  const apps = catalog.apps
    .filter(
      (app) =>
        app.showInCollection !== false &&
        (filter === "All" || app.platform === filter) &&
        `${app.name} ${app.summary} ${app.description} ${app.setup}`
          .toLocaleLowerCase()
          .includes(term),
    )
    .sort((a, b) =>
      a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
    );
  const cards = document.createDocumentFragment();
  for (const app of apps) {
    const card = el("article", "app-card");
    card.id = app.project;
    const top = el("div", "app-card-top");
    const icon = el("img", "app-icon");
    icon.src = app.icon;
    icon.alt = "";
    icon.width = 44;
    icon.height = 44;
    icon.loading = "lazy";
    icon.decoding = "async";
    const heading = el("div", "app-heading");
    heading.append(el("h3", "", app.name));
    const badges = el("div", "badges");
    badges.append(el("span", "badge", app.platform));
    if (app.preview) badges.append(el("span", "badge preview", "Preview"));
    heading.append(badges);
    top.append(icon, heading);
    card.append(top, el("p", "summary", app.summary));
    card.append(accessNotes(app));
    const actions = el("div", "card-actions");
    actions.append(el("p", "release-line", `v${app.version} · ${size(app)}`));
    const download = el("a", "download", "Download APK");
    download.href = app.download;
    download.setAttribute("download", "");
    download.setAttribute(
      "aria-label",
      `Download ${app.name} ${app.version} APK`,
    );
    const details = el("button", "details-button", "Details & setup");
    details.type = "button";
    details.setAttribute("aria-label", `Details and setup for ${app.name}`);
    details.setAttribute("aria-haspopup", "dialog");
    details.setAttribute("aria-controls", "app-details");
    details.addEventListener("click", () => openDetails(app));
    actions.append(download, details);
    card.append(actions);
    cards.append(card);
  }
  grid.replaceChildren(cards);
  grid.setAttribute("aria-busy", "false");
  document.querySelector("#count").textContent =
    `${apps.length} ${apps.length === 1 ? "app" : "apps"}${filter === "All" && !term ? "" : " found"}`;
  document.querySelector("#empty").hidden = apps.length !== 0;
}

function setFilter(value) {
  filter = value;
  document.querySelectorAll("[data-filter]").forEach((button) => {
    const selected = button.dataset.filter === value;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  if (catalog) render();
}
document
  .querySelectorAll("[data-filter]")
  .forEach((button) =>
    button.addEventListener("click", () => setFilter(button.dataset.filter)),
  );
search.addEventListener("input", () => {
  if (catalog) render();
});
document.querySelector("#reset-search")?.addEventListener("click", () => {
  search.value = "";
  setFilter("All");
  search.focus();
});
document
  .querySelector("#retry-catalog")
  ?.addEventListener("click", () => location.reload());

document.querySelector("#copy-repo").addEventListener("click", async () => {
  if (!catalog) return;
  const status = document.querySelector("#copy-status");
  try {
    await navigator.clipboard.writeText(repositoryLink);
    status.textContent =
      "Copied. Paste it into your client’s Add repository screen.";
  } catch {
    const input = document.querySelector("#repo-url");
    input.closest("details").open = true;
    input.focus();
    input.select();
    status.textContent = "Select and copy the repository link below.";
  }
});

const catalogController = new AbortController();
const catalogTimeout = setTimeout(() => catalogController.abort(), 12000);
fetch("catalog.json", { cache: "no-cache", signal: catalogController.signal })
  .then((response) => {
    if (!response.ok) throw new Error("Catalog unavailable");
    return response.json();
  })
  .then((data) => {
    catalog = validateCatalog(data);
    // Public joining instructions use the branded mirror. Existing installed
    // clients retain their original signed repository address and trust pin.
    repositoryLink = `https://ezapp.store/repo?fingerprint=${data.fingerprint}`;
    render();
    document.querySelector("#repo-url").value = repositoryLink;
    document.querySelector("#fingerprint").textContent = data.fingerprint;
    document.querySelector("#copy-repo").disabled = false;
    const link = document.querySelector("#open-repo");
    link.href = repositoryLink.replace(/^https:\/\//, "fdroidrepos://");
    link.hidden = false;
    for (const button of document.querySelectorAll("[data-store-details]")) {
      const app = data.apps.find(
        (item) => item.project === button.dataset.storeDetails,
      );
      if (!app) continue;
      button.hidden = false;
      button.setAttribute("aria-controls", "app-details");
      button.addEventListener("click", () => openDetails(app));
    }
    // Invalid URL encoding must not mark an otherwise healthy catalog as unavailable.
    let fragment;
    try {
      fragment = decodeURIComponent(location.hash.slice(1));
    } catch {
      fragment = "";
    }
    const target = document.getElementById(fragment);
    if (target?.classList.contains("app-card")) target.scrollIntoView();
    else if (
      data.apps.some(
        (app) => app.project === fragment && app.showInCollection === false,
      )
    ) {
      document.querySelector("#install").scrollIntoView();
    }
  })
  .catch(() => {
    grid.setAttribute("aria-busy", "false");
    document.querySelector("#error").hidden = false;
    document.querySelector("#count").textContent = "Catalog unavailable";
  })
  .finally(() => clearTimeout(catalogTimeout));
