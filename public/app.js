"use strict";

const t = window.EZLanguage?.pick || ((en) => en);
const platformLabel = value => value === "Phone" ? t("Phone","טלפון","Телефон") : t("Watch","שעון","Часы");

function platformIcon(platform) {
  const watch = platform === "Watch";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "platform-icon " + platform.toLowerCase());
  svg.setAttribute("viewBox", "0 0 28 36");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", platformLabel(platform));
  svg.setAttribute("focusable", "false");
  const title = document.createElementNS(svg.namespaceURI, "title");
  title.textContent = platformLabel(platform);
  svg.append(title);
  const lines = watch
    ? ["M6.5 9 8 3.5Q8.4 2 10 2h8q1.6 0 2 1.5L21.5 9M6.5 27 8 32.5q.4 1.5 2 1.5h8q1.6 0 2-1.5l1.5-5.5",
       "M25.5 15v5 M25 18a11 11 0 1 1-22 0 11 11 0 1 1 22 0Z", "M14 12v6l4 2.5"]
    : ["M7.4 1h13.2A3.4 3.4 0 0 1 24 4.4v27.2a3.4 3.4 0 0 1-3.4 3.4H7.4A3.4 3.4 0 0 1 4 31.6V4.4A3.4 3.4 0 0 1 7.4 1Z",
       "M5.5 6h17v23h-17Z", "M11.1 3.6h5.8", "M12.7 31.8h2.6"];
  for (const [index, d] of lines.entries()) {
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", d);
    if (!watch) {
      path.setAttribute("class", ["frame", "screen", "speaker", "home"][index]);
    }
    svg.append(path);
  }
  return svg;
}

function showWatchSetup(hash) {
  if (hash !== "#wear-setup" && hash !== "#watch-adb-phone") return;
  const setup = document.getElementById("wear-setup");
  const alternative = document.getElementById("watch-adb-phone");
  setup.open = true;
  alternative.open = hash === "#watch-adb-phone";
  const target = alternative.open ? alternative : setup;
  target.querySelector("summary").focus({ preventScroll: true });
  target.scrollIntoView({ block: "start" });
}
for (const link of document.querySelectorAll(".watch-guide")) {
  link.addEventListener("click", () => showWatchSetup(link.hash));
}
showWatchSetup(location.hash);
window.addEventListener("hashchange", () => showWatchSetup(location.hash));

for (const [id, platform] of [["download-store", "Phone"], ["download-wear-store", "Watch"]]) {
  const card = document.getElementById(id)?.closest(".store-download");
  if (card) card.append(platformIcon(platform));
}

const showVersion = value => value.replace(/-ez\d+$/i, "");
const downloadLabel = app => t("Download", "הורדת", "Скачать") + " " + app.name + " " + showVersion(app.version) + " APK";
const apkLabel = () => t("Download APK", "הורדת APK", "Скачать APK");
function localized(app) {
  const copy = app.translations?.[document.documentElement.lang];
  const isText = value => typeof value === "string" && value.trim().length > 0;
  if (![copy?.summary, copy?.description, copy?.setup].every(isText)) return app;
  // Only translated text is eligible for replacement, never links, commands or identity.
  const access = {};
  for (const [kind, entry] of Object.entries(app.access))
    access[kind] = {...entry, note: isText(copy.notes?.[kind]) ? copy.notes[kind] : entry.note};
  return {...app, access, summary: copy.summary, description: copy.description, setup: copy.setup,
    screenshots: app.screenshots.map(shot => {
      const translated = copy.screenshots?.[shot.src.split("/").at(-1)];
      return {...shot, alt: isText(translated?.alt) ? translated.alt : shot.alt,
        caption: isText(translated?.caption) ? translated.caption : shot.caption};
    })};
}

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
      <div class="dialog-heading"><img id="detail-icon" width="56" height="56" alt="">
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
    if (!Array.isArray(app.screenshots) || app.screenshots.length > 4)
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
  const entries = [["adb", "ADB"], ["shizuku", "Shizuku"]].filter(([kind]) => {
    const entry = app.access[kind];
    if (!detailed) return entry.status === "required";
    return entry.status !== "none" && (entry.note || entry.commands?.length);
  });
  const section = el(detailed ? "details" : "div", detailed ? "access-notes access-details" : "access-notes");
  section.hidden = !entries.length;
  if (detailed && entries.length) {
    section.open = entries.some(([kind]) => app.access[kind].status === "required");
    const methods = entries.map(([, label]) => label).join(" / ");
    section.append(el("summary", "", t(methods + " setup", "הגדרת " + methods, "Настройка " + methods)));
  }
  for (const [kind, label] of entries) {
    const entry = app.access[kind];
    const status = entry.status === "required"
      ? t("Required", "חובה", "Обязательно")
      : t("Optional", "רשות", "По желанию");
    const line = el("p");
    line.append(el("strong", "", label + ": " + status));
    section.append(line);
    if (!detailed) continue;
    if (entry.note) section.append(el("p", "access-help", entry.note));
    if (entry.commands?.length) {
      section.append(el("p", "access-help", t(
        "Connect only the device you want to set up. Run each command on your computer, then disconnect.",
        "חברו רק את המכשיר שברצונכם להגדיר. הריצו כל פקודה במחשב ובסיום נתקו את המכשיר.",
        "Подключите только нужное устройство. Выполните команды на компьютере по очереди, затем отключите устройство."
      )));
      for (const command of entry.commands) {
        const block = el("pre", "command-block");
        block.append(el("code", "", command));
        section.append(block);
      }
    }
  }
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

