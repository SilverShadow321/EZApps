'use strict';
let catalog;
let filter = 'All';
const grid = document.querySelector('#app-grid');
const search = document.querySelector('#search');
const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
function render() {
  const term = search.value.trim().toLocaleLowerCase();
  const apps = catalog.apps.filter(app => app.showInCollection !== false && (filter === 'All' || app.platform === filter) && `${app.name} ${app.summary} ${app.description}`.toLocaleLowerCase().includes(term))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', {sensitivity:'base'}));
  grid.replaceChildren();
  for (const app of apps) {
    const card = el('article', 'app-card'); card.id = app.project;
    const top = el('div', 'app-card-top');
    const icon = el('img', 'app-icon'); icon.src = app.icon; icon.alt = ''; icon.width = 58; icon.height = 58; top.append(icon);
    const badges = el('div', 'badges'); badges.append(el('span', 'badge', app.platform)); if (app.preview) badges.append(el('span', 'badge preview', 'Preview')); top.append(badges);
    card.append(top, el('h3', '', app.name), el('p', 'summary', app.summary));
    card.append(el('p', 'release-line', `v${app.version} · ${(app.bytes / 1048576).toFixed(app.bytes < 1048576 ? 2 : 1)} MB`));
    const download = el('a', 'download', 'Download APK'); download.href = app.download; download.setAttribute('download', ''); download.setAttribute('aria-label', `Download ${app.name} ${app.version} APK`); download.append(el('span', '', '↓')); card.append(download);
    const details = el('details'); details.append(el('summary', '', 'About & setup'), el('p', '', app.description), el('p', '', app.setup));
    const tech = el('p', 'technical', `Android API ${app.minSdk}+ · ${app.package}`); details.append(tech);
    if (app.source) { const source = el('a', '', 'Download corresponding source'); source.href = app.source; details.append(source); }
    const hashes = el('details', 'technical'); hashes.append(el('summary', '', 'Verify this download'), el('p', '', `APK SHA-256: ${app.sha256}`), el('p', '', `Signing certificate SHA-256: ${app.signer}`)); details.append(hashes);
    card.append(details); grid.append(card);
  }
  document.querySelector('#count').textContent = `${apps.length} ${apps.length === 1 ? 'app' : 'apps'}${filter === 'All' && !term ? ' · Made for everyday use' : ' found'}`;
  document.querySelector('#empty').hidden = apps.length !== 0;
}
document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => { filter = button.dataset.filter; document.querySelectorAll('[data-filter]').forEach(other => { const selected = other === button; other.classList.toggle('selected', selected); other.setAttribute('aria-pressed', String(selected)); }); if (catalog) render(); }));
search.addEventListener('input', () => { if (catalog) render(); });
document.querySelector('#copy-repo').addEventListener('click', async () => {
  const status = document.querySelector('#copy-status');
  try { await navigator.clipboard.writeText(catalog.addUrl); status.textContent = 'Copied. Paste it into Myzel → Repositories → Add.'; }
  catch { const input = document.querySelector('#repo-url'); input.closest('details').open = true; input.focus(); input.select(); status.textContent = 'Select and copy the repository link below.'; }
});
fetch('catalog.json', {cache: 'no-cache'}).then(response => { if (!response.ok) throw new Error('Catalog unavailable'); return response.json(); }).then(data => {
  catalog = data; render();
  document.querySelector('#repo-url').value = data.addUrl; document.querySelector('#fingerprint').textContent = data.fingerprint;
  document.querySelector('#copy-repo').disabled = false;
  const link = document.querySelector('#open-repo'); link.href = data.addUrl.replace(/^https:\/\//, 'fdroidrepos://'); link.hidden = false;
  const fragment = decodeURIComponent(location.hash.slice(1));
  const target = document.getElementById(fragment);
  if (target?.classList.contains('app-card')) target.scrollIntoView();
  else if (data.apps.some(app => app.project === fragment && app.showInCollection === false)) document.querySelector('#install').scrollIntoView();
}).catch(() => { document.querySelector('#error').hidden = false; document.querySelector('#count').textContent = 'Catalog unavailable'; });
