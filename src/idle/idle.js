// The switch for idle-live.js, which answers the game's idle warning with a small step. Off unless you turn it on.
(() => {
  const stay = on => document.documentElement.toggleAttribute('data-mtk-stay', on);
  stay(meveinToolkit.register({
    id: 'stay', name: 'AntiAFK', off: true,
    description: 'Moves you a little before the idle logout.',
    onChange: stay
  })());
})();
