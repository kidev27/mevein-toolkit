const test = require('node:test');
const assert = require('node:assert/strict');
const { plan, changelog } = require('../scripts/prepare-release.cjs');

test('fixes bump the patch once and a scoped feature wins over fixes', () => {
  const fixes = ['fix: save counts', 'fix(bag): remove stale slots'];
  assert.equal(plan('0.6.2', fixes).version, '0.6.3');
  const release = plan('0.6.2', [...fixes, 'feat(timer): track hunts', 'docs: explain']);
  assert.equal(release.version, '0.7.0');
  assert.equal(release.notes, '- save counts\n- remove stale slots\n- track hunts');
});

test('breaking markers and footers bump major even before 1.0', () => {
  for (const message of ['feat!: change codes', 'feat(export)!: change codes',
    'refactor: change codes\n\nBREAKING CHANGE: old codes expire']) {
    assert.equal(plan('0.6.2', [message, 'feat: add timers']).version, '1.0.0');
  }
});

test('maintenance, nested examples and release commits do not trigger releases', () => {
  assert.equal(plan('0.6.2', ['docs: explain\n\nfeat: example', 'ci: publish', 'chore: clean',
    'test: add cases', 'build: release 0.6.2', 'Merge pull request #1']), null);
  assert.equal(plan('0.6.2', []), null);
});

test('preserve written release notes or generate them when absent', () => {
  const previous = '## 0.6.2\n\n- Earlier\n';
  const release = plan('0.6.2', ['fix: correct counts']);
  for (const pending of ['', '## Unreleased\n\n', '## Unreleased\n\n- Custom\n\n']) {
    const result = changelog('# Changes\n\n' + pending + previous, release);
    const note = pending.includes('Custom') ? 'Custom' : 'correct counts';
    assert.equal(result, '# Changes\n\n## 0.6.3\n\n- ' + note + '\n\n' + previous);
  }
});
