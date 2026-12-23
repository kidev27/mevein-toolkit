// Runs in the page world. Writes each party member's HP at the end of their row in the game's party panel:
// HP / max HP when they're near you (the same numbers the game shows when you target them), otherwise the
// percentage of the game's own party bar, which the game sets from their HP on any map. Sends nothing.
(() => {
  const root = document.documentElement;
  const list = document.getElementById('party-list');
  if (!list || root.hasAttribute('data-mtk-party-hp-live')) return;
  root.setAttribute('data-mtk-party-hp-live', '');
  const game = () => (typeof unsafeWindow === 'undefined' ? window : unsafeWindow).m2;
  // The party panel is narrow: 4,520 stays whole, 12,345 becomes 12.3k.
  function number(value) {
    const whole = Math.max(0, Math.floor(value));
    return whole < 10000 ? whole.toLocaleString() : (whole / 1000).toFixed(whole < 100000 ? 1 : 0) + 'k';
  }

  // The row reads "Lv 93  Name", then the fame and class spans. Names have no spaces.
  function rowName(row) {
    const text = [...(row.querySelector('.pm-name')?.childNodes ?? [])].find(node => node.nodeType === 3)?.textContent ?? '';
    return /(\S+)\s*$/.exec(text)?.[1]?.toLowerCase() ?? '';
  }

  function exact(state, name) {
    if (!state || !name) return null;
    if (String(state.myName ?? '').toLowerCase() === name && state.you) return { hp: state.you.hp, max: state.you.mhp };
    for (const id of state.party ?? []) {
      if (String(state.names?.get?.(id) ?? '').toLowerCase() !== name) continue;
      const player = state.players?.get?.(id);
      return player ? { hp: player.hp, max: player.maxHp } : null;
    }
    return null;
  }

  function set(node, key, value) {
    if ((node.dataset[key] ?? '') === value) return;
    if (value) node.dataset[key] = value;
    else delete node.dataset[key];
  }

  function label() {
    const on = root.hasAttribute('data-mtk-party-hp');
    const state = on ? game()?.state : null;
    for (const row of list.querySelectorAll('.pm')) {
      const name = row.querySelector('.pm-name');
      if (!name) continue;
      let text = '', share = null;
      if (on) {
        const known = exact(state, rowName(row));
        if (known && Number.isFinite(known.hp) && known.max > 0) {
          share = 100 * known.hp / known.max;
          text = number(known.hp) + ' / ' + number(known.max);
        } else {
          const width = parseFloat(row.querySelector('.pm-bar > div')?.style.width);
          if (Number.isFinite(width)) {
            share = width;
            text = Math.round(width) + '%';
          }
        }
      }
      set(name, 'mtkHp', text);
      set(name, 'mtkHpLevel', share === null ? '' : share <= 25 ? 'low' : share <= 50 ? 'half' : 'ok');
    }
  }
  // Party updates rebuild the rows; HP near you changes between them, so look again twice a second too.
  new MutationObserver(label).observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
  new MutationObserver(label).observe(root, { attributes: true, attributeFilter: ['data-mtk-party-hp'] });
  setInterval(label, 500);
  label();
})();
