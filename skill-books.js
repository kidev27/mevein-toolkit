// The Skill Books panel: what's in your bag for the Librarian in the Celestial Sanctum, and what it trades for.
// Counts and prices come from skill-books-live.js through <html> attributes.
(() => {
  const root = document.documentElement;
  const hud = document.getElementById('hud');
  if (!hud || document.getElementById('mevein-books')) return;
  const panel = document.createElement('aside');
  panel.id = 'mevein-books';
  panel.className = 'mgt-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Skill Books');
  panel.innerHTML = `
    <header tabindex="0" aria-label="Move Skill Books with arrow keys" title="Drag to move">
      <strong>Skill Books</strong>
      <button type="button" data-role="toggle" aria-controls="msb-details">Minimize</button>
    </header>
    <div id="msb-details">
      <h4>In your bag</h4>
      <div class="msb-have">
        <div><b data-have="0">0</b><span>Books</span></div>
        <div><b data-have="1">0</b><span>Shards</span></div>
        <div class="msb-mastery"><b data-have="2">0</b><span>Mastery</span></div>
      </div>
      <h4>Librarian trades</h4>
      <div class="msb-trades"></div>
      <small>Both book trades use the same books.</small>
    </div>
    <div class="msb-compact" hidden></div>
    <button class="mgt-resize" type="button" aria-label="Resize Skill Books with arrow keys" title="Drag to resize"></button>`;
  const details = panel.querySelector('#msb-details');
  const compact = panel.querySelector('.msb-compact');
  const toggle = panel.querySelector('header button');
  // Each trade: what you give (index into the counts), its price's index, what you get.
  const trades = [
    { give: 0, price: 0, unit: 'Books', get: 'Soul Shard' },
    { give: 0, price: 1, unit: 'Books', get: 'Soul of Mastery' },
    { give: 1, price: 2, unit: 'Shards', get: 'Soul of Mastery' }
  ];
  for (const trade of trades) {
    const row = document.createElement('div');
    row.className = 'msb-trade';
    row.innerHTML = '<div class="msb-top"><span><em></em> → </span><b></b></div><div class="msb-bar"><i></i></div><div class="msb-next"></div>';
    row.querySelector('span').append(trade.get);
    trade.row = row;
    panel.querySelector('.msb-trades').append(row);
  }
  document.body.append(panel);
  const layout = createMeveinTrackerLayout(panel, { key: 'mevein-toolkit.books-layout.v1', width: 290, align: 'left', top: 380 });  // Under Boss Timers.
  let minimized = meveinToolkit.startMinimized('books');
  const enabled = meveinToolkit.register({
    panel, layout,
    setCollapsed(value) { minimized = value; setMinimized(); },
    id: 'books', name: 'Skill Books',
    description: 'Skill Books, Soul Shards and Souls of Mastery in your bag, and what they trade for at the Librarian.',
    onChange: () => render()
  });
  const set = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  const numbers = name => (root.getAttribute(name) ?? '').split(',').map(Number);

  function render() {
    const counts = numbers('data-mtk-books');
    const prices = numbers('data-mtk-book-prices');
    const ready = counts.length === 3 && counts.every(Number.isFinite) && prices.length === 3 && prices.every(n => n >= 1);
    panel.hidden = !enabled() || !ready;
    if (panel.hidden) return;
    for (const node of panel.querySelectorAll('[data-have]')) set(node, counts[node.dataset.have].toLocaleString());
    for (const trade of trades) {
      const have = counts[trade.give], price = prices[trade.price];
      const done = Math.floor(have / price), toward = have % price;
      set(trade.row.querySelector('em'), `${price} ${trade.unit}`);
      const count = trade.row.querySelector('b');
      set(count, `${done} ready`);
      count.classList.toggle('msb-none', !done);
      trade.row.querySelector('i').style.width = `${toward / price * 100}%`;
      set(trade.row.querySelector('.msb-next'), `${toward} / ${price} ${trade.unit.toLowerCase()} for the next one`);
    }
    compact.innerHTML = '';
    for (const [i, label] of [[0, 'books'], [1, 'shards'], [2, 'mastery']]) {
      if (i) compact.append(Object.assign(document.createElement('i'), { className: 'msb-dot' }));
      const b = document.createElement('b');
      b.textContent = counts[i].toLocaleString();
      if (i === 2) b.className = 'msb-mastery';
      compact.append(b, ` ${label}`);
    }
  }
  function setMinimized() {
    details.hidden = minimized;
    compact.hidden = !minimized;
    meveinToolkit.setToggle(toggle, minimized);
    layout.setMinimized(minimized);
  }
  toggle.onclick = () => { minimized = !minimized; setMinimized(); };
  new MutationObserver(render).observe(root, { attributes: true, attributeFilter: ['data-mtk-books', 'data-mtk-book-prices'] });
  setMinimized();
  render();
})();
