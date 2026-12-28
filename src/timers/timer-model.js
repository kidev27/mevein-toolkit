// Times are absolute milliseconds so background tabs and reloads don't pause the clock.
const meveinTimers = (() => {
  const hour = 3600000;
  // How long each boss is away. The Archangel's 20 minutes is the game client's respawn setting; the live server
  // may differ (for the Blue Dragon it did), so check it against a real kill.
  const durations = { wolf: hour, reaper: hour, angel: 20 * 60000 };
  const bosses = Object.keys(durations);

  function accountKey(label, name) {
    const login = label.match(/^Login:\s*([^·]+)\s*·/)?.[1].trim();
    return 'mevein-toolkit.timers.v1.' + (login ? 'account.' + login : 'character.' + name);
  }

  function huntSeconds(text) {
    const match = /^Your next hunt · (?:(\d+):)?(\d{1,2}):([0-5]\d)$/.exec(text);
    if (!match || Number(match[2]) > 59) return null;
    const seconds = Number(match[1] ?? 0) * 3600 + Number(match[2]) * 60 + Number(match[3]);
    return seconds > 0 && seconds <= 3600 ? seconds : null;
  }

  function event(text, name) {
    if (name && text === name + ' has started the Werewolf hunt in Ravenmoor Graveyard!') {
      return { boss: 'wolf', source: 'Personal hunt' };
    }
    if (text === 'The Demonic Reaper falls. The Crypt is still.') {
      return { boss: 'reaper', source: 'Local defeat' };
    }
    const match = /^The Demonic Reaper has been slain by ([A-Za-z0-9_]{1,32})(?:['’]s party)?!$/.exec(text);
    if (match) return { boss: 'reaper', source: 'Announcement', killer: match[1] };
    // The Archangel's fall opens the Rift of the Fallen. The game may send the dots as three periods or one ellipsis.
    if (/^Seraphiel falls(?:\.\.\.|…) behind her throne the Rift of the Fallen tears open!$/.test(text)) {
      return { boss: 'angel', source: 'Rift opened' };
    }
    return null;
  }

  function start(current, signal, now) {
    // Chat, toast and queued banner may report one defeat at different times.
    if (current?.end > now && current.source !== 'Manual') {
      if (signal.killer && !current.killer && now - current.at < 120000) {
        return { ...current, killer: signal.killer };
      }
      return current;
    }
    return { at: now, end: now + durations[signal.boss], source: signal.source, killer: signal.killer };
  }

  function syncHunt(current, seconds, now) {
    const end = now + seconds * 1000;
    if (current?.source === 'Graveyard' && Math.abs(current.end - end) < 1500) return current;
    return { at: now, end, source: 'Graveyard' };
  }

  function countdown(timer, now) {
    if (!timer || timer.at > now || timer.end <= now) return '-';
    const seconds = Math.ceil((timer.end - now) / 1000);
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }

  // Only alert on a live crossing. Loading a saved timer or resuming after
  // a long gap must not play a backlog of alerts.
  function crossing(timer, previous, now, seconds) {
    const gap = now - previous;
    if (!timer || previous < timer.at || gap > 90000) return false;
    // Browsers update a hidden tab about once a minute. Alert early when the next update would be too late.
    const reach = gap > 15000 ? now + gap : now;
    const threshold = timer.end - seconds * 1000;
    return previous < threshold && threshold <= reach && !timer.sent?.includes(seconds);
  }

  function load(raw, now) {
    const result = {};
    try {
      const saved = JSON.parse(raw);
      for (const boss of bosses) {
        const t = saved?.[boss];
        if (!Number.isSafeInteger(t?.at) || !Number.isSafeInteger(t.end) || t.at > now ||
            t.end <= t.at || t.end - t.at > hour || typeof t.source !== 'string') continue;
        result[boss] = { ...t, sent: Array.isArray(t.sent) ? t.sent : [] };
      }
    } catch { /* Ignore corrupt snapshots. */ }
    return result;
  }

  return { accountKey, huntSeconds, event, start, syncHunt, countdown, crossing, load, durations };
})();
