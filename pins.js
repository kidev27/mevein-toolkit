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
  let key, pins = new Set(), editing, frame, timer;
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
  // of object property order and inventory position. Stack count is intentional.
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
    const types = new Set([...wanted].map(key => {
      const record = JSON.parse(key);
      return Array.isArray(record) ? record[0] : record.id;
    }));
    const counts = new Map();
    function add(item) {
      if (!types.has(item?.id)) return;
      const id = identity(item);
      if (id) counts.set(id, (counts.get(id) || 0) + 1);
    }
    for (const name of ['bag', ...Object.values(stores), 'lost']) s[name]?.forEach(add);
    Object.values(s.eq || {}).forEach(add);
    return counts;
  }

  function store(next) {
    try {
      if (next.size) localStorage.setItem(key, JSON.stringify([...next]));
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
      group.button.textContent = active ? 'Done' : 'Pin items';
      group.grid.toggleAttribute('data-pinning', active);
    }
  }

  function refresh() {
    frame = null;
    const s = current() && state();
    const nextKey = keyFor(s);
    if (key !== nextKey) {
      mode(null);
      key = nextKey;
      pins = new Set();
      try {
        const saved = key && JSON.parse(localStorage.getItem(key));
        if (Array.isArray(saved)) pins = new Set(saved.filter(id => {
          if (typeof id !== 'string') return false;
          const record = JSON.parse(id);
          return typeof (Array.isArray(record) ? record[0] : record?.id) === 'string';
        }));
      } catch { message('Could not read saved pins.'); }
    }
    if (editing && !editing.panel.getClientRects().length) mode(null);
    if (!current()) note.hidden = true;
    const visible = grids.filter(group => group.panel.getClientRects().length);
    const ready = key && Array.isArray(s.bag) && s.bag.length;
    const counts = ready && pins.size && visible.length ? inventory(s, pins) : null;
    // Retire an observed missing or ambiguous match. Never let a remaining
    // duplicate inherit the marker after a split, removal or sale.
    if (counts && Object.values(stores).every(name => s[name]?.length)) {
      const next = new Set([...pins].filter(id => counts.get(id) === 1));
      if (next.size !== pins.size && store(next)) message('Item changed, missing or duplicated. Pin it again to confirm.');
    }
    for (const group of grids) {
      group.button.hidden = !current();
      if (current() && !visible.includes(group)) continue;
      if (!counts) {
        for (const slot of group.grid.querySelectorAll('[data-mtk-pinned]')) slot.removeAttribute('data-mtk-pinned');
        continue;
      }
      for (const slot of group.grid.children) {
        const id = identity(at(s, slot));
        slot.toggleAttribute('data-mtk-pinned', !!id && pins.has(id) && counts.get(id) === 1);
      }
    }
  }

  function queue() {
    if (frame == null) frame = requestAnimationFrame(refresh);
  }
  function toggle(slot) {
    const s = state();
    if (!current() || !key || key !== keyFor(s)) return queue();
    const id = identity(at(s, slot));
    if (!id) return message('Choose an item in your bag or personal or account storage.');
    const next = new Set(pins);
    if (next.has(id)) next.delete(id);
    else {
      if (inventory(s, [id]).get(id) !== 1) return message('Identical items found. Cannot tell which one to pin.');
      next.add(id);
    }
    if (store(next)) queue();
  }

  for (const group of grids) {
    const button = document.createElement('button');
    group.button = button;
    button.className = 'btn mtk-pin-toggle';
    button.type = 'button';
    button.title = 'Click items to pin or unpin. Unique matches only. Esc to finish.';
    button.onpointerdown = event => event.stopPropagation();
    button.onclick = event => {
      event.stopPropagation();
      if (!keyFor(state())) return message('Inventory unavailable. Reopen after entering the game.');
      mode(editing === group ? null : group);
      if (editing) message('Click an item to pin or unpin. Done or Esc to finish.');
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
