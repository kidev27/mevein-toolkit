// Writes each party member's HP percentage at the end of their row in the game's party panel. Reads only the
// width of the game's own HP bar, which it draws from the member's HP, so it works on any map.
(() => {
  const list = document.getElementById('party-list');
  if (!list) return;
  const isOn = meveinToolkit.register({
    id: 'party-hp', name: 'Party HP',
    description: "Shows each party member's HP as a percentage next to their name.",
    onChange: () => label()
  });

  function label() {
    for (const row of list.querySelectorAll('.pm')) {
      const name = row.querySelector('.pm-name');
      if (!name) continue;
      const width = parseFloat(row.querySelector('.pm-bar > div')?.style.width);
      const hp = isOn() && Number.isFinite(width) ? Math.round(width) : null;
      const text = hp === null ? '' : hp + '%';
      const level = hp === null ? '' : hp <= 25 ? 'low' : hp <= 50 ? 'half' : 'ok';
      if ((name.dataset.mtkHp ?? '') !== text) {
        if (text) name.dataset.mtkHp = text;
        else delete name.dataset.mtkHp;
      }
      if ((name.dataset.mtkHpLevel ?? '') !== level) {
        if (level) name.dataset.mtkHpLevel = level;
        else delete name.dataset.mtkHpLevel;
      }
    }
  }
  // The game rebuilds the rows on each party update and sets the bar's width from the member's HP.
  new MutationObserver(label).observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
  label();
})();
