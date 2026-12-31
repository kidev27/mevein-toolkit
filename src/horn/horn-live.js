// Runs in the page world. After you or a party member blows a Horn of Lure, an icon beside your buffs counts down
// until the monsters killed from the pull are back. A button on the game's map shows where a horn reaches the most
// monsters. Reads what the game already has; never blows the horn or sends anything.
(() => {
  const root = document.documentElement;
  const [buffs, win, title, land, change] =
    ['buffs', 'worldmap', 'worldmap-title', 'worldmap-canvas', 'worldmap-switch'].map(id => document.getElementById(id));
  if (!buffs || !win || !title || !land || !change || document.getElementById('mtk-horn-spots')) return;
  const client = () => (typeof unsafeWindow === 'undefined' ? window : unsafeWindow).m2;

  // The wiki's range (December 2026), until the server's own settings arrive at login.
  let range = 2400;
  let pull = null; // { map, at, backs: when each killed monster returns }
  let near = new Map();
  meveinOnSocket(data => {
    for (const tune of meveinSocketParts(data, 'tune')) {
      const live = tune.v?.['rule.lure.range'];
      if (live > 0) range = live;
    }
    for (const fx of meveinSocketParts(data, 'fx')) {
      const m2 = client();
      if (fx.kind !== 'lure' || !m2 || (fx.id !== m2.state.myId && !m2.state.party?.has(fx.id))) continue;
      pull = { map: m2.map.id, at: Date.now(), backs: [] };
    }
  });

  const icon = document.createElement('div');
  icon.id = 'mtk-horn';
  icon.className = 'buff';
  icon.setAttribute('role', 'img');
  icon.innerHTML = '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M2.5 23.5C3 10 9 3.5 19 3.5L22.5 12.5C15 11.5 8 14 4 24Z" fill="#e6d6ad" stroke="#4a3517"/><path d="M8.3 9.5 12 13M13 5.5 15 11.5" stroke="#f2bd40" stroke-width="2.2"/><ellipse cx="20.8" cy="8" rx="2.6" ry="4.9" transform="rotate(-21 20.8 8)" fill="#5a3d1c" stroke="#f2bd40"/></svg><span></span>';
  const text = icon.querySelector('span');

  function countdown(m2, now) {
    const { state, map } = m2;
    if (pull?.map !== map.id) pull = null;
    if (!pull) { near.clear(); return icon.remove(); }
    const here = state.pos;
    const seen = new Map();
    for (const [id, mob] of state.mobs) {
      const spot = mob.samples?.at(-1);
      // Summoned minions have an owner; horns don't call the others.
      if (spot && !mob.owner && !mob.type.boss && !mob.type.stone && !mob.type.vein) seen.set(id, { x: spot.x, y: spot.y, respawn: mob.type.respawn ?? 30 });
    }
    for (const [id, mob] of near) {
      // A monster this close can only disappear by dying. Farther off it may have left your view.
      if (state.mobs.has(id) || Math.hypot(mob.x - here.x, mob.y - here.y) > 1000) continue;
      // Once the first ones are back, later kills aren't from this pull.
      if (now < Math.min(...pull.backs)) pull.backs.push(now + mob.respawn * 1000);
    }
    if (now > (meveinHorn.ready(pull.backs) ?? pull.at) + 120000) { pull = null; return icon.remove(); }
    near = seen;
    const ready = meveinHorn.ready(pull.backs);
    const left = ready === null ? null : Math.max(0, Math.ceil((ready - now) / 1000));
    const shown = left === null ? '' : left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Ready';
    icon.classList.toggle('ready', left === 0);
    if (text.textContent !== shown || !icon.title) {
      text.textContent = shown;
      icon.title = left === null ? 'Horn of Lure: starts counting at the first kill' : left ? `Horn of Lure: monsters back in ${shown}` : 'Horn of Lure: monsters are back';
      icon.setAttribute('aria-label', icon.title);
    }
    if (buffs.lastChild !== icon) buffs.append(icon); // The game rebuilds this row when a buff changes.
  }

  const key = 'mevein-toolkit.horn-spots.v1';
  let spots = false;
  try { spots = localStorage.getItem(key) === '1'; } catch { /* Off. */ }
  const button = document.createElement('button');
  button.id = 'mtk-horn-spots';
  button.type = 'button';
  button.className = 'btn';
  button.textContent = 'Horn spots';
  button.title = 'Where a Horn of Lure reaches the most monsters';
  button.hidden = true;
  button.onmousedown = event => event.preventDefault(); // Keep the keyboard on the game.
  button.onclick = () => {
    spots = !spots;
    try { localStorage.setItem(key, spots ? '1' : '0'); } catch { /* Session only. */ }
    tick();
  };
  change.before(button);
  const overlay = document.createElement('canvas');
  overlay.id = 'mtk-horn-map';
  overlay.hidden = true;
  overlay.setAttribute('aria-hidden', 'true');
  const you = document.createElement('div');
  you.id = 'mtk-horn-you';
  you.title = 'You';
  you.hidden = true;
  land.after(overlay, you);

  // shortcut: finds the map by its English title, so other languages get no button; use the map's id if the game exposes it.
  function shownMap(m2) {
    const named = name => title.textContent.endsWith('· ' + name);
    const map = named(m2.map.town?.name ?? m2.map.name) ? m2.map : Object.values(m2.world).find(other => named(other.name));
    return !map || map.unmapped || map.blind || !map.zones.some(zone => zone.count > 1) ? null : map;
  }

  // The game has map pictures of the Catacomb's first hall and the Wraith Halls but won't open the first, or the
  // others without their map item. Let it, while this tool is on.
  let opened = null;
  function openHalls(world) {
    if (world && !opened) {
      opened = [[world.cat1, 'unmapped'], [world.grotto, 'blind'], [world.grotto2, 'blind']].filter(([map, lock]) => map?.[lock]);
      for (const [map, lock] of opened) map[lock] = false;
    } else if (!world && opened) {
      for (const [map, lock] of opened) map[lock] = true;
      opened = null;
    }
  }

  // How the game fits its map picture into the window.
  function fit({ rect }) {
    const width = land.clientWidth, height = land.clientHeight;
    const scale = Math.min(width / rect.w, height / rect.h);
    return { width, height, scale, left: (width - rect.w * scale) / 2, top: (height - rect.h * scale) / 2 };
  }

  let drawn = '';
  function draw(map) {
    const ratio = devicePixelRatio || 1;
    const { width, height, scale, left, top } = fit(map);
    // The server can change monster counts while you play.
    const state = [map.id, range, width, height, ratio, map.zones.map(zone => zone.count)].join();
    overlay.style.cssText = `left:${land.offsetLeft}px;top:${land.offsetTop}px;width:${width}px;height:${height}px`;
    if (state === drawn) return;
    drawn = state;
    const { columns, rows, counts, best, most } = meveinHorn.heat(map, range);
    const small = new OffscreenCanvas(columns, rows);
    const pixels = new ImageData(columns, rows);
    const { data } = pixels;
    counts.forEach((count, i) => {
      if (count < 0 || !most) return;
      const heat = (count / most) ** 1.6; // Dark to gold, so it reads the same on pale and dark maps.
      data.set([30 + 225 * heat, 24 + 190 * heat, 20 + 95 * heat, 140], i * 4);
    });
    small.getContext('2d').putImageData(pixels, 0, 0);
    overlay.width = width * ratio;
    overlay.height = height * ratio;
    const pen = overlay.getContext('2d');
    pen.scale(ratio, ratio);
    const { rect } = map;
    const step = Math.max(rect.w, rect.h) / 140 * scale;
    pen.beginPath();
    pen.rect(left, top, rect.w * scale, rect.h * scale);
    pen.clip();
    pen.drawImage(small, left, top, columns * step, rows * step);
    if (!best) return;
    const x = left + (best[0] - rect.x) * scale, y = top + (best[1] - rect.y) * scale;
    pen.setLineDash([5, 5]);
    pen.strokeStyle = '#ffffffb0';
    pen.beginPath();
    pen.arc(x, y, range * scale, 0, 7);
    pen.stroke();
    pen.setLineDash([]);
    pen.beginPath();
    pen.arc(x, y, 9, 0, 7);
    pen.fillStyle = '#fff';
    pen.fill();
    pen.strokeStyle = '#0c1614';
    pen.lineWidth = 2;
    pen.stroke();
    pen.font = '700 12px sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = '#0c1614';
    pen.fillText('★', x, y + 0.5);
  }

  function tick() {
    const m2 = client();
    const on = root.hasAttribute('data-mtk-horn') && m2?.state && m2.map;
    if (on) countdown(m2, Date.now());
    else { pull = null; icon.remove(); }
    openHalls(on ? m2.world : null);
    const map = on && win.style.display !== 'none' ? shownMap(m2) : null;
    button.hidden = !map;
    button.setAttribute('aria-pressed', String(spots));
    overlay.hidden = !map || !spots;
    if (!overlay.hidden) draw(map);
    you.hidden = overlay.hidden || map !== m2.map;
    if (you.hidden) return;
    const { scale, left, top } = fit(map);
    you.style.left = `${land.offsetLeft + left + (m2.state.pos.x - map.rect.x) * scale}px`;
    you.style.top = `${land.offsetTop + top + (m2.state.pos.y - map.rect.y) * scale}px`;
  }
  setInterval(tick, 250);
})();
