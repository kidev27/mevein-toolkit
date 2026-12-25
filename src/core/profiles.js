(() => {
  const model = meveinProfiles;
  const key = 'mevein-toolkit.profiles.v1';
  const panel = document.querySelector('#mevein-toolkit [data-section=profiles]');
  panel.innerHTML = `
    <div class="mtp-heading"><b>Settings profiles</b><button type="button" id="mtp-undo">Undo apply</button></div>
    <small>Save a snapshot of your current layout and preferences. Use Update to replace a saved profile.</small>
    <div class="mtp-row"><input id="mtp-name" aria-label="Profile name" maxlength="40" placeholder="Profile name">
      <button type="button" id="mtp-save">Save new</button></div>
    <div id="mtp-library" hidden>
      <select aria-label="Saved profiles" id="mtp-select"></select>
      <div class="mtp-row"><button type="button" id="mtp-use">Apply</button>
        <button type="button" id="mtp-update" title="Replace selected profile with current settings">Update</button>
        <button type="button" id="mtp-rename">Rename</button>
        <button type="button" id="mtp-delete">Delete</button></div>
      <button type="button" id="mtp-share">Copy selected profile</button>
    </div>
    <h3>Share settings</h3>
    <small>Codes include panel positions, chat, loot, alerts, planner choices, the combat bar and the zoom and change character keys. Character and session data stay private.</small>
    <textarea id="mtp-code" spellcheck="false" aria-label="Settings code" placeholder="Paste an mtk1: code here" rows="2"></textarea>
    <div class="mtp-row"><button type="button" id="mtp-export">Copy current settings</button>
      <button type="button" id="mtp-preview">Preview</button></div>
    <div id="mtp-import" hidden><small></small>
      <button type="button" id="mtp-apply">Apply code</button></div>
    <p id="mtp-status" role="status"></p>`;
  const el = id => panel.querySelector('#mtp-' + id);
  const name = el('name'), select = el('select'), code = el('code');
  let pending = null;
  function status(message) {
    el('status').textContent = message;
    if (!panel.hidden) el('status').scrollIntoView({ block: 'nearest' });
  }
  function load() {
    const raw = localStorage.getItem(key);
    if (!raw) return { profiles: [], undo: null };
    const data = JSON.parse(raw);
    if (!Array.isArray(data?.profiles) || !data.profiles.every(p => typeof p?.name === 'string' && p.settings)) {
      throw Error('Cannot read the profile library.');
    }
    return data;
  }
  function store(data) {
    localStorage.setItem(key, JSON.stringify(data));
  }
  function refresh(selected = select.value) {
    const { profiles, undo } = load();
    select.replaceChildren(...profiles.map(p => new Option(p.name, p.name)));
    if (profiles.some(p => p.name === selected)) select.value = selected;
    el('library').hidden = !profiles.length;
    el('undo').disabled = !undo;
  }
  function action(id, run) {
    el(id).onclick = async () => {
      try { await run(); }
      catch (error) {
        status(error instanceof DOMException ? 'Browser storage unavailable or full.' : error.message);
      }
    };
  }
  function find(data) {
    const profile = data.profiles.find(p => p.name === select.value);
    if (!profile) throw Error('Choose a saved profile.');
    return profile;
  }
  function unique(data, value, except) {
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > 40) throw Error('Enter a name of 1–40 characters.');
    if (data.profiles.some(p => p !== except && p.name.toLowerCase() === trimmed.toLowerCase())) {
      throw Error('Name already used. Choose Update to replace a profile.');
    }
    return trimmed;
  }
  function apply(settings) {
    const next = model.normalize(settings);
    const data = load();
    data.undo = model.snapshot();
    store(data);
    try { model.apply(next); }
    catch (error) { model.apply(data.undo); throw error; }
    refresh();
    status('Settings applied. Use Undo apply to switch back.');
  }
  action('save', () => {
    const data = load();
    const title = unique(data, name.value);
    data.profiles.push({ name: title, settings: model.snapshot() });
    store(data);
    refresh(title);
    name.value = '';
    status('Saved ' + title + '.');
  });
  action('use', () => apply(find(load()).settings));
  action('undo', () => apply(load().undo));
  action('update', () => {
    const data = load();
    const p = find(data);
    if (!confirm('Replace “' + p.name + '” with your current settings?')) return;
    p.settings = model.snapshot();
    store(data);
    status('Updated ' + p.name + '.');
  });
  action('rename', () => {
    const data = load();
    const p = find(data);
    const value = prompt('New profile name', p.name);
    if (value === null) return;
    p.name = unique(data, value, p);
    store(data);
    refresh(p.name);
    status('Profile renamed.');
  });
  action('delete', () => {
    const data = load();
    const p = find(data);
    if (!confirm('Delete “' + p.name + '”? Your current settings will stay in place.')) return;
    data.profiles.splice(data.profiles.indexOf(p), 1);
    store(data);
    refresh();
    status('Profile deleted.');
  });

  function clearPreview() {
    pending = null;
    el('import').hidden = true;
  }
  code.oninput = clearPreview;
  async function copy(settings) {
    const text = await model.encode(settings);
    clearPreview();
    code.value = text;
    try {
      await navigator.clipboard.writeText(text);
      status('Settings code copied.');
    } catch {
      code.select();
      status('Code selected. Press Ctrl+C to copy.');
    }
  }
  action('export', () => copy(model.snapshot()));
  action('share', () => copy(find(load()).settings));
  action('preview', async () => {
    clearPreview();
    const raw = code.value;
    const next = await model.decode(raw);
    if (code.value !== raw) return;
    pending = next;
    const tools = { pins: 'Item Pins', gold: 'Gold / XP Tracker', upgrade: 'Upgrade Planner', timers: 'Boss Timers', 'gear-export': 'Gear Export', 'tooltip-image': 'Tooltip Images' };
    const names = Object.keys(tools).filter(id => next.layout.enabled[id] !== false).map(id => tools[id]);
    el('import').querySelector('small').textContent = 'Enabled tools: ' + (names.join(', ') || 'none') +
      '. Chat ' + (next.chat.enabled ? 'on' : 'off') + ', loot ' + (next.loot.enabled ? 'on' : 'off') +
      ', alerts ' + (next.alerts.alerts ? 'on' : 'off') + '. Applying replaces the current layout and preferences.';
    el('import').hidden = false;
    status('Preview only. No changes yet.');
  });
  action('apply', () => {
    apply(pending);
    clearPreview();
  });
  try { refresh(); } catch { status('Profile storage unavailable. You can still copy current settings.'); }
  window.addEventListener('storage', event => {
    if (event.key !== key) return;
    try { refresh(); } catch { status('Could not refresh saved profiles.'); }
  });
})();
