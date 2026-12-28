// Only stable published versions can supply a tag for an update link.
const meveinRelease = (() => {
  const valid = v => typeof v === 'string' && /^v(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/.test(v);
  function newer(tag, installed) {
    if (!valid(tag) || !valid(installed)) return false;
    const parts = installed.slice(1).split('.');
    const candidate = tag.slice(1).split('.');
    for (let i = 0; i < 3; i++) {
      const difference = Number(candidate[i]) - Number(parts[i]);
      if (difference) return difference > 0;
    }
    return false;
  }
  function parse(data) {
    if (!valid(data?.tag_name) || data.draft || data.prerelease) throw Error('Invalid release');
    return { tag: data.tag_name, notes: String(data.body || '').split(/^## Install or update/m)[0].trim().slice(0, 4000) };
  }
  // That version's section of CHANGELOG.md, as released. GitHub's heading anchor drops the dots.
  const changelog = (repo, tag) => 'https://github.com/' + repo + '/blob/' + tag + '/CHANGELOG.md#' + tag.slice(1).replaceAll('.', '');
  // Release notes are Markdown. Split a line into plain, bold and code pieces; a link keeps only its text.
  const pieces = line => [...line.matchAll(/\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\([^)\s]+\)|[^*`[]+|./g)]
    .map(([text, bold, code, label]) => bold ? ['strong', bold] : code ? ['code', code] : ['', label ?? text]);
  return { valid, newer, parse, changelog, pieces };
})();

(() => {
  const script = typeof GM_info !== 'undefined';
  const version = script ? GM_info.script.version : globalThis.chrome?.runtime?.getManifest?.().version;
  if (!version) return;
  const installed = 'v' + version;
  const repo = 'kidev27/mevein-toolkit';
  const api = 'https://api.github.com/repos/' + repo + '/releases/latest';
  const day = 86400000;
  const key = 'mevein-toolkit.release.v1';
  const root = document.documentElement;
  const panel = document.querySelector('#mevein-toolkit [data-section="updates"]');
  const playing = () => root.hasAttribute('data-mtk-playing');
  let cached = {}, skipped, later, openedTag, busy = false, timer;
  function read() {
    try {
      const entry = JSON.parse(localStorage.getItem(key));
      if (Number.isFinite(entry?.at) && entry.at <= Date.now()) cached = entry;
      skipped = localStorage.getItem(key + '.skip');
    } catch { /* Storage can be disabled. */ }
  }
  read();
  try { later = sessionStorage.getItem(key + '.later'); } catch { /* In-memory dismissal. */ }

  async function request() {
    if (script) {
      return new Promise((resolve, reject) => {
        GM_xmlhttpRequest({
          method: 'GET', url: api, anonymous: true, nocache: true, timeout: 12000, responseType: 'json',
          onload: r => r.status === 200 ? resolve(r.response) : reject(),
          onerror: reject, ontimeout: reject, onabort: reject
        });
      });
    }
    const response = await fetch(api, {
      credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw Error('Release lookup failed');
    return response.json();
  }

  panel.innerHTML = `
    <div class="mtk-setting"><b>Installed <span></span></b><button type="button">Check now</button></div>
    <small>Checks GitHub at login and every 24 hours while playing. Installation is manual.</small>
    <p role="status"></p>
    <div class="mtk-release" hidden>
      <a target="_blank" rel="noopener noreferrer"></a>
      <button type="button" data-reload hidden>Reload</button>
      <small></small>
      <details><summary>What's new</summary><ul></ul><a data-changelog target="_blank" rel="noopener noreferrer">Read full changelog ↗</a></details>
      <button type="button">Skip this version</button>
    </div>`;
  const check = panel.querySelector('button');
  const release = panel.querySelector('.mtk-release');
  const skip = release.querySelector('button:last-child');
  const link = release.querySelector('a');
  panel.querySelector('span').textContent = installed;
  link.textContent = script ? 'Update in Tampermonkey ↗' : 'Open GitHub release ↗';
  release.querySelector('small').textContent = script
    ? 'Confirm the update, then reload Mevein.'
    : 'Extract the source ZIP over the existing folder. Reload the extension in chrome://extensions, then reload Mevein.';
  const notice = document.createElement('aside');
  notice.id = 'mtk-update';
  notice.className = 'mgt-panel';
  notice.setAttribute('role', 'status');
  notice.hidden = true;
  notice.innerHTML = `<strong>Mevein Toolkit update</strong><span></span>
    <div><button type="button">What's new</button> <a target="_blank" rel="noopener noreferrer">Update ↗</a>
      <button type="button" data-reload hidden>Reload</button> <button type="button">Later</button></div>`;
  document.body.append(notice);
  const noticeLink = notice.querySelector('a');
  const reloadButtons = [release, notice].map(surface => surface.querySelector('[data-reload]'));
  for (const updateLink of [link, noticeLink]) {
    updateLink.onclick = () => {
      openedTag = cached.tag;
      // Let the link open its destination before switching the action.
      setTimeout(render, 0);
    };
  }
  for (const button of reloadButtons) button.onclick = () => location.reload();
  function dismiss() {
    later = cached.tag;
    try { sessionStorage.setItem(key + '.later', later); } catch { /* Session only. */ }
    render();
  }
  notice.querySelector('button').onclick = () => {
    dismiss();
    meveinToolkit.toggle(true, 'updates');
    release.querySelector('details').open = true;
  };
  notice.querySelector('button:last-child').onclick = dismiss;
  skip.onclick = () => {
    skipped = skipped === cached.tag ? '' : cached.tag;
    try { localStorage.setItem(key + '.skip', skipped); } catch { /* Session only. */ }
    render();
  };
  function render() {
    const { tag, notes } = cached;
    const available = meveinRelease.newer(tag, installed);
    const notify = playing() && available && tag !== skipped;
    root.toggleAttribute('data-mtk-update', notify);
    notice.hidden = !notify || tag === later;
    check.disabled = busy;
    release.hidden = !available;
    const status = available ? tag + ' available' : meveinRelease.valid(tag) ? 'Up to date' : '';
    panel.querySelector('[role=status]').textContent = busy ? 'Checking…' : cached.failed
      ? 'Could not check GitHub. Try again later.' + (available ? ' Last known update: ' + tag : '') : status;
    if (!available) return;
    notice.querySelector('span').textContent = installed + ' → ' + tag;
    skip.textContent = skipped === tag ? 'Resume notifications' : 'Skip this version';
    release.querySelector('details ul').replaceChildren(...(notes || 'See GitHub for release notes.').split(/\r?\n/)
      .map(line => line.replace(/^\s*(?:[-*]|#+)\s+/, '').trim()).filter(Boolean).map(line => {
        const item = document.createElement('li');
        item.append(...meveinRelease.pieces(line).map(([style, text]) => {
          if (!style) return text;
          const element = document.createElement(style);
          element.textContent = text;
          return element;
        }));
        return item;
      }));
    release.querySelector('[data-changelog]').href = meveinRelease.changelog(repo, tag);
    link.href = script ? 'https://raw.githubusercontent.com/' + repo + '/' + tag + '/mevein-toolkit.user.js'
      : 'https://github.com/' + repo + '/releases/tag/' + tag;
    noticeLink.href = link.href;
    const reloadReady = openedTag === tag;
    link.hidden = noticeLink.hidden = reloadReady;
    for (const button of reloadButtons) button.hidden = !reloadReady;
  }

  async function refresh(force = false) {
    clearTimeout(timer);
    render();
    if (!playing() || busy) return;
    const wait = (cached.at || 0) + day - Date.now();
    if (!force && wait > 0) {
      timer = setTimeout(() => refresh(), wait);
      return;
    }
    busy = true;
    render();
    try {
      cached = meveinRelease.parse(await request());
    } catch {
      cached.failed = true;
    }
    cached.at = Date.now();
    try { localStorage.setItem(key, JSON.stringify(cached)); } catch { /* Keep this tab's cache. */ }
    busy = false;
    refresh();
  }
  check.onclick = () => refresh(true);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === key + '.skip') { read(); refresh(); }
  });
  // The login container also wraps character selection. Only seeing the sign-in
  // form starts a new login cycle. A resumed tab keeps its check across reloads.
  const login = document.getElementById('login');
  const form = document.getElementById('login-form');
  const sessionKey = key + '.entered';
  let pendingLogin = true;
  try { pendingLogin = !sessionStorage.getItem(sessionKey); } catch { /* Use memory. */ }

  function signedOut() {
    if (!form?.getClientRects().length || pendingLogin) return;
    pendingLogin = true;
    try { sessionStorage.removeItem(sessionKey); } catch { /* Use memory. */ }
  }
  function syncSession() {
    const entering = playing() && pendingLogin;
    if (entering) {
      pendingLogin = false;
      try { sessionStorage.setItem(sessionKey, '1'); } catch { /* Use memory. */ }
    }
    refresh(entering);
  }
  const observer = new MutationObserver(signedOut);
  for (const element of [login, form]) {
    if (element) observer.observe(element, { attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
  }
  new MutationObserver(syncSession).observe(root, { attributes: true, attributeFilter: ['data-mtk-playing'] });
  signedOut();
  syncSession();
})();