function websiteIcon(app) {
  return app.project === "EZAppsStore" ? document.querySelector("header .brand img").src : app.icon;
}

function openDetails(original) {
  const app = localized(original);
  dialog.querySelector(".close-icon").setAttribute("aria-label", t("Close app details","סגירת פרטי היישום","Закрыть описание"));
  dialog.querySelector(".dialog-footer button").textContent = t("Close","סגירה","Закрыть");
  dialog.querySelector("#detail-download").textContent = apkLabel();
  document.querySelector("#detail-title").textContent = app.name;
  document.querySelector("#detail-platform").textContent = platformLabel(app.platform);
  document.querySelector("#detail-icon").src = websiteIcon(app);
  const body = document.querySelector("#detail-body");
  const summary = el("p", "detail-summary", app.summary);
  summary.id = "detail-summary";
  const minimum = {24: 7, 26: 8, 29: 10, 31: 12}[app.minSdk];
  const release = ["v" + showVersion(app.version), size(app)];
  if (app.platform === "Phone" && minimum) release.push("Android " + minimum + "+");
  const version = el("p", "release-line", release.join(" · "));
  const installHeading = el("h3", "", t("Before you install", "לפני ההתקנה", "Перед установкой"));
  body.replaceChildren(
    summary,
    version,
    formattedCopy(app.description),
    installHeading,
    formattedCopy(app.setup, "h4"),
    accessNotes(app, true),
  );
  const screenshots = app.screenshots || [];
  if (screenshots.length) {
    const section = el("section", "screenshots");
    section.setAttribute("aria-labelledby", "screenshots-title");
    const title = el("h3", "", t("Screenshots", "צילומי מסך", "Снимки экрана"));
    title.id = "screenshots-title";
    section.append(title);
    const gallery = el("div", "screenshot-gallery");
    for (const shot of screenshots) {
      const figure = el("figure", shot.width > shot.height ? "landscape" : "");
      const link = el("a", "screenshot-link");
      link.href = shot.src;
      link.target = "_blank";
      link.rel = "noopener";
      link.setAttribute(
        "aria-label",
        t(`Open full-size ${app.name} screenshot: ${shot.alt} (new tab)`, `פתיחת תמונה של ${app.name} בכרטיסייה חדשה בגודל מלא · ${shot.alt}`, `Открыть снимок ${app.name} в новой вкладке в полном размере · ${shot.alt}`),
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
      link.append(image, el("span", "screenshot-expand", t("View full size", "לגודל מלא", "В полном размере")));
      figure.append(
        link,
        el("figcaption", "", shot.caption),
      );
      gallery.append(figure);
    }
    section.append(gallery);
    version.after(section);
  }
  const download = document.querySelector("#detail-download");
  download.href = app.download;
  download.setAttribute(
    "aria-label",
    downloadLabel(app),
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
  const apps = catalog.apps.map(localized)
    .filter(
      (app) =>
        app.showInCollection !== false &&
        (filter === "All" || app.platform === filter) &&
        `${app.name} ${platformLabel(app.platform)} ${app.summary} ${app.description} ${app.setup}`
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
    icon.src = websiteIcon(app);
    icon.alt = "";
    icon.width = 44;
    icon.height = 44;
    icon.loading = "lazy";
    icon.decoding = "async";
    const heading = el("div", "app-heading");
    heading.append(el("h3", "", app.name));
    if (app.preview) heading.append(el("span", "badge preview", t("Preview", "תצוגה מקדימה", "Предварительная версия")));
    top.append(icon, heading, platformIcon(app.platform));
    card.append(top, el("p", "summary", app.summary));
    card.append(accessNotes(app));
    const actions = el("div", "card-actions");
    actions.append(el("p", "release-line", `v${showVersion(app.version)} · ${size(app)}`));
    const download = el("a", "download", apkLabel());
    download.href = app.download;
    download.setAttribute("download", "");
    download.setAttribute(
      "aria-label",
      downloadLabel(app),
    );
    const details = el("button", "details-button", t("Details & setup", "פרטים והגדרה", "Описание и настройка"));
    details.type = "button";
    details.setAttribute("aria-label", t(`Details and setup for ${app.name}`, `פרטים והגדרה של ${app.name}`, `Описание и настройка ${app.name}`));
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
    t(`${apps.length} ${apps.length === 1 ? "app" : "apps"}${filter === "All" && !term ? "" : " found"}`,
      "מספר היישומים: " + apps.length, "Приложений: " + apps.length);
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
      t("Copied. Paste it into your client’s Add repository screen.", "הקישור הועתק. הדביקו אותו במסך הוספת המאגר ביישום.", "Ссылка скопирована. Вставьте её в поле добавления репозитория в клиенте.");
  } catch {
    const input = document.querySelector("#repo-url");
    document.querySelector("#manual-copy")?.removeAttribute("hidden");
    input.closest("details").open = true;
    input.focus();
    input.select();
    status.textContent = t("Select and copy the repository link below.", "בחרו והעתיקו את הקישור למאגר למטה.", "Выделите и скопируйте ссылку на репозиторий ниже.");
  }
});

window.addEventListener("ez-language", () => {
  document.querySelector("#copy-status").textContent = "";
  if (catalog) render();
  else if (!document.querySelector("#error").hidden)
    document.querySelector("#count").textContent = unavailable();
});
const unavailable = () => t("Catalog unavailable", "הקטלוג אינו זמין", "Каталог недоступен");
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
    document.querySelector("#count").textContent = unavailable();
  })
  .finally(() => clearTimeout(catalogTimeout));

