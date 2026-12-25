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

  // Settings → Layout: the combat bar above the skill bar. On unless you turn it off; you can move it.
  const fightKey = 'mevein-toolkit.fight-bar.v1';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(fightKey)) ?? {}; } catch { /* Defaults. */ }
  let fightOn = saved.on !== false;
  let dx = Number(saved.dx) || 0, dy = Number(saved.dy) || 0;
  const store = () => { try { localStorage.setItem(fightKey, JSON.stringify({ on: fightOn, dx, dy })); } catch { /* Session only. */ } };
  const place = () => root.setAttribute('data-mtk-fight-bar-pos', `${Math.round(dx)},${Math.round(dy)}`);
  const apply = () => { root.toggleAttribute('data-mtk-fight-bar-off', !fightOn); place(); };
  apply();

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
  box.onchange = () => {
    fightOn = box.checked;
    apply();
    store();
  };
  meveinProfiles.register('fight', () => ({ on: fightOn, dx, dy }), next => {
    fightOn = box.checked = next.on ?? true;
    dx = next.dx ?? 0;
    dy = next.dy ?? 0;
    apply();
    store();
  });
  const moveRow = document.createElement('div');
  moveRow.className = 'mtk-setting';
  moveRow.textContent = 'Position';
  const buttons = document.createElement('span');
  buttons.style.cssText = 'display:flex;gap:6px';
  const move = document.createElement('button');
  move.type = 'button';
  move.textContent = 'Move';
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.textContent = 'Reset';
  buttons.append(move, reset);
  moveRow.append(buttons);
  const note = document.createElement('small');
  note.textContent = "A thin bar above your skills while you're in a fight and can't mount. When it's gone, you can. Click Move, drag the bar, then click Done.";

  const editing = on => {
    root.toggleAttribute('data-mtk-fight-bar-edit', on);
    move.textContent = on ? 'Done' : 'Move';
  };
  move.onclick = () => editing(!root.hasAttribute('data-mtk-fight-bar-edit'));
  reset.onclick = () => { dx = dy = 0; place(); store(); };
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && root.hasAttribute('data-mtk-fight-bar-edit')) editing(false);
  }, true);
  // Drag: the bar is drawn by the page script; it takes the pointer only while you're moving it.
  document.addEventListener('pointerdown', event => {
    const bar = event.target instanceof Element && event.target.closest('#mtk-fight');
    if (!bar || !root.hasAttribute('data-mtk-fight-bar-edit') || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const start = { x: event.clientX, y: event.clientY, dx, dy };
    const drag = e => { dx = start.dx + e.clientX - start.x; dy = start.dy + e.clientY - start.y; place(); };
    const drop = () => {
      removeEventListener('pointermove', drag, true);
      removeEventListener('pointerup', drop, true);
      removeEventListener('pointercancel', drop, true);
      store();
    };
    addEventListener('pointermove', drag, true);
    addEventListener('pointerup', drop, true);
    addEventListener('pointercancel', drop, true);
  }, true);
  panel?.querySelector('[data-section="layout"]')?.append(heading, row, moveRow, note);
})();
