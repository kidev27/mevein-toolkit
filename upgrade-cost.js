/* Upgrade costs from the game's own rules in upgrade-data.js, as the blacksmith window calculates them. */
function meveinUpgradeStep(data, id, plus, smith = 'town') {
  const { rules } = data;
  const item = data.items[id];
  const step = Math.max(0, Math.min(rules.gold.steps.length - 1, plus));
  const rate = rules.smiths[smith] ?? rules.smiths.town;
  const base = rules.gold.base + item.level * rules.gold.perLevel + item.price * rules.gold.priceShare;
  const materials = [{ id: 'refine_stone', count: rules.stones[step] }];
  const band = item.band && rules.materials[item.band];
  if (band && step >= rules.materialsFrom[item.band]) {
    const table = (item.weapon && band.weapon) || band.other;
    for (const [material, count] of Object.entries(table[step] ?? {})) {
      // The Spire smith's share is rounded up, so a single material stays one.
      const needed = Math.ceil(count * rate.materials - 1e-9);
      if (needed > 0) materials.push({ id: material, count: needed });
    }
  }
  if (item.abyssal && rules.abyssalCores[step] > 0) {
    materials.push({ id: 'primordial_core', count: rules.abyssalCores[step] });
  }
  return {
    from: plus,
    to: plus + 1,
    gold: Math.round(base * rules.gold.steps[step] * rate.gold / 10) * 10,
    materials,
    // What a failed attempt does without Smith's Wisdom. Materials are used up either way.
    failure: plus >= rules.riskFrom ? 'breaks' : plus >= rules.failDropFrom ? 'drops' : 'safe'
  };
}

/* Every step from one + to another, and their total if every attempt succeeds. */
function meveinUpgradePlan(data, id, from, to, smith) {
  const steps = [];
  for (let plus = from; plus < to; plus++) steps.push(meveinUpgradeStep(data, id, plus, smith));
  const totals = new Map();
  for (const step of steps) {
    for (const { id: material, count } of step.materials) totals.set(material, (totals.get(material) ?? 0) + count);
  }
  return {
    steps,
    gold: steps.reduce((sum, step) => sum + step.gold, 0),
    materials: [...totals].map(([material, count]) => ({ id: material, count }))
  };
}
