const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const timers = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src/timers/timer-model.js'), 'utf8') + '\nmeveinTimers');
const now = Date.UTC(2026, 11, 14, 14);
const solo = timers.event('The Demonic Reaper has been slain by Feli!', 'Hero');
const local = timers.event('The Demonic Reaper falls. The Crypt is still.', 'Hero');

test('only personal hunt starts and cooldowns count', () => {
  const start = 'Hero has started the Werewolf hunt in Ravenmoor Graveyard!';
  assert.equal(timers.event(start, 'Hero').boss, 'wolf');
  assert.equal(timers.event(start, 'Another'), null);
  assert.equal(timers.huntSeconds('Your next hunt · 1:00:00'), 3600);
  assert.equal(timers.huntSeconds('Your next hunt · 7:09'), 429);
  for (const text of ['Portal · 1:00', 'Werewolf · 3:00', 'Your next hunt · 0:89', 'Hunt: 5 / 50 · 2:04']) {
    assert.equal(timers.huntSeconds(text), null);
  }
});

test('resync replaces the estimate without drifting with sub-second rounding', () => {
  const first = timers.start(null, { source: 'Personal hunt' }, now);
  const synced = timers.syncHunt(first, 420, now + 5000);
  assert.equal(synced.end, now + 425000);
  assert.equal(timers.syncHunt(synced, 419, now + 6500), synced);
  assert.equal(timers.countdown(synced, now + 6000), '6:59');
});

test('the first defeat sets an hour even if the banner and party announcement arrive later', () => {
  const timer = timers.start(null, local, now);
  const merged = timers.start(timer, solo, now + 3000);
  const party = timers.event("The Demonic Reaper has been slain by Feli's party!", 'Hero');
  assert.equal(party.killer, 'Feli');
  assert.equal(merged.killer, 'Feli');
  assert.equal(merged.at, now);
  assert.equal(merged.end, Date.UTC(2026, 11, 14, 15));
  assert.equal(timers.start(merged, party, now + 12000), merged);
  assert.equal(timers.countdown(merged, merged.end), '-');
  assert.equal(timers.countdown(undefined, now), '-');
  assert.equal(timers.start(merged, solo, merged.end + 30000).at, merged.end + 30000);
});

test('ignore unrelated messages and chat lookalikes', () => {
  for (const text of ['The Soul Reaper has been slain by Feli!', 'The Demonic Reaper sinks back into the dark.',
    'A cold wind stirs over Ravenmoor.', 'Hero: The Demonic Reaper has been slain by Feli!', 'You arrive in The Crypt.']) {
    assert.equal(timers.event(text, 'Hero'), null);
  }
});

test("Seraphiel's fall opening the Rift of the Fallen starts a 20-minute Archangel estimate", () => {
  for (const text of ['Seraphiel falls... behind her throne the Rift of the Fallen tears open!', 'Seraphiel falls… behind her throne the Rift of the Fallen tears open!']) {
    assert.deepEqual({ ...timers.event(text, 'Hero') }, { boss: 'angel', source: 'Rift opened' });
  }
  for (const text of ['[Guild] Hero: Seraphiel falls... behind her throne the Rift of the Fallen tears open!', 'Seraphiel falls...', 'The Fallen Angel portal opened', 'Slay Archangel Seraphiel: her fall tears open the rift behind her throne.']) {
    assert.equal(timers.event(text, 'Hero'), null, text);
  }
  const kill = 'Seraphiel falls... behind her throne the Rift of the Fallen tears open!';
  const angel = timers.start(null, timers.event(kill, 'Hero'), now);
  assert.equal(angel.end - angel.at, 20 * 60000);
  assert.equal(timers.countdown(angel, now + 60000), '19:00');
  assert.equal(timers.start(angel, timers.event(kill, 'Hero'), now + 5000), angel);
  assert.equal(timers.load(JSON.stringify({ angel }), now + 600000).angel.end, angel.end);
});

test('scopes personal timers by account with a character fallback', () => {
  const account = 'Login: user1  ·  Account vault: 4 / 40 items';
  assert.equal(timers.accountKey(account, 'Hero'), timers.accountKey(account, 'Alt'));
  assert.notEqual(timers.accountKey(account, 'Hero'), timers.accountKey(account.replace('user1', 'user2'), 'Hero'));
  assert.notEqual(timers.accountKey('', 'Hero'), timers.accountKey('', 'Alt'));
});

test('persist expiry and alert markers across reloads, reject invalid timestamps', () => {
  const reaper = timers.start(null, solo, now);
  reaper.sent = [300];
  const saved = JSON.stringify({ reaper, wolf: { at: now, end: now + 3600001, source: 'Manual' } });
  const loaded = timers.load(saved, now + 3300000);
  assert.equal(loaded.wolf, undefined);
  assert.equal(timers.countdown(loaded.reaper, now + 3300000), '5:00');
  assert.equal(timers.crossing(loaded.reaper, now + 3299000, now + 3300000, 300), false);
  assert.equal(timers.load('{', now).wolf, undefined);
});

test('alerts fire on live crossings only', () => {
  const timer = timers.start(null, solo, now);
  for (const seconds of [300, 10, 0]) {
    const at = timer.end - seconds * 1000;
    assert.equal(timers.crossing(timer, at - 800, at + 200, seconds), true);
    assert.equal(timers.crossing(timer, at + 200, at + 1200, seconds), false);
    assert.equal(timers.crossing(timer, at - 91000, at, seconds), false);
    assert.equal(timers.crossing(null, at - 1000, at, seconds), false);
  }
});

test('a hidden tab that updates once a minute still alerts once, before the boss is back', () => {
  for (const seconds of [300, 10, 0]) {
    for (let offset = 0; offset < 60; offset++) {
      const timer = timers.start(null, solo, now);
      const alerts = [];
      for (let at = now + offset * 1000; at < timer.end + 300000; at += 60000) {
        if (!timers.crossing(timer, at - 60000, at, seconds)) continue;
        (timer.sent ??= []).push(seconds);
        alerts.push((timer.end - at) / 1000);
      }
      assert.equal(alerts.length, 1);
      assert.ok(alerts[0] >= seconds && alerts[0] <= seconds + 60, alerts[0] + ' seconds left');
    }
  }
});
