// Whisper Tabs: one chat tab per person you whisper with. Reads the game's own whisper lines, keeps the last
// messages with each person on this computer, and opens the chat aimed at that person when you pick their tab.
(() => {
  const root = document.documentElement;
  const tabs = document.getElementById('chat-tabs');
  const lines = document.getElementById('chat-lines');
  const input = document.getElementById('chat-input');
  if (!tabs || !lines || !input) return;
  const storageKey = 'mevein-toolkit.whispers.v1';
  const perPerson = 100, people = 30;
  const loaded = Date.now();
  let history = {};
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey));
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) history = raw;
  } catch { /* Start empty. */ }
  const valid = name => typeof name === 'string' && /^\S{1,40}$/.test(name);
  for (const name of Object.keys(history)) {
    if (!valid(name) || !Array.isArray(history[name])) delete history[name];
    else history[name] = history[name].filter(m => m && Number.isFinite(m.t) && typeof m.text === 'string');
  }
  let open = Object.keys(history).sort((a, b) => last(b) - last(a)).slice(0, 8);
  const unread = new Map();
  let active = null, on = false;
  function last(name) { return history[name]?.at(-1)?.t ?? 0; }
  function save() {
    const names = Object.keys(history).sort((a, b) => last(b) - last(a));
    for (const name of names.slice(people)) delete history[name];
    try { localStorage.setItem(storageKey, JSON.stringify(history)); } catch { /* Session only. */ }
  }

  // A game whisper line: "From"/"To" in one span, "[Tag] Name: " in the next, then the message.
  function read(line) {
    const spans = [...line.children].filter(node => node.classList.contains('from'));
    if (spans.length < 2) return null;
    const who = spans.at(-1);
    const name = who.textContent.replace(/^\[[^\]]*\]\s*/, '').replace(/:\s*$/, '').trim();
    if (!valid(name)) return null;
    let text = '', after = false;
    for (const node of line.childNodes) {
      if (after) text += node.textContent;
      else if (node === who) after = true;
    }
    return { name, out: /^to\b/i.test(spans[0].textContent.trim()), text: text.trim() };
  }

  const day = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  function pastLine(name, message) {
    const line = document.createElement('div');
    line.className = 'line mtk-past';
    line.dataset.ch = 'whisper';
    line.dataset.mtkWith = name;
    // The game's whisper colour, as on its own lines. A custom chat colour still overrides it.
    line.style.color = '#ee9cff';
    const when = document.createElement('span');
    when.className = 'mtk-when';
    when.textContent = `${day.format(message.t)} ${clock.format(message.t)} `;
    const who = document.createElement('span');
    who.className = 'from';
    who.textContent = `${message.out ? 'You' : name}: `;
    line.append(when, who, message.text);
    return line;
  }

  function tab(name) {
    let node = tabs.querySelector(`.mtk-wtab[data-mtk-with="${CSS.escape(name)}"]`);
    if (node) return node;
    node = document.createElement('span');
    node.className = 'tab mtk-wtab';
    node.dataset.mtkWith = name;
    node.title = `Whispers with ${name}. Right-click to close the tab.`;
    node.innerHTML = '<span></span><i hidden></i>';
    node.firstChild.textContent = name;
    node.onmousedown = event => event.preventDefault();
    node.onclick = () => pick(name, true);
    node.oncontextmenu = event => { event.preventDefault(); close(name); };
    tabs.append(node);
    return node;
  }
  function badge(name) {
    const count = unread.get(name) ?? 0;
    const node = tab(name).querySelector('i');
    node.hidden = !count;
    node.textContent = count > 9 ? '9+' : count;
  }
  function close(name) {
    open = open.filter(n => n !== name);
    unread.delete(name);
    tabs.querySelector(`.mtk-wtab[data-mtk-with="${CSS.escape(name)}"]`)?.remove();
    if (active === name) leave(true);
  }

  // Show only this person's whispers: the game's Whispers tab, narrowed down.
  function filter() {
    for (const line of lines.querySelectorAll('.line[data-ch="whisper"]')) {
      line.classList.toggle('mtk-hide', active !== null && line.dataset.mtkWith !== active);
    }
    lines.toggleAttribute('data-mtk-person', active !== null);
  }
  function pick(name, aim) {
    tabs.querySelector('.tab[data-tab="whisper"]')?.click();
    active = name;
    for (const node of tabs.querySelectorAll('.tab')) node.classList.toggle('on', node.dataset.mtkWith === name);
    unread.delete(name);
    badge(name);
    if (!lines.querySelector(`.mtk-past[data-mtk-with="${CSS.escape(name)}"]`)) {
      const first = lines.querySelector('.line');
      for (const m of history[name] ?? []) if (m.t < loaded) lines.insertBefore(pastLine(name, m), first);
    }
    filter();
    lines.scrollTop = lines.scrollHeight;
    if (aim) aimAt(name);
  }
  function aimAt(name) {
    input.focus();
    input.value = `/w ${name} `;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function leave(toWhispers = false) {
    active = null;
    for (const node of tabs.querySelectorAll('.mtk-wtab')) node.classList.remove('on');
    if (toWhispers) tabs.querySelector('.tab[data-tab="whisper"]')?.click();
    filter();
  }
  // Picking one of the game's own tabs leaves the person's tab.
  tabs.addEventListener('click', event => {
    if (active !== null && event.target.closest('.tab[data-tab]')) leave();
  }, true);
  // Opening the chat while a person's tab is picked whispers them.
  input.addEventListener('focus', () => {
    if (on && active !== null && input.value === '') setTimeout(() => { if (input.value === '') aimAt(active); });
  });

  function add(line) {
    if (line.dataset.ch !== 'whisper' || line.classList.contains('mtk-past') || line.dataset.mtkWith) return;
    const message = read(line);
    if (!message) return;
    line.dataset.mtkWith = message.name;
    (history[message.name] ??= []).push({ t: Date.now(), out: message.out, text: message.text });
    history[message.name].splice(0, history[message.name].length - perPerson);
    save();
    if (!on) return;
    if (!open.includes(message.name)) open.push(message.name);
    tab(message.name);
    if (active !== null && active !== message.name) line.classList.add('mtk-hide');
    if (!message.out && active !== message.name) {
      unread.set(message.name, (unread.get(message.name) ?? 0) + 1);
      badge(message.name);
    }
  }
  new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) if (node.nodeType === 1) add(node);
  }).observe(lines, { childList: true });

  function apply(next) {
    on = next;
    root.toggleAttribute('data-mtk-whisper-tabs', on);
    if (on) {
      for (const line of lines.querySelectorAll('.line[data-ch="whisper"]')) add(line);
      for (const name of open) tab(name);
    } else {
      leave();
      for (const node of tabs.querySelectorAll('.mtk-wtab')) node.remove();
      for (const node of lines.querySelectorAll('.mtk-past')) node.remove();
    }
  }
  const isOn = meveinToolkit.register({
    id: 'whisper-tabs', name: 'Whisper Tabs', always: true,
    description: 'A chat tab for each person you whisper with, with your history saved on this computer.',
    onChange: apply
  });
  apply(isOn());
})();
