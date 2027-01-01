// Change character with keys. Both only press the game's own buttons, so the game's rules still apply.
(() => {
  const change = document.getElementById('esc-change');
  const slots = document.getElementById('slots-row');
  if (!change || !slots || !document.getElementById('mevein-toolkit')) return;
  meveinKeySetting({
    id: 'swap', title: 'Change character', name: 'change character key', storageKey: 'mevein-toolkit.characters.v1', fallback: 'F2',
    help: 'Opens the character screen, not in a fight. There, 1 to 8 picks a character.',
    toggle: 'Use keys to change character',
    onPress: () => change.click()
  });
  document.addEventListener('keydown', event => {
    if (document.documentElement.hasAttribute('data-mtk-swap-off') || !/^[1-8]$/.test(event.key) || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
    // Only a character's Play button: an empty slot and one that needs VIP have none.
    const card = slots.children[event.key - 1];
    const play = card?.querySelector('.vip-why') ? null : card?.querySelector('.cbtns .btn.gold');
    if (!play?.offsetParent) return;
    event.preventDefault();
    event.stopPropagation();
    play.click();
  }, true);
})();
