// The Enemy Cast Bars switch. The page-world part (cast-bars-live.js) draws the bars while it's on.
(() => {
  const root = document.documentElement;
  if (!document.getElementById('game')) return;
  const isOn = meveinToolkit.register({
    id: 'cast-bars', name: 'Enemy Cast Bars', always: true,
    description: 'Under enemy players: the skill they\'re casting with the time left, and their skills on cooldown.',
    onChange: on => root.toggleAttribute('data-mtk-cast-bars', on)
  });
  root.toggleAttribute('data-mtk-cast-bars', isOn());

  // Settings → Layout: the combat bar above the skill bar, on unless you turn it off.
  const fightKey = 'mevein-toolkit.fight-bar.v1';
  let fightOn = true;
  try { fightOn = JSON.parse(localStorage.getItem(fightKey))?.on !== false; } catch { /* Default on. */ }
  root.toggleAttribute('data-mtk-fight-bar-off', !fightOn);
  const panel = document.getElementById('mevein-toolkit');
  const heading = document.createElement('h3');
  heading.textContent = 'Combat bar';
  const row = document.createElement('label');
  row.className = 'mtk-setting';
  row.textContent = 'Show the combat bar';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.setAttribute('role', 'switch');
  box.checked = fightOn;
  row.append(box);
  const note = document.createElement('small');
  note.textContent = "A thin bar above your skills while you're in a fight and can't mount. When it's gone, you can.";
  box.onchange = () => {
    root.toggleAttribute('data-mtk-fight-bar-off', !box.checked);
    try { localStorage.setItem(fightKey, JSON.stringify({ on: box.checked })); } catch { /* Session only. */ }
  };
  panel?.querySelector('[data-section="layout"]')?.append(heading, row, note);
})();
