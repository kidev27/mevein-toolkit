const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { names, replace } = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src/chat/emoji.js'), 'utf8') +
  '\nmeveinEmoji', { document: { getElementById: () => null } });

test('every code has a name and an emoji', () => {
  for (const [name, emoji] of Object.entries(names)) {
    assert.match(name, /^[a-z0-9_]+$/);
    assert.match(emoji, /^\p{Extended_Pictographic}\uFE0F?$/u, name);
  }
});

test('codes become emojis, closed or as a word of their own', () => {
  assert.equal(replace('nice :skull::SKULL: :fire'), 'nice 💀💀 🔥');
  assert.equal(replace(':skull'), '💀');
  assert.equal(replace('rip:skull:'), 'rip💀');
});

test('other text with colons is left alone', () => {
  for (const text of ['WTS: bow', 'at 12:30:45', 'a:skull', ':skulls', ':nope:', ':D :)', ':constructor:', 'https://x.com', 'price:100'])
    assert.equal(replace(text), text);
});
