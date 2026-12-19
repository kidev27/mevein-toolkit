// Multi Copy: pick several items in the bag, equipment or storage, then copy all their codes for MeveinX /viewgear,
// or one picture of their tooltips. Only reads tooltips the game shows on hover; never sends an item action.
(() => {
  'use strict';

  const tip = document.getElementById('tip');
  const image = globalThis.meveinItemImage;
  const groups = ['inv', 'vault'].map(id => ({
    panel: document.getElementById(id), grid: document.getElementById(id + '-bag')
  })).filter(({ panel, grid }) => panel?.querySelector('.head') && grid);
  if (!tip || !image || !groups.length) return;

  const root = document.documentElement;
  const selection = meveinSelection();
  let active = null, anchor = null, noteTimer;

  const isOn = meveinToolkit.register({
    id: 'multi-copy',
    name: 'Multi Copy',
    description: 'Pick several items in your bag or storage, then copy their codes for MeveinX /viewgear or one image of them all.',
    onChange: on => {
      if (!on) { mode(null); selection.items.length = 0; }
      for (const group of groups) group.button.hidden = !on;
      update();
    }
  });

  const note = document.createElement('div');
  note.id = 'mtk-select-note';
  note.setAttribute('role', 'status');
  note.hidden = true;
  document.body.append(note);
  function message(text) {
    note.textContent = text;
    note.hidden = false;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { note.hidden = true; }, 3200);
  }

  for (const group of groups) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn mtk-select-toggle';
    button.textContent = 'Select';
    button.hidden = !isOn();
    button.onpointerdown = event => event.stopPropagation();
    button.onclick = event => {
      event.stopPropagation();
      if (active !== group && group.grid.hasAttribute('data-pinning')) return message('Finish pinning first.');
      mode(active === group ? null : group);
    };
    group.panel.querySelector('.head').insertBefore(button, group.panel.querySelector('.head .x'));
    group.button = button;

    const bar = document.createElement('div');
    bar.className = 'mtk-select-bar';
    bar.hidden = true;
    bar.innerHTML = `<span class="mtk-select-count" role="status"></span>
      <button type="button" data-do="page" title="Pick every item shown here">Select page</button>
      <button type="button" data-do="codes" title="Item codes for MeveinX /viewgear">Copy codes</button>
      <button type="button" data-do="image">Copy image</button>
      <button type="button" data-do="clear">Clear</button>
      <button type="button" data-do="done" title="Esc">Done</button>`;
    bar.onpointerdown = event => event.stopPropagation();
    bar.onclick = event => {
      const action = event.target.closest('button')?.dataset.do;
      if (!action) return;
      event.stopPropagation();
      ({ page: () => selectPage(group), codes: copyCodes, image: copyImage, clear, done: () => mode(null) })[action]();
    };
    group.grid.after(bar);
    group.bar = bar;
  }

  function mode(group) {
    active = group;
    anchor = null;
    for (const each of groups) {
      const on = each === active;
      each.button.setAttribute('aria-pressed', String(on));
      each.button.title = on ? 'Finish selecting (Esc)' : 'Select several items to copy';
      each.panel.toggleAttribute('data-mtk-selecting', on);
      each.bar.hidden = !on;
    }
    if (!active) note.hidden = true;
    update();
  }

  // Squares shown now, in the order the player sees them: pins reorder the grid with CSS, not the DOM.
  function shown(group) {
    return [...group.grid.querySelectorAll('.islot.has[data-ref]')]
      .map(square => ({ square, rect: square.getBoundingClientRect() }))
      .filter(({ rect }) => rect.width && rect.height)
      .sort((a, b) => Math.round(a.rect.top - b.rect.top) || a.rect.left - b.rect.left)
      .map(({ square }) => square);
  }

  // Hover the square for an instant so the game fills its tooltip, then read the tooltip.
  // The old title is marked so a hover the game ignored can't pass off the last item as this one.
  function read(group, square) {
    const old = tip.querySelector('.title');
    old?.setAttribute('data-mtk-old', '');
    group.panel.dispatchEvent(new MouseEvent('mouseleave'));
    square.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    old?.removeAttribute('data-mtk-old');
    const title = tip.querySelector('.title');
    if (!title || title === old) return { problem: "Couldn't read an item." };
    const picked = image.read(square);
    if (!picked) return { problem: `${title.textContent.trim()} isn't gear.` };
    if (picked.item[1] === 'tool') return { problem: `${picked.name}: tools can't go in /viewgear.` };
    try {
      const code = meveinItemCode(MEVEIN_GEAR_DATA, picked.item, picked.rows.map(row => row.text));
      return { entry: { ref: square.dataset.ref, code, name: picked.name, slot: picked.item[1], rows: picked.rows, icon: picked.icon } };
    } catch (error) {
      return { problem: `${picked.name}: ${error.message}` };
    }
  }

  // Reads several squares, then puts the tooltip back as the player left it.
  function readAll(group, squares) {
    const hovered = group.panel.querySelector('.islot:hover');
    const tipShown = getComputedStyle(tip).display !== 'none';
    const entries = [], problems = [];
    try {
      for (const square of squares) {
        const { entry, problem } = read(group, square);
        if (entry) entries.push(entry);
        else problems.push(problem);
      }
    } finally {
      if (hovered && tipShown) hovered.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      else group.panel.dispatchEvent(new MouseEvent('mouseleave'));
    }
    return { entries, problems };
  }

  function report(added, full, problems) {
    const parts = [];
    if (full) parts.push(`${full} not added: the limit is ${selection.max}.`);
    if (problems.length) parts.push(`${problems.length} skipped (${problems[0]}${problems.length > 1 ? ' …' : ''})`);
    if (parts.length) message(parts.join(' '));
    else if (!added) message('Nothing new to add.');
  }

  function pick(group, square, range) {
    const ref = square.dataset.ref;
    if (range && anchor) {
      const refs = shown(group).map(each => each.dataset.ref);
      // A range runs within the bag page or storage tab shown; equipped gear is picked one at a time.
      if (refs.includes(anchor) && refs.includes(ref)) {
        const wanted = meveinSelectRange(refs, anchor, ref).filter(each => !meveinSelected(selection, each));
        const squares = wanted.map(each => group.grid.querySelector(`.islot[data-ref="${CSS.escape(each)}"]`)).filter(Boolean);
        const { entries, problems } = readAll(group, squares);
        const { added, full } = meveinSelectAdd(selection, entries);
        anchor = ref;
        report(added, full, problems);
        return update();
      }
    }
    anchor = ref;
    if (meveinSelected(selection, ref)) {
      meveinSelectToggle(selection, { ref });
      return update();
    }
    const { entries, problems } = readAll(group, [square]);
    if (!entries.length) return message(problems[0]);
    if (meveinSelectToggle(selection, entries[0]) === 'full') message(`You can pick up to ${selection.max} items.`);
    update();
  }

  function selectPage(group) {
    const squares = shown(group).filter(square => !meveinSelected(selection, square.dataset.ref));
    if (!squares.length) return message('Everything shown is already picked.');
    const { entries, problems } = readAll(group, squares);
    const { added, full } = meveinSelectAdd(selection, entries);
    report(added, full, problems);
    update();
  }

  function clear() {
    selection.items.length = 0;
    anchor = null;
    note.hidden = true;
    update();
  }

  async function copyCodes() {
    if (!selection.items.length) return message('Pick some items first.');
    const text = meveinSelectionText(selection);
    const count = selection.items.length;
    try {
      await navigator.clipboard.writeText(text);
      message(`Copied ${count} item code${count === 1 ? '' : 's'}. Paste into MeveinX /viewgear.`);
    } catch {
      const field = document.createElement('textarea');
      field.value = text;
      field.style.cssText = 'position:fixed;opacity:0';
      document.body.append(field);
      field.select();
      const copied = document.execCommand('copy');
      field.remove();
      message(copied ? `Copied ${count} item codes.` : 'Clipboard blocked by the browser.');
    }
  }

  // The game's equipment grid read row by row, as the MeveinX /viewgear picture lays items out.
  const slotOrder = ['necklace', 'helmet', 'cape', 'weapon', 'armor', 'ring', 'mount', 'boots', 'pet'];

  // One picture laid out like MeveinX /viewgear: a heading, then same-size tiles in equipment order,
  // three across (five for more than nine), each tile bordered in its title's rarity colour.
  function copyImage() {
    const count = selection.items.length;
    if (!count) return message('Pick some items first.');
    const items = slotOrder.flatMap(slot => selection.items.filter(entry => entry.slot === slot));
    // Measure each tooltip at its natural size, then draw them all at the largest.
    const natural = items.map(entry => image.render(entry));
    const size = {
      width: Math.max(...natural.map(card => card.width)) / 2,
      height: Math.max(...natural.map(card => card.height)) / 2
    };
    const cards = items.map(entry => image.render(entry, {
      ...size, border: entry.rows.find(row => row.title)?.color || '#b59857'
    }));
    const across = count <= 3 ? count : count > 9 ? 5 : 3;
    const rows = Math.ceil(count / across);
    const tile = { width: cards[0].width, height: cards[0].height };
    const gap = 32, pad = 40, header = 120;
    const canvas = document.createElement('canvas');
    canvas.width = pad * 2 + across * tile.width + (across - 1) * gap;
    canvas.height = header + rows * tile.height + (rows - 1) * gap + pad;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0b1311';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e2c88a';
    ctx.font = '600 52px Lora, Georgia, serif';
    const oneEach = new Set(items.map(entry => entry.slot)).size === count;
    ctx.fillText(oneEach ? 'Equipped gear' : 'Gear', pad, header / 2);
    ctx.fillStyle = '#a6b8af';
    ctx.font = '500 34px Inter, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${count} item${count === 1 ? '' : 's'}`, canvas.width - pad, header / 2);
    cards.forEach((card, index) => {
      ctx.drawImage(card, pad + (index % across) * (tile.width + gap), header + Math.floor(index / across) * (tile.height + gap));
    });
    // Tiles are drawn at double resolution; show the picture at its natural size.
    canvas.style.width = canvas.width / 2 + 'px';
    image.show(canvas, `${count} items`, 'mevein-items.png', `${count} item${count === 1 ? '' : 's'}`);
  }

  function update() {
    for (const group of groups) {
      for (const square of group.panel.querySelectorAll('.islot[data-ref]')) {
        square.toggleAttribute('data-mtk-selected', !!active && meveinSelected(selection, square.dataset.ref));
      }
      const count = selection.items.length;
      const label = group.bar.querySelector('.mtk-select-count');
      // Only write changed text: the panel is watched for redraws, and every write would count as one.
      if (label.textContent !== `${count}/${selection.max} picked`) label.textContent = `${count}/${selection.max} picked`;
      for (const name of ['codes', 'image', 'clear']) group.bar.querySelector(`[data-do="${name}"]`).disabled = !count;
    }
  }

  // The bag page or storage tab, and in Inventory the equipped gear: clicking it would unequip.
  const inside = (group, target) => group.grid.contains(target) ||
    group.panel.contains(target) && !!target.closest?.('.islot.eq');

  // Capture before the game can start dragging, moving, using or unequipping an item.
  function intercept(event) {
    if (!active || !isOn() || !root.hasAttribute('data-mtk-playing') || !inside(active, event.target)) return;
    if (active.grid.hasAttribute('data-pinning')) return mode(null);
    event.preventDefault();
    event.stopImmediatePropagation();
    const square = event.target.closest('.islot.has[data-ref]');
    if (square && event.type === 'click' && event.button === 0) pick(active, square, event.shiftKey);
  }
  for (const type of ['pointerdown', 'mousedown', 'click', 'dblclick', 'contextmenu']) {
    window.addEventListener(type, intercept, true);
  }
  window.addEventListener('keydown', event => {
    // The image preview closes first; the next Esc leaves select mode.
    if (active && event.key === 'Escape' && document.getElementById('mti-preview')?.hidden !== false) {
      event.preventDefault();
      event.stopImmediatePropagation();
      mode(null);
    }
  }, true);

  // The game redraws squares on page, tab and inventory changes; mark the picked ones again.
  let frame;
  const changes = new MutationObserver(() => {
    if (!active || frame) return;
    frame = requestAnimationFrame(() => { frame = 0; update(); });
  });
  for (const { panel } of groups) changes.observe(panel, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-ref', 'class'] });
  update();
})();
