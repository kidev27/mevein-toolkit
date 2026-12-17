// Counts experience for the Gold Tracker session from the XP bar, whose title reads "EXP 1,234 / 9,000".
const meveinXp = (() => {
  const digits = text => {
    const value = Number(String(text).replace(/\D/g, ''));
    return /\d/.test(text) && Number.isSafeInteger(value) ? value : null;
  };

  // The game formats numbers for the player's language, so only the digits count.
  function read(title, levelText) {
    const match = /^EXP\s+(.+?)\s*\/\s*(.+)$/.exec(String(title ?? '').trim());
    const level = digits(levelText ?? '');
    if (!match || !level) return null;
    const exp = digits(match[1]), next = digits(match[2]);
    return exp === null || next === null ? null : { level, exp, next };
  }

  const empty = () => ({ gained: 0, lost: 0, levels: 0 });

  // Adds the change between two readings. A level-up resets the bar, so the rest of the old level counts too;
  // a drop, such as XP lost on death, counts as lost and never takes away from what was gained.
  function step(totals, last, now) {
    const next = { ...totals };
    if (now.level > last.level) {
      next.gained += Math.max(0, last.next - last.exp) + now.exp;
      next.levels += now.level - last.level;
    } else if (now.level < last.level) {
      next.lost += last.exp;
    } else if (now.exp >= last.exp) {
      next.gained += now.exp - last.exp;
    } else {
      next.lost += last.exp - now.exp;
    }
    return next;
  }

  // Milliseconds to the next level at an hourly rate, or null without enough to go on.
  function untilLevel(reading, perHour) {
    if (!reading || reading.next <= 0 || !(perHour > 0)) return null;
    return Math.max(0, reading.next - reading.exp) / perHour * 3600000;
  }

  function duration(ms) {
    const minutes = Math.ceil(ms / 60000);
    if (minutes < 1) return 'under 1m';
    if (minutes < 60) return minutes + 'm';
    const hours = Math.floor(minutes / 60);
    return hours >= 100 ? '99h+' : hours + 'h' + (minutes % 60 ? ' ' + (minutes % 60) + 'm' : '');
  }

  const valid = totals => !!totals && ['gained', 'lost', 'levels'].every(key => Number.isSafeInteger(totals[key]) && totals[key] >= 0);
  return { read, empty, step, untilLevel, duration, valid };
})();
