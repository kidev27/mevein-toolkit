// Fill the vault's gold box in one click, or take 10,000 out. Storing has a fee, so the player still presses the game's own Store.
(() => {
  const input = document.getElementById('vault-gold-n');
  const bag = document.getElementById('inv-gold');
  const take = document.getElementById('vault-take');
  if (!input || !bag || !take) return;
  const row = document.createElement('div');
  row.id = 'mtk-vault-gold';
  row.append('Fill:', ...[
    // The 5% fee comes out of what you store, so the whole bag can go in.
    ['Store max', 'Fill in all the gold in your bag', () => Number(bag.textContent.replace(/\D/g, ''))],
    ['+1M', 'Add 1,000,000', () => Math.floor(Number(input.value)) + 1000000],
    ['Take 10K', 'Take 10,000 gold out of the vault now', () => 10000, () => take.click()]
  ].map(([text, title, amount, then]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn';
    button.textContent = text;
    button.title = title;
    button.onmousedown = event => event.preventDefault(); // Keep the keyboard on the game.
    button.onclick = () => {
      input.value = amount() || '';
      input.dispatchEvent(new Event('input', { bubbles: true })); // The game shows the fee for the new amount.
      then?.();
    };
    return button;
  }));
  input.closest('.goldline').after(row);
})();
