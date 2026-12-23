// Runs in the page world, next to the loot renderer. Reads nearby players for the enemy alert and, if chosen,
// keeps monsters out of the game's own Tab targeting. Sends nothing to the game server.
(() => {
  const root = document.documentElement;
  if (root.hasAttribute('data-mtk-pvp-watch')) return;
  root.setAttribute('data-mtk-pvp-watch', '');
  const game = () => (typeof unsafeWindow === 'undefined' ? window : unsafeWindow).m2;
  const seen = new Map();
  let settings = {}, rules = meveinPvp.config(), timer;

  function poll() {
    const state = game()?.state;
    if (!state?.players || !root.hasAttribute('data-mtk-playing')) return;
    const enemies = meveinPvp.arrivals(meveinPvp.read(state), rules, seen, Date.now());
    // Strings cross from the page world to the toolkit's own world; objects may not.
    if (enemies.length) document.dispatchEvent(new CustomEvent('mtk-pvp-enemies', { detail: JSON.stringify(enemies) }));
  }

  function configure() {
    try { settings = JSON.parse(root.getAttribute('data-mtk-pvp')) ?? {}; } catch { settings = {}; }
    rules = meveinPvp.config(settings.rules);
    clearInterval(timer);
    seen.clear();
    if (settings.alert) {
      // Players already on screen when the alert is switched on don't alert; only new arrivals do.
      const state = game()?.state;
      if (state?.players) meveinPvp.arrivals(meveinPvp.read(state), rules, seen, Date.now());
      timer = setInterval(poll, 500);
    }
  }
  new MutationObserver(configure).observe(root, { attributes: true, attributeFilter: ['data-mtk-pvp'] });
  configure();

  // Players-only Tab: while the game handles this Tab press, it sees no monsters, so its own Tab picks the next
  // enemy player in range by its own rules. The monsters come back as soon as the key press is handled.
  let hidden = null;
  function restore() {
    if (!hidden) return;
    // Put the monsters back unless the game has swapped in a new list of its own meanwhile.
    if (hidden.state.mobs === hidden.empty) hidden.state.mobs = hidden.mobs;
    hidden = null;
  }
  addEventListener('keydown', event => {
    if (!settings.tab || event.code !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey || hidden) return;
    if (!root.hasAttribute('data-mtk-playing') || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName ?? '')) return;
    const state = game()?.state;
    if (typeof state?.mobs?.values !== 'function') return;
    hidden = { state, mobs: state.mobs, empty: new Map() };
    state.mobs = hidden.empty;
    setTimeout(restore);
  }, true);
  // Added after the game's own key handler, so it runs once the game has picked a target.
  addEventListener('keydown', restore);
})();
