const fs = require('node:fs');
const { execFileSync } = require('node:child_process');

function plan(version, commits) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error('Invalid manifest version');
  const parts = version.split('.').map(Number);
  const notes = [];
  let level = 3;
  for (const message of commits) {
    const match = /^([a-z]+)(?:\([^)\n]+\))?(!)?: (.+)/.exec(message);
    if (!match) continue;
    const [, type, breaking, subject] = match;
    const major = breaking || /^BREAKING[ -]CHANGE: /m.test(message);
    const bump = major ? 0 : type === 'feat' ? 1 : type === 'fix' ? 2 : 3;
    if (bump === 3) continue;
    level = Math.min(level, bump);
    notes.push('- ' + (major ? '**Breaking change** ' : '') + subject);
  }
  if (!notes.length) return null;
  parts[level]++;
  parts.fill(0, level + 1);
  return { version: parts.join('.'), notes: notes.join('\n') };
}

function changelog(text, release) {
  const start = text.search(/^## /m);
  if (start < 0) throw Error('Missing changelog headings');
  const sections = text.slice(start).split(/(?=^## )/m);
  const manual = /^## Unreleased\s*$/m.test(sections[0])
    ? sections.shift().slice('## Unreleased'.length).trim() : '';
  return text.slice(0, start) + '## ' + release.version + '\n\n' +
    (manual || release.notes) + '\n\n' + sections.join('');
}

function prepare() {
  const manifest = fs.readFileSync('manifest.json', 'utf8');
  const { version } = JSON.parse(manifest);
  const tag = 'v' + version;
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
  git('merge-base', '--is-ancestor', 'refs/tags/' + tag, 'HEAD');
  const commits = git('log', '--no-merges', '--reverse', '--format=%B', '-z', tag + '..HEAD').split('\0');
  const release = plan(version, commits);
  if (!release) return console.log('No version bump needed.');
  const readme = fs.readFileSync('README.md', 'utf8');
  if (!readme.includes('[' + tag + ' userscript]') || !readme.includes('/' + tag + '/mevein-toolkit.user.js')) {
    throw Error('Missing versioned userscript link');
  }
  const next = 'v' + release.version;
  const history = changelog(fs.readFileSync('CHANGELOG.md', 'utf8'), release);
  fs.writeFileSync('CHANGELOG.md', history);
  fs.writeFileSync('manifest.json', manifest.replace('"version": "' + version + '"', '"version": "' + release.version + '"'));
  fs.writeFileSync('README.md', readme.replace('[' + tag + ' userscript]', '[' + next + ' userscript]')
    .replace('/' + tag + '/mevein-toolkit.user.js', '/' + next + '/mevein-toolkit.user.js'));
  execFileSync(process.execPath, ['scripts/build-userscript.cjs'], { stdio: 'inherit' });
  console.log('Prepared ' + next);
}

if (require.main === module) prepare();
module.exports = { plan, changelog };
