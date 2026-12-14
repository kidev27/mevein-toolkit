const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const model = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'storage-model.js'), 'utf8') + '\nmeveinStorageModel');
const now = 5000000;
const stone = 'Refinement Stone';
const stack = (count, slot = 1) => ({ name: stone, count, slot });

function setup() {
  const records = new Map();
  const storage = { getItem: key => records.get(key), setItem: (key, value) => records.set(key, value) };
  const open = (login = 'one', character = 'A') => model.open(storage, login, character);
  const store = open();
  store.coverage(['b1', 'b2', 'p1', 'p2', 'a1', 'a2']);
  const visit = (id, ...counts) => store.observe(id, counts.map((n, i) => stack(n, i + 1)), now);
  const scanAll = () => { for (const id of store.pages.keys()) visit(id); };
  const lookup = (source = store) => source.lookup(stone, now);
  return { store, open, visit, scanAll, lookup };
}

test('10 moved across bag pages stays at 10 after destination scan, reload and return', () => {
  const { store, open, visit, scanAll, lookup } = setup();
  scanAll();
  visit('b1', 10);
  store.invalidate(['b1', 'b2']);
  visit('b2', 10);
  assert.equal(lookup().rows[0].count, 10);
  assert.equal(lookup(open()).rows[0].count, 10);
  assert.equal(model.requirement(lookup().rows, 5).status, 'Unconfirmed');
  visit('b1');
  assert.equal(lookup().display, '10');
});

test('equal stacks, splits, merges, consumption and a rejected move reconcile', () => {
  const { store, visit, scanAll, lookup } = setup();
  scanAll();
  visit('b1', 100);
  visit('b2', 100);
  assert.equal(lookup().display, '200');
  store.invalidate(['b2', 'b1']);
  visit('b2');
  visit('b1', 200);
  assert.equal(lookup().display, '200');
  visit('b1', 90, 10);
  assert.equal(lookup().display, '100');
  store.invalidate(['b1', 'b2']);
  visit('b2');
  visit('b1', 100);
  assert.equal(lookup().display, '100');
});

test('deposits and withdrawals exclude the old location until rechecked in either order', () => {
  const { store, visit, scanAll, lookup } = setup();
  scanAll();
  visit('b1', 100);
  store.invalidate(['b1', 'p1']);
  visit('p1', 100);
  assert.equal(lookup().display, '100 (partial)');
  visit('b1');
  assert.equal(lookup().display, '100');
  store.invalidate(['p1', 'b2']);
  visit('p1');
  assert.equal(lookup().display, 'Unknown');
  visit('b2', 100);
  assert.equal(lookup().display, '100');
});

test('pins and personal pages are character-specific, account pages are shared once', () => {
  const { store, open, visit, scanAll, lookup } = setup();
  scanAll();
  store.toggle(stone);
  visit('b1', 1);
  visit('p1', 2);
  visit('a1', 3);
  assert.equal(lookup(open()).display, '6');
  const other = open('one', 'B');
  assert.equal(other.find('').length, 0);
  assert.equal(lookup(other).display, '3 (partial)');
  assert.equal(lookup(open('two')).display, 'Unknown');
  assert.equal(open('two').pins.size, 0);
  const guest = open('', 'A');
  guest.observe('a1', [stack(5)], now);
  assert.equal(lookup(open('', 'B')).display, 'Unknown');
});

test('pinned names survive unknown, zero and reload, and search matches partial mixed case', () => {
  const { store, open, scanAll, lookup } = setup();
  store.toggle(stone);
  assert.equal(open().find('mEnT s')[0], stone);
  assert.equal(lookup().display, 'Unknown');
  scanAll();
  assert.equal(lookup(open()).display, '0');
  assert.equal(open().find('')[0], stone);
  store.toggle(stone);
  assert.equal(open().find('').length, 0);
});

test('only a new observation advances the timestamp and cached absence is unknown', () => {
  const { store, visit, open } = setup();
  visit('b1', 4);
  store.observe('a1', [], now + 50);
  const restored = open();
  assert.equal(restored.pages.get('b1').at, now);
  assert.equal(restored.pages.get('a1').at, now + 50);
  assert.equal(model.age(now, now + 300000), 'Recent');
  assert.equal(model.age(now, now + 300001), 'Cached');
  assert.equal(model.age(now, now + 3600000), 'Cached');
  assert.equal(model.age(now, now + 3600001), 'Outdated');
  assert.equal(restored.lookup(stone, now + 3600001).rows[1].display, 'Unknown');
});

test('planner distinguishes known shortage, withdrawal, ready, stale data and missing gold', () => {
  const { store, visit, scanAll, lookup } = setup();
  const decision = () => model.requirement(lookup().rows, 12);
  visit('b1', 4);
  assert.equal(decision().status, 'Unconfirmed');
  scanAll();
  visit('b1', 4);
  assert.equal(decision().missing, 8);
  visit('a1', 5);
  visit('p1', 3);
  assert.equal(decision().status, 'In storage');
  assert.equal(decision().withdraw, 8);
  assert.equal(model.requirement(store.lookup(stone, now + 300001).rows, 12).status, 'Unconfirmed');
  visit('b1', 12);
  assert.equal(decision().status, 'Ready');
  assert.equal(model.readiness([decision()], 1), 'Missing');
  assert.equal(model.readiness([decision(), { status: 'Unconfirmed' }], 0), 'Unconfirmed');
});

test('other open tabs refresh shared counts without sharing pins or rewriting timestamps', () => {
  const writes = new Map();
  const storage = { getItem: key => writes.get(key), setItem: (key, value) => writes.set(key, value) };
  const first = model.open(storage, 'login', 'A');
  const second = model.open(storage, 'login', 'B');
  const before = writes.size;
  first.toggle(stone);
  first.observe('a1', [stack(8)], now);
  for (const key of writes.keys()) second.sync(key);
  assert.equal(writes.size, before + 2);
  assert.equal(second.pages.get('a1').at, now);
  assert.equal(second.lookup(stone, now).rows[2].count, 8);
  assert.equal(second.pins.size, 0);
});

test('storage unavailable keeps pins and scans usable in memory', () => {
  const blocked = () => { throw Error('blocked'); };
  const store = model.open({ getItem: blocked, setItem: blocked }, 'one', 'A');
  store.observe('b1', [stack(10)], now);
  store.toggle(stone);
  assert.equal(store.persistent, false);
  assert.equal(store.find('')[0], stone);
  assert.equal(store.lookup(stone, now).rows[0].count, 10);
});
