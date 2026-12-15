// CSS ranges keep the original text nodes, sender menus and item links intact.
function createChatHighlights(lines, section, save) {
  const player = document.getElementById('name');
  const list = section.querySelector('.mtc-keywords');
  const add = section.querySelector('.mtc-add');
  const registry = globalThis.CSS?.highlights;
  let rules = [];
  let current;
  let marked = new WeakMap();
  function configure(prefs, active) {
    current = { prefs, active };
    if (!registry) return;
    for (const rule of rules) registry.delete(rule.key);
    rules = [];
    marked = new WeakMap();
    if (!active) return;
    const name = (player?.title || player?.textContent || '').trim();
    const entries = [{ text: prefs.mentions ? name : '', color: prefs.mentionColor }, ...prefs.keywords];
    entries.forEach(({ text, color }, i) => {
      if (!text.trim()) return;
      const key = 'mtc-' + i;
      const ranges = new Highlight();
      ranges.priority = i === 0 ? 100 : 20 - i;
      lines.style.setProperty('--' + key, color);
      const [r, g, b] = color.slice(1).match(/../g).map(hex => parseInt(hex, 16) / 255);
      const light = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
      const luminance = .2126 * light(r) + .7152 * light(g) + .0722 * light(b);
      lines.style.setProperty('--' + key + '-ink', luminance > .179 ? '#000' : '#fff');
      registry.set(key, ranges);
      rules.push({ key, ranges, pattern: meveinChatModel.pattern(text.trim(), i === 0) });
    });
    for (const line of lines.children) mark(line);
  }

  function mark(line) {
    if (!rules.length || !line.matches?.('.line')) return;
    const matches = [];
    marked.set(line, matches);
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.parentElement.closest('.from, .ranktag, .modmark')) continue;
      for (const { ranges, pattern } of rules) {
        for (const match of node.data.matchAll(pattern)) {
          const range = new Range();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          ranges.add(range);
          matches.push([ranges, range]);
        }
      }
    }
  }

  function unmark(line) {
    for (const [ranges, range] of marked.get(line) || []) ranges.delete(range);
    marked.delete(line);
  }

  function editor(prefs) {
    list.replaceChildren();
    add.disabled = prefs.keywords.length >= 12;
    for (const [index, keyword] of prefs.keywords.entries()) {
      const row = document.createElement('div');
      row.innerHTML = `<input type="text" maxlength="48" placeholder="Keyword or phrase" aria-label="Keyword ${index + 1}">
        <input type="color" aria-label="Keyword ${index + 1} color"><button type="button" aria-label="Remove keyword ${index + 1}">×</button>`;
      const [text, color, remove] = row.children;
      text.value = keyword.text;
      color.value = keyword.color;
      row.oninput = event => {
        event.stopPropagation();
        keyword.text = text.value;
        keyword.color = color.value;
        save();
        configure(prefs, current.active);
      };
      remove.onclick = () => {
        prefs.keywords.splice(index, 1);
        editor(prefs);
        save();
        configure(prefs, current.active);
      };
      list.append(row);
    }
    add.onclick = () => {
      prefs.keywords.push({ text: '', color: '#93efc7' });
      editor(prefs);
      list.lastElementChild.firstElementChild.focus();
    };
  }
  function refresh() {
    if (current) configure(current.prefs, current.active);
  }
  if (player) new MutationObserver(refresh).observe(player, {
    attributes: true, attributeFilter: ['title'], subtree: true, characterData: true, childList: true
  });
  return { configure, editor, mark, unmark };
}
