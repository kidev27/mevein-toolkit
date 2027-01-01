// All overlays follow the same game session, including on a return to character select.
const meveinToolkit = (() => {
  const storageKey = 'mevein-toolkit.settings.v1';
  const tools = new Map();
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey)) ?? {}; } catch { /* Use defaults. */ }
  // Whisper Tabs is gone; delete the private messages it saved.
  try { localStorage.removeItem('mevein-toolkit.whispers.v1'); } catch { /* No storage. */ }
  const enabled = { ...saved.enabled };
  const minimized = { ...saved.minimized };
  let snap = saved.snap === true;
  let locked = saved.locked === true;
  let opacity = Number.isInteger(saved.opacity) ? Math.max(50, Math.min(100, saved.opacity)) : 98;
  const startMinimized = id => minimized[id] ?? (saved.startMinimized === true);
  const root = document.documentElement;
  const hud = document.getElementById('hud');
  const login = document.getElementById('login');
  const player = document.getElementById('name');
  let playing = false;
  let previousFocus;

  const paths = {
    pins: 'M14 3l7 7-2 2-1-1-5 5v3L5 11h3l5-5-1-1zM9 15l-6 6',
    gold: 'M4 8a8 4 0 1 0 16 0a8 4 0 1 0-16 0M4 8v8a8 4 0 0 0 16 0V8M4 12a8 4 0 0 0 16 0',
    timers: 'M9 2h6M12 2v3m7 0 2 2m-1 7a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8 0 4-4',
    upgrade: 'M3 10l4-6h10l4 6-9 11ZM3 10h18M12 21 8 10l4-6 4 6-4 11',
    'tooltip-image': 'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    'chat-copy': 'M4 4h16v11H9l-5 4zM8 8h8M8 11h5',
    'gear-export': 'M9 4h6v4H9zM9 6H5v15h14V6h-4M9 12h6m-6 4h4',
    'multi-copy': 'M4 8h12v12H4zM8 8V4h12v12h-4M7 14l2 2 4-4',
    books: 'M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z',
    idle: 'M12 3a6 6 0 0 0-6 6v5l-2 3h16l-2-3V9a6 6 0 0 0-6-6M10 20a2 2 0 0 0 4 0',
    stay: 'M12 3v8M6.5 6.5a7.5 7.5 0 1 0 11 0',
    horn: 'M3 21C4 10 9 4 18 4l3 7C14 11 8 14 3 21M18 4a3 4 0 0 1 3 7',
    'cast-bars': 'M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8M3 16h18v4H3zM3 18h11',
    'wide-zoom': 'M10 4a6 6 0 1 1 0 12 6 6 0 0 1 0-12M14.5 14.5 20 20M7 10h6',
    settings: 'M4 6h5m4 0h7M4 12h10m4 0h2M4 18h3m4 0h9M9 4h4v4H9zM14 10h4v4h-4zM7 16h4v4H7z',
    close: 'M6 6l12 12M6 18 18 6',
    collapse: 'M5 12h14', expand: 'M5 12h14M12 5v14'
  };
  function icon(id) {
    return `<svg aria-hidden="true" class="mtk-icon" viewBox="0 0 24 24"><path d="${paths[id]}"/></svg>`;
  }

  const panel = document.createElement('aside');
  panel.id = 'mevein-toolkit';
  panel.className = 'mgt-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Mevein Toolkit settings');
  panel.innerHTML = `
    <header tabindex="0" aria-label="Move Toolkit settings with arrow keys" title="Drag to move">
      ${icon('settings')}<strong>Mevein Toolkit</strong>
      <button type="button" data-role="close" aria-label="Close settings" title="Close settings">${icon('close')}</button>
    </header>
    <nav aria-label="Toolkit settings">
      <button data-view="tools">Tools</button><button data-view="layout">Layout</button><button data-view="chat">Chat</button><button data-view="alerts">Alerts</button><button data-view="loot">Loot</button><button data-view="updates">Updates</button>
    </nav>
    <div class="mtk-content">
      <section data-section="profiles" hidden></section>
      <section data-section="tools"><div class="mtk-tools"></div></section>
      <section data-section="layout" hidden>
        <h3>On game launch</h3>
        <div class="mtk-launch"></div>
        <h3>Panel appearance</h3>
        <label class="mtk-setting">Background opacity <output></output></label>
        <input type="range" min="50" max="100" aria-label="Background opacity">
        <label class="mtk-setting">Lock panel positions<input type="checkbox" role="switch"></label>
        <label class="mtk-setting">Snap to grid<input type="checkbox" name="snap" role="switch"></label>
        <small>Align panels and chat while dragging. Use arrow keys for finer adjustments.</small>
        <button type="button" class="mtk-reset">Reset panel positions &amp; sizes</button>
      </section>
      <section data-section="chat" hidden></section>
      <section data-section="updates" hidden></section>
      <section data-section="loot" hidden></section>
      <section data-section="alerts" hidden>
        <h3>Boss Timers</h3>
        <label class="mtk-setting">Countdown alerts<input type="checkbox" role="switch" value="alerts"></label>
        <label class="mtk-setting">Remind me<select aria-label="Remind me">
          <option value="0">When it ends</option><option value="10" selected>10 seconds before</option>
          <option value="30">30 seconds before</option><option value="60">1 minute before</option>
          <option value="120">2 minutes before</option><option value="300">5 minutes before</option></select></label>
        <label class="mtk-setting">Play a chime<input type="checkbox" role="switch" value="sound"></label>
        <small>Sound requires alerts and a click in the game.</small>
      </section>
    </div>
    <footer><span>Settings saved automatically</span><button type="button" data-view="profiles">Profiles</button></footer>
    <button class="mgt-resize" type="button" aria-label="Resize Toolkit settings with arrow keys" title="Drag to resize"></button>`;
  document.body.append(panel);
  const layout = createMeveinTrackerLayout(panel, { key: 'mevein-toolkit.settings-layout.v2', width: 366, align: 'settings' });
  // Refit after a preview, status or other dynamic section changes the panel height.
  new ResizeObserver(() => { if (!panel.hidden) layout.fit(); }).observe(panel);
  const tabs = [...panel.querySelectorAll('button[data-view]')];
  const lock = panel.querySelector('[data-section="layout"] input[type="checkbox"]');
  const range = panel.querySelector('input[type="range"]');
  const grid = panel.querySelector('[name="snap"]');
  grid.checked = snap;
  lock.checked = locked;
  range.value = String(opacity);
  function apply() {
    root.toggleAttribute('data-mtk-locked', locked);
    root.toggleAttribute('data-mtk-snap', snap);
    root.style.setProperty('--mtk-opacity', String(opacity / 100));
    panel.querySelector('output').textContent = opacity + '%';
  }
  apply();
  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ enabled, minimized, locked, opacity, snap }));
    } catch {
      panel.querySelector('footer span').textContent = 'Session only';
    }
  }
  range.oninput = () => { opacity = Number(range.value); apply(); save(); };
  grid.onchange = () => { snap = grid.checked; apply(); save(); };
  lock.onchange = () => { locked = lock.checked; apply(); save(); };
  panel.querySelector('.mtk-reset').onclick = () => {
    for (const tool of tools.values()) tool.layout?.reset();
    layout.reset();
  };

  function view(name) {
    panel.querySelector('footer span').hidden = name === 'profiles';
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.view === name));
    panel.querySelector('.mtk-content').scrollTop = 0;
    for (const page of panel.querySelectorAll('section')) page.hidden = page.dataset.section !== name;
    layout.fit();
  }
  for (const tab of tabs) tab.onclick = () => view(tab.dataset.view);
  function toggle(open = panel.hidden, page) {
    if (open && !playing) return;
    if (open && panel.hidden) previousFocus = document.activeElement;
    panel.hidden = !open;
    if (open) {
      view(page ?? tabs.find(tab => tab.getAttribute('aria-pressed') === 'true')?.dataset.view ?? 'tools');
      panel.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    } else if (playing) previousFocus?.focus({ preventScroll: true });
  }
  panel.querySelector('[data-role="close"]').onclick = () => toggle(false);
  document.addEventListener('keydown', event => {
    if (!playing || event.ctrlKey || event.altKey || event.metaKey || event.repeat) return;
    if (event.key !== ']' && !(event.key === 'Escape' && !panel.hidden)) return;
    if (!panel.contains(event.target) && (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))) return;
    event.preventDefault();
    event.stopPropagation();
    toggle();
  }, true);

  // Right-click a tool's panel: minimize or expand it, hide it, or open settings.
  const panelMenu = document.createElement('div');
  panelMenu.id = 'mtk-panel-menu';
  panelMenu.setAttribute('role', 'menu');
  panelMenu.hidden = true;
  document.body.append(panelMenu);
  function openPanelMenu(event, entries) {
    panelMenu.replaceChildren(...entries.filter(Boolean).map(([label, run, hint]) => {
      const entry = document.createElement('div');
      entry.className = 'opt';
      entry.setAttribute('role', 'menuitem');
      entry.textContent = label;
      if (hint) entry.title = hint;
      entry.onclick = () => { panelMenu.hidden = true; run(); };
      return entry;
    }));
    panelMenu.hidden = false;
    panelMenu.style.left = Math.max(4, Math.min(event.clientX, innerWidth - panelMenu.offsetWidth - 4)) + 'px';
    panelMenu.style.top = Math.max(4, Math.min(event.clientY, innerHeight - panelMenu.offsetHeight - 4)) + 'px';
  }
  document.addEventListener('pointerdown', event => { if (!panelMenu.contains(event.target)) panelMenu.hidden = true; }, true);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') panelMenu.hidden = true; }, true);
  window.addEventListener('blur', () => { panelMenu.hidden = true; });

  function isOn(id) { return playing && (tools.get(id)?.always || enabled[id] !== false); }
  // always: a built-in feature with no switch in Settings → Tools; it's on whenever you're in the game.
  function register({ id, name, description, onChange, panel: overlay, layout: geometry, setCollapsed, always, off }) {
    if (off) enabled[id] ??= false; // Tools are on unless they ask to start off.
    if (always) {
      tools.set(id, { onChange, always: true });
      return () => isOn(id);
    }
    const row = document.createElement('label');
    row.className = 'mtk-tool';
    row.innerHTML = icon(id) + '<span><b></b><small></small></span><input type="checkbox" role="switch">';
    row.querySelector('b').textContent = name;
    row.querySelector('small').textContent = description;
    const box = row.querySelector('input');
    const tool = { onChange, layout: geometry, box, setCollapsed, off };
    tools.set(id, tool);
    box.checked = enabled[id] !== false;
    box.onchange = () => { enabled[id] = box.checked; save(); onChange(isOn(id)); };
    panel.querySelector('.mtk-tools').append(row);
    if (overlay) {
      const header = overlay.querySelector('header');
      header.insertAdjacentHTML('afterbegin', icon(id));
      const settings = document.createElement('button');
      settings.type = 'button';
      settings.title = 'Toolkit settings (])';
      settings.setAttribute('aria-label', 'Toolkit settings');
      settings.innerHTML = icon('settings');
      settings.onclick = () => toggle(true, 'tools');
      header.append(settings);
      overlay.addEventListener('contextmenu', event => {
        if (event.defaultPrevented || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
        event.preventDefault();
        event.stopPropagation();
        const size = overlay.querySelector('header [data-role="toggle"]');
        openPanelMenu(event, [
          size && [size.title, () => size.click()],
          [`Hide ${name}`, () => { box.checked = enabled[id] = false; save(); onChange(isOn(id)); }, 'Turn it back on in Settings → Tools.'],
          ['Toolkit settings', () => toggle(true, 'tools')]
        ]);
      });
      const launch = document.createElement('label');
      launch.className = 'mtk-setting';
      launch.textContent = name;
      const select = document.createElement('select');
      select.append(new Option('Expanded', 'full'), new Option('Minimized', 'mini'));
      minimized[id] = startMinimized(id);
      select.value = minimized[id] ? 'mini' : 'full';
      select.onchange = () => { minimized[id] = select.value === 'mini'; save(); };
      tool.select = select;
      launch.append(select);
      panel.querySelector('.mtk-launch').append(launch);
    }
    return () => isOn(id);
  }

  meveinProfiles.register('layout', () => {
    const result = { enabled, minimized, locked, opacity, snap, settings: layout.snapshot(), collapsed: {} };
    for (const [id, tool] of tools) {
      if (!tool.layout) continue;
      result[id] = tool.layout.snapshot();
      result.collapsed[id] = tool.layout.collapsed();
    }
    return result;
  }, next => {
    grid.checked = snap = next.snap ?? false;
    lock.checked = locked = next.locked ?? false;
    opacity = next.opacity ?? 98;
    range.value = String(opacity);
    apply();
    for (const [id, tool] of tools) {
      if (tool.always) { tool.onChange(isOn(id)); continue; }
      tool.box.checked = enabled[id] = next.enabled[id] ?? (tool.off ? enabled[id] : true); // A profile never switches on a tool that starts off.
      if (tool.layout) {
        minimized[id] = next.minimized[id] ?? false;
        tool.select.value = minimized[id] ? 'mini' : 'full';
        tool.setCollapsed(next.collapsed[id] ?? minimized[id]);
        tool.layout.restore(next[id]);
      }
      tool.onChange(isOn(id));
      tool.layout?.fit();
    }
    layout.restore(next.settings);
    save();
  });

  function setToggle(button, small) {
    const title = small ? 'Expand' : 'Minimize';
    if (button.title === title) return;
    button.title = title;
    button.setAttribute('aria-label', title);
    button.setAttribute('aria-expanded', String(!small));
    button.innerHTML = icon(small ? 'expand' : 'collapse');
  }

  function checkGame() {
    const shown = node => node && !node.hidden && getComputedStyle(node).display !== 'none' &&
      getComputedStyle(node).visibility !== 'hidden';
    const next = !!(shown(hud) && !shown(login) && (player?.title || player?.textContent || '').trim());
    if (playing === next) return;
    playing = next;
    root.toggleAttribute('data-mtk-playing', playing);
    if (!playing) { panel.hidden = true; meveinGrid.end(); }
    for (const [id, tool] of tools) tool.onChange(isOn(id));
  }
  const observer = new MutationObserver(checkGame);
  for (const node of [hud, login, player]) {
    if (node) observer.observe(node, { attributes: true, attributeFilter: ['hidden', 'class', 'style', 'title'],
      childList: node === player, subtree: node === player, characterData: node === player });
  }
  const pinsOn = register({
    id: 'pins', name: 'Item Pins', always: true,
    description: 'Pin unique items in Inventory or Storage. Pins stay on this browser and character.',
    onChange: on => root.toggleAttribute('data-mtk-pins', on)
  });
  checkGame();
  root.toggleAttribute('data-mtk-pins', pinsOn());
  return { register, isOn, toggle, startMinimized, setToggle, alerts: panel.querySelector('[data-section="alerts"]') };
})();
