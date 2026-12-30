// Checks the gear export against tooltips read from the live game. Run with: node --test
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const context = {};
for (const file of ['src/gear/gear-export-data.js', 'src/gear/gear-export-code.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
}
const { meveinGearCode, meveinCopyText, meveinCharacterCode } = vm.runInNewContext('({ meveinGearCode, meveinCopyText, meveinCharacterCode })', context);
const data = vm.runInNewContext('MEVEIN_GEAR_DATA', context);
const read = file => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', file), 'utf8'));
const { _about, ...tooltips } = read('equipped-tooltips.json');
const companions = read('companion-tooltips.json');
const expected = read('loadout-v2.json');
// The shared example payload: the gear codes were accepted and rendered by the bot.
const codes = Object.fromEntries(expected.equipment.map(({ slot, code }) => [slot, code]));
const allTooltips = { ...tooltips, mount: companions.mount, pet: companions.pet };

test('turns each live tooltip into the share code the bot accepted', () => {
  for (const [slot, lines] of Object.entries(tooltips)) {
    assert.equal(meveinGearCode(data, slot, lines).code, codes[slot], slot);
  }
});

test('copies an item on sale at a stall, whose tooltip starts with the price', () => {
  const item = ['Bloodstone Ring +6', 'Ring', 'Legendary 99% · Red tier · Requires level 65', '', 'Max HP +137', 'Max MP +128', '',
    '✦ DEX +16 72%', '✦ Defense +36 66%', '✦ Min Damage +7 64%', '✦ Max Damage +9 88%', '', 'Jewel slot 0 / 2', '',
    'Upgrade level +6 / +9 Bonuses 4 / 4'];
  const rows = ['175,000,000 gold', ...item].map((text, index) => ({ text, title: index === 1 }));
  const code = vm.runInNewContext('meveinItemCode(data, ["ring_15", "ring"], meveinItemLines(rows))', Object.assign(context, { data, rows }));
  assert.match(code, /^mv1:ring_15:q99:u6:bdex@72=16:/);
});

test('copies the share codes in slot order, after the character code when there is one', () => {
  const equipment = Object.entries(allTooltips).reverse().map(([slot, lines]) => ({ slot, code: meveinGearCode(data, slot, lines).code }));
  const gear = expected.equipment.map(({ code }) => code).join(' ');
  assert.equal(meveinCopyText(data, equipment, null), gear);
  assert.equal(meveinCopyText(data, equipment, 'mvc1:sigil:l83'), `mvc1:sigil:l83 ${gear}`);
});

// The Character window's text, as the game writes it (see readCharacter in gear-export.js).
const tip = (main, points, extra = '') => [main, ...(points ? [`${points} points put in`] : []), ...(extra ? [extra] : [])].join('\n');
const characterWindow = {
  name: 'legend27',
  sub: 'Level 83 Dark Sigil',
  attributes: [tip('Per point: +1 Max HP'), tip('Per point: +3 Max HP', 0), tip('Per point: +0.05% critical chance'),
    tip('Per point: +0.1% critical chance, +4 Max MP\nBloodline: also +0.6 Min and Max Damage', 246),
    tip('Per point: +4 Max MP', '1,005'), tip('Per point: +0.04% critical chance', 0, 'Guild Lucky perk: +3%')],
  glory: '5,120'
};

test('reads the class, level, points put in, glory tier, Lucky rank and name from the Character window', () => {
  assert.equal(meveinCharacterCode(data, characterWindow), 'mvc1:sigil:l83:int246:wis1005:glory3:perk-luck3:name-legend27');
  assert.equal(meveinCharacterCode(data, { ...characterWindow, name: 'Kinu Ōno', glory: '' }), 'mvc1:sigil:l83:int246:wis1005:perk-luck3:name-Kinu%20%C5%8Cno');
  assert.equal(meveinCharacterCode(data, { ...characterWindow, sub: 'Level 1 Archer', attributes: characterWindow.attributes.map(() => 'Per point'), glory: '0' }),
    'mvc1:ninja:l1:name-legend27');
});

test('leaves the character out when the characterWindow was never opened or reads differently', () => {
  assert.equal(meveinCharacterCode(data, { name: '', sub: '', attributes: [], glory: '' }), null);
  assert.equal(meveinCharacterCode(data, { ...characterWindow, sub: 'Niveau 83 Sigil sombre' }), null);
  assert.equal(meveinCharacterCode(data, { ...characterWindow, attributes: characterWindow.attributes.slice(1) }), null);
});

test('keeps fractional quality, ancient and switched-off bonuses, and +0 jewels', () => {
  const lines = ['Crimson Heart +9', 'Necklace', 'Legendary  99.4375%  ·  Red tier  ·  Requires level 65', '',
    '✸ Critical Chance +1.4%  50%', '✦ STA +13  67% (off)', '', '◆ Jewel: Jade (+0.5% critical chance)', 'Jewel slot 1 / 1', '',
    'Upgrade level  +9 / +9      Bonuses 2 / 4      Gear Score 1,234'];
  assert.equal(meveinGearCode(data, 'necklace', lines).code, 'mv1:necklace_15:q99.4375:u9:bcrit@50=0.014:bsta@67=13:jjade+0=0.005');
});

test('counts empty jewel slots as read', () => {
  // A live Crimson Aegis with two open, empty jewel slots.
  const lines = ['Crimson Aegis +5', 'Armor', 'Legendary  99%  ·  Red tier  ·  Requires level 65', '',
    'Defense +220', 'Max HP +180', '', '✦ DEX +36  91%', '✦ STA +37  95%', '✦ Critical Chance +3.9%  87%',
    '✦ Min Damage +11  69%', '', '◇ Empty jewel slot', '◇ Empty jewel slot', 'Jewel slot 2 / 2', '',
    'Upgrade level  +5 / +9      Bonuses 4 / 4', 'Corruption: 3'];
  const code = 'mv1:armor_15:q99:u5:c3:bdex@91=36:bsta@95=37:bcrit@87=0.039:bmindmg@69=11';
  assert.equal(meveinGearCode(data, 'armor', lines).code, code);
  const oneFilled = lines.with(12, '◆ Jewel: Sapphire +4 (+27 INT)');
  assert.equal(meveinGearCode(data, 'armor', oneFilled).code, `${code}:jsapphire+4=27`);
  assert.throws(() => meveinGearCode(data, 'armor', lines.filter((line, index) => index !== 13)), /every jewel/);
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

test('reads mounts and pets: upgrade level, bonus lines, and a pet with its own name', () => {
  assert.equal(meveinGearCode(data, 'mount', companions.mount).code, codes.mount);
  assert.equal(meveinGearCode(data, 'pet', companions.pet).code, codes.pet);
  // A pet without a name of its own shows the item name as its title.
  const unnamed = companions.pet.slice(1);
  assert.equal(meveinGearCode(data, 'pet', unnamed).code, codes.pet);
  // The pet's own name can match another item; the item name on the next line wins.
  assert.equal(meveinGearCode(data, 'pet', companions.pet.with(0, 'Fire Wolf Pup')).code, codes.pet);
  // Any star dingbat marks a bonus line.
  assert.equal(meveinGearCode(data, 'mount', companions.mount.map(line => line.replace('✸', '✦'))).code, codes.mount);
  const bare = ['Mule', 'Level +0 / +9', 'Bonuses 0 / 4 (like level 20 gear)'];
  assert.equal(meveinGearCode(data, 'mount', bare).code, 'mv1:mount_pony:u0');
});

test('refuses mount and pet tooltips it cannot read for sure', () => {
  const { mount, pet } = companions;
  assert.throws(() => meveinGearCode(data, 'mount', mount.filter(line => !line.includes('STA'))), /every bonus/);
  assert.throws(() => meveinGearCode(data, 'mount', mount.filter(line => !line.startsWith('Bonuses'))), /every bonus/);
  assert.throws(() => meveinGearCode(data, 'mount', mount.with(0, 'Fire Wolf +6')), /two different upgrade levels/);
  assert.throws(() => meveinGearCode(data, 'mount', mount.filter(line => !line.startsWith('Level'))), /upgrade level/);
  assert.throws(() => meveinGearCode(data, 'pet', mount), /Fire Wolf isn't a pet/);
  assert.throws(() => meveinGearCode(data, 'pet', pet.with(1, 'Shadow Pup')), /isn't in the toolkit's item list/);
  // Only a mount or pet the list doesn't know may be left out of a copy.
  assert.throws(() => meveinGearCode(data, 'pet', pet.with(1, 'Shadow Pup')), { unlisted: true });
  assert.throws(() => meveinGearCode(data, 'pet', ['Bloodstone Ring', 'Bloodstone Ring', 'Bonuses 0 / 4']), { unlisted: false });
  assert.throws(() => meveinGearCode(data, 'pet', ['loup', 'Louveteau', 'Bonus 4 / 4']), /isn't in English/);
  assert.throws(() => meveinGearCode(data, 'pet', pet.map(line => line.replace('INT', 'Mana'))), /Couldn't read the bonus/);
});

test('Inspect uses only the visible identity and falls back to gear alone for an unknown class', () => {
  const inspect = vm.runInNewContext('meveinInspectCode', context);
  assert.equal(inspect(data, 'River 2', 'Level 83 Dark Sigil'), 'mvc1:sigil:l83:name-River%202');
  assert.equal(inspect(data, 'River', 'Level 83 Unknown'), null);
  assert.equal(inspect(data, '', 'Level 83 Dark Sigil'), null);
});
