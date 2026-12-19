// Multi Copy against fake bag squares whose tooltips the toolkit reads on hover. The game must see no clicks.
const assert = require('node:assert/strict');
const tooltips = require('../test/fixtures/equipped-tooltips.json');
const codes = Object.fromEntries(require('../test/fixtures/loadout-v2.json').equipment.map(({ slot, code }) => [slot, code]));

module.exports = async function checkMultiCopy(page) {
  const slots = ['weapon', 'helmet', 'armor', 'boots', 'ring', 'necklace', 'cape'];
  await page.evaluate(({ slots, tooltips }) => {
    const panel = document.getElementById('inv');
    const grid = document.getElementById('inv-bag');
    const tip = document.getElementById('tip');
    panel.hidden = false;
    document.getElementById('vault').hidden = true;
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,36px);gap:4px';
    const lines = [...slots.map(slot => tooltips[slot]), ['Iron Ore', 'Material', 'Sells for 3 gold']];
    window.gameClicks = 0;
    grid.replaceChildren(...lines.map((rows, index) => {
      const square = document.createElement('div');
      square.className = 'islot has';
      square.dataset.ref = String(index);
      square.style.cssText = 'width:36px;height:36px';
      square.onclick = square.onpointerdown = () => { window.gameClicks++; };
      square.onmouseover = () => {
        tip.replaceChildren(...rows.map((text, i) => Object.assign(document.createElement('div'), { textContent: text, className: i ? '' : 'title' })));
        tip.style.display = 'block';
      };
      return square;
    }));
    // Worn gear sits in the same panel; a click on it would unequip.
    const worn = document.createElement('div');
    worn.id = 'mtk-test-eq';
    worn.replaceChildren(...['ring', 'pet'].map(slot => {
      const square = document.createElement('div');
      square.className = 'islot eq' + (slot === 'ring' ? ' has' : '');
      square.dataset.ref = slot;
      square.style.cssText = 'width:36px;height:36px';
      square.onclick = square.onpointerdown = () => { window.gameClicks++; };
      square.onmouseover = () => {
        tip.replaceChildren(...tooltips.ring.map((text, i) => Object.assign(document.createElement('div'), { textContent: text, className: i ? '' : 'title' })));
        tip.style.display = 'block';
      };
      return square;
    }));
    grid.before(worn);
    panel.onmouseleave = () => { tip.style.display = 'none'; };
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async text => { window.copied = text; }, write: async () => {}
    } });
  }, { slots, tooltips });

  const square = index => page.locator(`#inv-bag .islot[data-ref="${index}"]`);
  const count = page.locator('#inv .mtk-select-count');
  const note = page.locator('#mtk-select-note');
  const picked = () => page.locator('#inv-bag [data-mtk-selected]').evaluateAll(nodes => nodes.map(n => n.dataset.ref));

  await page.locator('#inv .mtk-select-toggle').click({ timeout: 3000 });
  assert.equal(await page.locator('#inv .mtk-select-toggle').getAttribute('aria-pressed'), 'true');
  await count.getByText('0/25 picked').waitFor({ timeout: 3000 });
  assert.ok(await page.locator('#inv [data-do=codes]').isDisabled());

  // A click picks, a second click unpicks.
  await square(0).click();
  await count.getByText('1/25 picked').waitFor();
  assert.deepEqual(await picked(), ['0']);
  await square(0).click();
  await count.getByText('0/25 picked').waitFor();

  // Shift-click picks the range in between.
  await square(1).click();
  await square(4).click({ modifiers: ['Shift'] });
  await count.getByText('4/25 picked').waitFor();
  assert.deepEqual(await picked(), ['1', '2', '3', '4']);

  // Items that aren't gear are refused with a note.
  await square(7).click();
  await note.getByText(/isn't gear/).waitFor();
  await count.getByText('4/25 picked').waitFor();

  // Equipped gear is picked too, without the game seeing the click; a shift-click there picks just that item.
  await page.locator('#mtk-test-eq [data-ref=ring]').click({ modifiers: ['Shift'] });
  await count.getByText('5/25 picked').waitFor();
  await page.locator('#mtk-test-eq [data-ref=pet]').click();
  await count.getByText('5/25 picked').waitFor();
  assert.equal(await page.evaluate(() => window.gameClicks), 0);
  await page.locator('#mtk-test-eq [data-ref=ring]').click();
  await count.getByText('4/25 picked').waitFor();

  // Select page adds the rest, skipping the ore.
  await page.locator('#inv [data-do=page]').click();
  await count.getByText('7/25 picked').waitFor();
  await note.getByText(/1 skipped/).waitFor();
  assert.equal(await page.evaluate(() => window.gameClicks), 0);
  assert.equal(await page.locator('#tip').evaluate(tip => tip.style.display), 'none');

  await page.locator('#inv [data-do=codes]').click();
  await note.getByText(/Copied 7 item codes/).waitFor();
  const order = ['helmet', 'armor', 'boots', 'ring', 'weapon', 'necklace', 'cape'];
  assert.equal(await page.evaluate(() => window.copied), order.map(slot => codes[slot]).join(' '));

  // One picture of all seven tooltips, in the item image preview.
  await page.locator('#inv [data-do=image]').click();
  const preview = page.locator('#mti-preview');
  await preview.getByText('7 items').waitFor({ timeout: 3000 });
  const size = await preview.locator('canvas').evaluate(canvas => [canvas.width, canvas.height]);
  // Three same-size tiles across (each at least 240 px, drawn at double size), three rows down.
  assert.ok(size[0] >= 3 * 480 && size[1] > size[0] / 2, `three across, three rows: ${size}`);
  // Set MULTI_COPY_SHOT to a .png path to save the whole picture and look at it.
  if (process.env.MULTI_COPY_SHOT) {
    const data = await preview.locator('canvas').evaluate(canvas => canvas.toDataURL('image/png'));
    require('node:fs').writeFileSync(process.env.MULTI_COPY_SHOT, Buffer.from(data.split(',')[1], 'base64'));
  }
  await preview.getByRole('button', { name: 'Save PNG' }).waitFor();
  await page.keyboard.press('Escape');
  await preview.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#inv[data-mtk-selecting]').count(), 1);

  // Esc leaves select mode; the pick stays until Clear.
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#inv .mtk-select-bar').isHidden(), true);
  assert.deepEqual(await picked(), []);
  // Out of select mode the game gets clicks again (its pointerdown and click handlers each count one).
  await page.locator('#mtk-test-eq [data-ref=ring]').click();
  assert.equal(await page.evaluate(() => window.gameClicks), 2);
  await square(0).click();
  assert.equal(await page.evaluate(() => window.gameClicks), 4);
  await page.locator('#inv .mtk-select-toggle').click();
  await count.getByText('7/25 picked').waitFor();
  await page.locator('#inv [data-do=clear]').click();
  await count.getByText('0/25 picked').waitFor();
  await page.locator('#inv [data-do=done]').click();
  assert.equal(await page.locator('#inv[data-mtk-selecting]').count(), 0);
};
