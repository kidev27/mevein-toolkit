(() => {
  if (!document.getElementById('hud') || document.getElementById('mevein-storage')) return;
  const panel = document.createElement('aside');
  panel.id = 'mevein-storage';
  panel.className = 'mgt-panel';
  panel.setAttribute('aria-label', 'Storage Search');
  panel.innerHTML = `
    <header tabindex="0" aria-label="Move Storage Search with arrow keys" title="Drag to move">
      <strong>Storage Search</strong>
      <button type="button" aria-controls="mst-body">Minimize</button>
    </header>
    <div id="mst-body">
      <input type="search" placeholder="Search items by name" aria-label="Search inventory and storage" autocomplete="off">
      <details class="mst-coverage"><summary></summary><div></div></details>
      <div class="mst-results"></div>
    </div>
    <button class="mgt-resize" type="button" aria-label="Resize Storage Search with arrow keys" title="Drag to resize"></button>`;
  document.body.append(panel);
  const body = panel.querySelector('#mst-body');
  const input = panel.querySelector('input');
  const results = panel.querySelector('.mst-results');
  const toggle = panel.querySelector('header button');
  const coverage = panel.querySelector('summary');
  const layout = createMeveinTrackerLayout(panel, { key: 'mevein-toolkit.storage-layout.v1', width: 332, align: 'left' });
  const enabled = meveinToolkit.register({
    id: 'storage', name: 'Storage Search', description: 'Find and pin items across your bag and both vaults.',
    onChange(on) { if (on) meveinStorage.refresh(); render(); }
  });
  let minimized = meveinToolkit.startMinimized();
  let owner;
  const expanded = new Set();
  const { age, label } = meveinStorageModel;
  const stamp = at => at ? new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Never seen';

  function text(tag, value) {
    const node = document.createElement(tag);
    node.textContent = value;
    return node;
  }

  function result(store, name, now) {
    const item = store.lookup(name, now);
    const row = document.createElement('div');
    row.className = 'mst-item';
    const button = text('button', store.pins.has(name) ? '★' : '☆');
    button.type = 'button';
    button.title = (store.pins.has(name) ? 'Unpin ' : 'Pin ') + name;
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-pressed', String(store.pins.has(name)));
    button.onclick = () => { store.toggle(name); render(); };
    const detail = document.createElement('details');
    detail.open = expanded.has(name);
    detail.ontoggle = () => {
      if (detail.isConnected) detail.open ? expanded.add(name) : expanded.delete(name);
      if (detail.isConnected) layout.fit();
    };
    const summary = document.createElement('summary');
    const icon = meveinStorage.icons.get(name);
    if (icon) {
      const image = new Image(24, 24);
      image.src = icon;
      image.alt = '';
      summary.append(image);
    }
    summary.append(text('b', name), text('span', item.display));
    detail.append(summary);
    for (const group of item.rows) {
      detail.append(text('strong', group.group + ' · ' + group.display));
      for (const page of group.pages) {
        const contents = page.matches.map(match => 'slot ' + match.slot + ' × ' + match.count).join(', ');
        const observation = page.status === 'Refresh' ? ' · recheck this page'
          : contents ? ' · ' + contents : page.status === 'Recent' ? ' · 0' : '';
        detail.append(text('small', label(page.id) + ' · ' + page.status + ' · ' + stamp(page.at) + observation));
      }
    }
    row.append(detail, button);
    return row;
  }

  function render() {
    const store = meveinStorage.current;
    if (owner !== store) {
      input.value = '';
      expanded.clear();
      results.replaceChildren();
      owner = store;
    }
    panel.hidden = !enabled() || !store;
    if (panel.hidden) return;
    body.hidden = minimized;
    toggle.textContent = minimized ? 'Expand' : 'Minimize';
    toggle.setAttribute('aria-expanded', String(!minimized));
    if (!minimized) {
      const now = Date.now();
      const pages = [...store.pages];
      const current = pages.filter(([, page]) => !page.dirty && age(page.at, now) === 'Recent');
      coverage.textContent = store.persistent ? current.length + '/' + pages.length + ' pages recent · Scan details' : 'Unable to save locally';
      coverage.nextElementSibling.replaceChildren(
        text('p', 'Open each bag page and vault tab to refresh. Partial totals include cached items and exclude pages awaiting a transfer check.'),
        ...pages.map(([id, page]) => text('small', label(id) + ' · ' + (page.dirty ? 'Refresh' : age(page.at, now)) + ' · ' + stamp(page.at))));
      const names = store.find(input.value);
      const scroll = results.scrollTop;
      results.replaceChildren(...names.map(name => result(store, name, now)));
      if (!names.length) results.append(text('p', input.value.trim()
        ? 'No matches on scanned pages. Visit more pages to update the search.'
        : 'Search for an item and select ☆ to pin it here.'));
      results.scrollTop = scroll;
    }
    layout.setMinimized(minimized);
  }
  toggle.onclick = () => { minimized = !minimized; render(); };
  input.oninput = () => { results.scrollTop = 0; render(); };
  input.onkeydown = event => event.stopPropagation();
  coverage.parentElement.ontoggle = () => layout.fit();
  meveinStorage.subscribe(render);
  render();
})();
