(() => {
  const chat = document.getElementById('chat');
  const lines = document.getElementById('chat-lines');
  const editor = document.getElementById('layedit');
  const section = document.querySelector('#mevein-toolkit [data-section="chat"]');
  if (!section || !chat || !lines) {
    if (section) section.textContent = 'Game chat is unavailable.';
    return;
  }

  const model = meveinChatModel;
  const key = 'mevein-toolkit.chat.v1';
  let raw;
  try { raw = localStorage.getItem(key); } catch { /* Session only. */ }
  let prefs = model.settings(raw);
  let active = false;
  let gesture = null;
  const root = document.documentElement;
  const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const times = new WeakMap();
  const labels = { size: 'Font size', gap: 'Message spacing', opacity: 'Background opacity' };
  section.innerHTML = `
    <label class="mtk-setting"><b>Customize chat</b><input type="checkbox" role="switch" name="enabled"></label>
    <small>Drag the four-way arrow or blank tab bar to move. Resize from any edge or corner. Unlock panel positions in Layout first if locked.</small>
    <fieldset>
      <legend>Appearance</legend>
      <label class="mtk-setting">Always show chat<input type="checkbox" role="switch" name="alwaysShow"></label>
      <label class="mtk-setting">Background<input type="color" name="background"></label>
      <div class="mtc-ranges"></div>
      <label class="mtk-setting">Local timestamps<input type="checkbox" role="switch" name="timestamps"></label>
      <h3>Highlights</h3>
      <div class="mtc-mention">
        <label class="mtk-setting">My character name<input type="checkbox" name="mentions" role="switch"></label>
        <input type="color" name="mentionColor" aria-label="Mention color">
      </div>
      <div class="mtc-keywords"></div>
      <button type="button" class="mtc-add">+ Add keyword</button>
      <small>Names match whole words. Keywords match anywhere, ignoring case.</small>
      <h3>Channel colors</h3>
      <div class="mtc-colors"></div>
      <small>Choose a color or press × to restore the original.</small>
    </fieldset>
    <div class="mtc-actions"><button type="button">Reset layout</button><button type="button">Reset all chat</button></div>`;
  for (const [id, title] of Object.entries(labels)) {
    const row = document.createElement('label');
    row.innerHTML = `<span>${title}</span><output></output><input type="range" name="${id}" aria-label="${title}"
      min="${id === 'size' ? 10 : 0}" max="${id === 'size' ? 24 : id === 'gap' ? 10 : 100}">`;
    section.querySelector('.mtc-ranges').append(row);
  }
  for (const [id, name] of Object.entries(model.channels)) {
    const row = document.createElement('div');
    row.innerHTML = `<label>${name}<input type="color" name="${id}" aria-label="${name} color"></label>
      <button type="button" title="Restore ${name} color" aria-label="Restore ${name} color">×</button>`;
    row.querySelector('button').onclick = () => { delete prefs.colors[id]; change(); };
    section.querySelector('.mtc-colors').append(row);
  }

  const highlights = createChatHighlights(lines, section, persist);
  function controls() {
    highlights.editor(prefs);
    section.querySelector('fieldset').disabled = !prefs.enabled;
    for (const input of section.querySelectorAll('input[name]')) {
      const id = input.name;
      if (input.type === 'checkbox') input.checked = prefs[id];
      else if (Object.hasOwn(model.channels, id)) {
        input.value = prefs.colors[id] ?? '#e2c88a';
        input.closest('div').querySelector('button').disabled = !prefs.colors[id];
      } else {
        input.value = prefs[id];
        if (input.type === 'range') input.parentElement.querySelector('output').textContent =
          prefs[id] + (id === 'opacity' ? '%' : 'px');
      }
    }
  }

  function persist() {
    try { localStorage.setItem(key, JSON.stringify(prefs)); }
    catch { section.querySelector('small').textContent = 'Chat preferences apply to this session only.'; }
  }

  function decorate(line, incoming) {
    if (!line.matches?.('.line')) return;
    if (incoming && !times.has(line)) times.set(line, clock.format(Date.now()));
    const id = model.channel(line.dataset.ch, !!line.querySelector('.from'));
    const color = active && prefs.colors[id];
    if (color) line.style.setProperty('--mtc-color', color);
    else line.style.removeProperty('--mtc-color');
    line.toggleAttribute('data-mtc-color', !!color);
    if (active && prefs.timestamps && times.has(line)) line.dataset.mtcTime = times.get(line);
    else delete line.dataset.mtcTime;
  }

  const atBottom = () => lines.scrollHeight - lines.scrollTop - lines.clientHeight <= 2;
  const latest = document.createElement('button');
  latest.type = 'button';
  latest.className = 'mtc-latest';
  latest.textContent = '↓ Latest';
  latest.title = 'Jump to latest message';
  latest.hidden = true;
  latest.onclick = event => {
    event.stopPropagation();
    lines.scrollTop = lines.scrollHeight;
    updateScroll();
  };
  function updateScroll() {
    latest.hidden = !active || atBottom();
    chat.toggleAttribute('data-mtc-reading', !latest.hidden);
  }
  const observer = new MutationObserver(records => {
    // A timestamp can wrap the newest line after the game has scrolled to it.
    const following = atBottom();
    for (const record of records) {
      for (const node of record.removedNodes) highlights.unmark(node);
      for (const node of record.addedNodes) {
        decorate(node, true);
        highlights.mark(node);
      }
    }
    if (following) lines.scrollTop = lines.scrollHeight;
    updateScroll();
  });

  const handles = document.createElement('div');
  handles.className = 'mtc-handles';
  handles.innerHTML = `
    <button aria-label="Move chat" title="Move chat · Drag or use arrow keys"><svg viewBox="0 0 20 20"><path d="M2 10h16M10 2v16M5 7l-3 3 3 3m10-6 3 3-3 3M7 5l3-3 3 3M7 15l3 3 3-3"/></svg></button>
    <button aria-label="Resize chat" title="Resize chat · Drag up and right to enlarge"><svg viewBox="0 0 20 20"><path d="M3 17 17 3M3 10v7h7M10 3h7v7"/></svg></button>`;

  handles.lastElementChild.dataset.edge = 'ne';
  const edges = document.createElement('div');
  edges.className = 'mtc-edges';
  for (const edge of ['n', 's', 'e', 'w', 'nw', 'ne', 'se', 'sw']) {
    const grip = document.createElement('div');
    grip.dataset.edge = edge;
    grip.style.cursor = edge + '-resize';
    edges.append(grip);
  }

  function measure() {
    const box = chat.getBoundingClientRect();
    const scale = box.width / chat.offsetWidth || 1;
    return { left: box.left / scale, bottom: (innerHeight - box.bottom) / scale, width: box.width / scale,
      height: lines.offsetHeight, extra: chat.offsetHeight - lines.offsetHeight, scale };
  }

  function position() {
    if (!active || !chat.offsetWidth) return;
    const current = measure();
    const rect = model.fit({ ...prefs, left: prefs.left ?? current.left, bottom: prefs.bottom ?? current.bottom },
      innerWidth / current.scale, innerHeight / current.scale, current.extra);
    for (const prop of ['left', 'bottom', 'width', 'height']) {
      chat.style.setProperty('--mtc-' + prop, rect[prop] + 'px');
    }
  }

  function apply() {
    const next = prefs.enabled && root.hasAttribute('data-mtk-playing') &&
      !document.body.matches('.touch, .phone') && !editor?.getClientRects().length;
    const following = atBottom();
    if (!next && !active) return;
    chat.toggleAttribute('data-mtc-always', next && prefs.alwaysShow);
    if (gesture && (!next || root.hasAttribute('data-mtk-locked'))) finish();
    if (next !== active) {
      active = next;
      gesture = null;
      if (active) {
        chat.append(handles, edges, latest);
        lines.addEventListener('scroll', updateScroll);
        observer.observe(lines, { childList: true });
      } else {
        if (handles.contains(document.activeElement)) document.activeElement.blur();
        handles.remove();
        edges.remove();
        latest.remove();
        lines.removeEventListener('scroll', updateScroll);
        meveinGrid.end();
        observer.disconnect();
      }
    }
    if (active) {
      // Read the game's own anchor before the first override.
      if (!chat.hasAttribute('data-mtc')) position();
      chat.setAttribute('data-mtc', '');
      chat.style.setProperty('--mtc-size', prefs.size + 'px');
      chat.style.setProperty('--mtc-gap', prefs.gap + 'px');
      const alpha = Math.round(prefs.opacity * 255 / 100).toString(16).padStart(2, '0');
      chat.style.setProperty('--mtc-bg', prefs.background + alpha);
      position();
    } else {
      chat.removeAttribute('data-mtc');
      for (const prop of ['size', 'gap', 'bg', 'left', 'bottom', 'width', 'height']) chat.style.removeProperty('--mtc-' + prop);
    }
    for (const tab of chat.querySelectorAll('#chat-tabs [data-tab]')) {
      const color = active && prefs.colors[tab.dataset.tab];
      if (color) tab.style.setProperty('--mtc-tab', color);
      else tab.style.removeProperty('--mtc-tab');
    }
    for (const line of lines.children) decorate(line, false);
    highlights.configure(prefs, active);
    if (following) lines.scrollTop = lines.scrollHeight;
    updateScroll();
  }

  function change() { controls(); apply(); persist(); }
  section.oninput = ({ target }) => {
    const id = target.name;
    if (Object.hasOwn(model.channels, id)) prefs.colors[id] = target.value;
    else prefs[id] = target.type === 'checkbox' ? target.checked : target.type === 'range' ? target.valueAsNumber : target.value;
    change();
  };
  section.querySelector('.mtc-actions button').onclick = () => {
    const { left, bottom, width, height } = model.settings();
    Object.assign(prefs, { left, bottom, width, height });
    chat.removeAttribute('data-mtc');
    change();
  };
  section.querySelector('.mtc-actions button:last-child').onclick = () => { prefs = model.settings(); change(); };

  function adjust(start, edge, dx, dy) {
    const { scale, extra } = start;
    const w = innerWidth / scale, h = innerHeight / scale;
    if (gesture) {
      const x = start.left + (edge.includes('e') ? start.width : 0);
      const y = h - start.bottom - (edge.includes('s') ? 0 : start.height + extra);
      dx = meveinGrid.snap(x + dx, scale) - x;
      dy = meveinGrid.snap(y + dy, scale) - y;
    }
    const next = edge
      ? model.resize(start, edge, dx, dy, w, h)
      : model.fit({ ...start, left: start.left + dx, bottom: start.bottom - dy }, w, h, extra);
    Object.assign(prefs, next);
    const following = atBottom();
    position();
    if (following) lines.scrollTop = lines.scrollHeight;
  }

  function finish(event) {
    if (!gesture || (event?.pointerId != null && event.pointerId !== gesture.id)) return;
    gesture = null;
    chat.removeAttribute('data-mtc-dragging');
    meveinGrid.end();
    persist();
  }

  // Capture on the panel so leaving a small grip or crossing another HUD element
  // during a fast drag does not interrupt it. Leave tabs and links to the game.
  chat.addEventListener('pointerdown', event => {
    if (!active || gesture || event.button !== 0 || root.hasAttribute('data-mtk-locked')) return;
    const grip = event.target.closest('.mtc-handles button, .mtc-edges [data-edge], #chat-tabs');
    if (!grip || event.target.closest('.tab')) return;
    event.preventDefault();
    event.stopPropagation();
    chat.setPointerCapture(event.pointerId);
    gesture = { start: measure(), edge: grip.dataset.edge || '', x: event.clientX, y: event.clientY, id: event.pointerId };
    chat.setAttribute('data-mtc-dragging', '');
    meveinGrid.begin();
  }, true);
  chat.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    const { start, edge, x, y } = gesture;
    adjust(start, edge, (event.clientX - x) / start.scale, (event.clientY - y) / start.scale);
  }, true);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) chat.addEventListener(type, finish);
  window.addEventListener('blur', finish);

  for (const button of handles.children) {
    button.type = 'button';
    button.onclick = event => event.stopPropagation();
    button.onkeydown = event => {
      const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!delta) return;
      event.preventDefault();
      event.stopPropagation();
      const step = event.shiftKey ? 25 : 5;
      adjust(measure(), button.dataset.edge || '', delta[0] * step, delta[1] * step);
      persist();
    };
  }

  const lifecycle = new MutationObserver(apply);
  lifecycle.observe(root, { attributes: true, attributeFilter: ['data-mtk-playing', 'data-mtk-locked'] });
  lifecycle.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  if (editor) lifecycle.observe(editor, { attributes: true, attributeFilter: ['style', 'hidden', 'class'] });
  new ResizeObserver(() => { position(); updateScroll(); }).observe(chat);
  window.addEventListener('resize', position);
  controls();
  apply();
})();
