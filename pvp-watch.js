// Runs in the page world, next to the loot renderer. If chosen, keeps monsters out of the game's own Tab
// targeting. Sends nothing to the game server.
(() => {
  const root = document.documentElement;
  if (root.hasAttribute('data-mtk-pvp-watch')) return;
  root.setAttribute('data-mtk-pvp-watch', '');
  const game = () => (typeof unsafeWindow === 'undefined' ? window : unsafeWindow).m2;
  const on = () => root.hasAttribute('data-mtk-pvp-tab') && root.hasAttribute('data-mtk-playing');

  // While the game handles this Tab press, it sees no monsters, so its own Tab picks the next enemy player in
  // range by its own rules. The monsters come back as soon as the key press is handled.
  let hidden = null;
  function restore() {
    if (!hidden) return;
    // Put the monsters back unless the game has swapped in a new list of its own meanwhile.
    if (hidden.state.mobs === hidden.empty) hidden.state.mobs = hidden.mobs;
    hidden = null;
  }
  addEventListener('keydown', event => {
    if (!on() || event.code !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey || hidden) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName ?? '')) return;
    const state = game()?.state;
    if (typeof state?.mobs?.values !== 'function') return;
    hidden = { state, mobs: state.mobs, empty: new Map() };
    state.mobs = hidden.empty;
    setTimeout(restore);
  }, true);
  // Added after the game's own key handler, so it runs once the game has picked a target.
  addEventListener('keydown', restore);
})();
