// The Enemy Cast Bars switch. The page-world part (cast-bars-live.js) draws the bars while it's on.
(() => {
  const root = document.documentElement;
  if (!document.getElementById('game')) return;
  const isOn = meveinToolkit.register({
    id: 'cast-bars', name: 'Enemy Cast Bars',
    description: 'A bar with the skill name and time left under enemy players while they cast.',
    onChange: on => root.toggleAttribute('data-mtk-cast-bars', on)
  });
  root.toggleAttribute('data-mtk-cast-bars', isOn());
})();
