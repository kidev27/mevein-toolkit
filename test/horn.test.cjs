const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const horn = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src/horn/horn-model.js'), 'utf8') + '\nmeveinHorn');

test('the horn is ready when 9 in 10 of the pull are back', () => {
  assert.equal(horn.ready([]), null);
  assert.equal(horn.ready([500]), 500);
  // One late kill out of ten doesn't hold it up.
  assert.equal(horn.ready([9, 1, 2, 3, 4, 5, 6, 7, 8, 1000]), 9);
});

// Two rooms joined by a corridor, a walled-off third one, and a boss lair.
const wall = ({ x, y }) => !(x > 0 && y > 0 && x < 1400 && y < 400 && (x < 400 || (x > 600 && x < 1000) || x > 1100 || (x < 1000 && y > 150 && y < 250)));
const zone = (name, x, count, extra) => ({ name, center: { x, y: 200 }, radius: 150, count, ...extra });
const map = {
  rect: { x: 0, y: 0, w: 1400, h: 1400 }, town: null, solids: { overlaps: wall },
  zones: [zone('Left', 200, 10), zone('Right', 800, 20), zone('Lair', 1250, 1)]
};

test('the best spot reaches the most monsters and can be walked to', () => {
  const wide = horn.heat(map, 2000);
  assert.ok(Math.abs(wide.most - 30) < 0.01);
  const [x] = horn.heat(map, 300).best;
  assert.ok(x > 600 && x < 1000);
  assert.equal(wide.counts[Math.floor(200 / 10) * wide.columns + 125], -1); // Behind the wall.
});

test('no spot is picked inside a town, or on a map without monsters', () => {
  const [x] = horn.heat({ ...map, town: { city: { box: { x: 540, y: 0, w: 520, h: 400 } } } }, 300).best;
  assert.ok(x < 541);
  assert.equal(horn.heat({ ...map, zones: [] }, 300).best, null);
});

test('the map stays light inside a userscript manager, where every global name is slow to read', () => {
  let reads = 0;
  const box = new Proxy({}, { has: () => true, get: (_, name) => { reads++; return name === Symbol.unscopables ? undefined : globalThis[name]; } });
  const source = fs.readFileSync(path.join(__dirname, '..', 'src/horn/horn-model.js'), 'utf8');
  const wrapped = Function('box', `with (box) { return (() => { ${source}; return meveinHorn; })(); }`)(box);
  assert.ok(wrapped.heat(map, 300).best);
  assert.ok(reads < 10000, `${reads} global reads`); // Reading them for every monster and spot froze the game.
});
