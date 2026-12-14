// One observer feeds both tools. Only visit the squares the game has drawn.
const meveinStorage = (() => {
  const byId = id => document.getElementById(id);
  const hud = byId('hud');
  const tip = byId('tip');
  const bag = byId('inv-bag');
  const vault = byId('vault-bag');
  const account = byId('slots-sub');
  const character = byId('name');
  const windows = [byId('inv'), byId('vault')];
  const icons = new Map();
  const listeners = new Set();
  const overrides = new Map();
  const tabs = { char: 'p1', char2: 'p2', acct: 'a1', acct2: 'a2' };
  const prefixes = { cv: 'p1', cv2: 'p2', v: 'a1', av2: 'a2' };
  const visible = node => !!node?.getClientRects().length && getComputedStyle(node).visibility !== 'hidden';
  const enabled = () => meveinToolkit.isOn('storage') || meveinToolkit.isOn('upgrade');
  const bagPages = () => [...document.querySelectorAll('#inv-pages [data-page]')]
    .map(tab => 'b' + (Number(tab.dataset.page) + 1));
  const activeVault = () => tabs[document.querySelector('#vault-tabs .on')?.id.slice(10)];
  const notify = () => listeners.forEach(fn => fn());
  let owner = '';
  let store = null;

  function identify() {
    const name = (character?.title || character?.textContent || '').trim();
    const login = account?.textContent.match(/^[^:·]+:\s*([\w-]+)\s*·/)?.[1] ?? '';
    const next = visible(hud) && name ? JSON.stringify([login, name]) : '';
    if (next === owner) return;
    owner = next;
    overrides.clear();
    const storage = { getItem: key => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) };
    store = owner ? meveinStorageModel.open(storage, login, name) : null;
    const ids = bagPages();
    if (store && ids.length) store.coverage([...ids, ...Object.values(tabs)]);
    notify();
    if (store) {
      queue(bag);
      queue(vault);
    }
  }

  function pageOf(slot) {
    const ref = slot?.dataset.ref;
    if (!ref) return;
    if (bag?.contains(slot) && /^\d+$/.test(ref)) return 'b' + (1 + Math.floor(Number(ref) / bag.children.length));
    if (vault?.contains(slot)) return prefixes[ref.split(':')[0]];
  }

  function read(grid) {
    const region = grid === bag ? windows[0] : windows[1];
    const squares = [...grid.querySelectorAll('.islot')];
    const page = pageOf(squares[0]);
    if (!page || squares.some(slot => pageOf(slot) !== page)) return;
    const ids = bagPages();
    if (ids.length) store.coverage([...ids, ...Object.values(tabs)]);
    const hovered = document.querySelector('#inv .islot:hover, #vault .islot:hover');
    const restore = hovered && visible(tip);
    const items = [];
    try {
      for (const [index, square] of squares.entries()) {
        if (!square.classList.contains('has')) continue;
        // A blocked hover can leave the previous item's title on screen.
        const old = tip.querySelector('.title');
        region.dispatchEvent(new MouseEvent('mouseleave'));
        square.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
        const title = tip.querySelector('.title');
        const name = title?.textContent.replace(/\s+×[\d,]+$/, '').replace(/\s+\+\d+$/, '').trim();
        const count = Number((square.querySelector('.count')?.textContent ?? '1').replace(/,/g, ''));
        if (!name || title === old || !visible(tip) || !Number.isSafeInteger(count) || count <= 0) {
          return invalidate([page]);
        }
        items.push({ name, count, slot: index + 1 });
        const canvas = square.querySelector('canvas');
        if (canvas && !icons.has(name)) {
          try { icons.set(name, canvas.toDataURL()); } catch { /* Optional icon. */ }
        }
      }
    } finally {
      if (restore) hovered.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      else region.dispatchEvent(new MouseEvent('mouseleave'));
    }
    if (grid === bag) overrides.clear();
    store.observe(page, items, Date.now());
    notify();
  }

  const pending = new Map();
  function queue(grid) {
    if (!grid || pending.has(grid)) return;
    pending.set(grid, setTimeout(() => {
      pending.delete(grid);
      if (!store || !tip || !enabled() || !visible(grid)) return;
      if (document.querySelector('.drag-ghost')) return queue(grid);
      read(grid);
    }, 150));
  }
  function invalidate(ids) {
    if (!store || !enabled()) return;
    // A scan queued before a drop could otherwise confirm pre-transfer contents.
    // Wait for the game's next redraw or a deliberate revisit of this page.
    for (const grid of [bag, vault]) {
      const page = pageOf(grid?.firstElementChild);
      if (page && ids.includes(page)) {
        clearTimeout(pending.get(grid));
        pending.delete(grid);
      }
    }
    if (ids.some(id => id?.startsWith('b'))) overrides.clear();
    store.invalidate(ids);
    notify();
  }

  // Hold the original page through a tab hover. The game reuses the grid nodes.
  let drag;
  let lastDrop = -Infinity;
  document.addEventListener('pointerdown', event => {
    const page = pageOf(event.target.closest?.('.islot.has'));
    drag = page && event.button === 0 ? { page, store, pointer: event.pointerId } : null;
  }, true);
  window.addEventListener('pointercancel', () => { drag = null; });
  window.addEventListener('pointerup', event => {
    const source = drag;
    drag = null;
    if (!source || source.pointer !== event.pointerId || store !== source.store || !document.querySelector('.drag-ghost')) return;
    lastDrop = performance.now();
    const target = document.elementFromPoint(event.clientX, event.clientY);
    const tab = target?.closest('#inv-pages [data-page]');
    const to = tab ? 'b' + (Number(tab.dataset.page) + 1)
      : tabs[target?.closest('#vault-tabs button')?.id.slice(10)] ?? pageOf(target?.closest('.islot'));
    if (to && source.page !== to) {
      const withdrawal = !source.page.startsWith('b') && to.startsWith('b');
      invalidate([source.page, ...(withdrawal ? bagPages() : [to])]);
    }
  }, true);

  // Withdrawals and bulk actions can affect bag pages other than the visible one.
  document.addEventListener('click', event => {
    const target = event.target;
    if (!store || !enabled()) return;
    if (target.closest?.('#inv-sort')) return invalidate(bagPages());
    if (!visible(vault) || performance.now() - lastDrop < 50) return;
    const tab = pageOf(vault.firstElementChild) ?? activeVault();
    if (target.closest?.('#vault-sort')) return invalidate([tab]);
    if (target.closest?.('#vault-stash, #vault-retrieve')) return invalidate([...bagPages(), tab]);
    const slot = target.closest?.('.islot.has');
    if (vault.contains(slot)) invalidate([...bagPages(), tab]);
    else if (bag?.contains(slot)) invalidate([pageOf(slot), tab]);
  }, true);

  for (const [index, grid] of [bag, vault].entries()) {
    if (!grid || !windows[index]) continue;
    const observer = new MutationObserver(() => queue(grid));
    observer.observe(grid, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-ref'] });
    observer.observe(windows[index], { attributes: true, attributeFilter: ['style', 'hidden', 'class'] });
  }
  // A shared vault may also have been updated in another open game tab.
  window.addEventListener('storage', event => {
    if (!owner || !event.key?.startsWith('mevein-toolkit.storage.v1.')) return;
    if (store.sync(event.key)) {
      overrides.clear();
      notify();
    }
  });
  const identity = new MutationObserver(identify);
  for (const node of [character, account]) {
    if (node) identity.observe(node, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['title'] });
  }
  if (hud) identity.observe(hud, { attributes: true, attributeFilter: ['style', 'hidden'] });
  identify();
  setInterval(() => { if (store && enabled()) notify(); }, 30000);
  return {
    get current() { return store; }, icons, overrides, notify,
    subscribe(fn) { listeners.add(fn); },
    refresh() { queue(bag); queue(vault); }
  };
})();
