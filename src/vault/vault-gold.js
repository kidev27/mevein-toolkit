// The vault's gold line: amount, Store and Take on top, and a quick button under each.
// The quick buttons only fill in the amount. The player still presses the game's own Store or Take.
(() => {
  const [input, bag, gold, fee, store, take, sort, stash] =
    ['vault-gold-n', 'inv-gold', 'vault-gold', 'vault-fee', 'vault-put', 'vault-take', 'vault-sort', 'vault-stash']
      .map(id => document.getElementById(id));
  if (!input || !bag || !gold || !fee || !store || !take || !sort || !stash) return;
  function fill(amount) {
    input.value = amount || '';
    input.dispatchEvent(new Event('input', { bubbles: true })); // The game shows the fee for the new amount.
  }
  const add = amount => fill(Math.floor(Number(input.value)) + amount);
  function quick(text, title, onclick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn';
    button.textContent = text;
    button.title = title;
    button.onmousedown = event => event.preventDefault(); // Keep the keyboard on the game.
    button.onclick = onclick;
    return button;
  }
  const line = input.closest('.goldline');
  const info = document.createElement('div');
  info.id = 'mtk-vault-info';
  info.append(gold, fee);
  const grid = document.createElement('div');
  grid.id = 'mtk-vault-gold';
  grid.append(input, store, take,
    quick('+1M', 'Add 1,000,000 to the amount', () => add(1000000)),
    // The 5% fee comes out of what you store, so the whole bag can go in.
    quick('Store max', 'Fill in all the gold in your bag, then press Store', () => fill(Number(bag.textContent.replace(/\D/g, '')))),
    quick('Take +10K', 'Add 10,000 to the amount, then press Take', () => add(10000)));
  line.append(info, grid);
  stash.before(sort); // Sort is for items, so it sits with Stash and Retrieve.
})();
