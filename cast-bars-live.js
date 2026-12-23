// Runs in the page world. While Enemy Cast Bars is on, draws a bar with the skill's name and time left under each
// enemy player who is casting: the players the game itself lets you fight right now. The game sends each player's
// cast progress and skill slot and draws only a small unlabelled bar. Reads only; sends nothing.
(() => {
  const root = document.documentElement;
  const game = document.getElementById('game');
  if (!game || document.getElementById('mtk-cast-layer')) return;
  const client = () => (typeof unsafeWindow === 'undefined' ? window : unsafeWindow).m2;
  // Each class's skills in the game's slot order (client build e655c4af1511), with the cast time in seconds.
  const skills = {
    warrior: [['Gale Slash', .4], ['Triple Sweep', 0], ['Bull Rush', 0], ['Battle Cry', .5], ['Sword Strike', .3]],
    ninja: [['Piercing Shot', 0], ['Venom Fan', .25], ['Rain of Arrows', .6], ['Leap Shot', 0], ['Bear Trap', 0]],
    sigil: [['Soul Rend', 0], ['Hex Bolt', .5], ['Dread Aura', 0], ['Shadow Strike', 0], ['Flame Spirit', 0]],
    shaman: [['Spellbind', 0], ['Storm Rush', 0], ['Spirit Wisp', 0], ['Spirit Seal', .3], ["Heaven's Lightning", 0]],
    necromancer: [['Reaping Cleave', 0], ['Soul Tether', .3], ['Master of Death', .25], ['Death Mist', .3], ['Raise Skeleton', 0]],
    shinobi: [['Backstab', 0], ['Shadow Dash', 0], ['Smoke Bomb', .3], ['Poisonous Cloud', .25], ['Vanish', .5]],
    wizard: [['Ice Bolt', .5], ['Frost Nova', 0], ['Meteor', .4], ['Polymorph', .6], ['Levitation', 0]]
  };
  const mounting = 1 << 14;
  // The game packs the skill slot into a player's status bits.
  const slot = fx => (fx >> 12 & 3) | (fx >> 22 & 1) << 2;

  const layer = document.createElement('div');
  layer.id = 'mtk-cast-layer';
  layer.setAttribute('aria-hidden', 'true');
  game.after(layer);
  const bars = [];
  function bar(index) {
    if (bars[index]) return bars[index];
    const node = document.createElement('div');
    node.innerHTML = '<i><b></b></i><span><em></em><small></small></span>';
    layer.append(node);
    bars.push(node);
    return node;
  }

  function draw() {
    requestAnimationFrame(draw);
    let used = 0;
    const m2 = client(), s = m2?.state, cam = m2?.cam, zoom = m2?.zoom;
    if (root.hasAttribute('data-mtk-cast-bars') && s?.players?.values && Number.isFinite(cam?.x) && zoom > 0) {
      const now = performance.now() / 1000;
      for (const player of s.players.values()) {
        if (player.dead || !(player.cast >= 0) || player.fx & mounting) continue;
        // Never yourself: by id, and by name in case the game lists you as another player.
        if (String(player.id) === String(s.myId) || (s.myName && s.names?.get?.(player.id) === s.myName)) continue;
        if (typeof s.foePlayer === 'function' && !s.foePlayer(player.id)) continue;
        const pos = s.remotePos?.(player, now)?.pos;
        if (!Number.isFinite(pos?.x)) continue;
        const x = innerWidth / 2 + (pos.x - cam.x) * zoom;
        const y = innerHeight / 2 + (pos.y - cam.y) * zoom;
        if (x < -80 || x > innerWidth + 80 || y < -40 || y > innerHeight + 40) continue;
        const [name, time] = skills[s.looks?.get?.(player.id)?.cls]?.[slot(player.fx)] ?? ['Casting', 0];
        const done = Math.max(0, Math.min(1, player.cast));
        const node = bar(used++);
        node.style.transform = `translate(${Math.round(x)}px, ${Math.round(y + 12 * zoom)}px)`;
        node.querySelector('b').style.width = `${done * 100}%`;
        const label = node.querySelector('em'), left = node.querySelector('small');
        if (label.textContent !== name) label.textContent = name;
        const rest = time > 0 ? `${((1 - done) * time).toFixed(1)}s` : '';
        if (left.textContent !== rest) left.textContent = rest;
        node.hidden = false;
      }
    }
    for (let i = used; i < bars.length; i++) bars[i].hidden = true;
  }
  requestAnimationFrame(draw);
})();
