// The Party HP switch. The page-world part (party-hp-live.js) writes the numbers while this attribute is set.
(() => {
  const root = document.documentElement;
  if (!document.getElementById('party-list')) return;
  const isOn = meveinToolkit.register({
    id: 'party-hp', name: 'Party HP',
    description: "Shows party members' HP next to their names: the numbers when they're near you, a percentage when they're not.",
    onChange: on => root.toggleAttribute('data-mtk-party-hp', on)
  });
  root.toggleAttribute('data-mtk-party-hp', isOn());
})();
