// Runs in the page world. While Enemy Cast Bars is on, draws under each enemy player: a small bar with the skill
// they're casting and its time left, and the skills they've used that are still on cooldown. Enemies are the players
// the game itself lets you attack right now. Casts come from the player data the game already has; skill uses come
// from the game's own "skill" messages, read without changing them. Sends nothing.
(() => {
  const root = document.documentElement;
  const game = document.getElementById('game');
  if (!game || document.getElementById('mtk-cast-layer')) return;
  const page = typeof unsafeWindow === 'undefined' ? window : unsafeWindow;
  const client = () => page.m2;
  // Each class's skills in the game's slot order (client build e655c4af1511): id, name, cast time and cooldown in
  // seconds. Cooldowns don't change with skill level, except Battle Cry's (marked approximate).
  const skills = {
    warrior: [['gale_slash', 'Gale Slash', .4, 5], ['triple_sweep', 'Triple Sweep', 0, 8], ['charge', 'Bull Rush', 0, 6], ['battle_cry', 'Battle Cry', .5, 60], ['sword_strike', 'Sword Strike', .3, 12]],
    ninja: [['twin_arrows', 'Piercing Shot', 0, 6], ['poison_arrow', 'Venom Fan', .25, 4], ['arrow_rain', 'Rain of Arrows', .6, 7], ['snare_shot', 'Leap Shot', 0, 14], ['bear_trap', 'Bear Trap', 0, 12]],
    sigil: [['soul_rend', 'Soul Rend', 0, 3.5], ['hex_bolt', 'Hex Bolt', .5, 16], ['dread_aura', 'Dread Aura', 0, 12], ['shadow_strike', 'Shadow Strike', 0, 12], ['flame_spirit', 'Flame Spirit', 0, 5]],
    shaman: [['flying_talisman', 'Spellbind', 0, 14], ['blessing', 'Storm Rush', 0, 16], ['shooting_dragon', 'Spirit Wisp', 0, 10], ['swiftness', 'Spirit Seal', .3, 12], ['heavens_lightning', "Heaven's Lightning", 0, 0]],
    necromancer: [['reaping_cleave', 'Reaping Cleave', 0, 4], ['soul_tether', 'Soul Tether', .3, 12], ['master_of_death', 'Master of Death', .25, 30], ['death_mist', 'Death Mist', .3, 20], ['raise_skeleton', 'Raise Skeleton', 0, 0]],
    shinobi: [['backstab', 'Backstab', 0, 6], ['shadow_dash', 'Shadow Dash', 0, 8], ['smoke_bomb', 'Smoke Bomb', .3, 16], ['poison_cloud', 'Poisonous Cloud', .25, 12], ['vanish', 'Vanish', .5, 15]],
    wizard: [['ice_bolt', 'Ice Bolt', .5, 4], ['frost_nova', 'Frost Nova', 0, 15], ['fire_wall', 'Meteor', .4, 16], ['polymorph', 'Polymorph', .6, 22], ['black_hole', 'Levitation', 0, 75]]
  };
  const byId = new Map(Object.values(skills).flat().map(skill => [skill[0], skill]));
  const approximate = new Set(['battle_cry']);
  const mounting = 1 << 14;
  // The game packs the skill slot into a player's status bits.
  const slot = fx => (fx >> 12 & 3) | (fx >> 22 & 1) << 2;

  // Skill uses: player id → skill id → time it's ready again (performance.now() seconds).
  const ready = new Map();
  function used(id, skill) {
    const info = byId.get(skill);
    if (!info || !(info[3] > 0) || id === undefined) return;
    const now = performance.now() / 1000;
    let mine = ready.get(id);
    if (!mine) ready.set(id, mine = new Map());
    // One skill can send several messages (a hit, then its after-effects): count the first.
    if ((mine.get(skill) ?? 0) - info[3] + 1 > now) return;
    mine.set(skill, now + info[3]);
  }
  function listen(socket) {
    socket.addEventListener('message', event => {
      if (typeof event.data !== 'string' || !event.data.includes('"skill"')) return;
      let message;
      try { message = JSON.parse(event.data); } catch { return; }
      const list = message?.t === 'b' && Array.isArray(message.m) ? message.m : [message];
      for (const item of list) if (item?.t === 'skill') used(item.id, item.s);
    });
  }
  // Watch sockets the game opens from now on. The game connects when you log in, after the Toolkit loads.
  const Socket = page.WebSocket;
  if (typeof Socket === 'function' && !Socket.mtkWatched) {
    const Watched = function (...args) {
      const socket = new Socket(...args);
      try { listen(socket); } catch { /* Never break the game's connection. */ }
      return socket;
    };
    Watched.prototype = Socket.prototype;
    Object.setPrototypeOf(Watched, Socket);
    Watched.mtkWatched = true;
    page.WebSocket = Watched;
  }

  const layer = document.createElement('div');
  layer.id = 'mtk-cast-layer';
  layer.setAttribute('aria-hidden', 'true');
  game.after(layer);
  const nodes = [];
  function node(index) {
    if (nodes[index]) return nodes[index];
    const item = document.createElement('div');
    item.innerHTML = '<div class="cast"><i><b></b></i><span><em></em><small></small></span></div><p></p>';
    layer.append(item);
    nodes.push(item);
    return item;
  }
  const set = (element, text) => { if (element.textContent !== text) element.textContent = text; };

  function draw() {
    requestAnimationFrame(draw);
    let count = 0;
    const m2 = client(), s = m2?.state, cam = m2?.cam, zoom = m2?.zoom;
    const now = performance.now() / 1000;
    if (root.hasAttribute('data-mtk-cast-bars') && s?.players?.values && Number.isFinite(cam?.x) && zoom > 0) {
      for (const player of s.players.values()) {
        if (player.dead) continue;
        // Never yourself: by id, and by name in case the game lists you as another player.
        if (String(player.id) === String(s.myId) || (s.myName && s.names?.get?.(player.id) === s.myName)) continue;
        if (typeof s.foePlayer === 'function' && !s.foePlayer(player.id)) continue;
        const casting = player.cast >= 0 && !(player.fx & mounting);
        const cooldowns = [];
        const mine = ready.get(player.id);
        if (mine) {
          for (const [skill, at] of mine) {
            if (at <= now) { mine.delete(skill); continue; }
            cooldowns.push([byId.get(skill)[1], at - now, approximate.has(skill)]);
          }
        }
        if (!casting && !cooldowns.length) continue;
        const pos = s.remotePos?.(player, now)?.pos;
        if (!Number.isFinite(pos?.x)) continue;
        const x = innerWidth / 2 + (pos.x - cam.x) * zoom;
        const y = innerHeight / 2 + (pos.y - cam.y) * zoom;
        if (x < -80 || x > innerWidth + 80 || y < -60 || y > innerHeight + 40) continue;
        const item = node(count++);
        item.hidden = false;
        item.style.transform = `translate(${Math.round(x)}px, ${Math.round(y + 12 * zoom)}px)`;
        const cast = item.firstChild;
        cast.hidden = !casting;
        if (casting) {
          const [, name, time] = skills[s.looks?.get?.(player.id)?.cls]?.[slot(player.fx)] ?? [, 'Casting', 0];
          const done = Math.max(0, Math.min(1, player.cast));
          cast.querySelector('b').style.width = `${done * 100}%`;
          set(cast.querySelector('em'), name);
          set(cast.querySelector('small'), time > 0 ? `${((1 - done) * time).toFixed(1)}s` : '');
        }
        const text = cooldowns.sort((a, b) => a[1] - b[1])
          .map(([name, left, rough]) => `${name} ${rough ? '~' : ''}${left < 10 ? left.toFixed(1) : Math.ceil(left)}`).join('\n');
        set(item.lastChild, text);
        item.lastChild.hidden = !text;
        item.classList.toggle('casting', casting);
      }
    }
    for (let i = count; i < nodes.length; i++) nodes[i].hidden = true;
    // Forget players who left long ago.
    if (ready.size > 200) for (const [id, mine] of ready) if (![...mine.values()].some(at => at > now)) ready.delete(id);
  }
  requestAnimationFrame(draw);
})();
