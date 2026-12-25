const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const xp = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src/tracker/xp-model.js'), 'utf8') + '\nmeveinXp');

test('the XP bar is read in any number format', () => {
  assert.deepEqual({ ...xp.read('EXP 1,234,567 / 9,000,000', '86') }, { level: 86, exp: 1234567, next: 9000000 });
  assert.deepEqual({ ...xp.read('EXP 1 234 567 / 9.000.000', '86') }, { level: 86, exp: 1234567, next: 9000000 });
  for (const [title, level] of [['', '86'], ['EXP 12', '86'], ['EXP 1 / 2', ''], ['HP 1 / 2', '5']]) {
    assert.equal(xp.read(title, level), null);
  }
});

test('gains, level-ups and deaths are counted apart', () => {
  let totals = xp.empty();
  totals = xp.step(totals, { level: 85, exp: 100, next: 1000 }, { level: 85, exp: 400, next: 1000 });
  assert.deepEqual({ ...totals }, { gained: 300, lost: 0, levels: 0 });
  // Level-up: the rest of level 85 plus what's already into 86.
  totals = xp.step(totals, { level: 85, exp: 900, next: 1000 }, { level: 86, exp: 50, next: 2000 });
  assert.deepEqual({ ...totals }, { gained: 450, lost: 0, levels: 1 });
  // A death takes XP away: it counts as lost and gains stay.
  totals = xp.step(totals, { level: 86, exp: 50, next: 2000 }, { level: 86, exp: 20, next: 2000 });
  assert.deepEqual({ ...totals }, { gained: 450, lost: 30, levels: 1 });
});

test('time to the next level needs a rate and a level to reach', () => {
  assert.equal(xp.untilLevel({ level: 86, exp: 1000, next: 5200 }, 4200), 3600000);
  assert.equal(xp.untilLevel({ level: 86, exp: 1000, next: 5200 }, 0), null);
  assert.equal(xp.untilLevel({ level: 120, exp: 0, next: 0 }, 4200), null);
  assert.equal(xp.duration(70 * 60000), '1h 10m');
  assert.equal(xp.duration(60 * 60000), '1h');
  assert.equal(xp.duration(12 * 60000 - 1000), '12m');
  assert.equal(xp.duration(10000), '1m');
  assert.equal(xp.duration(0), 'under 1m');
  assert.ok(xp.valid({ gained: 1, lost: 0, levels: 0 }) && !xp.valid({ gained: -1, lost: 0, levels: 0 }) && !xp.valid(null));
});
