// Checks upgrade costs against the game's blacksmith window. Run with: node --test
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const context = {};
for (const file of ['upgrade-data.js', 'upgrade-cost.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
}
const { meveinUpgradeStep, meveinUpgradePlan } = vm.runInNewContext(
  '({ meveinUpgradeStep, meveinUpgradePlan })', context);
const data = vm.runInNewContext('MEVEIN_UPGRADE_DATA', context);
const plain = value => JSON.parse(JSON.stringify(value));

test('matches the Guild Blacksmith window for a Crimson Warhelm +7', () => {
  // Seen in game: 29,570 gold, 3 Refinement Stone, 3 Gargoyle Shard, 2 Dragon Tail, "drops to +6 or breaks".
  assert.deepEqual(plain(meveinUpgradeStep(data, 'helmet_15', 7, 'guild')), {
    from: 7, to: 8, gold: 29570, failure: 'breaks',
    materials: [
      { id: 'refine_stone', count: 3 }, { id: 'gargoyle_shard', count: 3 }, { id: 'dragon_tail', count: 2 }
    ]
  });
});

test('adds up every step to the target', () => {
  const plan = plain(meveinUpgradePlan(data, 'helmet_15', 7, 9, 'guild'));
  assert.equal(plan.gold, 29570 + 45990);
  assert.deepEqual(plan.materials, [
    { id: 'refine_stone', count: 6 }, { id: 'gargoyle_shard', count: 6 },
    { id: 'dragon_tail', count: 4 }, { id: 'flame_crown', count: 1 }
  ]);
});

test('Abyssal gear takes a Primordial Core at every step', () => {
  const plan = plain(meveinUpgradePlan(data, 'bow_17', 4, 6, 'town'));
  assert.equal(plan.gold, 11790 + 23580);
  assert.deepEqual(plan.materials, [
    { id: 'refine_stone', count: 4 }, { id: 'wraith_essence', count: 4 },
    { id: 'drake_scale', count: 2 }, { id: 'primordial_core', count: 2 }, { id: 'rime_core', count: 2 }
  ]);
});

test('the Spire smith halves materials, rounding up, for 1.5 times the gold', () => {
  const town = meveinUpgradeStep(data, 'helmet_15', 8, 'town');
  const spire = plain(meveinUpgradeStep(data, 'helmet_15', 8, 'spire'));
  assert.equal(spire.gold, Math.round(2190 * 28 * 1.5 / 10) * 10);
  assert.deepEqual(spire.materials, [
    { id: 'refine_stone', count: 3 }, { id: 'gargoyle_shard', count: 2 },
    { id: 'dragon_tail', count: 1 }, { id: 'flame_crown', count: 1 }
  ]);
  assert.equal(town.gold, 61320);
});

test('low steps take only gold and stones, and a failure there is harmless', () => {
  const step = plain(meveinUpgradeStep(data, 'helmet_15', 0, 'town'));
  assert.deepEqual(step.materials, [{ id: 'refine_stone', count: 1 }]);
  assert.equal(step.failure, 'safe');
  assert.equal(meveinUpgradeStep(data, 'helmet_15', 3).failure, 'drops');
});
