// Runs in the page world. While a merchant's Sell gear section is open, marks in the bag each piece the game's
// Sell gear button would sell with the current filter, and the pieces the filter matches but the game keeps
// (locked, soulbound or holding a jewel). It follows the game's own rule and compares its count with the one on
// the game's button. It only reads; selling is still the game's own button.
(() => {
  const root = document.documentElement;
  const bag = document.getElementById('inv-bag');
  const section = document.getElementById('trade-sellgear');
  if (!bag || !section || root.hasAttribute('data-mtk-sell-preview-live')) return;
  root.setAttribute('data-mtk-sell-preview-live', '');
  const game = () => (typeof unsafeWindow === 'undefined' ? window : unsafeWindow).m2;
  const anyPlus = 9;
  // Gear the game never bulk-sells, even below the filter.
  const neverSold = new Set(['angel_wings_17', 'fallen_wings_17', 'reaper_cloak', 'abyss_wings_17', 'reaper_cloak_17']);
  const gear = id => Object.hasOwn(MEVEIN_UPGRADE_DATA.items, id) && MEVEIN_UPGRADE_DATA.items[id].price > 0 && !neverSold.has(id);
  const quality = item => typeof item.q === 'number' && Number.isFinite(item.q) ? Math.max(0, Math.min(110, item.q)) : 0;

  // 'sell', a reason it's kept, or '' when the filter doesn't match it.
  function verdict(item, below, plus) {
    if (!item || !gear(item.id) || !(quality(item) < below)) return '';
    if (plus < anyPlus && (item.plus ?? 0) > plus) return '';
    if (item.locked) return 'Kept: locked';
    if (item.bound && !item.unbound) return 'Kept: soulbound';
    if (item.jewels?.length) return 'Kept: holds a jewel';
    return 'sell';
  }

  const note = Object.assign(document.createElement('div'), { id: 'mtk-sell-note' });
  function clear() {
    for (const slot of bag.querySelectorAll('.mtk-sell, .mtk-kept')) {
      slot.classList.remove('mtk-sell', 'mtk-kept');
      slot.removeAttribute('data-mtk-kept');
    }
    note.remove();
  }
  function shown(element) {
    return element && element.style.display !== 'none' && element.offsetParent !== null;
  }

  function mark() {
    const s = game()?.state;
    const below = Number(document.getElementById('opt-guildsell')?.value);
    const plus = Number(document.getElementById('opt-sellplus')?.value ?? anyPlus);
    if (!root.hasAttribute('data-mtk-sell-preview') || !shown(section) || !Array.isArray(s?.bag) || !(below > 0)) return clear();
    let total = 0;
    s.bag.forEach(item => { if (verdict(item, below, plus) === 'sell') total++; });
    let here = 0;
    for (const slot of bag.children) {
      const ref = slot.dataset.ref;
      const result = /^\d+$/.test(ref ?? '') ? verdict(s.bag[Number(ref)], below, plus) : '';
      if (result === 'sell') here++;
      slot.classList.toggle('mtk-sell', result === 'sell');
      slot.classList.toggle('mtk-kept', !!result && result !== 'sell');
      if (result && result !== 'sell') slot.dataset.mtkKept = result;
      else slot.removeAttribute('data-mtk-kept');
    }
    // The game's button says "Sell 14 pieces for ... gold"; if it counts differently, say so.
    const button = document.getElementById('trade-sellgear-go');
    const theirs = button?.disabled ? 0 : Number(/\d[\d,.\s]*/.exec(button?.textContent ?? '')?.[0].replace(/\D/g, '') ?? NaN);
    const elsewhere = total - here;
    let text = total ? `Marked in your bag: ${here}` + (elsewhere ? ` (+${elsewhere} on other bag pages)` : '') : 'Nothing in your bag matches the filter.';
    if (Number.isFinite(theirs) && theirs !== total) text += ` · The game counts ${theirs}, so the marks may be off by ${Math.abs(theirs - total)}.`;
    if (note.textContent !== text) note.textContent = text;
    note.classList.toggle('mtk-sell-mismatch', Number.isFinite(theirs) && theirs !== total);
    if (note.parentElement !== section) section.append(note);
  }
  new MutationObserver(mark).observe(bag, { subtree: true, attributes: true, attributeFilter: ['data-ref'] });
  setInterval(mark, 400);
  mark();
})();
