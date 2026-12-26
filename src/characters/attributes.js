// Put in several attribute points at once: pick an amount above the attributes, then click the game's own +.
// It presses that + with Shift (10 points, or what's left) and waits for the game to count them before the next press.
(() => {
  const grid = document.getElementById('ch-attrs');
  const counter = document.getElementById('ch-ap');
  if (!grid || !counter) return;
  const points = () => Number(counter.textContent.replace(/\D/g, ''));
  const picker = document.createElement('div');
  picker.id = 'mtk-points';
  const hint = document.createElement('small');
  hint.setAttribute('role', 'status');
  const buttons = [1, 10, 50, 'All'].map(value => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn';
    button.textContent = value;
    button.onmousedown = event => event.preventDefault(); // Keep the keyboard on the game.
    button.onclick = () => pick(value);
    return button;
  });
  picker.append('Add', ...buttons, hint);
  grid.before(picker);

  let amount, armed = null, timer, busy = false;
  function disarm(text = '') {
    clearTimeout(timer);
    armed = null;
    hint.textContent = text;
  }
  function pick(value) {
    amount = value;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.textContent === String(value)));
    if (!busy) disarm();
  }
  pick(1);
  const refresh = () => { picker.hidden = !points() && !busy; };
  new MutationObserver(refresh).observe(counter, { childList: true, characterData: true, subtree: true });
  refresh();

  // The game redraws the attributes after each press, so find the + again every time.
  async function add(index, total) {
    busy = true;
    for (let left = total; left > 0 && points() && grid.offsetParent; left -= 10) {
      hint.textContent = `Adding… ${left} left`;
      const before = points();
      grid.children[index]?.querySelector('.plus')?.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
      for (let wait = 0; wait < 40 && points() === before; wait++) await new Promise(done => setTimeout(done, 50));
      if (points() === before) break; // The game said no.
    }
    busy = false;
    pick(amount === 'All' ? 1 : amount);
    refresh();
  }

  grid.addEventListener('click', event => {
    const plus = event.target.closest('.plus');
    if (!plus || !event.isTrusted) return;
    if (!busy && (amount === 1 || event.shiftKey)) return; // The game's own click.
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;
    const attribute = plus.closest('.attr');
    const index = [...grid.children].indexOf(attribute);
    if (amount === 'All' && armed !== index) {
      disarm(`Click + on ${attribute.querySelector('span').textContent} again to add all ${points()} points.`);
      armed = index;
      timer = setTimeout(disarm, 5000);
      return;
    }
    disarm();
    add(index, amount === 'All' ? points() : amount);
  }, true);
})();
