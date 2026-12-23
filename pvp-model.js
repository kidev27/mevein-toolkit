// Decides which nearby players are enemies worth an alert. Reads only what the game already shows on screen.
const meveinPvp = (() => {
  const classes = {
    warrior: 'Warrior', ninja: 'Archer', sigil: 'Dark Sigil', shaman: 'Songweaver',
    necromancer: 'Necromancer', shinobi: 'Ninja', wizard: 'Wizard'
  };
  // The game's status bit for a player its fort has flagged for PvP (shown as a red name).
  const fortFlag = 2048;
  // A player who leaves the screen for this long alerts again when they come back.
  const forgetAfter = 60000;

  const clean = text => String(text ?? '').trim().replace(/^\[|\]$/g, '').toLowerCase();
  function list(text) {
    return [...new Set(String(text ?? '').split(/[\s,]+/).map(clean).filter(Boolean))];
  }

  function config(raw) {
    return {
      flagged: raw?.flagged !== false,
      wars: raw?.wars !== false,
      guilds: list(Array.isArray(raw?.guilds) ? raw.guilds.join(',') : raw?.guilds),
      players: list(Array.isArray(raw?.players) ? raw.players.join(',') : raw?.players)
    };
  }

  /**
   * Why a player is an enemy, or '' if they aren't. Your party and your own guild never count.
   * `me` holds the current character's guild tag, party ids and guilds at war.
   */
  function reason(player, me, rules) {
    if (!player || player.dead || player.id === me.id || me.party.has(player.id)) return '';
    const tag = clean(player.tag);
    if (tag && tag === clean(me.tag)) return '';
    if (rules.players.includes(clean(player.name))) return 'watched player';
    if (tag && rules.guilds.includes(tag)) return 'watched guild';
    if (tag && rules.wars && me.wars.some(war => clean(war) === tag)) return 'guild war';
    if (rules.flagged && (player.fx & fortFlag) !== 0) return 'flagged for PvP';
    return '';
  }

  /** Reads the game's state into plain players and the current character's side. */
  function read(state) {
    const me = {
      id: state.myId,
      tag: state.clan?.tag ?? '',
      party: typeof state.party?.has === 'function' ? state.party : new Set(),
      wars: (state.clan?.openWars ?? []).map(war => war?.tag).filter(Boolean)
    };
    const players = [];
    for (const player of state.players?.values?.() ?? []) {
      const look = state.looks?.get?.(player.id);
      players.push({
        id: player.id, dead: player.dead, fx: player.fx ?? 0, level: player.level,
        name: state.names?.get?.(player.id) ?? '', tag: state.tags?.get?.(player.id) ?? '',
        cls: classes[look?.cls] ?? ''
      });
    }
    return { me, players };
  }

  /**
   * Returns the enemies who just came on screen. `seen` maps player id to when they were last on screen,
   * and is updated in place so each enemy alerts once until they've been gone for a minute.
   */
  function arrivals(view, rules, seen, now) {
    const fresh = [];
    for (const player of view.players) {
      const why = reason(player, view.me, rules);
      if (!why) continue;
      const last = seen.get(player.id);
      if (last === undefined || now - last > forgetAfter) {
        fresh.push({ name: player.name, tag: player.tag, level: player.level, cls: player.cls, why });
      }
      seen.set(player.id, now);
    }
    for (const [id, last] of seen) if (now - last > forgetAfter) seen.delete(id);
    return fresh;
  }

  /** One line for the alert: "[OHIO] Dartusk · Lv 93 Archer · guild war". */
  function describe(enemy) {
    const who = (enemy.tag ? '[' + enemy.tag + '] ' : '') + (enemy.name || 'Someone');
    const what = [enemy.level ? 'Lv ' + enemy.level : '', enemy.cls].filter(Boolean).join(' ');
    return [who, what, enemy.why].filter(Boolean).join(' · ');
  }

  return { config, reason, read, arrivals, describe, classes, fortFlag, forgetAfter };
})();
