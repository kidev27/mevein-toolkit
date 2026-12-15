(() => {
  const root = document.documentElement;
  const section = document.querySelector('#mevein-toolkit [data-section="loot"]');
  const key = 'mevein-toolkit.loot.v1';
  const catalog = Object.create(null);
  for (const [id, item] of Object.entries(MEVEIN_UPGRADE_DATA.items)) catalog[id] = [item.name, ''];
  const upgradeRules = MEVEIN_UPGRADE_DATA.rules;
  const redMaterials = new Set(['refine_stone', 'primordial_core']);
  // The special cape recipes are for level 75 wings and cloaks.
  for (const tier of ['red', 'abyssal', 'capes']) {
    for (const table of Object.values(upgradeRules.materials[tier])) {
      for (const step of Object.values(table)) {
        for (const [id, cost] of Object.entries(step)) if (cost > 0) redMaterials.add(id);
      }
    }
  }
  for (const [id, name] of Object.entries(MEVEIN_UPGRADE_DATA.materials)) {
    catalog[id] = [name, redMaterials.has(id) ? 'materials' : ''];
  }
  for (const [id, [name, rare]] of Object.entries(MEVEIN_LOOT_DATA)) catalog[id] = [name, rare ? 'rare' : ''];
  const entries = Object.entries(catalog).sort((a, b) => a[1][0].localeCompare(b[1][0]));
  const groups = {
    boss: ['World boss drops', '#ffcd68'],
    rare: ['Rare loot', '#ddacff'],
    materials: ['Upgrade materials (Red tier and above)', '#77edc0']
  };
  const valid = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* Session only. */ }
  function load(saved) {
    const prefs = {
      enabled: saved?.enabled === true,
      size: Number.isInteger(saved?.size) && saved.size >= 11 && saved.size <= 22 ? saved.size : 14,
      quality: Number.isInteger(saved?.quality) && saved.quality >= 0 && saved.quality <= 100 ? saved.quality : 0,
      groups: {}, items: Object.create(null)
    };
    for (const [id, [, color]] of Object.entries(groups)) {
      const value = saved?.groups?.[id];
      prefs.groups[id] = { on: value?.on !== false, color: valid(value?.color) ? value.color : color };
    }
    for (const [id, value] of Object.entries(saved?.items || {})) {
      if (catalog[id] && (valid(value) || value === false)) prefs.items[id] = value;
    }

    return prefs;
  }
  let prefs = load(saved);
  const controls = [];
  section.innerHTML = `
    <label class="mtk-setting"><b>Highlight ground loot</b><input type="checkbox" role="switch" id="mtl-on"></label>
    <small id="mtl-status">Only visible, unlocked item drops. Pickup stays manual.</small>
    <h3>Presets</h3><div id="mtl-groups"></div>
    <small>Rare loot includes mounts, pets and boss capes. Boss colors take priority.</small>
    <label class="mtk-setting">Label size <output></output><input type="range" min="11" max="22"></label>
    <label class="mtk-setting">Min. quality <output></output><input type="range" min="0" max="100"></label>
    <small>Applies only when the drop reports a quality.</small>
    <h3>Individual items</h3>
    <small>Pick a color or exclude an item from all highlights.</small>
    <input id="mtl-search" type="search" placeholder="Search items…" aria-label="Search ground items">
    <div id="mtl-results"></div><div id="mtl-items"></div>`;
  const find = id => section.querySelector('#mtl-' + id);
  const enabled = find('on');
  controls.push(() => { enabled.checked = prefs.enabled; });
  enabled.onchange = () => { prefs.enabled = enabled.checked; save(); };
  for (const [id, [label]] of Object.entries(groups)) {
    const row = document.createElement('div');
    row.className = 'mtl-row';
    row.innerHTML = `<label class="mtk-setting">${label}<input type="checkbox" role="switch"></label>
      <input type="color" aria-label="${label} color">`;
    const [box, color] = row.querySelectorAll('input');
    controls.push(() => {
      box.checked = prefs.groups[id].on;
      color.value = prefs.groups[id].color;
    });
    box.onchange = () => { prefs.groups[id].on = box.checked; save(); };
    color.oninput = () => { prefs.groups[id].color = color.value; save(); };
    find('groups').append(row);
  }
  section.querySelectorAll('input[type=range]').forEach((input, index) => {
    const id = index ? 'quality' : 'size';
    const output = input.previousElementSibling;
    const show = () => { output.textContent = prefs[id] ? prefs[id] + (index ? '%' : 'px') : 'Off'; };
    controls.push(() => { input.value = prefs[id]; show(); });
    input.oninput = () => { prefs[id] = input.valueAsNumber; show(); save(); };
  });

  function showItems() {
    const items = find('items');
    items.replaceChildren();
    for (const [id, value] of Object.entries(prefs.items)) {
      const row = document.createElement('div');
      row.className = 'mtl-row';
      row.innerHTML = `<span></span><select><option>Highlight</option><option>Exclude</option></select>
        <input type="color"><button type="button">×</button>`;
      const [label, choice, color, remove] = row.children;
      const name = catalog[id][0];
      label.textContent = name;
      choice.setAttribute('aria-label', name + ' rule');
      color.setAttribute('aria-label', name + ' color');
      remove.setAttribute('aria-label', 'Remove ' + name);
      choice.selectedIndex = value === false ? 1 : 0;
      color.hidden = value === false;
      color.value = value || '#8edbff';
      choice.onchange = () => {
        color.hidden = choice.selectedIndex === 1;
        prefs.items[id] = color.hidden ? false : color.value;
        save();
      };
      color.oninput = () => { prefs.items[id] = color.value; save(); };
      remove.onclick = () => { delete prefs.items[id]; save(); showItems(); search.oninput(); };
      items.append(row);
    }
  }
  const search = find('search');
  search.oninput = () => {
    const query = search.value.toLowerCase().trim();
    const results = find('results');
    results.replaceChildren();
    if (!query) return;
    for (const [id, [name]] of entries) {
      if (Object.hasOwn(prefs.items, id) || !(name + ' ' + id).toLowerCase().includes(query)) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = name;
      button.title = id;
      button.onclick = () => {
        prefs.items[id] = '#8edbff';
        search.value = '';
        results.replaceChildren();
        save();
        showItems();
      };
      results.append(button);
    }
    if (!results.childElementCount) results.textContent = 'No more matching items';
  };
  function sync() {
    for (const update of controls) update();
    search.value = '';
    find('results').replaceChildren();
    showItems();
  }
  sync();
  meveinProfiles.register('loot', () => prefs, next => {
    prefs = load(next);
    sync();
    save();
  });

  // Only display rules cross into the renderer. No game data enters storage.
  function apply() {
    if (!prefs.enabled || !root.hasAttribute('data-mtk-playing')) {
      root.removeAttribute('data-mtl-rules');
      return;
    }
    const rules = Object.create(null);
    const boss = prefs.groups.boss;
    for (const [id, [name, group]] of entries) {
      const custom = prefs.items[id];
      if (custom === false) continue;
      const normal = custom || (prefs.groups[group]?.on && prefs.groups[group].color);
      const special = custom || (boss.on && boss.color) || normal;
      if (normal || special) rules[id] = [name, normal || null, special];
    }
    root.setAttribute('data-mtl-rules', JSON.stringify({ rules, size: prefs.size, quality: prefs.quality }));
  }
  function save() {
    apply();
    try { localStorage.setItem(key, JSON.stringify(prefs)); } catch { find('status').textContent = 'Session only'; }
  }
  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['data-mtk-playing'] });
  apply();
})();
