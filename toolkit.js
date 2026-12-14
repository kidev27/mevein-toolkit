/* The toolkit's settings: which tools are on, and whether panels start minimized, in a panel opened with "]". */
const meveinToolkit = (() => {
  const storageKey = 'mevein-toolkit.settings.v1';
  const tools = [];
  let enabled = {};
  // When on, the Gold Tracker and Upgrade Planner open minimized on every page load.
  let startMinimized = false;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && typeof saved.enabled === 'object') enabled = saved.enabled;
    if (saved?.startMinimized === true) startMinimized = true;
  } catch {
    // Every tool stays on when local storage is unavailable.
  }

  const panel = document.createElement('aside');
  panel.id = 'mevein-toolkit';
  panel.className = 'mgt-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Mevein Toolkit settings');
  panel.innerHTML = `
    <header tabindex="0" aria-label="Move Toolkit settings with arrow keys" title="Drag to move">
      <strong>Mevein Toolkit</strong>
      <button type="button" data-role="close">Close</button>
    </header>
    <div class="mtk-tools"></div>
    <label class="mtk-tool mtk-option">
      <input type="checkbox" data-role="start-minimized">
      <span><b>Start panels minimized</b><small>Open the panels minimized each time the game loads. Click Expand to see one.</small></span>
    </label>
    <p class="mtk-hint">Press <kbd>]</kbd> to open or close this panel.</p>
    <button class="mgt-resize" type="button" aria-label="Resize Toolkit settings with arrow keys" title="Drag to resize"></button>
  `;
  const list = panel.querySelector('.mtk-tools');
  const minimizedBox = panel.querySelector('[data-role="start-minimized"]');
  minimizedBox.checked = startMinimized;
  let layout = null;

  function isOn(id) {
    return enabled[id] !== false;
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ enabled, startMinimized }));
    } catch {
      // The choice holds for this page.
    }
  }

  function toggle(open = panel.hidden) {
    if (!layout) {
      document.body.append(panel);
      layout = createMeveinTrackerLayout(panel, { key: 'mevein-toolkit.settings-layout.v1', width: 300 });
    }
    panel.hidden = !open;
    if (open) {
      layout.fit();
      list.querySelector('input')?.focus();
    }
  }

  // Each tool adds one switch and hears when it is flipped.
  function register({ id, name, description, onChange }) {
    tools.push(id);
    const row = document.createElement('label');
    row.className = 'mtk-tool';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = isOn(id);
    const text = document.createElement('span');
    const title = document.createElement('b');
    title.textContent = name;
    const about = document.createElement('small');
    about.textContent = description;
    text.append(title, about);
    row.append(box, text);
    box.addEventListener('change', () => {
      enabled[id] = box.checked;
      save();
      onChange(box.checked);
    });
    list.append(row);
    return () => isOn(id);
  }

  // Takes effect on the next load, so a panel open now doesn't shrink under the cursor.
  minimizedBox.addEventListener('change', () => {
    startMinimized = minimizedBox.checked;
    save();
  });
  panel.querySelector('[data-role="close"]').addEventListener('click', () => toggle(false));
  document.addEventListener('keydown', event => {
    if (event.key !== ']' || event.ctrlKey || event.altKey || event.metaKey || event.repeat) return;
    const target = event.target;
    // "]" typed into chat or any other field is text, not the shortcut.
    if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) {
      if (!(target.type === 'checkbox' && panel.contains(target))) return;
    }
    event.preventDefault();
    event.stopPropagation();
    toggle();
  }, true);

  return { register, isOn, toggle, startMinimized: () => startMinimized };
})();
