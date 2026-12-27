const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const files = ['src/upgrade/upgrade-data.js', 'src/loot/loot-data.js', 'src/chat/chat-model.js', 'src/core/profile-model.js'];
const model = vm.runInNewContext(files.map(name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8')).join('\n') +
  '\nmeveinProfiles', { CompressionStream, DecompressionStream, Blob, TextEncoder, TextDecoder, btoa, atob });
const example = {
  layout: { settings: { left: 500, top: 40.5 }, opacity: 75, snap: true, enabled: { gold: false, 'multi-copy': false }, collapsed: { timers: true } },
  planner: { item: 'sword_2', smith: 'guild', from: 4, characters: { Secret: { have: { refine_stone: 77 } } } },
  chat: { colors: { party: '#abcdef' }, left: null, enabled: true, text: 'Secret' },
  loot: { items: { sword_2: false, refine_stone: '#ffccee' }, groups: { boss: { on: false } } },
  alerts: { alerts: true, sound: false, lead: 30, lastKill: 'Secret' }, session: 'Secret',
  fight: { on: false, dx: -120.5, dy: 40, name: 'Secret' }, zoom: { key: 'KeyT' }, swap: { key: 'F9', on: false }
};

test('profile code round trips preferences only and preserves false and null', async () => {
  const code = await model.encode(example);
  assert.match(code, /^mtk1:[\w-]+$/);
  const result = await model.decode(' ' + code + '\n');
  assert.deepEqual(result, model.normalize(example));
  assert.equal(result.layout.settings.top, 40.5);
  assert.equal(result.loot.items.sword_2, false);
  assert.equal(result.chat.left, null);
  assert.equal(result.layout.enabled['multi-copy'], false);
  assert.equal(result.alerts.lead, 30);
  assert.equal(JSON.stringify([result.fight, result.zoom, result.swap]), '[{"on":false,"dx":-120.5,"dy":40},{"key":"KeyT"},{"key":"F9","on":false}]');
  assert.doesNotMatch(JSON.stringify(result), /Secret|characters|lastKill|session/);
});

test('v1 accepts missing options and ignores unknown keys', async () => {
  const encoded = require('node:zlib').gzipSync(JSON.stringify({ layout: { future: true }, later: 2 })).toString('base64url');
  const old = await model.decode('mtk1:' + encoded);
  assert.equal(old.layout.future, undefined);
  assert.equal(old.later, undefined);
  assert.equal(Object.keys(old.loot.items).length, 0);
  assert.equal(JSON.stringify([old.fight, old.zoom, old.swap]), '[{},{},{}]', 'the panels fall back to their defaults');
});

test('fail before applying invalid settings or corrupted, oversized and unsupported codes', async () => {
  for (const bad of [null, {}, { layout: { opacity: -1 } }, { layout: { locked: 'yes' } },
    { layout: {}, loot: { items: { sword_2: 'bad' } } }, { layout: {}, chat: { size: 99 } },
    { layout: {}, fight: { on: 1 } }, { layout: {}, fight: { dx: '5' } }, { layout: {}, zoom: { key: 'Escape' } }, { layout: {}, alerts: { lead: '10' } }]) {
    assert.throws(() => model.apply(bad));
  }
  const code = await model.encode(example);
  const huge = require('node:zlib').gzipSync(' '.repeat(70000) + '{"layout":{}}').toString('base64url');
  for (const bad of ['mtk2:AAA', 'mtk1:not-valid', code.slice(0, -5), 'mtk1:' + huge]) {
    await assert.rejects(model.decode(bad));
  }
});
