const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
// The model runs in its own context; copy its results so deepEqual compares values, not realms.
const plain = value => JSON.parse(JSON.stringify(value));
const pvp = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pvp-model.js'), 'utf8') + '\nmeveinPvp');

function state(players, { tag = 'MINE', wars = [], party = [] } = {}) {
  return {
    myId: 1, clan: { tag, openWars: wars.map(tag => ({ tag })) }, party: new Set(party),
    players: new Map(players.map(p => [p.id, { id: p.id, dead: p.dead ?? false, fx: p.fx ?? 0, level: p.level ?? 80 }])),
    names: new Map(players.map(p => [p.id, p.name])),
    tags: new Map(players.map(p => [p.id, p.tag ?? ''])),
    looks: new Map(players.map(p => [p.id, { cls: p.cls ?? 'ninja' }]))
  };
}

test('enemies: red names, guilds at war, watched guilds and players; never your party or guild', () => {
  const rules = pvp.config({ guilds: '[ohio], WOOF', players: 'Feli' });
  const view = pvp.read(state([
    { id: 2, name: 'Red', fx: pvp.fortFlag },
    { id: 3, name: 'Warrior', tag: 'WAR' },
    { id: 4, name: 'Dartusk', tag: 'OHIO' },
    { id: 5, name: 'feli' },
    { id: 6, name: 'Friend', tag: 'MINE', fx: pvp.fortFlag },
    { id: 7, name: 'Partner', tag: 'OHIO' },
    { id: 8, name: 'Gone', tag: 'OHIO', dead: true },
    { id: 9, name: 'Nobody', tag: 'ZZZ' }
  ], { wars: ['WAR'], party: [7] }));
  assert.deepEqual(plain(view.players.map(p => pvp.reason(p, view.me, rules))),
    ['flagged for PvP', 'guild war', 'watched guild', 'watched player', '', '', '', '']);
  assert.equal(pvp.reason(view.players[0], view.me, pvp.config({ flagged: false })), '');
  assert.equal(pvp.reason(view.players[1], view.me, pvp.config({ wars: false })), '');
});

test('each enemy alerts once, and again after a minute away', () => {
  const rules = pvp.config({ guilds: 'OHIO' });
  const seen = new Map();
  const here = pvp.read(state([{ id: 4, name: 'Dartusk', tag: 'OHIO', level: 93, cls: 'ninja' }]));
  const gone = pvp.read(state([]));
  assert.deepEqual(plain(pvp.arrivals(here, rules, seen, 0)), [{ name: 'Dartusk', tag: 'OHIO', level: 93, cls: 'Archer', why: 'watched guild' }]);
  assert.equal(pvp.arrivals(here, rules, seen, 30000).length, 0);
  assert.equal(pvp.arrivals(gone, rules, seen, 60000).length, 0, 'left 30s ago: remembered');
  assert.equal(pvp.arrivals(here, rules, seen, 80000).length, 0, 'back within a minute');
  pvp.arrivals(gone, rules, seen, 150000);
  assert.equal(pvp.arrivals(here, rules, seen, 150000).length, 1, 'back after more than a minute');
  assert.equal(pvp.describe({ name: 'Dartusk', tag: 'OHIO', level: 93, cls: 'Archer', why: 'guild war' }), '[OHIO] Dartusk · Lv 93 Archer · guild war');
});
