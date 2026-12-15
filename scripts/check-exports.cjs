// Exercise the real event handlers against Inspect's prefixed slots and shared tooltip.
const assert = require('node:assert/strict');
const weapon = require('../test/fixtures/equipped-tooltips.json').weapon;
const expected = require('../test/fixtures/loadout-v2.json').equipment[0].code;

module.exports = async function checkExports(page) {
  await page.evaluate(lines => {
    const inspect = document.getElementById('inspwin');
    const tip = document.getElementById('tip');
    inspect.hidden = false;
    const grid = document.getElementById('in-eq');
    for (const id of ['weapon', 'helmet', 'armor', 'boots', 'ring', 'necklace', 'cape', 'mount', 'pet', 'tool']) {
      const slot = document.createElement('div');
      slot.className = 'islot eq';
      slot.dataset.ref = 'ins:' + id;
      grid.append(slot);
    }
    const slot = grid.firstElementChild;
    slot.classList.add('has');
    const icon = document.createElement('canvas');
    icon.width = icon.height = 36;
    const ctx = icon.getContext('2d');
    ctx.fillStyle = '#ff3366';
    ctx.fillRect(2, 2, 32, 32);
    slot.append(icon);
    grid.append(Object.assign(document.createElement('div'), { className: 'islot empty-corner' }));
    slot.onmouseover = () => {
      tip.replaceChildren(...(slot.testLines || lines).map((text, i) => {
        const row = document.createElement('div');
        row.textContent = text;
        if (!i) row.className = 'title';
        if (text.startsWith('✦')) row.style.color = '#ffa742';
        return row;
      }));
      tip.style.display = 'block';
    };
    slot.onmouseleave = inspect.onmouseleave = () => { tip.style.display = 'none'; };
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async text => { window.copied = text; },
      write: async ([item]) => {
        if (window.deny) throw new Error('Denied');
        const png = await item.getType('image/png');
        const image = await createImageBitmap(png);
        window.size = [image.width, image.height];
      }
    } });
  }, weapon);
  const slot = page.locator('#in-eq .has');
  await slot.hover({ timeout: 3000 });
  const camera = page.locator('#mti-camera');
  const copyItemCode = page.getByRole('button', { name: 'Copy item code', exact: true });
  async function checkPosition() {
    await camera.waitFor({ state: 'visible', timeout: 3000 });
    const icon = await camera.boundingBox();
    const box = await page.locator('#tip').boundingBox();
    assert.ok(icon.x >= box.x && icon.y >= box.y);
    assert.ok(icon.x + icon.width <= box.x + box.width && icon.y + icon.height <= box.y + box.height);
    const inset = await camera.evaluate(node => parseFloat(getComputedStyle(node.parentElement).right));
    assert.equal(inset, 7);
  }
  await checkPosition();
  await page.mouse.move(1, 1);
  assert.equal(await camera.isVisible(), false, 'Tooltip dismisses immediately when moving away from the item');
  // A material mentioning gear in its description must not show a camera.
  for (const lines of [
    ["Flame King's Crown ×20", "Used for: upgrading Red gear", "Amount: 20"],
    ["Health Potion", "Amount: 1"]
  ]) {
    await page.mouse.move(1, 1);
    await slot.evaluate((el, lines) => { el.testLines = lines; }, lines);
    await slot.hover();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await camera.isVisible(), false, lines[0]);
  }
  for (const lines of [
    ['Pickaxe +3', 'Level +3 / +9'],
    ['Fishing Rod', 'Level +0 / +9'],
    ['Black Cat', 'Picks up gold every 3s'],
    ['Midnight', 'Black Cat', 'Picks up gold every 3s'],
    ['Brown Horse +2', 'Mount']
  ]) {
    await page.mouse.move(1, 1);
    await camera.waitFor({ state: 'hidden', timeout: 3000 });
    await slot.evaluate((el, lines) => { el.testLines = lines; }, lines);
    await slot.hover();
    await checkPosition();
    if (lines[0] === 'Pickaxe +3') {
      await copyItemCode.click();
      await page.getByText('Copied for /builditem', { exact: true }).waitFor({ timeout: 3000 });
      assert.equal(await page.evaluate(() => window.copied), 'mv1:pickaxe:u3');
    }
    await camera.click({ timeout: 3000 });
    assert.equal(await page.locator('#mti-preview canvas').getAttribute('aria-label'), lines[0]);
    await page.keyboard.press('Escape');
  }
  await slot.evaluate(el => { delete el.testLines; });
  await page.mouse.move(1, 1);
  await camera.waitFor({ state: 'hidden', timeout: 3000 });
  await page.locator('#tip').evaluate(node => { node.style.top = '0px'; });
  await slot.hover();
  await checkPosition();
  const card = await page.locator('#tip').boundingBox();
  const itemBox = await slot.boundingBox();
  const entryY = Math.max(card.y + 8, Math.min(card.y + card.height - 8, itemBox.y + itemBox.height / 2));
  await page.mouse.move(card.x - 3, entryY);
  assert.equal(await camera.isVisible(), true, 'Camera stays visible in the small gap from the item');
  await page.mouse.move(card.x + 12, entryY);
  await page.mouse.move(card.x + 12, card.y + 32, { steps: 10 });
  await page.waitForTimeout(500);
  assert.equal(await camera.isVisible(), true, 'Camera stays visible while the pointer rests on the tooltip');
  assert.equal(await page.locator('#tip').evaluate(el => el.style.display), 'none', 'The game tried to hide the tooltip');
  await page.mouse.move(1, 1);
  assert.equal(await camera.isVisible(), false, 'Tooltip dismisses immediately when leaving the card');
  await slot.hover();
  await copyItemCode.click({ timeout: 3000 });
  await page.getByText('Copied for /builditem', { exact: true }).waitFor({ timeout: 3000 });
  assert.equal(await page.evaluate(() => window.copied), expected);
  await page.evaluate(() => { window.writeItemCode = navigator.clipboard.writeText;
    navigator.clipboard.writeText = async () => { throw new Error('Denied'); };
  });
  await copyItemCode.click();
  const itemCode = page.getByLabel('Item share code', { exact: true });
  assert.equal(await itemCode.inputValue({ timeout: 3000 }), expected);
  assert.ok(await itemCode.evaluate(field => field.selectionEnd === field.value.length));
  await page.evaluate(() => { navigator.clipboard.writeText = window.writeItemCode; });
  await camera.click({ timeout: 3000 });
  const canvas = page.locator('#mti-preview canvas');
  assert.equal(await canvas.getAttribute('aria-label'), weapon[0]);
  assert.equal(await page.locator('#tip').isVisible(), false);
  assert.deepEqual(await canvas.evaluate(c => [...c.getContext('2d').getImageData(66, 64, 1, 1).data]), [255, 51, 102, 255]);
  const copy = page.getByRole('button', { name: 'Copy image', exact: true });
  await copy.click({ timeout: 3000 });
  await page.getByText('Copied. Paste into Discord', { exact: false }).waitFor({ timeout: 3000 });
  const size = await page.evaluate(() => window.size);
  assert.ok(size[0] >= 480 && size[1] > 600);
  await page.evaluate(() => { window.deny = true; });
  await copy.click();
  await page.getByText(/Clipboard blocked/).waitFor({ timeout: 3000 });
  const download = page.waitForEvent('download', { timeout: 3000 });
  await page.getByRole('button', { name: 'Save PNG' }).click();
  assert.equal((await download).suggestedFilename(), 'mevein-item.png');
  await page.keyboard.press('Escape');
  await page.locator('#mevein-inspect-export').click({ timeout: 3000 });
  const menu = page.locator('.mtk-copy-menu:visible');
  await menu.getByText('Copy Gear Only').click();
  assert.equal(await page.evaluate(() => window.copied), expected);
  await page.locator('#mevein-inspect-export').click();
  await menu.getByText('Copy Character').click();
  assert.equal(await page.evaluate(() => window.copied), '/playerstats code:mvc1:sigil:l83:name-River ' + expected);
  await page.locator('#mevein-inspect-export').click();
  await page.keyboard.press('Escape');
  assert.equal(await menu.count(), 0);
  assert.equal(await camera.isVisible(), false);
  await page.evaluate(() => {
    document.getElementById('inspwin').hidden = true;
    const own = document.getElementById('inv');
    own.hidden = false;
    const grid = document.getElementById('inv-eq');
    own.append(grid);
    for (const slot of document.querySelectorAll('#in-eq [data-ref]')) {
      slot.dataset.ref = slot.dataset.ref.slice(4);
      grid.append(slot);
    }
    document.querySelector('#in-eq').replaceChildren();
  });
  const ownCopy = page.locator('#mevein-gear-export');
  await ownCopy.click();
  await menu.getByText('Copy Character').click();
  await page.getByText(/Open your Character window/).waitFor({ timeout: 3000 });
  await ownCopy.click();
  await menu.getByText('Copy Gear Only').click();
  assert.equal(await page.evaluate(() => window.copied), expected);
  await page.evaluate(() => {
    const sheet = document.createElement('div');
    sheet.id = 'charwin';
    sheet.innerHTML = '<div id="ch-name">Hero</div><div id="ch-sub">Level 83 Dark Sigil</div>' +
      '<div id="ch-attrs">' + '<div class="attr"></div>'.repeat(6) + '</div>';
    document.body.append(sheet);
  });
  await ownCopy.click();
  await menu.getByText('Copy Character').click();
  assert.equal(await page.evaluate(() => window.copied), '/playerstats code:mvc1:sigil:l83:name-Hero ' + expected);
  await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw Error('Denied'); }; });
  await ownCopy.click();
  await menu.getByText('Copy Gear Only').click();
  const fallback = page.getByLabel('Gear export', { exact: true });
  assert.equal(await fallback.inputValue({ timeout: 3000 }), expected);
  await fallback.blur();
  await page.evaluate(() => {
    document.getElementById('inv').hidden = true;
    document.body.append(document.getElementById('inv-eq'));
    document.getElementById('charwin').remove();
    document.getElementById('tip').style.display = 'none';
  });
};
