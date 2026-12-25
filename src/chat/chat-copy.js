// Right-click a chat message to copy its text. The sender's name keeps the game's player menu, with Copy message added.
(() => {
  const lines = document.getElementById('chat-lines');
  const players = document.getElementById('pmenu');
  if (!lines || !players) return;
  const isOn = meveinToolkit.register({
    id: 'chat-copy', name: 'Chat Copy', always: true,
    description: 'Right-click a chat message to copy its text, with or without the sender.',
    onChange: on => { if (!on) hide(); }
  });
  const menu = document.createElement('div');
  menu.id = 'mtk-chat-menu';
  menu.setAttribute('role', 'menu');
  const note = document.createElement('div');
  note.id = 'mtk-chat-copied';
  note.setAttribute('role', 'status');
  document.body.append(menu, note);
  let noteTimer;
  function hide() {
    menu.hidden = true;
    note.hidden = true;
  }
  hide();

  // The line as shown, or only what was said: drop the channel tag and sender. Item links keep their brackets,
  // announcement rows their line breaks, and the Toolkit's local time comes first when timestamps are on.
  function text(line, withName) {
    const copy = line.cloneNode(true);
    for (const link of copy.querySelectorAll('.ilink')) link.textContent = `[${link.textContent}]`;
    for (const row of copy.querySelectorAll('.row')) row.prepend('\n');
    if (!withName) for (const part of copy.querySelectorAll('.from, .ranktag, .modmark')) part.remove();
    const said = copy.textContent.replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n').trim();
    return withName && line.dataset.mtcTime ? `${line.dataset.mtcTime} ${said}` : said;
  }
  async function copy(value, at) {
    clearTimeout(noteTimer);
    try {
      await navigator.clipboard.writeText(value);
      note.textContent = 'Copied';
    } catch {
      note.textContent = 'Clipboard blocked by the browser';
    }
    note.hidden = false;
    note.style.left = Math.max(4, Math.min(at.x, innerWidth - note.offsetWidth - 4)) + 'px';
    note.style.top = Math.max(4, at.y - note.offsetHeight - 8) + 'px';
    noteTimer = setTimeout(() => { note.hidden = true; }, 1500);
  }
  function option(label, value, at, close) {
    const entry = document.createElement('div');
    entry.className = 'opt mtk-chat-opt';
    entry.setAttribute('role', 'menuitem');
    entry.textContent = label;
    entry.onclick = event => {
      event.stopPropagation();
      close();
      copy(value, at);
    };
    return entry;
  }
  // The options for a line: Copy with name only when the line has a sender or channel tag.
  const options = (line, at, close) => [option('Copy message', text(line, false), at, close),
    ...line.querySelector('.from') ? [option('Copy with name', text(line, true), at, close)] : []];
  function open(line, at) {
    menu.replaceChildren(...options(line, at, hide));
    menu.hidden = false;
    menu.style.left = Math.max(4, Math.min(at.x, innerWidth - menu.offsetWidth - 4)) + 'px';
    menu.style.top = Math.max(4, Math.min(at.y, innerHeight - menu.offsetHeight - 4)) + 'px';
  }

  lines.addEventListener('contextmenu', event => {
    hide();
    const line = event.target.closest?.('.line');
    // Item links have their own menu; it lists Copy code and Item image.
    if (!event.isTrusted || !isOn() || !line || event.target.closest('.ilink')) return;
    const at = { x: event.clientX, y: event.clientY };
    if (event.target.closest('.from.player')) {
      // The game opens its player menu in the name's own handler, which runs after this one.
      setTimeout(() => {
        if (players.style.display === 'none' || !players.getClientRects().length) return open(line, at);
        players.append(...options(line, at, () => { players.style.display = 'none'; }));
        // The game placed the menu before these were added: keep the longer menu on screen, in its UI scale.
        const box = players.getBoundingClientRect(), scale = box.width / players.offsetWidth || 1;
        if (box.bottom > innerHeight - 4) players.style.top = Math.max(4, innerHeight - box.height - 4) / scale + 'px';
      });
      return;
    }
    event.preventDefault();
    open(line, at);
  }, true);
  document.addEventListener('pointerdown', event => { if (!menu.contains(event.target)) menu.hidden = true; }, true);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') menu.hidden = true; }, true);
  lines.addEventListener('scroll', () => { menu.hidden = true; }, { passive: true });
  window.addEventListener('blur', () => { menu.hidden = true; });
})();
