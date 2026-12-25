// The Wider Zoom switch and its key. The key turns wide view on and off; wide-zoom-live.js moves the camera.
// shortcut: the game's default keys, copied from its client on 25 December 2026. Update them if the game changes its defaults.
const meveinGameKeys = (() => {
  const defaults = {
    move_up: ['Move up', 'KeyW', 'ArrowUp'], move_down: ['Move down', 'KeyS', 'ArrowDown'],
    move_left: ['Move left', 'KeyA', 'ArrowLeft'], move_right: ['Move right', 'KeyD', 'ArrowRight'],
    auto_run: ['Auto-run', 'KeyX'], attack: ['Attack (hold)', 'Space'], dodge: ['Dodge / blink', 'ShiftLeft'],
    raise_dead: ['Skill R', 'KeyR'], target_next: ['Next target', 'Tab'],
    skill_1: ['Skill 1', 'Digit1'], skill_2: ['Skill 2', 'Digit2'], skill_3: ['Skill 3', 'Digit3'], skill_4: ['Skill 4', 'Digit4'],
    potion_hp: ['Potion key 1', 'KeyQ'], potion_mp: ['Potion key 2', 'KeyE'], interact: ['Talk / enter gate', 'KeyF'],
    mount: ['Mount / dismount', 'KeyZ'], inventory: ['Inventory', 'KeyI', 'KeyB'], character: ['Character window', 'KeyC'],
    skill_window: ['Skill window', 'KeyK'], guild: ['Guild window', 'KeyG'], world_map: ['World map', 'KeyM'],
    damage_meter: ['Damage meter', 'KeyN'], war_board: ['Guild war scoreboard', 'KeyO'], friends: ['Friends', 'KeyL'],
    quest_log: ['Quest log', 'KeyJ'], events: ['Events', 'KeyV'], achievements: ['Achievements', 'KeyY'],
    chat: ['Chat', 'Enter'], help: ['Help', 'F1'], fullscreen: ['Fullscreen'], photo_mode: ['Photo mode', 'KeyP'],
    photo_save: ['Save photo', 'F8']
  };
  /** The game action on a key, or undefined. The game saves only the keys you changed, as { action: [keys] }. */
  function action(code, raw) {
    let changed;
    try { changed = JSON.parse(raw); } catch { /* Defaults only. */ }
    return Object.entries(defaults).find(([id, [, ...keys]]) =>
      (Array.isArray(changed?.[id]) ? changed[id] : keys).includes(code))?.[1][0];
  }
  return { action };
})();
(() => {
  const root = document.documentElement;
  const panel = document.getElementById('mevein-toolkit');
  if (!document.getElementById('game') || !panel) return;
  const storageKey = 'mevein-toolkit.zoom.v1';
  let code = 'KeyH';
  try { code = JSON.parse(localStorage.getItem(storageKey))?.key ?? code; } catch { /* Default key. */ }
  if (typeof code !== 'string' || !/^(Key[A-Z]|Digit\d|F\d{1,2}|Backquote|Minus|Equal|Backslash|Comma|Period|Slash|Semicolon|Quote)$/.test(code)) code = 'KeyH';
  const keyName = value => value.replace(/^Key|^Digit/, '').replace('Backquote', '`');
  const wide = on => root.toggleAttribute('data-mtk-zoom-wide', on);

  const toast = document.createElement('div');
  toast.id = 'mtk-zoom-toast';
  toast.hidden = true;
  document.body.append(toast);
  let toastTimer;
  function show(text) {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 1200);
  }

  const isOn = meveinToolkit.register({
    id: 'wide-zoom', name: 'Wider Zoom', always: true,
    description: `Press ${keyName(code)} to zoom out to everything the server sends you, and again to go back.`,
    onChange: on => {
      root.toggleAttribute('data-mtk-zoom', on);
      if (!on) wide(false);
    }
  });
  root.toggleAttribute('data-mtk-zoom', isOn());

  // Settings → Layout: change the key.
  const row = document.createElement('label');
  row.className = 'mtk-setting';
  row.textContent = 'Wider zoom key';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'mtk-key';
  row.append(button);
  const note = document.createElement('small');
  note.textContent = 'Press it in game to zoom out to everything the server sends you, and again to go back. Click, then press a key to change it; H, T and U are free in the game.';
  const warning = document.createElement('small');
  warning.style.color = '#ffb454';
  warning.setAttribute('role', 'status');
  const heading = document.createElement('h3');
  heading.textContent = 'Wider zoom';
  panel.querySelector('[data-section="layout"]')?.append(heading, row, warning, note);
  let listening = false;
  function label() {
    button.textContent = listening ? 'Press a key…' : keyName(code);
    let used;
    try { used = meveinGameKeys.action(code, localStorage.getItem('m2.keys')); } catch { /* No storage, no warning. */ }
    warning.textContent = used ? `The game uses ${keyName(code)} for ${used}. That stops working on ${keyName(code)} while it's your zoom key.` : '';
  }
  label();
  // The game's keys may have changed since.
  panel.querySelector('[data-view="layout"]').addEventListener('click', label);
  button.onclick = () => { listening = !listening; label(); };
  button.onblur = () => { listening = false; label(); };

  document.addEventListener('keydown', event => {
    if (listening) {
      if (event.code === 'Escape') { listening = false; label(); event.preventDefault(); event.stopPropagation(); return; }
      if (!/^(Key[A-Z]|Digit\d|F\d{1,2}|Backquote|Minus|Equal|Backslash|Comma|Period|Slash|Semicolon|Quote)$/.test(event.code)) return;
      event.preventDefault();
      event.stopPropagation();
      code = event.code;
      listening = false;
      try { localStorage.setItem(storageKey, JSON.stringify({ key: code })); } catch { /* Session only. */ }
      label();
      return;
    }
    if (event.code !== code || event.repeat || event.ctrlKey || event.altKey || event.metaKey || !isOn()) return;
    const target = event.target;
    if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || panel.contains(target)) return;
    event.preventDefault();
    event.stopPropagation();
    const on = !root.hasAttribute('data-mtk-zoom-wide');
    wide(on);
    show(on ? 'Wide view on' : 'Wide view off');
  }, true);
})();