// One request per visible catalog. The server handles deduplication across
// browsers, reloads and both production sites; never guess an IP in the browser.
function showVisitCount() {
  const page = location.origin + location.pathname;
  if (!/^https:\/\/(?:ezapp\.store\/|silvershadow321\.github\.io\/EZApps\/)(?:index\.html)?$/.test(page)) return;
  const counter = document.querySelector("#visit-counter");
  const total = counter?.querySelector("bdi");
  if (!total) return;
  async function recordVisit() {
    if (document.visibilityState !== "visible") return;
    document.removeEventListener("visibilitychange", recordVisit);
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 6000);
    try {
      const response = await fetch("https://ezapp-visits.ezapp-store.workers.dev/v1/visits", {
        method: "POST", mode: "cors", credentials: "omit", cache: "no-store",
        referrerPolicy: "no-referrer", redirect: "error", signal: abort.signal,
      });
      if (!response.ok) return;
      const { count } = await response.json();
      if (!Number.isSafeInteger(count) || count < 0) return;
      total.textContent = count.toLocaleString("en-US");
      counter.hidden = false;
    } catch {
      // A failed measurement should never interfere with downloads or display a false zero.
    } finally {
      clearTimeout(timer);
    }
  }
  document.addEventListener("visibilitychange", recordVisit);
  recordVisit();
}
window.addEventListener("load", showVisitCount, { once: true });
