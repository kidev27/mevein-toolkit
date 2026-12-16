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
  const keyFor = s => {
    const name = typeof s?.myName === 'string' ? s.myName.trim().normalize('NFC').toLowerCase() : '';
    return s?.myId > 0 && name ? 'mevein-toolkit.pins.v2.' + name : '';
  };
  let key, pins = new Map(), editing, frame, timer, settleTimer;
  const missing = new Map();
  let previousCounts;
  const vaultTabs = { cv: 'char', cv2: 'char2', v: 'acct', av2: 'acct2' };
  for (const group of grids) {
    const shelf = document.createElement('div');
    shelf.className = 'mtk-pin-shelf';
    shelf.id = group.grid.id === 'inv-bag' ? 'mtk-pinned-bag' : 'mtk-pinned-vault';
    shelf.hidden = true;
    shelf.setAttribute('aria-label', 'Pinned items in other slots');
    group.grid.before(shelf);
    group.shelf = shelf;
  }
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

  // Ordinary items may have no serial. Ignore inventory lock and binding UI
  // flags, which can change without changing the item itself.
  function identity(item) {
    if (!item?.id) return null;
    if (item.sn) return JSON.stringify([item.id, item.sn]);
    const { locked, bindChecked, ...details } = item;
    return JSON.stringify(details, (_, value) => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
      return Object.fromEntries(Object.keys(value).sort().map(k => [k, value[k]]));
    });
  }

  // Items without a serial are pinned where they are: the bag or one storage tab. The same item elsewhere
  // neither blocks the pin nor shares it.
  function pinId(item, place) {
    return item?.sn ? identity(item) : identity(item && { ...item, place });
  }
  function placeOf(slot) {
    const ref = slot.dataset.ref || '';
    return /^\d+$/.test(ref) ? 'bag' : /^(cv2?|v|av2):/.exec(ref)?.[1];
  }

  function at(s, slot) {
    const ref = slot.dataset.ref || '';
    if (/^\d+$/.test(ref)) return s?.bag?.[Number(ref)];
    const match = /^(cv2?|v|av2):(\d+)$/.exec(ref);
    return match && s?.[stores[match[1]]]?.[Number(match[2])];
  }

  function pinType(key) {
    const record = JSON.parse(key);
    return Array.isArray(record) ? record[0] : record.id;
  }

  function inventory(s, wanted) {
    // Serialize only item types with active pins, once per inventory change.
    const types = new Set(Array.from(wanted, pinType));
    const counts = new Map();
    function add(item, place, index = -1, storage = null) {
      if (!types.has(item?.id)) return;
      const id = pinId(item, place);
      if (!id) return;
      const match = counts.get(id);
      if (match) match.count++;
      else counts.set(id, { count: 1, index, item, storage, place });
    }
    s.bag?.forEach((item, index) => add(item, 'bag', index));
    for (const [ref, name] of Object.entries(stores)) s[name]?.forEach((item, index) => add(item, ref, index, ref));
    s.lost?.forEach(item => add(item, 'lost'));
    Object.values(s.eq || {}).forEach(item => add(item, 'eq'));
    return counts;
  }

  function store(next) {
    try {
      // Persist an empty list too, so an intentionally cleared library
      // cannot import the old session's pins again on the next login.
      localStorage.setItem(key, JSON.stringify([...next.entries()]));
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

  // Stack quantities can change during use, pickups or Sort. Match the
  // remaining stack only when its other fields identify exactly one candidate.
  function changedStack(id, inventory) {
    const old = JSON.parse(id);
    if (Array.isArray(old)) return;
    const { count = 1, ...details } = old;
    const comparable = identity(details);
    let match;
    for (const [candidate, entry] of inventory) {
      const { count: next = 1, ...value } = entry.item;
      if (pinId(value, old.place) !== comparable || entry.place !== old.place) continue;
      // An unchanged stack already present elsewhere cannot have inherited
      // the pin just because the original was sold or dropped.
      if (entry.count !== 1 || match || next === count || pins.has(candidate) || previousCounts?.has(candidate)) return;
      match = candidate;
    }
    return match;
  }

  // Pins saved before they kept their place: give one its place when exactly one place holds a single match.
  function placed(id, inventory) {
    const old = JSON.parse(id);
    if (Array.isArray(old) || 'place' in old) return;
    const matches = [...inventory].filter(([, entry]) => identity(entry.item) === id);
    if (matches.length === 1 && matches[0][1].count === 1 && !pins.has(matches[0][0])) return matches[0][0];
  }

  function matchPins(counts, complete) {
    clearTimeout(settleTimer);
    if (!counts || !complete) return;
    const next = new Map();
    const present = new Set(Array.from(counts.values(), entry => entry.item.id));
    const now = performance.now();
    for (const [id, saved] of pins) {
      const exact = counts.get(id);
      const replacement = !exact && (changedStack(id, counts) || placed(id, counts));
      if (exact?.count === 1 || replacement) {
        missing.delete(id);
        next.set(replacement || id, saved);
        continue;
      }
      const since = missing.get(id) ?? now;
      if (!present.has(pinType(id)) || now - since >= 450) {
        missing.delete(id);
        continue;
      }
      missing.set(id, since);
      next.set(id, saved);
    }
    if (missing.size) settleTimer = setTimeout(queue, 475);
    if (next.size !== pins.size || [...next.keys()].some(id => !pins.has(id))) store(next);
  }

  function itemLabel(item) {
    return item.name || item.id.replaceAll('_', ' ').replace(/\b[a-z]/g, letter => letter.toUpperCase());
  }

  function drawShelf(group, counts, visible) {
    const { grid, shelf } = group;
    const bag = grid.id === 'inv-bag';
    const firstRef = grid.firstElementChild?.dataset.ref;
    const primary = firstRef === (bag ? '0' : 'cv:0');
    const pageSize = grid.children.length;
    const entries = visible && primary && counts && pageSize ? [...pins].flatMap(([id, saved]) => {
      const match = counts.get(id);
      if (match?.count !== 1 || match.index < 0) return [];
      if (bag ? match.storage || match.index < pageSize : !match.storage || match.storage === 'cv') return [];
      const target = targetFor(match);
      if (!target.control) return [];
      return [{ id, label: saved.label || itemLabel(match.item), icon: saved.icon, type: match.item.id,
        quantity: match.item.count ?? 1, plus: match.item.plus ?? 0, destination: target.destination }];
    }) : [];
    shelf.hidden = !entries.length;
    const signature = JSON.stringify(entries);
    if (group.shelfSignature === signature) return;
    group.shelfSignature = signature;
    shelf.replaceChildren(...entries.map(entry => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'mtk-pin-tile';
      button.title = entry.label + ' · ' + entry.destination;
      button.setAttribute('aria-label', button.title);
      const image = document.createElement('img');
      image.alt = '';
      image.draggable = false;
      image.dataset.item = entry.type;
      const fallback = document.createElement('span');
      fallback.className = 'mtk-pin-initials';
      fallback.textContent = entry.label.split(/\s+/).slice(0, 2).map(word => word[0]).join('');
      button.append(fallback, image);
      image.onload = () => { fallback.hidden = true; };
      if (entry.icon) image.src = entry.icon;
      for (const [className, text] of [['count', entry.quantity > 1 ? entry.quantity : ''],
        ['plus', entry.plus ? '+' + entry.plus : '']]) {
        if (!text) continue;
        const badge = document.createElement('span');
        badge.className = className;
        badge.textContent = text;
        button.append(badge);
      }
      button.onclick = () => {
        if (editing === group) return togglePin(entry.id);
        const s = state();
        if (!current() || key !== keyFor(s)) return;
        const match = inventory(s, [entry.id]).get(entry.id);
        if (match?.count !== 1 || match.index < 0 || !!match.storage === bag) return queue();
        const { control, ref } = targetFor(match);
        control?.click();
        requestAnimationFrame(() => {
          const slot = grid.querySelector(`[data-ref="${ref}"]`);
          if (slot && pinId(at(state(), slot), placeOf(slot)) === entry.id) {
            slot.animate([{ filter: 'brightness(1.7)' }, { filter: 'none' }], 650);
          }
        });
      };
      return button;
    }));
    for (const image of shelf.querySelectorAll('img:not([src])')) {
      image.dispatchEvent(new Event('mtk-request-pin-icon', { bubbles: true }));
    }

    function targetFor(match) {
      if (bag) {
        const page = Math.floor(match.index / pageSize);
        return { control: document.querySelector(`#inv-pages [data-page="${page}"]`),
          ref: match.index, destination: 'Bag page ' + (page + 1) };
      }
      const control = document.getElementById('vault-tab-' + vaultTabs[match.storage]);
      return { control, ref: match.storage + ':' + match.index, destination: control?.textContent.trim() };
    }
  }

  function restorePins(s) {
    const restored = new Map();
    if (!key) return restored;
    try {
      const saved = localStorage.getItem(key);
      const legacy = saved === null ? localStorage.getItem('mevein-toolkit.pins.v1.' + s.myId) : null;
      const records = JSON.parse(saved ?? legacy);
      if (!Array.isArray(records)) return restored;
      for (const entry of records) {
        const [id, savedPin] = Array.isArray(entry) ? entry : [entry, ''];
        if (typeof id !== 'string') continue;
        let record;
        try { record = JSON.parse(id); } catch { continue; }
        const fingerprint = Array.isArray(record)
          ? typeof record[0] === 'string' && record[1] && JSON.stringify(record)
          : identity(record);
        if (!fingerprint) continue;
        const label = typeof savedPin === 'string' ? savedPin : savedPin?.label;
        const icon = savedPin?.icon;
        restored.set(fingerprint, { label: typeof label === 'string' ? label : '',
          icon: typeof icon === 'string' && /^data:image\/png;base64,[a-z0-9+/=]+$/i.test(icon) ? icon : undefined });
      }
      if (legacy !== null) store(restored);
    } catch { message('Could not read saved pins.'); }
    return restored;
  }

  function refresh() {
    frame = null;
    const s = current() && state();
    const nextKey = keyFor(s);
    if (key !== nextKey) {
      mode(null);
      key = nextKey;
      pins = restorePins(s);
      missing.clear();
      previousCounts = undefined;
    }
    if (editing && !editing.panel.getClientRects().length) mode(null);
    if (!current()) note.hidden = true;
    const visible = grids.filter(group => group.panel.getClientRects().length);
    const ready = key && Array.isArray(s.bag) && s.bag.length && s.invVersion !== 0;
    const counts = ready && pins.size && visible.length ? inventory(s, pins.keys()) : null;
    matchPins(counts, ready && Object.values(stores).every(name => s[name]?.length));
    if (counts) previousCounts = counts;
    for (const group of grids) {
      group.button.hidden = !current();
      drawShelf(group, counts, current() && visible.includes(group));
      if (current() && !visible.includes(group)) continue;
      if (!counts) {
        for (const slot of group.grid.querySelectorAll('[data-mtk-pinned]')) slot.removeAttribute('data-mtk-pinned');
        continue;
      }
      for (const slot of group.grid.children) {
        const id = pinId(at(s, slot), placeOf(slot));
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
    const id = pinId(item, placeOf(slot));
    if (!id) return message('Choose an item in your bag or personal or account storage.');
    const tip = document.getElementById('tip');
    const title = tip?.getClientRects().length && tip.querySelector('.title')?.textContent?.trim();
    const label = title && slot.matches(':hover') ? title.replace(/\s+×[\d,.]+$/, '') : itemLabel(item);
    let icon;
    try {
      const canvas = slot.querySelector('canvas');
      if (canvas?.width && canvas.height) {
        const thumbnail = document.createElement('canvas');
        const scale = Math.min(1, 64 / Math.max(canvas.width, canvas.height));
        thumbnail.width = Math.max(1, Math.round(canvas.width * scale));
        thumbnail.height = Math.max(1, Math.round(canvas.height * scale));
        thumbnail.getContext('2d').drawImage(canvas, 0, 0, thumbnail.width, thumbnail.height);
        icon = thumbnail.toDataURL('image/png');
      }
    } catch { /* The wiki renderer can supply a fallback. */ }
    togglePin(id, { label, icon });
  }

  function togglePin(id, saved) {
    const s = state();
    if (!current() || !key || key !== keyFor(s)) return queue();
    const next = new Map(pins);
    if (next.has(id)) {
      next.delete(id);
      missing.delete(id);
    } else {
      if (inventory(s, [id]).get(id)?.count !== 1) return message('Identical items in this bag or tab. Cannot tell which one to pin.');
      next.set(id, saved);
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
