const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const files = ['src/upgrade/upgrade-data.js', 'src/loot/loot-data.js', 'src/chat/chat-model.js', 'src/core/profile-model.js'];
const model = vm.runInNewContext(files.map(name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8')).join('\n') +
  '\nmeveinProfiles', { CompressionStream, DecompressionStream, Blob, TextEncoder, TextDecoder, btoa, atob });
const example = {
  layout: { settings: { left: 500, top: 40.5 }, opacity: 75, snap: true, enabled: { gold: false }, collapsed: { timers: true } },
  planner: { item: 'sword_2', smith: 'guild', from: 4, characters: { Secret: { have: { refine_stone: 77 } } } },
  chat: { colors: { party: '#abcdef' }, left: null, enabled: true, text: 'Secret' },
  loot: { items: { sword_2: false, refine_stone: '#ffccee' }, groups: { boss: { on: false } } },
  alerts: { alerts: true, sound: false, lastKill: 'Secret' }, session: 'Secret'
};

test('profile code round trips preferences only and preserves false and null', async () => {
  const code = await model.encode(example);
  assert.match(code, /^mtk1:[\w-]+$/);
  const result = await model.decode(' ' + code + '\n');
  assert.deepEqual(result, model.normalize(example));
  assert.equal(result.layout.settings.top, 40.5);
  assert.equal(result.loot.items.sword_2, false);
  assert.equal(result.chat.left, null);
  assert.doesNotMatch(JSON.stringify(result), /Secret|characters|lastKill|session/);
});

test('v1 accepts missing options and ignores unknown keys', async () => {
  const encoded = require('node:zlib').gzipSync(JSON.stringify({ layout: { future: true }, later: 2 })).toString('base64url');
  const old = await model.decode('mtk1:' + encoded);
  assert.equal(old.layout.future, undefined);
  assert.equal(old.later, undefined);
  assert.equal(Object.keys(old.loot.items).length, 0);
});

test('fail before applying invalid settings or corrupted, oversized and unsupported codes', async () => {
  for (const bad of [null, {}, { layout: { opacity: -1 } }, { layout: { locked: 'yes' } },
    { layout: {}, loot: { items: { sword_2: 'bad' } } }, { layout: {}, chat: { size: 99 } }]) {
    assert.throws(() => model.apply(bad));
  }
  const code = await model.encode(example);
  const huge = require('node:zlib').gzipSync(' '.repeat(70000) + '{"layout":{}}').toString('base64url');
  for (const bad of ['mtk2:AAA', 'mtk1:not-valid', code.slice(0, -5), 'mtk1:' + huge]) {
    await assert.rejects(model.decode(bad));
  }
});
