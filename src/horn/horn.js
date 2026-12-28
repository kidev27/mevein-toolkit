// The Horn of Lure switch. The page-world part (horn-live.js) shows the countdown and the map spots while it's on.
(() => {
  const root = document.documentElement;
  if (!document.getElementById('buffs')) return;
  const isOn = meveinToolkit.register({
    id: 'horn', name: 'Horn of Lure',
    description: 'After a horn, a countdown by your buffs until the monsters are back. On the map, the best spots to blow it.',
    onChange: on => root.toggleAttribute('data-mtk-horn', on)
  });
  root.toggleAttribute('data-mtk-horn', isOn());
})();
