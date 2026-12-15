// Runs alongside the loot renderer in the page world. Only read the current
// character's already loaded inventory. Never send an item action to the game.
(() => {
  const root = document.documentElement;
  const grids = ['inv', 'vault'].map(id => ({
    panel: document.getElementById(id), grid: document.getElementById(id + '-bag')
  })).filter(({ panel, grid }) => panel?.querySelector('.head') && grid);
  if (!grids.length) return;
  const stores = { cv: 'cvault', cv2: 'cvault2', v: 'vault', av2: 'avault2' };
  const state = () => (typeof unsafeWindow === 'undefined' ? window : unsafeWindow).m2?.state;
  const current = () => root.hasAttribute('data-mtk-pins') && root.hasAttribute('data-mtk-playing');
  const keyFor = s => s?.myId > 0 ? 'mevein-toolkit.pins.v1.' + s.myId : '';
  let key, pins = new Map(), editing, frame, timer, settleTimer;
  const missing = new Map();
  const bag = grids.find(group => group.grid.id === 'inv-bag');
  const pages = document.getElementById('inv-pages');
  const shelf = document.createElement('div');
  shelf.id = 'mtk-pinned-bag';
  shelf.hidden = true;
  shelf.setAttribute('aria-label', 'Pinned items on other bag pages');
  bag?.grid.before(shelf);
  const note = document.createElement('div');
  note.id = 'mtk-pin-note';
  note.setAttribute('role', 'status');
  note.hidden = true;
  document.body.append(note);

  function message(text) {
    note.textContent = text;
    note.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { note.hidden = true; }, 3200);
  }

  // Ordinary items may have no serial. Match the complete item, independent
  // of object property order and inventory position.
  function identity(item) {
    if (!item?.id) return null;
    if (item.sn) return JSON.stringify([item.id, item.sn]);
    return JSON.stringify(item, (_, value) => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
      return Object.fromEntries(Object.keys(value).sort().map(k => [k, value[k]]));
    });
  }

  function at(s, slot) {
    const ref = slot.dataset.ref || '';
    if (/^\d+$/.test(ref)) return s.bag?.[Number(ref)];
    const match = /^(cv2?|v|av2):(\d+)$/.exec(ref);
    return match && s[stores[match[1]]]?.[Number(match[2])];
  }

  function inventory(s, wanted) {
    // Serialize only item types with active pins, once per inventory change.
    const types = new Set(Array.from(wanted, key => {
      const record = JSON.parse(key);
      return Array.isArray(record) ? record[0] : record.id;
    }));
    const counts = new Map();
    function add(item, index = -1) {
      if (!types.has(item?.id)) return;
      const id = identity(item);
      if (!id) return;
      const match = counts.get(id);
      if (match) match.count++;
      else counts.set(id, { count: 1, index, item });
    }
    s.bag?.forEach(add);
    for (const name of [...Object.values(stores), 'lost']) s[name]?.forEach(item => add(item));
    Object.values(s.eq || {}).forEach(item => add(item));
    return counts;
  }

  function store(next) {
    try {
      if (next.size) localStorage.setItem(key, JSON.stringify([...next.entries()]));
      else localStorage.removeItem(key);
      pins = next;
      return true;
    } catch { message('Could not save pins in this browser.'); return false; }
  }

  function mode(target) {
    editing = target;
    for (const group of grids) {
      const active = group === editing;
      group.button.setAttribute('aria-pressed', String(active));
      group.button.title = active ? 'Finish pinning (Esc)' : 'Pin or unpin items';
      group.grid.toggleAttribute('data-pinning', active);
    }
  }

  // When Sort merges pickups into a stack, its identity apart from count is
  // unchanged. Follow only a single larger match, never a split or a duplicate.
  function growth(id, inventory) {
    const old = JSON.parse(id);
    if (Array.isArray(old)) return;
    const { count = 1, ...details } = old;
    const comparable = identity(details);
    let grown;
    for (const [candidate, entry] of inventory) {
      const { count: next = 1, ...value } = entry.item;
      if (identity(value) !== comparable) continue;
      if (entry.count !== 1 || grown || next <= count || pins.has(candidate)) return;
      grown = candidate;
    }
    return grown;
  }

  function matchPins(counts, complete) {
    clearTimeout(settleTimer);
    if (!counts || !complete) return;
    const next = new Map();
    const now = performance.now();
    for (const [id, label] of pins) {
      const exact = counts.get(id);
      const replacement = !exact && growth(id, counts);
      if (exact?.count === 1 || replacement) {
        missing.delete(id);
        next.set(replacement || id, label);
        continue;
      }
      const since = missing.get(id) ?? now;
      if (now - since >= 450) {
        missing.delete(id);
        continue;
      }
      missing.set(id, since);
      next.set(id, label);
    }
    if (missing.size) settleTimer = setTimeout(queue, 475);
    if (next.size !== pins.size || [...next.keys()].some(id => !pins.has(id))) store(next);
  }

  function itemLabel(item) {
    return item.name || item.id.replaceAll('_', ' ').replace(/\b[a-z]/g, letter => letter.toUpperCase());
  }

  function drawShelf(counts, visible) {
    const first = visible && bag?.grid.firstElementChild?.dataset.ref === '0';
    const pageSize = bag?.grid.children.length;
    const entries = first && pages && counts && pageSize ? [...pins].flatMap(([id, label]) => {
      const match = counts.get(id);
      if (match?.count !== 1 || match.index < pageSize) return [];
      return [{ id, label: label || itemLabel(match.item), index: match.index, page: Math.floor(match.index / pageSize) }];
    }) : [];
    shelf.hidden = !entries.length;
    // Keep existing controls and focus when inventory changes do not affect the shortcuts.
    const signature = JSON.stringify(entries);
    if (shelf.dataset.entries === signature) return;
    shelf.dataset.entries = signature;
    shelf.replaceChildren(...entries.map(entry => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn';
      button.textContent = entry.label + ' · ' + (entry.page + 1);
      button.title = 'Find ' + entry.label + ' on bag page ' + (entry.page + 1);
      button.onclick = () => {
        if (editing === bag) return togglePin(entry.id);
        const s = state();
        if (!current() || key !== keyFor(s)) return;
        const match = inventory(s, [entry.id]).get(entry.id);
        if (match?.count !== 1 || match.index < 0) return queue();
        const page = Math.floor(match.index / pageSize);
        pages.querySelector(`[data-page="${page}"]`)?.click();
        requestAnimationFrame(() => {
          const slot = bag.grid.querySelector(`[data-ref="${match.index}"]`);
          slot?.animate([{ filter: 'brightness(1.7)' }, { filter: 'none' }], 650);
        });
      };
      return button;
    }));
  }

  function refresh() {
    frame = null;
    const s = current() && state();
    const nextKey = keyFor(s);
    if (key !== nextKey) {
      mode(null);
      key = nextKey;
      pins = new Map();
      missing.clear();
      try {
        const saved = key && JSON.parse(localStorage.getItem(key));
        if (Array.isArray(saved)) for (const entry of saved) {
          const [id, label] = Array.isArray(entry) ? entry : [entry, ''];
          if (typeof id !== 'string') continue;
          const record = JSON.parse(id);
          if (typeof (Array.isArray(record) ? record[0] : record?.id) === 'string') {
            pins.set(id, typeof label === 'string' ? label : '');
          }
        }
      } catch { message('Could not read saved pins.'); }
    }
    if (editing && !editing.panel.getClientRects().length) mode(null);
    if (!current()) note.hidden = true;
    const visible = grids.filter(group => group.panel.getClientRects().length);
    const ready = key && Array.isArray(s.bag) && s.bag.length;
    const counts = ready && pins.size && visible.length ? inventory(s, pins.keys()) : null;
    matchPins(counts, ready && Object.values(stores).every(name => s[name]?.length));
    drawShelf(counts, current() && visible.includes(bag));
    for (const group of grids) {
      group.button.hidden = !current();
      if (current() && !visible.includes(group)) continue;
      if (!counts) {
        for (const slot of group.grid.querySelectorAll('[data-mtk-pinned]')) slot.removeAttribute('data-mtk-pinned');
        continue;
      }
      for (const slot of group.grid.children) {
        const id = identity(at(s, slot));
        slot.toggleAttribute('data-mtk-pinned', !!id && pins.has(id) && counts.get(id)?.count === 1);
      }
    }
  }

  function queue() {
    if (frame == null) frame = requestAnimationFrame(refresh);
  }
  function toggle(slot) {
    const s = state();
    if (!current() || !key || key !== keyFor(s)) return queue();
    const item = at(s, slot);
    const id = identity(item);
    if (!id) return message('Choose an item in your bag or personal or account storage.');
    const tip = document.getElementById('tip');
    const title = tip?.getClientRects().length && tip.querySelector('.title')?.textContent?.trim();
    togglePin(id, title && slot.matches(':hover') ? title.replace(/\s+×[\d,.]+$/, '') : itemLabel(item));
  }

  function togglePin(id, label) {
    const s = state();
    if (!current() || !key || key !== keyFor(s)) return queue();
    const next = new Map(pins);
    if (next.has(id)) {
      next.delete(id);
      missing.delete(id);
    } else {
      if (inventory(s, [id]).get(id)?.count !== 1) return message('Identical items found. Cannot tell which one to pin.');
      next.set(id, label);
    }
    note.hidden = true;
    if (store(next)) queue();
  }

  for (const group of grids) {
    const button = document.createElement('button');
    group.button = button;
    button.className = 'btn mtk-pin-toggle';
    button.type = 'button';
    button.setAttribute('aria-label', 'Pin or unpin items');
    button.onpointerdown = event => event.stopPropagation();
    button.onclick = event => {
      event.stopPropagation();
      if (!keyFor(state())) return message('Inventory unavailable. Reopen after entering the game.');
      mode(editing === group ? null : group);
      note.hidden = true;
    };
    group.panel.querySelector('.head').insertBefore(button, group.panel.querySelector('.head .x'));
  }
  // Capture before the game can start dragging or transferring an item.
  function intercept(event) {
    if (!editing || !current() || !editing.grid.contains(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const slot = event.target.closest('.islot.has');
    if (slot && event.type === 'click' && event.button === 0) toggle(slot);
  }
  for (const type of ['pointerdown', 'mousedown', 'click', 'dblclick', 'contextmenu']) {
    window.addEventListener(type, intercept, true);
  }
  window.addEventListener('keydown', event => {
    if (editing && event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      mode(null);
    }
  }, true);
  const changes = new MutationObserver(queue);
  const session = new MutationObserver(connect);
  session.observe(root, { attributes: true, attributeFilter: ['data-mtk-playing', 'data-mtk-pins'] });
  function connect() {
    changes.disconnect();
    if (current()) {
      for (const { panel, grid } of grids) {
        changes.observe(panel, { attributes: true, attributeFilter: ['style', 'hidden'] });
        changes.observe(grid, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-ref'] });
      }
    }
    queue();
  }
  mode(null);
  connect();
})();
