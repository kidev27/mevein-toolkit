// Runs in the page world. Adds to each row of the game's party panel: HP (HP / max HP for you and members near
// you, the percentage of the game's own bar for the rest), the member's buffs and debuffs when they're near you,
// and hooks for the Party settings' styles. Reads the game's state the way its target frame does; sends nothing.
(() => {
  const root = document.documentElement;
  const list = document.getElementById('party-list');
  if (!list || root.hasAttribute('data-mtk-party-live')) return;
  root.setAttribute('data-mtk-party-live', '');
  const game = () => (typeof unsafeWindow === 'undefined' ? window : unsafeWindow).m2;
  const classes = { Warrior: 'warrior', Archer: 'ninja', 'Dark Sigil': 'sigil', Songweaver: 'shaman', Necromancer: 'necromancer', Ninja: 'shinobi', Wizard: 'wizard' };
  // The game's status bits for a player (its `ct` table), as the game names them in tooltips.
  const effects = [
    [1 << 9, 'Stunned', 'bad', 'stun'], [1 << 23, 'Polymorphed', 'bad', 'poly'], [1 << 28, 'Panicked', 'bad', 'panic'],
    [1 << 27, 'Rooted', 'bad', 'root'], [1 << 29, 'Snared', 'bad', 'snared'], [1 << 15, 'Spellbound', 'bad', 'bound'],
    [1 << 7, 'Poisoned', 'bad', 'poison'], [1 << 10, 'Burning', 'bad', 'burn'], [1 << 8, 'Chilled', 'bad', 'chill'],
    [1 << 25, 'Bleeding', 'bad', 'bleed'], [1 << 26, 'Hemorrhage', 'bad', 'hemorrhage'],
    [1 << 5, 'Shield', 'good', 'shield'], [1 << 0, 'Battle Cry', 'good', 'aura'], [1 << 2, 'Flame Spirit', 'good', 'spirit'],
    [1 << 31, 'Dread Aura', 'good', 'dread'], [1 << 4, 'Gale', 'good', 'gale'], [1 << 1, 'Vanish', 'good', 'vanish'],
    [1 << 30, 'Grace', 'good', 'grace']
  ];

  // The party panel is narrow: 4,520 stays whole, 12,345 becomes 12.3k.
  function number(value) {
    const whole = Math.max(0, Math.floor(value));
    return whole < 10000 ? whole.toLocaleString() : (whole / 1000).toFixed(whole < 100000 ? 1 : 0) + 'k';
  }
  function set(node, key, value) {
    if ((node.dataset[key] ?? '') === value) return;
    if (value) node.dataset[key] = value;
    else delete node.dataset[key];
  }

  // The game writes "Lv 93  Name" as one text: split it once per row so level and name can be styled apart.
  function prepare(row) {
    if (row.dataset.mtkName !== undefined) return;
    const line = row.querySelector('.pm-name');
    const text = [...(line?.childNodes ?? [])].find(node => node.nodeType === 3 && node.textContent.trim());
    const match = /^\s*(\S+\s+\S+)\s+(.+?)\s*$/.exec(text?.textContent ?? '');
    row.dataset.mtkName = (match?.[2] ?? '').toLowerCase();
    const cls = /^\((.+)\)$/.exec(line?.querySelector('.pm-cls')?.textContent ?? '')?.[1];
    if (classes[cls]) row.dataset.mtkCls = classes[cls];
    if (!match) return;
    const level = Object.assign(document.createElement('span'), { className: 'mtk-pm-lv', textContent: match[1] });
    const name = Object.assign(document.createElement('span'), { className: 'mtk-pm-nm', textContent: match[2] });
    text.replaceWith(level, name);
  }

  function member(state, name) {
    if (!state || !name) return null;
    if (String(state.myName ?? '').toLowerCase() === name) {
      return { hp: state.you?.hp, max: state.you?.mhp, fx: state.players?.get?.(state.myId)?.fx };
    }
    for (const id of state.party ?? []) {
      if (String(state.names?.get?.(id) ?? '').toLowerCase() !== name) continue;
      const player = state.players?.get?.(id);
      return player ? { hp: player.hp, max: player.maxHp, fx: player.fx } : null;
    }
    return null;
  }

  function label() {
    const state = game()?.state;
    const hpMode = root.getAttribute('data-mtk-party-hp') || 'numbers';
    const fxMode = root.getAttribute('data-mtk-party-fx') || 'all';
    // Icons go on the name line; text tags under the bar.
    const asText = (root.getAttribute('data-mtk-party') ?? '').split(' ').includes('fx-text');
    for (const row of list.querySelectorAll('.pm')) {
      prepare(row);
      const bar = row.querySelector('.pm-bar');
      const near = member(state, row.dataset.mtkName);
      const width = parseFloat(bar?.firstElementChild?.style.width);
      let share = Number.isFinite(width) ? width : null, text = '';
      if (near && Number.isFinite(near.hp) && near.max > 0) {
        share = 100 * near.hp / near.max;
        text = hpMode === 'numbers' ? number(near.hp) + ' / ' + number(near.max) : Math.round(share) + '%';
      } else if (share !== null) text = Math.round(share) + '%';
      if (row.classList.contains('dead')) text = 'Dead';
      if (hpMode === 'off') text = '';
      const name = row.querySelector('.pm-name');
      if (name) set(name, 'mtkHp', text);
      if (bar) set(bar, 'mtkHp', text);
      set(row, 'mtkHpLevel', share === null ? '' : share <= 25 ? 'low' : share <= 50 ? 'half' : 'ok');

      const shown = fxMode === 'off' || !Number.isFinite(near?.fx) ? []
        : effects.filter(([bit, , kind]) => near.fx & bit && (fxMode === 'all' || kind === 'bad'));
      const key = shown.map(([, name]) => name).join('|');
      let chips = row.querySelector('.mtk-pm-fx');
      const place = asText ? 'bar' : 'line';
      if ((chips?.dataset.key ?? '') === key && chips?.dataset.place === place) continue;
      if (!key) { chips?.remove(); continue; }
      if (!chips) chips = Object.assign(document.createElement('div'), { className: 'mtk-pm-fx' });
      if (chips.dataset.place !== place) {
        chips.dataset.place = place;
        if (place === 'line' && name) name.append(chips);
        else if (bar) bar.after(chips);
        else row.append(chips);
      }
      chips.dataset.key = key;
      chips.replaceChildren(...shown.map(([, label, kind, id]) => {
        const chip = Object.assign(document.createElement('span'), { className: 'mtk-fx-' + kind, textContent: label, title: label });
        chip.dataset.fx = id;
        return chip;
      }));
    }
  }
  // Party updates rebuild the rows; HP and effects near you change between them, so look again twice a second too.
  new MutationObserver(label).observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
  new MutationObserver(label).observe(root, { attributes: true, attributeFilter: ['data-mtk-party', 'data-mtk-party-hp', 'data-mtk-party-fx'] });
  setInterval(label, 500);
  label();
})();
