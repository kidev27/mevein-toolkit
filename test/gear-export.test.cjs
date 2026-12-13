// Checks the gear export against tooltips read from the live game. Run with: node --test
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const context = {};
for (const file of ['gear-export-data.js', 'gear-export-code.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
}
const { meveinGearCode, meveinLoadout } = vm.runInNewContext('({ meveinGearCode, meveinLoadout })', context);
const data = vm.runInNewContext('MEVEIN_GEAR_DATA', context);
const read = file => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', file), 'utf8'));
const { _about, ...tooltips } = read('equipped-tooltips.json');
const expected = read('loadout-v1.json');
// The bot accepted and rendered each of these codes; they are the shared example payload.
const codes = Object.fromEntries(expected.equipment.map(({ slot, code }) => [slot, code]));

test('turns each live tooltip into the share code the bot accepted', () => {
  for (const [slot, lines] of Object.entries(tooltips)) {
    assert.equal(meveinGearCode(data, slot, lines).code, codes[slot], slot);
  }
});

test('builds the version 1 export in slot order, whatever order the slots were read in', () => {
  const equipment = Object.entries(tooltips).map(([slot, lines]) => ({ slot, code: meveinGearCode(data, slot, lines).code }));
  assert.deepEqual(JSON.parse(meveinLoadout(data, equipment)), expected);
});

test('keeps fractional quality, ancient and switched-off bonuses, and +0 jewels', () => {
  const lines = ['Crimson Heart +9', 'Necklace', 'Legendary  99.4375%  ·  Red tier  ·  Requires level 65', '',
    '✸ Critical Chance +1.4%  50%', '✦ STA +13  67% (off)', '', '◆ Jewel: Jade (+0.5% critical chance)', 'Jewel slot 1 / 1', '',
    'Upgrade level  +9 / +9      Bonuses 2 / 4      Gear Score 1,234'];
  assert.equal(meveinGearCode(data, 'necklace', lines).code, 'mv1:necklace_15:q99.4375:u9:bcrit@50=0.014:bsta@67=13:jjade+0=0.005');
});

test('refuses tooltips it cannot read for sure', () => {
  const helmet = tooltips.helmet;
  const without = drop => helmet.filter(line => !line.startsWith(drop));
  assert.throws(() => meveinGearCode(data, 'helmet', without('✦ Min Damage')), /every bonus/);
  assert.throws(() => meveinGearCode(data, 'helmet', without('Epic')), /quality/);
  assert.throws(() => meveinGearCode(data, 'boots', helmet), /isn't a boots item/);
  assert.throws(() => meveinGearCode(data, 'boots', tooltips.boots.filter(line => !line.startsWith('◆'))), /every jewel/);
  assert.throws(() => meveinGearCode(data, 'helmet', helmet.map(line => line.replace('Min Damage', 'Mana Burn'))), /Couldn't read the bonus/);
  assert.throws(() => meveinGearCode(data, 'helmet', ['Casque de Crimson +5', 'Casque', 'Niveau +5']), /isn't in English/);
  assert.throws(() => meveinGearCode(data, 'helmet', ['Unknown Hat +1', 'Helmet', 'Upgrade level  +1 / +9']), /isn't in the toolkit's item list/);
});
