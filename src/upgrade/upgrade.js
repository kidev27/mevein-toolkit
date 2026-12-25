(() => {
  'use strict';

  const hud = document.getElementById('hud');
  const gold = document.getElementById('gold');
  if (!hud || !gold || document.getElementById('mevein-upgrade-planner')) return;

  const data = meveinLiveUpgradeData(MEVEIN_UPGRADE_DATA, MEVEIN_UPGRADE_LIVE);
  const { maxPlus } = data.rules;
  const storageKey = 'mevein-toolkit.upgrade.v2';
  const format = new Intl.NumberFormat();
  const nameElement = document.getElementById('name');
  const itemIds = Object.keys(data.items).sort((a, b) => data.items[a].name.localeCompare(data.items[b].name));
  const materialByName = new Map(Object.entries(data.materials).map(([id, name]) => [name.toLowerCase(), id]));
  const failureText = step => step.failure === 'breaks' ? `If it fails: drops to +${step.from - 1} or breaks.`
    : step.failure === 'drops' ? `If it fails: drops to +${step.from - 1}.`
    : 'If it fails: the materials are lost, the item is unharmed.';

  const panel = document.createElement('aside');
  panel.id = 'mevein-upgrade-planner';
  panel.className = 'mgt-panel';
  panel.hidden = true;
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
    panel, layout,
    setCollapsed(value) { minimized = value; layout.setMinimized(value); },
    id: 'upgrade',
    name: 'Upgrade Planner',
    description: 'Gold and materials for the next upgrade and up to +9.',
    onChange: on => { render(); if (on && inventory && tip) queueScan(); }
  });

  let state = load();
  let minimized = meveinToolkit.startMinimized('upgrade');
  let notice = '';

  function load() {
    const fallback = { item: '', from: 0, smith: 'town', characters: {} };
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved || typeof saved !== 'object') return fallback;
      const characters = {};
      for (const [character, counts] of Object.entries(saved.characters ?? {})) {
        characters[character] = {
          refresh: Array.isArray(counts?.refresh) ? counts.refresh.filter(page => Number.isSafeInteger(page) && page >= 0) : [],
          have: Object.fromEntries(Object.entries(counts?.have ?? {})
            .filter(([id, count]) => Object.hasOwn(data.materials, id) && Number.isSafeInteger(count) && count >= 0)),
          bag: Object.fromEntries(Object.entries(counts?.bag ?? {})
            .filter(([, [id, count] = []]) => Object.hasOwn(data.materials, id) && Number.isSafeInteger(count) && count > 0))
        };
      }
      return {
        item: Object.hasOwn(data.items, saved.item) ? saved.item : '',
        from: Number.isInteger(saved.from) ? Math.max(0, Math.min(maxPlus - 1, saved.from)) : 0,
        smith: Object.hasOwn(data.rules.smiths, saved.smith) ? saved.smith : 'town',
        characters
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

  // Each character carries its own materials.
  function counts() {
    const character = (nameElement?.getAttribute('title') || nameElement?.textContent || '').trim();
    state.characters[character] ??= { have: {}, bag: {}, refresh: [] };
    return state.characters[character];
  }

  // Icons come from Mevein's own wiki page, drawn by the game's renderer, so no game art ships with this tool.
  const icons = new Map();
  let iconFrame = null;
  let iconsLoaded = false;
  const pinIconRequests = new Set();
  document.addEventListener('mtk-request-pin-icon', event => {
    const image = event.target;
    if (!image.matches?.('.mtk-pin-shelf img[data-item]') || !/^[a-z0-9_]+$/.test(image.dataset.item)) return;
    const source = icons.get(image.dataset.item);
    if (source) image.src = source;
    else if (!iconsLoaded) {
      pinIconRequests.add(image);
      loadIcons();
    }
  });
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
      const known = new Set([...itemIds, ...Object.keys(data.materials), ...Object.keys(MEVEIN_LOOT_DATA),
        ...Object.values(MEVEIN_GEAR_DATA.items).map(([id]) => id),
        ...Array.from(pinIconRequests, image => image.dataset.item)]);
      const extra = [...known].filter(id => !listed.has(id))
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
      iconsLoaded = true;
      for (const image of pinIconRequests) {
        const source = icons.get(image.dataset.item);
        if (image.isConnected && source) image.src = source;
      }
      pinIconRequests.clear();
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
    const have = counts().have[id] ?? 0;
    const node = element('div', have < count ? 'mup-tile mup-short' : 'mup-tile');
    const amount = element('div', 'mup-n');
    if (editable) {
      const input = element('input');
      input.type = 'number';
      input.min = '0';
      input.value = String(have);
      input.setAttribute('aria-label', `${data.materials[id]} you have`);
      input.title = 'How many you have. Opening your bag or the blacksmith fills this in.';
      input.addEventListener('change', () => {
        const value = Math.floor(Number(input.value));
        if (Number.isSafeInteger(value) && value >= 0) counts().have[id] = value;
        save();
        render(true);
      });
      amount.append(input);
    } else {
      amount.append(format.format(have));
    }
    amount.append(` / ${format.format(count)}`);
    node.append(icon(id), amount, element('div', 'mup-name', data.materials[id]));
    return node;
  }

  function missingText(step, have) {
    const missing = [];
    if (have !== null && have < step.gold) missing.push(`${format.format(step.gold - have)} more gold`);
    for (const { id, count } of step.materials) {
      const short = count - (counts().have[id] ?? 0);
      if (short > 0) missing.push(`${short} ${data.materials[id]}`);
    }
    return missing;
  }

  function render(edited = false) {
    const have = wallet();
    const wasHidden = panel.hidden;
    panel.hidden = have === null || !isOn();
    if (wasHidden && !panel.hidden) layout.fit();
    if (panel.hidden) return;
    details.hidden = minimized;
    ui.compact.hidden = !minimized;
    meveinToolkit.setToggle(ui.toggle, minimized);

    const item = data.items[state.item];
    if (document.activeElement !== ui.item) ui.item.value = item?.name ?? '';
    ui.item.style.borderLeftColor = item?.color ?? '';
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
    const missing = missingText(next, have);
    const pages = counts().refresh;
    const refresh = pages.length ? `Refresh counts: open bag page ${pages[0] + 1}` : '';
    const status = element('div', refresh || missing.length ? 'mup-status mup-short' : 'mup-status mup-ready',
      refresh || (missing.length ? `Next attempt: need ${missing.join(', ')}.` : `Ready for +${next.from} → +${next.to}.`));
    const totalTiles = element('div', 'mup-tiles');
    totalTiles.append(...plan.materials.map(material => tile(material, false)));
    const totals = element('details', 'mup-totals');
    totals.open = ui.plan.querySelector('.mup-totals')?.open ?? false;
    totals.append(element('summary', '', `Total to +${maxPlus} · minimum cost`), goldLine(plan.gold, have), totalTiles);
    totals.ontoggle = () => { if (totals.isConnected) layout.fit(); };
    ui.plan.replaceChildren(
      ...notice ? [element('p', 'mup-note mup-notice', notice)] : [],
      element('h3', '', 'Next upgrade'), step, status,
      totals
    );
    ui.compact.textContent = `${item.name} +${next.from} → +${next.to} · ${refresh || (missing.length ? `need ${missing[0]}` : 'Ready')}`;
  }

  meveinProfiles.register('planner', () => ({ item: state.item, from: state.from, smith: state.smith }), next => {
    choose({
      item: Object.hasOwn(data.items, next.item) ? next.item : '',
      from: Math.min(next.from ?? 0, maxPlus - 1),
      smith: Object.hasOwn(data.rules.smiths, next.smith) ? next.smith : 'town'
    });
  });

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
    if (!isOn()) return;
    let changed = false;
    for (const node of smithStats.querySelectorAll('.ctile')) {
      const id = materialByName.get(node.querySelector('.cname')?.textContent.trim().toLowerCase() ?? '');
      const count = Number((node.querySelector('.cnum')?.textContent.split('/')[0] ?? '').replace(/[^\d]/g, ''));
      if (id && Number.isSafeInteger(count) && counts().have[id] !== count) {
        counts().have[id] = count;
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
    readSmith();
  }

  // The game's bag squares don't name their items; its tooltip does. While the bag is open, each square is
  // hovered for an instant to read the tooltip's name. Only the bag page on screen can be read, so counts
  // from other pages are kept from when they were last open.
  const tip = document.getElementById('tip');
  const inventory = document.getElementById('inv');
  const bagGrid = document.getElementById('inv-bag') ?? inventory;
  let scanQueued = false;
  let bagObserver = null;
  function queueScan(delay = 150) {
    if (scanQueued) return;
    scanQueued = true;
    setTimeout(readBag, delay);
  }
  function readBag() {
    scanQueued = false;
    if (!isOn() || !inventory.getClientRects().length) return;
    // The game ignores hovering while an item is dragged, so the tooltip would name the wrong item.
    if (document.querySelector('.drag-ghost')) return queueScan(500);
    const squares = [...bagGrid.querySelectorAll('.islot')].filter(square => /^\d+$/.test(square.dataset.ref ?? ''));
    if (!squares.length) return;
    const hovered = inventory.querySelector('.islot:hover');
    const tipShown = getComputedStyle(tip).display !== 'none';
    const slots = new Map();
    for (const square of squares) {
      slots.set(square.dataset.ref, null);
      if (!square.classList.contains('has')) continue;
      square.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      const name = tip.querySelector('.title')?.textContent.trim().replace(/\s+×\d+$/, '').toLowerCase() ?? '';
      const id = materialByName.get(name);
      const count = Number(square.querySelector('.count')?.textContent.replace(/[^\d]/g, '') || 1);
      if (id && Number.isSafeInteger(count)) slots.set(square.dataset.ref, [id, count]);
    }
    // Leave the tooltip as the player had it.
    if (hovered && tipShown) hovered.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    else inventory.dispatchEvent(new MouseEvent('mouseleave'));
    // Anything the hovering itself changed in the bag is not a new bag.
    bagObserver?.takeRecords();
    const page = Math.floor(Number(squares[0].dataset.ref) / squares.length);
    if (meveinBagScan(counts(), page, slots, data.materials)) {
      save();
      render();
    }
  }
  if (inventory && tip) {
    // Capture the original ref before hovering a page tab repaints the grid.
    let drag = null;
    bagGrid.addEventListener('pointerdown', event => {
      const ref = event.target.closest?.('.islot.has')?.dataset.ref;
      if (!isOn() || event.button !== 0 || !/^\d+$/.test(ref)) return;
      const size = bagGrid.querySelectorAll('.islot').length;
      drag = { ref, size, owner: counts(), pointer: event.pointerId };
    }, true);
    window.addEventListener('pointercancel', () => { drag = null; }, true);
    window.addEventListener('pointerup', event => {
      if (!drag || event.pointerId !== drag.pointer) return;
      const { ref, size, owner } = drag;
      drag = null;
      if (!isOn() || owner !== counts() || !document.querySelector('.drag-ghost')) return;
      const target = document.elementFromPoint(event.clientX, event.clientY);
      const tab = target?.closest('#inv-pages button[data-page]');
      const slot = target?.closest('.islot');
      if (!tab && (!slot || !bagGrid.contains(slot))) return;
      const to = tab ? Number(tab.dataset.page) : Math.floor(Number(slot.dataset.ref) / size);
      if (meveinBagDrop(owner, ref, Math.floor(Number(ref) / size), to)) {
        save();
        render();
        queueScan();
      }
    }, true);

    // The game redraws the bag squares only when the bag's contents or page change, but rewrites other
    // parts of the bag window, such as its gold line, on every update. So only the squares are watched,
    // plus the window opening.
    bagObserver = new MutationObserver(() => queueScan());
    bagObserver.observe(bagGrid, { childList: true, subtree: true });
    new MutationObserver(() => queueScan()).observe(inventory, { attributes: true, attributeFilter: ['style', 'class'] });
    readBag();
  }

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
  if (nameElement) new MutationObserver(() => render()).observe(nameElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['title'] });
  render();
  layout.setMinimized(minimized);
})();
