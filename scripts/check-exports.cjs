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
      tip.replaceChildren(...lines.map((text, i) => {
        const row = document.createElement('div');
        row.textContent = text;
        if (!i) row.className = 'title';
        if (text.startsWith('✦')) row.style.color = '#ffa742';
        return row;
      }));
      tip.style.display = 'block';
    };
    inspect.onmouseleave = () => { tip.style.display = 'none'; };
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
  async function checkPosition() {
    await camera.waitFor({ state: 'visible', timeout: 3000 });
    const icon = await camera.boundingBox();
    for (const target of [slot, page.locator('#tip')]) {
      const box = await target.boundingBox();
      assert.ok(icon.x + icon.width <= box.x || icon.x >= box.x + box.width ||
        icon.y + icon.height <= box.y || icon.y >= box.y + box.height);
    }
  }
  await checkPosition();
  await page.mouse.move(1, 1);
  await camera.waitFor({ state: 'hidden', timeout: 3000 });
  await page.locator('#tip').evaluate(node => { node.style.top = '0px'; });
  await slot.hover();
  await checkPosition();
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
  assert.equal(await page.evaluate(() => window.copied), 'mvc1:sigil:l83:name-River ' + expected);
  assert.equal(await camera.isVisible(), false);
  await page.evaluate(() => {
    document.getElementById('inspwin').hidden = true;
    document.querySelector('#in-eq').replaceChildren();
  });
};
