const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const chat = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'chat-model.js'), 'utf8') + '\nmeveinChatModel');

test('chat is opt-in and validates local preferences', () => {
  assert.equal(chat.settings('{').enabled, false);
  const prefs = chat.settings(JSON.stringify({ enabled: true, size: 80, gap: -5, opacity: 0,
    background: 'invalid', colors: { zone: '#abcdef', party: 'none', unknown: '#00ff00' } }));
  assert.equal(prefs.enabled, true);
  assert.equal(prefs.size, 24);
  assert.equal(prefs.gap, 0);
  assert.equal(prefs.opacity, 0);
  assert.equal(prefs.background, '#0a1613');
  assert.deepEqual({ ...prefs.colors }, { zone: '#abcdef' });
  assert.equal(chat.settings(JSON.stringify(prefs)).colors.zone, '#abcdef');
});

test('chat distinguishes zone senders from system lines and leaves unsupported channels alone', () => {
  assert.equal(chat.channel('', true), 'zone');
  assert.equal(chat.channel('', false), 'system');
  for (const id of ['clan', 'party', 'global', 'whisper', 'loot']) assert.equal(chat.channel(id, true), id);
  assert.equal(chat.channel('unrecognized', false), null);
});

test('fit includes tabs and typing row and bounds offscreen saved positions', () => {
  const rect = { width: 600, height: 300, left: 700, bottom: 200 };
  assert.deepEqual({ ...chat.fit(rect, 1000, 500, 80) }, { width: 600, height: 300, left: 400, bottom: 120 });
  assert.deepEqual({ ...chat.fit(rect, 240, 120, 80) }, { width: 240, height: 40, left: 0, bottom: 0 });
  assert.equal(rect.width, 600);
});

test('chat resizing stops at the minimum size and the viewport without moving the opposite corner', () => {
  const start = { left: 80, bottom: 40, width: 500, height: 200, extra: 50 };
  const resize = (edge, dx, dy) => ({ ...chat.resize(start, edge, dx, dy, 900, 600) });
  assert.deepEqual(resize('sw', 900, -600), { left: 320, bottom: 168, width: 260, height: 72 });
  assert.deepEqual(resize('sw', -900, 600), { left: 0, bottom: 0, width: 580, height: 240 });
  assert.deepEqual(resize('ne', 900, -600), { left: 80, bottom: 40, width: 820, height: 510 });
  assert.deepEqual(resize('ne', -900, 600), { left: 80, bottom: 40, width: 260, height: 72 });
});

test('mentions respect Unicode name boundaries and keywords are literal', () => {
  assert.deepEqual(Array.from('aFelí @Felí Felí_x FELÍ'.match(chat.pattern('Felí', true))), ['@Felí', 'FELÍ']);
  assert.deepEqual(Array.from('DEX +7.1% dex +7x1%'.match(chat.pattern('dex +7.1%', false))), ['DEX +7.1%']);
  assert.equal(chat.pattern('[A]*', false).test('AAA'), false);
  assert.equal(chat.settings('{"keywords":[null,{"text":"x","color":"bad"}]}').keywords.length, 0);
});
