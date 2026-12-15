const assert = require('node:assert/strict');

module.exports = async function checkPins(page, load, enter) {
  const first = { id: 'bow_15', q: 81, count: 1, bonuses: [{ stat: 'dex', q: 55 }] };
  const other = { ...first, q: 80 };
  const bag = page.locator('#inv-bag .islot').first();
  const pinned = page.locator('[data-mtk-pinned]');
  const toggle = id => page.locator('#' + id + ' .mtk-pin-toggle').click({ timeout: 3000 });
  const wait = async ref => {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.deepEqual(await pinned.evaluateAll(nodes => nodes.map(n => n.dataset.ref)), ref ? [ref] : []);
  };
  async function render(bag, personal = null, shared = null, myId = 7, bagPage = 0) {
    await page.evaluate(({ bag, personal, shared, myId, bagPage }) => {
      window.m2 = { state: { myId, bag, cvault: [personal], vault: [shared], cvault2: [null], avault2: [null] } };
      function renderGrid(name, bagPage) {
        const start = bagPage * 2;
        const panel = document.getElementById(name);
        panel.classList.add('win');
        panel.hidden = false;
        const grid = document.getElementById(name + '-bag');
        grid.style.cssText = 'display:grid;grid-template-columns:repeat(2,36px);gap:4px';
        const refs = name === 'inv' ? [String(start), String(start + 1)] : ['cv:0', 'v:0'];
        grid.replaceChildren(...refs.map((ref, i) => {
          const slot = document.createElement('div');
          slot.dataset.ref = ref;
          slot.className = (name === 'inv' ? bag[start + i] : [personal, shared][i]) ? 'islot has' : 'islot';
          slot.style.cssText = 'width:36px;height:36px';
          slot.onpointerdown = () => { window.dragStart = slot.dataset.ref; };
          slot.onclick = () => { window.lastRef = slot.dataset.ref; window.gameClicks = (window.gameClicks || 0) + 1; };
          return slot;
        }));
      }
      renderGrid('inv', bagPage);
      renderGrid('vault', 0);
      for (const button of document.querySelectorAll('#inv-pages button')) {
        button.onclick = () => renderGrid('inv', Number(button.dataset.page));
      }
    }, { bag, personal, shared, myId, bagPage });
  }
  async function checkFirst(id, ref) {
    const grid = page.locator('#' + id + '-bag');
    const origin = await grid.boundingBox();
    const [x, y] = [origin.x + 18, origin.y + 18];
    assert.equal(await grid.locator('.islot').first().getAttribute('data-ref'), id === 'inv' ? '0' : 'cv:0');
    await page.mouse.click(x, y);
    assert.equal(await page.evaluate(() => window.lastRef), ref);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 40, y, { steps: 4 });
    await page.mouse.up();
    assert.equal(await page.evaluate(() => window.dragStart), ref);
  }
  await render([first, other]);
  await toggle('inv');
  const button = page.locator('#inv .mtk-pin-toggle');
  assert.equal(await button.textContent(), '');
  assert.equal(await button.getAttribute('aria-pressed'), 'true');
  await bag.click();
  await wait('0');
  assert.equal(await page.evaluate(() => window.gameClicks), undefined);
  await page.keyboard.press('Escape');
  await bag.click();
  assert.equal(await page.evaluate(() => window.gameClicks), 1);
  await render([other, first]);
  await wait('1');
  await checkFirst('inv', '1');
  await render([other], first);
  await wait('cv:0');
  await render([other], null, first);
  await wait('v:0');
  await checkFirst('vault', 'v:0');
  await load();
  await enter();
  await render([other], null, first);
  await wait('v:0');
  await render([other], null, first, 8);
  await wait(null);
  await render([other], null, first);
  await wait('v:0');
  await toggle('vault');
  await page.locator('[data-ref="v:0"]').click();
  await wait(null);
  await toggle('vault');
  await checkFirst('vault', 'cv:0');
  await toggle('inv');
  await render([first, first]);
  await bag.click();
  await wait(null);
  assert.match(await page.locator('#mtk-pin-note').textContent(), /Identical/);
  await render([first]);
  await bag.click();
  await wait('0');
  await render([first, first]);
  await wait(null);
  await page.waitForTimeout(550);
  await render([first]);
  await wait(null);
  await render([{ id: 'stone', count: 10 }]);
  await bag.click();
  await wait('0');
  await render([{ id: 'stone', count: 9 }]);
  await wait(null);
  assert.equal(await page.locator('#mtk-pin-note').isVisible(), false);
  await bag.click();
  await wait('0');
  await render([null]);
  await wait(null);
  assert.equal(await page.locator('#mtk-pin-note').isVisible(), false);
  await render([{ id: 'stone', count: 10 }]);
  await bag.click();
  await wait('0');
  await render([{ id: 'stone', count: 6 }, { id: 'stone', count: 4 }]);
  await wait(null);
  await page.waitForTimeout(550);
  await render([{ id: 'stone', count: 10 }]);
  await wait(null);
  await render([{ ...first, sn: 11 }, { ...first, sn: 12 }]);
  await bag.click();
  await wait('0');
  await render([{ ...first, sn: 12 }, { ...other, sn: 11 }]);
  await wait('1');
  // A pin can be made on page two and reached through its shortcut on page one.
  const material = { id: 'refine_stone', count: 10 };
  await render([other, null, material], null, null, 7, 1);
  await bag.click();
  await wait('2');
  await page.keyboard.press('Escape');
  await page.locator('#inv-pages [data-page="0"]').click();
  const shortcut = page.locator('#mtk-pinned-bag button');
  await shortcut.waitFor({ timeout: 3000 });
  await shortcut.click();
  await wait('2');
  assert.equal(await shortcut.isVisible(), false);
  // A pickup can briefly create a duplicate before Sort merges it.
  await render([other, null, material, material], null, null, 7, 1);
  await wait(null);
  await render([other, null, null, { ...material, count: 20 }], null, null, 7, 1);
  await wait('3');
  await page.locator('#inv-pages [data-page="0"]').click();
  await shortcut.waitFor({ timeout: 3000 });
  await load();
  await enter();
  await render([other, null, null, { ...material, count: 20 }]);
  await shortcut.click();
  await wait('3');
};
