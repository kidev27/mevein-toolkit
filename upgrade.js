(() => {
  'use strict';

  const hud = document.getElementById('hud');
  const gold = document.getElementById('gold');
  if (!hud || !gold || document.getElementById('mevein-upgrade-planner')) return;

  const data = meveinLiveUpgradeData(MEVEIN_UPGRADE_DATA, MEVEIN_UPGRADE_LIVE);
  const { maxPlus } = data.rules;
  const storageKey = 'mevein-toolkit.upgrade.v2';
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
  const isOn = meveinToolkit.register({
    id: 'upgrade',
    name: 'Upgrade Planner',
    description: 'Gold and materials for the next upgrade and up to +9.',
    onChange(on) { if (on) meveinStorage.refresh(); render(); }
  });

  let state = load();
  let minimized = meveinToolkit.startMinimized();
  let notice = '';

  function load() {
    const fallback = { item: '', from: 0, smith: 'town' };
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved || typeof saved !== 'object') return fallback;
      return {
        item: Object.hasOwn(data.items, saved.item) ? saved.item : '',
        from: Number.isInteger(saved.from) ? Math.max(0, Math.min(maxPlus - 1, saved.from)) : 0,
        smith: Object.hasOwn(data.rules.smiths, saved.smith) ? saved.smith : 'town'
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
  async function loadIcons() {
    if (iconFrame) return;
    iconFrame = document.createElement('iframe');
    iconFrame.title = 'Item icons';
    iconFrame.setAttribute('aria-hidden', 'true');
    iconFrame.tabIndex = -1;
    iconFrame.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px;height:600px;border:0;opacity:0;pointer-events:none';
    try {
      // The wiki's script draws every item canvas on its page, including gear the page doesn't list,
      // so a canvas is added for each item the planner can show before the page runs.
      const page = await (await fetch('/wiki/items', { credentials: 'same-origin' })).text();
      const listed = new Set(Array.from(page.matchAll(/data-item="([^"]+)"/g), match => match[1]));
      const extra = [...itemIds, ...Object.keys(data.materials)].filter(id => !listed.has(id))
        .map(id => `<canvas data-item="${id}" width="48" height="48"></canvas>`).join('');
      iconFrame.srcdoc = page.includes('</body>') ? page.replace('</body>', `${extra}</body>`) : page + extra;
    } catch {
      iconFrame.src = '/wiki/items';
    }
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

  function tile({ id, count }, editable) {
    const { have, rows, decision, override } = material(id, count);
    const node = element('div', have < count ? 'mup-tile mup-short' : 'mup-tile');
    const amount = element('div', 'mup-n');
    if (editable) {
      const input = element('input');
      input.type = 'number';
      input.min = '0';
      input.value = have == null ? '' : String(have);
      input.placeholder = '?';
      input.setAttribute('aria-label', `${data.materials[id]} you have`);
      input.title = 'How many you have. Opening your bag or the blacksmith fills this in.';
      input.addEventListener('change', () => {
        const value = Math.floor(Number(input.value));
        if (!input.value) meveinStorage.overrides.delete(id);
        else if (Number.isSafeInteger(value) && value >= 0) meveinStorage.overrides.set(id, { value, at: Date.now() });
        render(true);
      });
      amount.append(input);
    } else {
      amount.append(have == null ? '?' : format.format(have));
    }
    amount.append(` / ${format.format(count)}`);
    node.append(icon(id), amount, element('div', 'mup-name', data.materials[id]));
    if (override == null && !rows[0].complete) {
      node.append(element('small', '', have == null ? 'Bag unknown' : 'Partial bag'));
    }
    if (editable) {
      for (const row of rows.slice(1)) node.append(element('small', '', row.group + ' ' + row.display));
      if (decision.withdraw) node.append(element('b', 'mup-withdraw', 'Withdraw ' + decision.withdraw));
      if (decision.missing) node.append(element('small', '', 'Missing ' + decision.missing));
      if (decision.status === 'Unconfirmed') node.append(element('small', '', 'Check counts'));
    }
    return node;
  }

  function material(id, need) {
    const { rows } = meveinStorage.current.lookup(data.materials[id]);
    const override = meveinStorage.overrides.get(id);
    const value = override && meveinStorageModel.age(override.at, Date.now()) === 'Recent' ? override.value : undefined;
    const have = value ?? (rows[0].complete || rows[0].count ? rows[0].count : null);
    return { rows, have, override: value, decision: meveinStorageModel.requirement(rows, need, value) };
  }

  function render(edited = false) {
    const have = wallet();
    const wasHidden = panel.hidden;
    panel.hidden = have === null || !isOn() || !meveinStorage.current;
    if (wasHidden && !panel.hidden) layout.fit();
    if (panel.hidden) return;
    details.hidden = minimized;
    ui.compact.hidden = !minimized;
    ui.toggle.textContent = minimized ? 'Expand' : 'Minimize';
    ui.toggle.setAttribute('aria-expanded', String(!minimized));

    const item = data.items[state.item];
    if (document.activeElement !== ui.item) ui.item.value = item?.name ?? '';
    ui.item.style.color = item?.color ?? '';
    ui.from.value = String(state.from);
    ui.smith.value = state.smith;
    ui.icon.hidden = !item || !icons.has(state.item);
    if (item && icons.has(state.item)) ui.icon.src = icons.get(state.item);
    ui.plus.textContent = item ? `+${state.from}` : '';

    if (!item) {
      ui.plan.replaceChildren(element('p', 'mup-note',
        notice || 'Choose an item, or click gear in your bag, to see what each upgrade takes.'));
      ui.compact.textContent = 'Choose an item';
      return;
    }
    loadIcons();
    // Rebuilding the plan while a count is being typed would drop the typing.
    if (!edited && ui.plan.contains(document.activeElement)) return;
    const plan = meveinUpgradePlan(data, state.item, state.from, maxPlus, state.smith);
    const next = plan.steps[0];
    const step = element('div', 'mup-step');
    const head = goldLine(next.gold, have);
    head.prepend(element('b', 'mup-step-name', `+${next.from} → +${next.to}`));
    const stepTiles = element('div', 'mup-tiles');
    stepTiles.append(...next.materials.map(material => tile(material, true)));
    step.append(head, stepTiles, element('div', 'mup-fail', failureText(next)));
    const shortGold = Math.max(0, next.gold - have);
    const decisions = next.materials.map(({ id, count }) => material(id, count).decision);
    const result = meveinStorageModel.readiness(decisions, shortGold);
    const pages = [...meveinStorage.current.pages];
    const refresh = pages.find(([, page]) => page.dirty) ??
      pages.find(([, page]) => meveinStorageModel.age(page.at, Date.now()) !== 'Recent');
    const message = shortGold ? 'Need ' + format.format(shortGold) + ' more gold.'
      : result === 'Ready' ? `For +${next.from} → +${next.to}.`
      : result === 'In storage' ? 'Withdraw the quantities above.'
      : result === 'Unconfirmed' && refresh ? 'Open ' + meveinStorageModel.label(refresh[0]) + ' to refresh.'
      : 'Collect the remaining materials.';
    const status = element('div', result === 'Ready' ? 'mup-status mup-ready' : 'mup-status mup-short',
      result + ' · ' + message);
    const totalTiles = element('div', 'mup-tiles');
    totalTiles.append(...plan.materials.map(material => tile(material, false)));
    ui.plan.replaceChildren(
      ...notice ? [element('p', 'mup-note mup-notice', notice)] : [],
      element('h3', '', 'Next upgrade'), step, status,
      element('h3', '', `Total to +${maxPlus} (minimum, every attempt succeeds)`),
      goldLine(plan.gold, have), totalTiles
    );
    ui.compact.textContent = `${item.name} +${next.from} → +${next.to} · ${result}`;
  }

  function choose(changes) {
    notice = '';
    state = { ...state, ...changes };
    save();
    render();
  }

  ui.item.addEventListener('change', () => {
    const name = ui.item.value.trim().toLowerCase();
    const id = itemIds.find(itemId => data.items[itemId].name.toLowerCase() === name);
    if (id) choose({ item: id });
    else render();
  });
  ui.from.addEventListener('change', () => choose({ from: Number(ui.from.value) }));
  ui.smith.addEventListener('change', () => choose({ smith: ui.smith.value }));
  ui.toggle.addEventListener('click', () => {
    minimized = !minimized;
    render();
    layout.setMinimized(minimized);
  });

  // The blacksmith window shows "have / need" for the materials of the item on its anvil, counted over the whole bag.
  const smithStats = document.getElementById('smith-stats');
  function readSmith() {
    if (!isOn() || !meveinStorage.current || !smithStats.getClientRects().length) return;
    let changed = false;
    for (const node of smithStats.querySelectorAll('.ctile')) {
      const id = materialByName.get(node.querySelector('.cname')?.textContent.trim().toLowerCase() ?? '');
      const count = Number((node.querySelector('.cnum')?.textContent.split('/')[0] ?? '').replace(/[^\d]/g, ''));
      if (id && node.querySelector('.cnum')?.textContent.includes('/') && Number.isSafeInteger(count)) {
        meveinStorage.overrides.set(id, { value: count, at: Date.now() });
        changed = true;
      }
    }
    if (changed) render();
  }
  if (smithStats) {
    new MutationObserver(readSmith).observe(smithStats, { childList: true, subtree: true, characterData: true });
    readSmith();
  }

  const tip = document.getElementById('tip');
  meveinStorage.subscribe(() => render());

  // Clicking gear in the bag or worn gear picks it with its level, read from the game's tooltip
  // (such as "Crimson Warhelm +7") while the item is hovered. Clicking never stops the game's own click.
  function hoveredItem() {
    if (!tip || getComputedStyle(tip).display === 'none' || tip.hidden) return null;
    return tip.querySelector('.title')?.textContent.trim() || null;
  }
  function pick(title) {
    const [, name, plus] = title.replace(/\s+×\d+$/, '').match(/^(.*?)(?:\s+\+(\d+))?$/);
    const id = itemIds.find(itemId => data.items[itemId].name.toLowerCase() === name.toLowerCase());
    const level = Number(plus ?? 0);
    // Materials, potions and other items are clicked for other reasons, so they're ignored quietly.
    if (!id) return;
    if (level >= maxPlus) {
      notice = `${name} is already +${maxPlus}.`;
      render(true);
      return;
    }
    choose({ item: id, from: level });
  }
  const shown = id => {
    const node = document.getElementById(id);
    return !!node && node.style.display !== 'none' && !!node.getClientRects().length;
  };
  let pressed = null;
  document.addEventListener('pointerdown', event => {
    pressed = { x: event.clientX, y: event.clientY };
  }, true);
  document.addEventListener('click', event => {
    const square = event.target.closest?.('#inv .islot[data-ref]');
    if (!square || event.button !== 0 || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
    if (!isOn() || panel.hidden || minimized) return;
    // A press that moved was a drag, not a click.
    if (pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > 4) return;
    // With a shop, vault, trade or guild chest open, a click sells or moves the item; leave that to the game.
    if (['trade', 'vault', 'ptrade', 'hallwin'].some(shown)) return;
    const title = hoveredItem();
    if (title) pick(title);
  }, true);

  new MutationObserver(() => render()).observe(gold, { childList: true, characterData: true, subtree: true });
  new MutationObserver(() => render()).observe(hud, { attributes: true, attributeFilter: ['style', 'hidden'] });
  render();
  layout.setMinimized(minimized);
})();
