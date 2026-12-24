// The Wider Zoom switch and its key. The key turns wide view on and off; wide-zoom-live.js moves the camera.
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
  const heading = document.createElement('h3');
  heading.textContent = 'Wider zoom';
  panel.querySelector('[data-section="layout"]')?.append(heading, row, note);
  let listening = false;
  function label() {
    button.textContent = listening ? 'Press a key…' : keyName(code);
  }
  label();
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
