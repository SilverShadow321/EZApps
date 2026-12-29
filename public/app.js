"use strict";

const t = window.EZLanguage?.pick || ((en) => en);
const platformLabel = value => value === "Phone" ? t("Phone","טלפון","Телефон") : t("Watch","שעון","Часы");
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
    section.append(el("h3", "", t(`${relevant.map(([, label]) => label).join(" & ")} setup`, "הגדרת " + relevant.map(([, label]) => label).join(" / "), "Настройка " + relevant.map(([, label]) => label).join(" и "))));
  for (const [kind, label] of relevant) {
    const entry = app.access?.[kind];
    const status = { optional: t("Optional", "רשות", "По желанию"), required: t("Required", "חובה", "Обязательно") }[entry.status] || "Check setup";
    const line = el("p");
    line.append(el("strong", "", `${label}: ${status}${!detailed && kind === "adb" && entry.commands?.length ? t(" · Commands in Details"," · פקודות בפרטים"," · Команды в описании") : ""}`));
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
    section.append(el("p", "access-help", t("Run these commands from a computer with ADB connected to the intended device. If several devices are connected, use adb -s DEVICE_SERIAL shell ... instead of adb shell ... . No continuous ADB connection is needed afterward.", "יש להריץ את הפקודות ממחשב המחובר למכשיר הנכון דרך ADB. אם מחוברים כמה מכשירים, השתמשו ב־adb -s DEVICE_SERIAL shell במקום adb shell. לאחר מכן אין צורך בחיבור קבוע.", "Выполните команды на компьютере с подключением ADB к нужному устройству. Если устройств несколько, используйте adb -s DEVICE_SERIAL shell вместо adb shell. Затем соединение можно закрыть.")));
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

function openDetails(original) {
  const app = localized(original);
  dialog.querySelector(".close-icon").setAttribute("aria-label", t("Close app details","סגירת פרטי היישום","Закрыть описание"));
  dialog.querySelector(".dialog-footer button").textContent = t("Close","סגירה","Закрыть");
  dialog.querySelector("#detail-download").textContent = apkLabel();
  document.querySelector("#detail-title").textContent = app.name;
  document.querySelector("#detail-platform").textContent = platformLabel(app.platform);
  document.querySelector("#detail-icon").src = app.icon;
  const body = document.querySelector("#detail-body");
  const summary = el("p", "detail-summary", app.summary);
  summary.id = "detail-summary";
  const metadata = el("dl", "detail-metadata");
  for (const [label, value] of [
    [t("Version", "גרסה", "Версия"), `${showVersion(app.version)} · ${size(app)}`],
    [t("Minimum Android API", "רמת API מינימלית של Android", "Минимальный API Android"), `${app.minSdk}`],
    [t("Package", "מזהה חבילה", "Пакет"), app.package],
    [t("License", "רישיון", "Лицензия"), app.license],
  ])
    metadata.append(el("dt", "", label), el("dd", "", value));
  const installHeading = el("h3", "", t("Before you install", "לפני ההתקנה", "Перед установкой"));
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
    const title = el("h3", "", t("Screenshots", "צילומי מסך", "Снимки экрана"));
    title.id = "screenshots-title";
    section.append(
      title,
      el(
        "p",
        "screenshot-help",
        t("Captured in Android emulators. Tap an image to open the original in a new tab.", "התמונות צולמו בהדמיית Android. לחיצה על תמונה תפתח אותה בגודל מלא בכרטיסייה חדשה.", "Снимки сделаны в эмуляторах Android. Нажмите на изображение, чтобы открыть оригинал в новой вкладке."),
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
        el("figcaption", "", `${shot.caption} · v${showVersion(shot.version)}`),
      );
      gallery.append(figure);
    }
    section.append(gallery);
    installHeading.before(section);
  }
  if (app.source) {
    const source = el("a", "source-link", t("Download corresponding source", "הורדת קוד המקור התואם", "Скачать исходный код этой версии"));
    // Keep downloads on this website, rather than linking to a maintainer profile.
    source.href = "sources/" + app.source.split("/").at(-1);
    source.setAttribute("download", "");
    body.append(source);
  }
  const hashes = el("details", "technical");
  hashes.append(
    el("summary", "", t("Technical details and verification", "פרטים טכניים ואימות", "Технические данные и проверка")),
    metadata,
    el("p", "", `APK SHA-256: ${app.sha256}`),
    el("p", "", t("Signing certificate", "תעודת חתימה", "Сертификат подписи") + ` SHA-256: ${app.signer}`),
  );
  body.append(hashes);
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
    icon.src = app.icon;
    icon.alt = "";
    icon.width = 44;
    icon.height = 44;
    icon.loading = "lazy";
    icon.decoding = "async";
    const heading = el("div", "app-heading");
    heading.append(el("h3", "", app.name));
    const badges = el("div", "badges");
    badges.append(el("span", "badge", platformLabel(app.platform)));
    if (app.preview) badges.append(el("span", "badge preview", t("Preview", "תצוגה מקדימה", "Предварительная версия")));
    heading.append(badges);
    top.append(icon, heading);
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
    document.querySelector("#count").textContent = unavailable();
  })
  .finally(() => clearTimeout(catalogTimeout));

// One shared badge per visible catalog load. Keep local previews and builds
// out of the count. A failed badge must never delay the catalog or downloads.
function showVisitCount() {
  const page = location.origin + location.pathname;
  if (!/^https:\/\/(?:ezapp\.store\/|silvershadow321\.github\.io\/EZApps\/)(?:index\.html)?$/.test(page)) return;
  const counter = document.querySelector("#visit-counter");
  const badge = counter?.querySelector("img");
  if (!badge) return;
  function loadBadge() {
    if (document.visibilityState !== "visible") return;
    document.removeEventListener("visibilitychange", loadBadge);
    badge.addEventListener("load", () => { counter.hidden = false; }, {once: true});
    // The localized label lives in the page so language changes never reload the image.
    badge.src = "https://hits.sh/ezapp.store/catalog.svg?style=flat-square&label=%20&color=193451&labelColor=193451";
  }
  document.addEventListener("visibilitychange", loadBadge);
  loadBadge();
}
window.addEventListener("load", showVisitCount, {once: true});
