const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const script = fs.readFileSync(path.join(root, 'mevein-toolkit.user.js'), 'utf8');
const header = name => script.match(new RegExp(`^// @${name} +(.+)$`, 'm'))?.[1];

test('installed scripts check main for updates', () => {
  const main = 'https://raw.githubusercontent.com/kidev27/mevein-toolkit/main/mevein-toolkit.user.js';
  assert.equal(header('updateURL'), main);
  assert.equal(header('downloadURL'), main);
});

test('the userscript version matches the manifest and the latest changelog entry', () => {
  const { version } = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
  assert.equal(header('version'), version);
  const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  const latest = changelog.match(/^## (?!Unreleased)(\S+)/m)[1];
  assert.equal(latest, version, 'add a CHANGELOG section for the manifest version');
});

test('the committed userscript is up to date', () => {
  execFileSync(process.execPath, [path.join(root, 'scripts/build-userscript.cjs'), '--check']);
});
