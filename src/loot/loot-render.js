// Run in the page world for Chrome, or use Tampermonkey's unsafeWindow to read m2.
// No script injection, network calls, pickup events or changes to the game state.
(() => {
  const root = document.documentElement;
  const game = document.getElementById('game');
  if (!game || document.getElementById('mtl-layer')) return;
  const layer = document.createElement('div');
  layer.id = 'mtl-layer';
  layer.setAttribute('aria-hidden', 'true');
  game.after(layer);
  const markers = [];
  const measure = document.createElement('canvas').getContext('2d');
  const widths = new Map();
  let config, frame, last = -Infinity;
  function clear(count = 0) {
    while (markers.length > count) markers.pop().remove();
  }
  function marker(index) {
    if (markers[index]) return markers[index];
    const node = document.createElement('div');
    node.append(document.createElement('i'), document.createElement('span'));
    layer.append(node);
    markers.push(node);
    return node;
  }

  // Prefer a label above the item. Stack nearby labels and keep a ring when
  // there is no readable space. Bound collision work even in crowded fights.
  function place(label, text, x, y, occupied) {
    if (!widths.has(text)) widths.set(text, Math.min(210, Math.ceil(measure.measureText(text).width) + 16));
    const width = Math.min(innerWidth, widths.get(text));
    const height = Math.ceil(config.size * 1.25) + 8;
    const left = Math.max(0, Math.min(innerWidth - width, x - Math.round(width / 2)));
    for (const offset of [0, 1, -1, 2, -2, 3]) {
      const top = offset >= 0 ? y - 20 - height * (offset + 1) : y + 20 - height * (offset + 1);
      if (top < 0 || top + height > innerHeight) continue;
      if (occupied.some(r => left < r.right && left + width > r.left && Math.abs(top - r.top) < height)) continue;
      occupied.push({ left, right: left + width, top });
      if (label.textContent !== text) label.textContent = text;
      label.style.left = left - x + 'px';
      label.style.top = top - y + 'px';
      label.hidden = false;
      return;
    }
    label.hidden = true;
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now - last < 1000 / 60 - 1) return;
    last = now;
    const client = (typeof unsafeWindow === 'undefined' ? window : unsafeWindow).m2;
    const drops = client?.state?.loot;
    const cam = client?.cam, zoom = client?.zoom;
    const ready = Array.isArray(drops) && Number.isFinite(cam?.x) && Number.isFinite(cam?.y)
      && Number.isFinite(zoom) && zoom > 0;
    layer.toggleAttribute('data-unavailable', !ready);
    if (!ready || !drops.length || !root.hasAttribute('data-mtk-playing')) return clear();
    const occupied = [];
    let count = 0;
    for (const drop of drops) {
      const item = drop?.item;
      if (!item || drop.locked > 0 || !Object.hasOwn(config.rules, item.id)) continue;
      const rule = config.rules[item.id];
      const color = rule[drop.boss ? 2 : 1];
      if (!color || (Number.isFinite(item.q) && item.q < config.quality)) continue;
      const x = Math.round(innerWidth / 2 + (drop.x - cam.x) * zoom);
      const y = Math.round(innerHeight / 2 + (drop.y - cam.y) * zoom);
      if (!(x >= 0 && x < innerWidth && y >= 0 && y < innerHeight)) continue;
      const node = marker(count++);
      node.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      node.style.setProperty('--loot', color);
      place(node.lastElementChild, rule[0], x, y, occupied);
      if (count === 64) break;
    }
    clear(count);
  }

  function configure() {
    cancelAnimationFrame(frame);
    clear();
    widths.clear();
    layer.removeAttribute('data-unavailable');
    try { config = JSON.parse(root.getAttribute('data-mtl-rules')); } catch { return; }
    if (!config?.rules || !measure) return;
    measure.font = '650 ' + config.size + 'px system-ui, sans-serif';
    layer.style.setProperty('--loot-size', config.size + 'px');
    last = -Infinity;
    frame = requestAnimationFrame(draw);
  }
  new MutationObserver(configure).observe(root, { attributes: true, attributeFilter: ['data-mtl-rules'] });
  configure();
})();
