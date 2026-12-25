const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const context = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src/gear/multi-copy-model.js'), 'utf8'), context);
const { meveinSelection, meveinSelectToggle, meveinSelectAdd, meveinSelectRange, meveinSelectionText } = context;
const item = (ref, code = `mv1:ring_15:u${ref}`) => ({ ref, code });

test('a click picks an item and a second click unpicks it, in the order picked', () => {
  const selection = meveinSelection();
  assert.equal(meveinSelectToggle(selection, item('3')), 'added');
  assert.equal(meveinSelectToggle(selection, item('cv:1', 'mv1:bow_17:u2')), 'added');
  assert.equal(meveinSelectionText(selection), 'mv1:ring_15:u3 mv1:bow_17:u2');
  assert.equal(meveinSelectToggle(selection, item('3')), 'removed');
  assert.equal(meveinSelectionText(selection), 'mv1:bow_17:u2');
});

test('at most 25 items, the most one /viewgear image shows', () => {
  const selection = meveinSelection();
  const result = meveinSelectAdd(selection, Array.from({ length: 30 }, (_, i) => item(String(i))));
  assert.deepEqual({ ...result }, { added: 25, full: 5 });
  assert.equal(meveinSelectToggle(selection, item('99')), 'full');
  // Already picked items are skipped, not counted against the limit.
  assert.deepEqual({ ...meveinSelectAdd(selection, [item('0')]) }, { added: 0, full: 0 });
});

test('shift-click picks the range between two items in either direction, on the same page only', () => {
  const refs = ['0', '1', '2', '3', '4'];
  assert.deepEqual([...meveinSelectRange(refs, '1', '3')], ['1', '2', '3']);
  assert.deepEqual([...meveinSelectRange(refs, '4', '2')], ['2', '3', '4']);
  assert.deepEqual([...meveinSelectRange(refs, '40', '2')], []);
});
