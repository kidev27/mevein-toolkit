// Shared by Storage Search and the Upgrade Planner. A page is replaced as a
// unit, including empty slots. Equal stacks on different pages stay distinct.
const meveinStorageModel = (() => {
  const groups = ['Bag', 'Personal', 'Account'];
  const normalize = name => name.trim().toLowerCase();
  const label = page => groups['bpa'.indexOf(page[0])] + ' ' + page.slice(1);
  function age(at, now) {
    if (!at || at > now) return 'Unknown';
    if (now - at <= 300000) return 'Recent';
    return now - at <= 3600000 ? 'Cached' : 'Outdated';
  }

  function open(storage, login, character) {
    // Without an account label, never assume that two characters share a vault.
    const account = login ? ['login', login] : ['guest', character];
    const key = part => 'mevein-toolkit.storage.v1.' + JSON.stringify(
      part.startsWith('a') ? [...account, part] : [...account, character, part]);
    function read(part, fallback) {
      try { return JSON.parse(storage.getItem(key(part))) ?? fallback; }
      catch { return fallback; }
    }
    let persistent = true;
    function write(part, value) {
      try { storage.setItem(key(part), JSON.stringify(value)); }
      catch { persistent = false; }
    }
    const pins = new Set([].concat(read('pins', [])).filter(name => typeof name === 'string'));
    const pages = new Map();
    function readPage(id) {
      const page = read(id, {});
      if (page.dirty && !page.items) return { dirty: true };
      return Number.isSafeInteger(page.at) && Array.isArray(page.items) &&
        page.items.every(item => typeof item?.name === 'string' && Number.isSafeInteger(item.count) && item.count > 0)
        ? page : {};
    }
    function coverage(ids) {
      const next = [...new Set(ids)];
      if (!next.length || next.join() === [...pages.keys()].join()) return;
      pages.clear();
      for (const id of next) pages.set(id, readPage(id));
      write('coverage', next);
    }
    const saved = read('coverage', []);
    const defaults = ['b1', 'p1', 'p2', 'a1', 'a2'];
    coverage(Array.isArray(saved) && saved.length && saved.every(id => /^[bpa]\d+$/.test(id)) ? saved : defaults);

    function observe(id, items, at) {
      if (!pages.has(id)) return;
      const page = { items, at };
      pages.set(id, page);
      write(id, page);
    }
    function invalidate(ids) {
      for (const id of new Set(ids)) {
        const page = pages.get(id);
        if (!page || page.dirty) continue;
        page.dirty = true;
        write(id, page);
      }
    }
    function find(query) {
      const names = new Set(pins);
      if (normalize(query)) {
        for (const page of pages.values()) for (const item of page.items ?? []) names.add(item.name);
      }
      return [...names].filter(name => normalize(name).includes(normalize(query)))
        .sort((a, b) => a.localeCompare(b));
    }
    function lookup(name, now = Date.now()) {
      const rows = groups.map(group => ({ group, count: 0, recent: 0, pages: [], complete: true, dirty: false }));
      for (const [id, page] of pages) {
        const row = rows['bpa'.indexOf(id[0])];
        const status = page.dirty ? 'Refresh' : age(page.at, now);
        const matches = (page.items ?? []).filter(item => normalize(item.name) === normalize(name));
        const count = matches.reduce((n, item) => n + item.count, 0);
        row.pages.push({ id, status, at: page.at, count, matches });
        if (page.dirty) row.dirty = true;
        if (status !== 'Recent') row.complete = false;
        if (status === 'Recent') row.recent += count;
        // A moved stack must not appear in the sum at both ends of a transfer.
        if (!page.dirty) row.count += count;
      }
      for (const row of rows) {
        if (!row.pages.length) row.complete = false;
        row.display = quantity(row.count, row.complete);
      }
      const complete = rows.every(row => row.complete);
      return { rows, complete, display: quantity(rows.reduce((n, row) => n + row.count, 0), complete) };
    }
    function toggle(name) {
      if (!pins.delete(name)) pins.add(name);
      write('pins', [...pins]);
    }
    function sync(changedKey) {
      if (changedKey === key('pins')) {
        pins.clear();
        for (const name of [].concat(read('pins', []))) if (typeof name === 'string') pins.add(name);
        return true;
      }
      for (const id of pages.keys()) {
        if (changedKey !== key(id)) continue;
        pages.set(id, readPage(id));
        return true;
      }
      return false;
    }
    return { pages, coverage, pins, toggle, observe, invalidate, find, lookup, sync,
      get persistent() { return persistent; } };
  }

  function quantity(count, complete) {
    return complete ? String(count) : count ? count + ' (partial)' : 'Unknown';
  }

  function requirement(rows, need, override) {
    const [bag, personal, account] = rows;
    const have = override ?? bag.recent;
    const short = Math.max(0, need - have);
    if (override == null && bag.dirty) return { status: 'Unconfirmed' };
    if (!short) return { status: 'Ready' };
    if (override == null && !bag.complete) return { status: 'Unconfirmed' };
    if (personal.recent + account.recent >= short && !personal.dirty && !account.dirty) {
      return { status: 'In storage', withdraw: short };
    }
    if (!personal.complete || !account.complete) return { status: 'Unconfirmed' };
    return { status: 'Missing', missing: short - personal.count - account.count };
  }

  function readiness(materials, shortGold) {
    if (shortGold || materials.some(m => m.status === 'Missing')) return 'Missing';
    if (materials.some(m => m.status === 'Unconfirmed')) return 'Unconfirmed';
    return materials.some(m => m.status === 'In storage') ? 'In storage' : 'Ready';
  }

  return { open, age, label, requirement, readiness };
})();
