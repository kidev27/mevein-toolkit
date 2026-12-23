// The Sell Gear Preview switch. The page-world part (sell-preview-live.js) marks the bag while it's on.
(() => {
  const root = document.documentElement;
  if (!document.getElementById('trade-sellgear')) return;
  const isOn = meveinToolkit.register({
    id: 'sell-preview', name: 'Sell Gear Preview',
    description: "At a merchant, marks the bag items the game's Sell gear button would sell, and the ones it keeps.",
    onChange: on => root.toggleAttribute('data-mtk-sell-preview', on)
  });
  root.toggleAttribute('data-mtk-sell-preview', isOn());
})();
