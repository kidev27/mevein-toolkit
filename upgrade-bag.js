// The game reuses the same squares on each page, with absolute slot numbers.
function meveinBagDrop(counts, ref, from, to) {
  if (!counts.bag[ref] || from === to || !Number.isSafeInteger(to) || to < 0) return false;
  // A drop can move, split, swap or fail. Retire only the dragged slot and
  // let the next observation of each page settle what actually landed there.
  delete counts.bag[ref];
  counts.refresh = [...new Set([...counts.refresh, from, to])];
  return true;
}

function meveinBagScan(counts, page, slots, materials) {
  const { bag, have, refresh } = counts;
  let changed = false;
  for (const [ref, stack] of slots) {
    if (bag[ref]?.[0] === stack?.[0] && bag[ref]?.[1] === stack?.[1]) continue;
    if (stack) bag[ref] = stack;
    else delete bag[ref];
    changed = true;
  }
  if (refresh.includes(page)) {
    counts.refresh = refresh.filter(value => value !== page);
    changed = true;
  }
  const totals = {};
  for (const [id, count] of Object.values(bag)) totals[id] = (totals[id] ?? 0) + count;
  for (const id of Object.keys(materials)) {
    if ((have[id] ?? 0) !== (totals[id] ?? 0)) {
      have[id] = totals[id] ?? 0;
      changed = true;
    }
  }
  // Save slot changes even if moving a stack left the total unchanged.
  return changed;
}
