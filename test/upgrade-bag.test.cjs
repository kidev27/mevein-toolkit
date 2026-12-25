const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const context = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src/upgrade/upgrade-bag.js'), 'utf8'), context);
const { meveinBagDrop: drop, meveinBagScan: scan } = context;
const empty = () => ({ have: {}, bag: {}, refresh: [] });
const visit = (counts, page, ...stacks) => scan(counts, page,
  stacks.map((amount, index) => [String(page * 10 + index), amount ? ['stone', amount] : null]),
  { stone: 'Stone' });

test('a moved stack stays at 10 on the destination, after reload and on returning', () => {
  const a = empty();
  const b = empty();
  visit(a, 0, 10);
  visit(b, 0, 7);
  assert.ok(drop(a, '0', 0, 1));
  visit(a, 1, 10);
  assert.equal(a.have.stone, 10);
  assert.deepEqual([...a.refresh], [0]);
  const restored = JSON.parse(JSON.stringify(a));
  visit(restored, 0, 0);
  assert.equal(restored.have.stone, 10);
  assert.equal(restored.refresh.length, 0);
  assert.equal(b.have.stone, 7);
  assert.equal(b.refresh.length, 0);
});

test('split and merged stacks reconcile in either page order', () => {
  const a = empty();
  visit(a, 0, 10);
  drop(a, '0', 0, 1);
  visit(a, 1, 4);
  assert.ok(a.refresh.includes(0));
  visit(a, 0, 6);
  assert.equal(a.have.stone, 10);
  drop(a, '10', 1, 0);
  visit(a, 1, 0);
  assert.ok(a.refresh.includes(0));
  visit(a, 0, 10);
  assert.equal(a.have.stone, 10);
  assert.equal(a.refresh.length, 0);
});

test('identical stacks remain distinct and same-total slot changes are saved', () => {
  const a = empty();
  visit(a, 0, 10, 0);
  visit(a, 1, 10);
  assert.equal(a.have.stone, 20);
  assert.ok(visit(a, 0, 0, 10));
  assert.equal(visit(a, 0, 0, 10), false);
  assert.ok(drop(a, '1', 0, 1));
  visit(a, 1, 10, 10);
  assert.equal(a.have.stone, 20);
});

test('same-page drops are ignored and a rejected transfer recovers on rescan', () => {
  const a = empty();
  visit(a, 0, 10);
  assert.equal(drop(a, '0', 0, 0), false);
  assert.equal(drop(a, '1', 0, 1), false);
  drop(a, '0', 0, 1);
  visit(a, 1, 0);
  visit(a, 0, 10);
  assert.equal(a.have.stone, 10);
  assert.equal(a.refresh.length, 0);
});
