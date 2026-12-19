// The Multi Copy selection: items picked in the bag or storage, in the order picked, up to a limit.
// Plain functions on a plain object, so the rules can be tested without a page.
const MEVEIN_SELECT_MAX = 25; // The most items one MeveinX /viewgear image shows.

function meveinSelection(max = MEVEIN_SELECT_MAX) {
  return { max, items: [] };
}

function meveinSelected(selection, ref) {
  return selection.items.some(item => item.ref === ref);
}

// Adds or removes one item. Returns 'added', 'removed' or 'full'.
function meveinSelectToggle(selection, entry) {
  const index = selection.items.findIndex(item => item.ref === entry.ref);
  if (index >= 0) {
    selection.items.splice(index, 1);
    return 'removed';
  }
  if (selection.items.length >= selection.max) return 'full';
  selection.items.push(entry);
  return 'added';
}

// Adds several items, skipping ones already picked. Stops at the limit and says how many did not fit.
function meveinSelectAdd(selection, entries) {
  let added = 0, full = 0;
  for (const entry of entries) {
    if (meveinSelected(selection, entry.ref)) continue;
    if (selection.items.length >= selection.max) { full++; continue; }
    selection.items.push(entry);
    added++;
  }
  return { added, full };
}

// The squares from the anchor to the target, both included, in the order they are shown. Empty when
// the anchor is not among them (another page or tab): the click then picks just the target.
function meveinSelectRange(refs, anchor, target) {
  const from = refs.indexOf(anchor), to = refs.indexOf(target);
  if (from < 0 || to < 0) return [];
  return from <= to ? refs.slice(from, to + 1) : refs.slice(to, from + 1);
}

// The text Copy codes puts on the clipboard: item codes separated by spaces, as MeveinX /viewgear reads them.
function meveinSelectionText(selection) {
  return selection.items.map(item => item.code).join(' ');
}
