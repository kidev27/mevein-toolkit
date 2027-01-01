// The switch for idle-live.js, which answers the game's idle warning with a small step. Off unless you turn it on.
(() => {
  const stay = on => document.documentElement.toggleAttribute('data-mtk-stay', on);
  stay(meveinToolkit.register({
    id: 'stay', name: 'Stay Logged In', off: true,
    description: 'When the game is about to log you out for being idle, takes one small step and back for you. While you fish, it turns on the spot instead.',
    onChange: stay
  })());
})();
