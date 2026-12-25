const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../src/wide-zoom/wide-zoom.js'), 'utf8');
const { action } = vm.runInNewContext(source + '\nmeveinGameKeys', { document: { getElementById: () => null } });

test('the zoom key warning names the game action on that key', () => {
  assert.equal(action('KeyI', null), 'Inventory');
  assert.equal(action('KeyB', null), 'Inventory', 'a second key counts too');
  for (const free of ['KeyH', 'KeyT', 'KeyU']) assert.equal(action(free, null), undefined);
});

test('keys changed in the game replace its defaults', () => {
  const changed = JSON.stringify({ mount: ['KeyH'], inventory: [] });
  assert.equal(action('KeyH', changed), 'Mount / dismount');
  assert.equal(action('KeyZ', changed), undefined, 'no longer used');
  assert.equal(action('KeyI', changed), undefined);
  for (const broken of ['{', 'null', '{"inventory":"KeyH"}']) assert.equal(action('KeyI', broken), 'Inventory');
});
