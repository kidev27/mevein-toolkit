const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const release = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src/core/updates.js'), 'utf8') + '\nmeveinRelease');

test('only a newer stable version prompts an update', () => {
  assert.ok(release.newer('v0.10.0', 'v0.9.9'));
  assert.ok(release.newer('v1.0.0', 'v0.99.99'));
  assert.ok(release.newer('v0.10.11', 'v0.10.9'));
  for (const tag of ['v0.9.9', 'v0.10.0', 'v0.11.0-beta', 'v1.0.0/other', '', null]) {
    assert.equal(release.newer(tag, 'v0.10.0'), false);
  }
});

test('the changelog link opens that version\'s section at its tag', () => {
  assert.equal(release.changelog('kidev27/mevein-toolkit', 'v0.17.0'),
    'https://github.com/kidev27/mevein-toolkit/blob/v0.17.0/CHANGELOG.md#0170');
});

test('release metadata excludes installation instructions and rejects invalid responses', () => {
  const data = { tag_name: 'v0.11.0', body: 'New features\r\n## Install or update\r\nLinks' };
  assert.equal(release.parse(data).notes, 'New features');
  for (const invalid of [null, {}, { ...data, draft: true }, { ...data, prerelease: true }, { tag_name: 'main' }]) {
    assert.throws(() => release.parse(invalid));
  }
});

test('release notes split into plain, bold and code pieces without losing text', () => {
  const pieces = line => Array.from(release.pieces(line), piece => [...piece]);
  assert.deepEqual(pieces('**Vault gold**: click **+1M**, type `:skull:` or read [the docs](https://example.com/a).'), [
    ['strong', 'Vault gold'], ['', ': click '], ['strong', '+1M'], ['', ', type '], ['code', ':skull:'], ['', ' or read '],
    ['', 'the docs'], ['', '.']
  ]);
  for (const line of ['2 * 3 ** 4', 'a [b] c', 'one ` tick', '<b>plain</b>']) {
    assert.equal(pieces(line).map(piece => piece[1]).join(''), line);
    assert.ok(pieces(line).every(piece => !piece[0]));
  }
});
