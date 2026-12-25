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
// A key you can change in Settings → Layout, with a warning when something else uses it.
const meveinKeySetting = (() => {
  const root = document.documentElement;
  const panel = document.getElementById('mevein-toolkit');
  const all = [];
  const keyName = value => value.replace(/^Key|^Digit/, '').replace('Backquote', '`');
  function clash(setting) {
    if (!setting.on) return '';
    const { code, name } = setting, key = keyName(code);
    const other = all.find(one => one !== setting && one.on && one.code === code);
    if (other) return `${key} is also your ${other.name}, so only one of them works.`;
    let used;
    try { used = meveinGameKeys.action(code, localStorage.getItem('m2.keys')); } catch { /* No storage, no warning. */ }
    return used ? `The game uses ${key} for ${used}. That stops working on ${key} while it's your ${name}.` : '';
  }
  const refresh = () => { for (const setting of all) setting.label(); };
  // The game's keys may have changed since.
  panel?.querySelector('[data-view="layout"]').addEventListener('click', refresh);

  // toggle: the label of an on/off switch, for a key you can turn off. While off, <html> has data-mtk-<id>-off.
  return ({ id, title, name, storageKey, fallback, help, toggle, onPress }) => {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(storageKey)) ?? {}; } catch { /* Defaults. */ }
    let code = saved.key ?? fallback, on = !toggle || saved.on !== false;
    if (!meveinProfiles.validKey(code)) code = fallback;
    const heading = document.createElement('h3');
    heading.textContent = title;
    const row = document.createElement('label');
    row.className = 'mtk-setting';
    row.textContent = title + ' key';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mtk-key';
    row.append(button);
    const warning = document.createElement('small');
    warning.style.color = '#ffb454';
    warning.setAttribute('role', 'status');
    const note = document.createElement('small');
    note.textContent = help;
    panel.querySelector('[data-section="layout"]')?.append(heading, row, warning, note);
    const box = document.createElement('input');
    if (toggle) {
      const switchRow = document.createElement('label');
      switchRow.className = 'mtk-setting';
      switchRow.textContent = toggle;
      box.type = 'checkbox';
      box.setAttribute('role', 'switch');
      box.onchange = () => { on = box.checked; save(); };
      switchRow.append(box);
      row.before(switchRow);
    }
    let listening = false;
    const setting = { name, get code() { return code; }, get on() { return on; }, label() {
      box.checked = on;
      root.toggleAttribute(`data-mtk-${id}-off`, !on);
      button.textContent = listening ? 'Press a key…' : keyName(code);
      warning.textContent = clash(setting);
    } };
    all.push(setting);
    function save() {
      listening = false;
      try { localStorage.setItem(storageKey, JSON.stringify(read())); } catch { /* Session only. */ }
      refresh();
    }
    const read = () => toggle ? { key: code, on } : { key: code };
    meveinProfiles.register(id, read, next => {
      code = next.key ?? fallback;
      on = next.on ?? true;
      save();
    });
    refresh();
    button.onclick = () => { listening = !listening; setting.label(); };
    button.onblur = () => { listening = false; setting.label(); };

    document.addEventListener('keydown', event => {
      if (listening) {
        if (event.code !== 'Escape' && !meveinProfiles.validKey(event.code)) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.code !== 'Escape') code = event.code;
        save();
        return;
      }
      if (!on || event.code !== code || event.repeat || event.ctrlKey || event.altKey || event.metaKey || !root.hasAttribute('data-mtk-playing')) return;
      const target = event.target;
      if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || panel.contains(target)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      onPress();
    }, true);
  };
})();
