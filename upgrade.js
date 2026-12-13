(() => {
  'use strict';

  const hud = document.getElementById('hud');
  const gold = document.getElementById('gold');
  if (!hud || !gold || document.getElementById('mevein-upgrade-planner')) return;

  const data = MEVEIN_UPGRADE_DATA;
  const { maxPlus } = data.rules;
  const storageKey = 'mevein-toolkit.upgrade.v1';
  const format = new Intl.NumberFormat();
  const itemIds = Object.keys(data.items).sort((a, b) => data.items[a].name.localeCompare(data.items[b].name));
  const materialByName = new Map(Object.entries(data.materials).map(([id, name]) => [name.toLowerCase(), id]));
  const failureText = step => step.failure === 'breaks' ? `If it fails: drops to +${step.from - 1} or breaks.`
    : step.failure === 'drops' ? `If it fails: drops to +${step.from - 1}.`
    : 'If it fails: the materials are lost, the item is unharmed.';

  const panel = document.createElement('aside');
  panel.id = 'mevein-upgrade-planner';
  panel.className = 'mgt-panel';
  panel.setAttribute('aria-label', 'Mevein Upgrade Planner');
  panel.innerHTML = `
    <header tabindex="0" aria-label="Move Upgrade Planner with arrow keys" title="Drag to move">
      <strong>Upgrade Planner</strong>
      <button type="button" data-role="toggle" aria-expanded="true" aria-controls="mup-details">Minimize</button>
    </header>
    <div id="mup-details">
      <div class="mup-item">
        <div class="mup-icon"><img alt="" data-role="icon"><span data-role="plus"></span></div>
        <div class="mup-choose">
          <input data-role="item" list="mup-items" placeholder="Type an item name" aria-label="Item" autocomplete="off">
          <datalist id="mup-items"></datalist>
          <div class="mup-levels">
            <select data-role="from" aria-label="Current upgrade level"></select>
            <span>to</span>
            <select data-role="to" aria-label="Target upgrade level"></select>
            <select data-role="smith" aria-label="Blacksmith">
              <option value="town">Town smith</option>
              <option value="guild">Guild smith</option>
              <option value="spire">Spire smith</option>
            </select>
          </div>
        </div>
      </div>
      <div data-role="plan"></div>
    </div>
    <span data-role="compact" hidden></span>
    <button class="mgt-resize" type="button" aria-label="Resize Upgrade Planner with arrow keys" title="Drag to resize"></button>
  `;
  const ui = Object.fromEntries(
    Array.from(panel.querySelectorAll('[data-role]'), element => [element.dataset.role, element])
  );
  const details = panel.querySelector('#mup-details');
  panel.querySelector('#mup-items').append(...itemIds.map(id => new Option(data.items[id].name)));
  for (let plus = 0; plus < maxPlus; plus++) ui.from.append(new Option(`+${plus}`, plus));
  document.body.append(panel);
  const layout = createMeveinTrackerLayout(panel, { key: 'mevein-toolkit.upgrade-layout.v1', width: 420, align: 'right' });

  let state = load();
  let minimized = false;
  let levelsFor = null;
  let notice = '';

  function load() {
    const fallback = { item: '', from: 0, to: 1, smith: 'town', have: {} };
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved || typeof saved !== 'object') return fallback;
      const from = Number.isInteger(saved.from) ? Math.max(0, Math.min(maxPlus - 1, saved.from)) : 0;
      return {
        item: Object.hasOwn(data.items, saved.item) ? saved.item : '',
        from,
        to: Number.isInteger(saved.to) ? Math.max(from + 1, Math.min(maxPlus, saved.to)) : from + 1,
        smith: Object.hasOwn(data.rules.smiths, saved.smith) ? saved.smith : 'town',
        have: Object.fromEntries(Object.entries(saved.have ?? {})
          .filter(([id, count]) => Object.hasOwn(data.materials, id) && Number.isSafeInteger(count) && count >= 0))
      };
    } catch {
      return fallback;
    }
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Planning still works for this page without storage.
    }
  }

  function wallet() {
    if (hud.hidden || getComputedStyle(hud).display === 'none') return null;
    const label = gold.textContent.trim();
    if (!/^\d[\d,.   '’]*$/.test(label)) return null;
    const value = Number(label.replace(/[^\d]/g, ''));
    return Number.isSafeInteger(value) ? value : null;
  }

  // Icons come from Mevein's own wiki page, drawn by the game's renderer, so no game art ships with this tool.
  const icons = new Map();
  let iconFrame = null;
  function loadIcons() {
    if (iconFrame) return;
    iconFrame = document.createElement('iframe');
    iconFrame.src = '/wiki/items';
    iconFrame.title = 'Item icons';
    iconFrame.setAttribute('aria-hidden', 'true');
    iconFrame.tabIndex = -1;
    iconFrame.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px;height:600px;border:0;opacity:0;pointer-events:none';
    let tries = 0;
    const copy = () => {
      let canvases = [];
      try {
        canvases = [...iconFrame.contentDocument.querySelectorAll('canvas[data-item]')];
      } catch {
        // The wiki page is unavailable. Tiles keep their empty icon frame.
      }
      const drawn = canvases.filter(canvas => {
        const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
        return pixels.some((value, index) => index % 4 === 3 && value > 0);
      });
      if (!drawn.length && ++tries < 20) return setTimeout(copy, 500);
      for (const canvas of drawn) icons.set(canvas.dataset.item, canvas.toDataURL('image/png'));
      iconFrame.remove();
      render();
    };
    iconFrame.addEventListener('load', () => setTimeout(copy, 300));
    document.body.append(iconFrame);
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function icon(id) {
    const frame = element('div', 'mup-ci');
    const source = icons.get(id);
    if (source) {
      const image = element('img');
      image.src = source;
      image.alt = '';
      frame.append(image);
    }
    return frame;
  }

  function goldLine(amount, have) {
    const line = element('div', 'mup-gold');
    const cost = element('span');
    cost.append(element('i', 'mup-coin'), element('b', '', `${format.format(amount)} gold`));
    line.append(cost);
    if (have !== undefined) {
      const short = have === null ? null : Math.max(0, amount - have);
      line.append(element('span', short ? 'mup-have mup-short' : 'mup-have',
        have === null ? 'wallet not visible'
          : short ? `you have ${format.format(have)} · need ${format.format(short)} more`
          : `you have ${format.format(have)}`));
    }
    return line;
  }

  function stepTile({ id, count }) {
    const tile = element('div', 'mup-tile mup-small');
    tile.title = `${count} × ${data.materials[id]}`;
    tile.append(icon(id), element('div', 'mup-n', format.format(count)), element('div', 'mup-name', data.materials[id]));
    return tile;
  }

  function haveTile({ id, count }) {
    const have = state.have[id] ?? 0;
    const tile = element('div', have < count ? 'mup-tile mup-short' : 'mup-tile');
    const amount = element('div', 'mup-n');
    const input = element('input');
    input.type = 'number';
    input.min = '0';
    input.value = String(have);
    input.setAttribute('aria-label', `${data.materials[id]} you have`);
    input.title = 'How many you have. Opening the blacksmith fills this in.';
    input.addEventListener('change', () => {
      const value = Math.floor(Number(input.value));
      if (Number.isSafeInteger(value) && value >= 0) state.have[id] = value;
      save();
      render(true);
    });
    amount.append(input, ` / ${format.format(count)}`);
    tile.append(icon(id), amount, element('div', 'mup-name', data.materials[id]));
    return tile;
  }

  function missingText(step, have) {
    const missing = [];
    if (have !== null && have < step.gold) missing.push(`${format.format(step.gold - have)} more gold`);
    for (const { id, count } of step.materials) {
      const short = count - (state.have[id] ?? 0);
      if (short > 0) missing.push(`${short} ${data.materials[id]}`);
    }
    return missing;
  }

  function render(edited = false) {
    const have = wallet();
    const wasHidden = panel.hidden;
    panel.hidden = have === null;
    if (wasHidden && !panel.hidden) layout.fit();
    details.hidden = minimized;
    ui.compact.hidden = !minimized;
    ui.toggle.textContent = minimized ? 'Expand' : 'Minimize';
    ui.toggle.setAttribute('aria-expanded', String(!minimized));

    const item = data.items[state.item];
    if (document.activeElement !== ui.item) ui.item.value = item?.name ?? '';
    ui.from.value = String(state.from);
    if (levelsFor !== state.from) ui.to.replaceChildren(...Array.from({ length: maxPlus - state.from }, (_, index) => {
      const plus = state.from + 1 + index;
      return new Option(`+${plus}`, plus);
    }));
    levelsFor = state.from;
    ui.to.value = String(state.to);
    ui.smith.value = state.smith;
    ui.icon.hidden = !item || !icons.has(state.item);
    if (item && icons.has(state.item)) ui.icon.src = icons.get(state.item);
    ui.plus.textContent = item ? `+${state.from}` : '';

    if (!item) {
      ui.plan.replaceChildren(element('p', 'mup-note',
        notice || 'Choose an item, or drag gear from your bag onto this panel, to see what each upgrade takes.'));
      ui.compact.textContent = 'Choose an item';
      return;
    }
    loadIcons();
    // Rebuilding the plan while a count is being typed would drop the typing.
    if (!edited && ui.plan.contains(document.activeElement)) return;
    const plan = meveinUpgradePlan(data, state.item, state.from, state.to, state.smith);
    const steps = plan.steps.map(step => {
      const box = element('div', 'mup-step');
      const head = goldLine(step.gold);
      head.prepend(element('b', '', `+${step.from} → +${step.to}`));
      const tiles = element('div', 'mup-tiles');
      tiles.append(...step.materials.map(stepTile));
      box.append(head, tiles, element('div', 'mup-fail', failureText(step)));
      return box;
    });
    const totalTiles = element('div', 'mup-tiles');
    totalTiles.append(...plan.materials.map(haveTile));
    const next = plan.steps[0];
    const missing = missingText(next, have);
    const status = element('div', missing.length ? 'mup-status mup-short' : 'mup-status mup-ready',
      missing.length ? `Next attempt (+${next.from} → +${next.to}): need ${missing.join(', ')}.`
        : `Ready for +${next.from} → +${next.to}.`);
    ui.plan.replaceChildren(
      ...notice ? [element('p', 'mup-note mup-notice', notice)] : [],
      element('h3', '', 'Steps'), ...steps,
      element('h3', '', `Total to +${state.to} (minimum, every attempt succeeds)`),
      goldLine(plan.gold, have), totalTiles, status
    );
    ui.item.style.color = item.color;
    ui.compact.textContent = `${item.name} +${state.from} → +${state.to} · ${missing.length ? `need ${missing[0]}` : 'Ready'}`;
  }

  function choose(changes) {
    notice = '';
    state = { ...state, ...changes };
    state.to = Math.max(state.from + 1, Math.min(maxPlus, state.to));
    save();
    render();
  }

  ui.item.addEventListener('change', () => {
    const name = ui.item.value.trim().toLowerCase();
    const id = itemIds.find(itemId => data.items[itemId].name.toLowerCase() === name);
    if (id) choose({ item: id });
    else render();
  });
  ui.from.addEventListener('change', () => choose({ from: Number(ui.from.value), to: Number(ui.from.value) + 1 }));
  ui.to.addEventListener('change', () => choose({ to: Number(ui.to.value) }));
  ui.smith.addEventListener('change', () => choose({ smith: ui.smith.value }));
  ui.toggle.addEventListener('click', () => {
    minimized = !minimized;
    render();
    layout.setMinimized(minimized);
  });

  // The blacksmith window shows "have / need" for each material of the item on its anvil: remember those counts.
  const smithStats = document.getElementById('smith-stats');
  function readSmith() {
    let changed = false;
    for (const tile of smithStats.querySelectorAll('.ctile')) {
      const id = materialByName.get(tile.querySelector('.cname')?.textContent.trim().toLowerCase() ?? '');
      const count = Number((tile.querySelector('.cnum')?.textContent.split('/')[0] ?? '').replace(/[^\d]/g, ''));
      if (id && Number.isSafeInteger(count) && state.have[id] !== count) {
        state.have[id] = count;
        changed = true;
      }
    }
    if (changed) {
      save();
      render();
    }
  }
  if (smithStats) {
    new MutationObserver(readSmith).observe(smithStats, { childList: true, subtree: true, characterData: true });
  }

  new MutationObserver(() => render()).observe(gold, { childList: true, characterData: true, subtree: true });
  new MutationObserver(() => render()).observe(hud, { attributes: true, attributeFilter: ['style', 'hidden'] });
  if (smithStats) readSmith();

  // Gear dragged from the bag onto the panel is picked with its level. The game's squares don't name their
  // item, but its tooltip (#tip) shows the name, such as "Crimson Warhelm +7", while the item is hovered.
  let dragged = null;
  function hoveredItem() {
    const tip = document.getElementById('tip');
    if (!tip || getComputedStyle(tip).display === 'none' || tip.hidden) return null;
    return tip.querySelector('.title')?.textContent.trim() || null;
  }
  function pick(title) {
    const [, name, plus] = title.replace(/\s+×\d+$/, '').match(/^(.*?)(?:\s+\+(\d+))?$/);
    const id = itemIds.find(itemId => data.items[itemId].name.toLowerCase() === name.toLowerCase());
    const level = Number(plus ?? 0);
    if (!id) {
      notice = `${name} isn't upgradeable gear.`;
    } else if (level >= maxPlus) {
      notice = `${name} is already +${maxPlus}.`;
    } else {
      choose({ item: id, from: level, to: level + 1 });
      return;
    }
    render(true);
  }
  document.addEventListener('pointerdown', event => {
    dragged = event.button === 0 && event.target.closest?.('.islot') ? { title: hoveredItem(), moved: false } : null;
  }, true);
  document.addEventListener('pointermove', event => {
    if (!dragged) return;
    // The game shows a drag ghost once the press moves far enough to count as a drag.
    dragged.moved ||= !!document.querySelector('.drag-ghost');
    panel.classList.toggle('mup-drop', dragged.moved && panel.contains(event.target));
  }, true);
  document.addEventListener('pointerup', event => {
    const drop = dragged;
    dragged = null;
    panel.classList.remove('mup-drop');
    // The game ignores a drop that isn't on one of its own slots or the world, so the item stays where it was.
    if (!drop?.moved || !panel.contains(event.target)) return;
    if (drop.title) pick(drop.title);
    else {
      notice = 'Hover the item until its tooltip shows, then drag it here.';
      render(true);
    }
  }, true);
  render();
  layout.fit();
})();
