(() => {
  'use strict';

  const data = MEVEIN_GEAR_DATA;
  const names = { weapon: 'Weapon', helmet: 'Helmet', armor: 'Armor', boots: 'Boots', ring: 'Ring', necklace: 'Necklace', cape: 'Cape', mount: 'Mount', pet: 'Pet' };
  const icons = {
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="3" width="8" height="4" rx="1"/><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"/></svg>',
    done: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>'
  };

  const isOn = meveinToolkit.register({
    id: 'gear-export',
    name: 'Gear Export',
    description: 'Copy equipped gear from Inventory or Inspect for MeveinX.',
    onChange: () => { for (const place of buttons) place(); }
  });

  // Each worn item's tooltip is shown for an instant, read, and the tooltip put back as it was.
  function capture(inspect) {
    const inventory = document.getElementById(inspect ? 'inspwin' : 'inv');
    const tip = document.getElementById('tip');
    if (!inventory || !tip || !inventory.getClientRects().length) throw new Error(inspect ? 'Inspect a player first.' : 'Open your inventory first.');
    const hovered = inventory.querySelector('.islot:hover');
    const tipShown = getComputedStyle(tip).display !== 'none';
    const equipment = [];
    const problems = [];
    const unlisted = [];
    try {
      for (const slot of data.slots) {
        const square = inventory.querySelector(`.islot.eq[data-ref="${inspect ? 'ins:' : ''}${slot}"]`);
        if (!square) throw new Error(`Couldn't find the ${names[slot]} slot.`);
        if (!square.classList.contains('has')) continue;
        // Mark the old tooltip, so a hover the game ignored can't pass off the last item's lines as this one's.
        const old = tip.querySelector('.title');
        old?.setAttribute('data-mtk-old', '');
        inventory.dispatchEvent(new MouseEvent('mouseleave'));
        square.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
        old?.removeAttribute('data-mtk-old');
        const title = tip.querySelector('.title');
        if (getComputedStyle(tip).display === 'none' || !title || title === old) {
          problems.push(`Couldn't read the ${names[slot]}.`);
          continue;
        }
        try {
          equipment.push({ slot, code: meveinGearCode(data, slot, [...tip.children].map(line => line.textContent)).code });
        } catch (error) {
          if (error.unlisted) unlisted.push(slot);
          else problems.push(error.message);
        }
      }
    } finally {
      if (hovered && tipShown) hovered.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      else inventory.dispatchEvent(new MouseEvent('mouseleave'));
    }
    if (problems.length) {
      throw new Error(`${problems[0]}${problems.length > 1 ? ` (and ${problems.length - 1} more)` : ''} Nothing was copied. Try again.`);
    }
    if (!equipment.length) throw new Error('No equipped gear to copy.');
    const missing = unlisted.length ? `Copied without your ${unlisted.join(' and ')}: not in the toolkit's item list yet.` : '';
    return { equipment, missing };
  }

  // The game fills and refreshes the Character window only while it is open; closed, its text can be out of date.
  function readCharacter() {
    try {
      const sheet = document.getElementById('charwin');
      if (!sheet || sheet.style.display === 'none') return null;
      const sub = document.getElementById('ch-sub')?.textContent;
      if (!sub) return null;
      const glory = [...document.querySelectorAll('#ch-who .row')]
        .find(row => row.firstElementChild?.textContent.trim() === 'Glory')?.lastElementChild?.textContent;
      return meveinCharacterCode(data, {
        // The name's own text, without the glory badge the game puts after it.
        name: document.getElementById('ch-name')?.firstChild?.textContent ?? '',
        sub,
        attributes: [...document.querySelectorAll('#ch-attrs .attr')].map(row => row.title),
        glory
      });
    } catch {
      return null;
    }
  }

  function createButton(inspect) {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = inspect ? 'mevein-inspect-export' : 'mevein-gear-export';
    button.title = inspect ? 'Copy inspected gear, name, class and level. Attribute points and perks are unavailable.' : 'Copy your character, equipped gear, mount and pet for MeveinX';
    // Screen readers announce "Copied" when the label changes.
    button.setAttribute('aria-live', 'polite');
    const note = document.createElement('div');
    note.className = 'mtk-gear-note';
    note.setAttribute('role', 'status');
    note.hidden = true;
    const menu = document.createElement('div');
    menu.className = 'mtk-copy-menu';
    menu.popover = 'auto';
    menu.innerHTML = '<button type="button">Copy Character</button><button type="button">Copy Gear Only</button>';
    document.body.append(menu);
    button.popoverTargetElement = menu;
    menu.addEventListener('beforetoggle', event => {
      if (event.newState !== 'open') return;
      show('');
      const box = button.getBoundingClientRect();
      menu.style.left = Math.max(4, Math.min(innerWidth - 182, box.left)) + 'px';
      menu.style.top = (box.bottom + 92 < innerHeight ? box.bottom + 4 : Math.max(4, box.top - 90)) + 'px';
    });
    menu.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        menu.hidePopover();
        button.focus();
      }
    });
    let timer = 0;

    function show(state, message, keep = false) {
      clearTimeout(timer);
      button.className = state ? `mtk-${state}` : '';
      button.innerHTML = `${state === 'ok' ? icons.done : icons.copy}<span>${state === 'ok' ? 'Copied' : 'Copy ▾'}</span>`;
      if (!message) {
        note.hidden = true;
        // "Copied" on the button is the whole success message; it turns back to "Copy" after a moment.
        if (state === 'ok') timer = setTimeout(() => show(''), 1500);
        return;
      }
      note.className = `mtk-gear-note mtk-${state}`;
      note.replaceChildren(...[].concat(message));
      note.hidden = false;
      // Beside the button, or to its left when the inventory is at the screen's right edge.
      // Measured at the left edge first, so the screen edge can't squeeze it into a narrow column.
      note.style.left = '0px';
      const box = button.getBoundingClientRect();
      const right = box.right + 6 + note.offsetWidth <= document.documentElement.clientWidth - 4;
      note.style.left = `${right ? box.right + 6 : Math.max(4, box.left - 6 - note.offsetWidth)}px`;
      note.style.top = `${box.top}px`;
      note.classList.remove('mtk-fade');
      // The note covers part of the inventory, so it fades out on its own.
      if (!keep) timer = setTimeout(() => {
        note.classList.add('mtk-fade');
        timer = setTimeout(() => show(''), 400);
      }, 4000);
    }

    // The game fills its equipment grid with ten slots and two empty corners; the last corner, beside the
    // tool slot, is never drawn into, so the button lives there.
    function place() {
      const corner = [...document.querySelectorAll(inspect ? '#in-eq .islot.empty-corner' : '#inv-eq .islot.empty-corner')].pop();
      if (!corner) return false;
      if (button.parentElement !== corner) corner.append(button);
      if (!note.isConnected) document.body.append(note);
      button.hidden = !isOn();
      if (button.hidden) { menu.hidePopover(); show(''); }
      return true;
    }

    // Without clipboard access, the export is shown selected so Ctrl+C copies it.
    function offerText(text, missing) {
      const field = document.createElement('textarea');
      field.readOnly = true;
      field.value = text;
      field.setAttribute('aria-label', 'Gear export');
      field.addEventListener('blur', () => show(''));
      show('bad', [missing.replace('Copied', 'This is'), " The clipboard is blocked. Press Ctrl+C to copy:", field], true);
      field.focus();
      field.select();
    }

    button.addEventListener('click', event => event.stopPropagation());
    menu.children[0].onclick = () => copy(true);
    menu.children[1].onclick = () => copy(false);
    function copy(withCharacter) {
      menu.hidePopover();
      if (!isOn()) return;
      let character = null;
      if (withCharacter) {
        character = inspect ? meveinInspectCode(data,
          document.getElementById('in-name')?.firstChild?.textContent,
          document.getElementById('in-sub')?.textContent) : readCharacter();
        if (!character) {
          show('bad', inspect ? 'Cannot read this character. Choose Copy Gear Only.' :
            'Open your Character window (C) or choose Copy Gear Only.');
          return;
        }
      }
      let equipment, missing;
      try {
        ({ equipment, missing } = capture(inspect));
      } catch (error) {
        show('bad', error.message);
        return;
      }
      const text = (withCharacter ? '/playerstats code:' : '') + meveinCopyText(data, equipment, character);
      if (!navigator.clipboard?.writeText) return offerText(text, missing);
      navigator.clipboard.writeText(text).then(() => {
        if (missing) return show('ok', missing);
        if (!inspect || !withCharacter) return show('ok');
        show('ok', 'Copied gear, name, class and level. Stat points, Glory and perks are unavailable.');
      }, () => offerText(text, missing));
    }

    show('');
    if (!place()) {
      const observer = new MutationObserver(() => place() && observer.disconnect());
      observer.observe(document.body, { childList: true, subtree: true });
    }
    return place;
  }

  const buttons = [createButton(false)];
  if (document.getElementById('inspwin')) buttons.push(createButton(true));
})();
