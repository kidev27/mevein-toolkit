// The Enemy Cast Bars switch. The page-world part (cast-bars-live.js) draws the bars while it's on.
(() => {
  const root = document.documentElement;
  if (!document.getElementById('game')) return;
  const isOn = meveinToolkit.register({
    id: 'cast-bars', name: 'Enemy Cast Bars', always: true,
    description: 'Under enemy players: the skill they\'re casting with the time left, and their skills on cooldown.',
    onChange: on => root.toggleAttribute('data-mtk-cast-bars', on)
  });
  root.toggleAttribute('data-mtk-cast-bars', isOn());
})();
