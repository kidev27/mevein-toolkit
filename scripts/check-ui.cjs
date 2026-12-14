// Optional browser regression check. Run with Playwright on the module path.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const manifest = require('../manifest.json').content_scripts[0];
const file = name => path.resolve(__dirname, '..', name);

async function check(browser, userscript) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => route.request().url() === 'https://mevein.com/play'
    ? route.fulfill({ contentType: 'text/html', body: `
      <div id="login"><div id="slots" hidden></div></div>
      <div id="hud" hidden><span id="name"></span><span id="gold">500</span></div>
      <div id="inv-eq"><div class="islot empty-corner"></div></div>
      <style>
        #chat { position:fixed; bottom:14px; left:12px; width:400px; padding:8px; }
        #chat-lines { height:200px; overflow:auto; }
      </style>
      <div id="layedit" hidden>Editing</div>
      <div id="chat">
        <div id="chat-tabs">All · Guild</div>
        <div id="chat-lines"><div data-ch="" class="line">Welcome</div></div>
        <input id="chat-input">
      </div>
      <script>window.GM_addStyle = css => document.head.appendChild(Object.assign(document.createElement('style'), { textContent: css }));</script>` })
    : route.abort());
  async function load() {
    await page.goto('https://mevein.com/play');
    if (userscript) await page.addScriptTag({ path: file('mevein-toolkit.user.js') });
    else {
      for (const name of manifest.css) await page.addStyleTag({ path: file(name) });
      for (const name of manifest.js) await page.addScriptTag({ path: file(name) });
    }
  }
  const visible = () => page.locator('.mgt-panel:visible, #mevein-gear-export:visible').count();
  const enter = () => page.evaluate(() => {
    document.getElementById('name').title = 'Hero';
    document.getElementById('hud').hidden = false;
    document.getElementById('login').hidden = true;
  });
  await load();
  await page.keyboard.press(']');
  assert.equal(await visible(), 0);
  await page.evaluate(() => {
    document.getElementById('slots').hidden = false;
    document.getElementById('name').title = 'Hero';
    document.getElementById('hud').hidden = false;
  });
  assert.equal(await visible(), 0);
  await enter();
  assert.equal(await visible(), 4);
  await page.locator('#chat-input').press(']');
  assert.equal(await visible(), 4);
  await page.locator('#mevein-timers [aria-label="Toolkit settings"]').click();
  const chat = page.locator('#chat');
  const handles = page.locator('.mtc-handles');
  assert.equal(await handles.count(), 0);
  await page.locator('[data-view="chat"]').click();
  await page.getByRole('switch', { name: 'Customize chat' }).click();
  await page.getByRole('switch', { name: 'Local timestamps' }).click();
  await page.locator('[name="clan"]').fill('#00ddff');
  await page.evaluate(() => {
    const line = document.createElement('div');
    line.className = 'line';
    line.dataset.ch = 'clan';
    line.style.color = 'red';
    line.innerHTML = '<span class="from player">Hero</span> bought <span class="ilink">Amber</span>';
    line.querySelector('.ilink').onclick = () => { line.dataset.clicked = 'yes'; };
    document.getElementById('chat-lines').append(line);
  });
  const line = page.locator('.line[data-ch="clan"]');
  assert.match(await line.getAttribute('data-mtc-time'), /^\d\d:\d\d$/);
  assert.equal(await line.evaluate(el => getComputedStyle(el).color), 'rgb(0, 221, 255)');
  assert.equal(await page.locator('#chat-lines .line').first().getAttribute('data-mtc-time'), null);
  await page.keyboard.press('Escape');
  await page.locator('#chat .ilink').click();
  assert.equal(await line.getAttribute('data-clicked'), 'yes');
  await page.evaluate(() => {
    const lines = document.getElementById('chat-lines');
    for (let i = 0; i < 30; i++) {
      const row = document.createElement('div');
      row.className = 'line';
      row.textContent = 'Message ' + i;
      lines.append(row);
    }
    lines.scrollTop = 0;
  });
  const latest = page.locator('.mtc-latest');
  await latest.click({ timeout: 2500 });
  await latest.waitFor({ state: 'hidden', timeout: 1000 });
  assert.ok(await page.locator('#chat-lines').evaluate(el => el.scrollTop > 0));
  const before = await chat.boundingBox();
  const grip = await page.getByRole('button', { name: 'Resize chat' }).boundingBox();
  await page.mouse.move(grip.x + 6, grip.y + 6);
  await page.mouse.down();
  await page.mouse.move(grip.x + 66, grip.y - 34);
  await page.mouse.up();
  const larger = await chat.boundingBox();
  assert.equal(larger.width, before.width + 60);
  assert.equal(larger.height, before.height + 40);
  await page.getByRole('button', { name: 'Move chat' }).press('ArrowRight');
  assert.equal((await chat.boundingBox()).x, before.x + 5);
  await page.evaluate(() => { document.getElementById('layedit').hidden = false; });
  assert.equal(await handles.count(), 0);
  assert.equal(await line.evaluate(el => getComputedStyle(el).color), 'rgb(255, 0, 0)');
  await page.evaluate(() => { document.getElementById('layedit').hidden = true; });
  await page.keyboard.press(']');
  await page.locator('[data-view="layout"]').click();
  await page.getByRole('combobox', { name: 'Boss Timers' }).selectOption('mini');
  await page.locator('[name=theme]').selectOption('slate');
  const accents = await page.locator('.mgt-panel header').evaluateAll(headers => headers.map(el => getComputedStyle(el).borderLeftColor));
  assert.equal(new Set(accents).size, 4);
  await page.getByRole('switch', { name: 'Snap to grid' }).click();
  await page.keyboard.press('Escape');
  const move = await page.getByRole('button', { name: 'Move chat' }).boundingBox();
  await page.mouse.move(move.x + 6, move.y + 6);
  await page.mouse.down();
  assert.ok(await page.locator('#mtk-grid').isVisible());
  await page.mouse.move(move.x + 30, move.y - 27);
  await page.mouse.up();
  assert.equal(await page.locator('#mtk-grid').count(), 0);
  const snapped = await chat.boundingBox();
  for (const edge of [snapped.x, snapped.y]) assert.ok(Math.abs(edge - Math.round(edge / 16) * 16) <= 1);
  await page.keyboard.press(']');
  await page.locator('[data-view="layout"]').click();
  await page.getByRole('switch', { name: 'Lock panel positions' }).click();
  assert.equal(await handles.isVisible(), false);
  assert.equal(await page.locator('#mevein-timers .mgt-resize').isVisible(), false);
  await page.evaluate(() => { document.getElementById('login').hidden = false; });
  assert.equal(await visible(), 0);
  assert.equal(await handles.count(), 0);
  await load();
  assert.equal(await visible(), 0);
  await enter();
  assert.equal(await visible(), 4);
  assert.equal(await page.locator('#mbt-details').isVisible(), false);
  await page.getByRole('button', { name: 'Expand', exact: true }).click();
  assert.equal(await page.locator('#mbt-details').isVisible(), true);
  assert.ok(await page.locator('html[data-mtk-slate][data-mtk-snap]').count());
  assert.equal((await chat.boundingBox()).width, larger.width);
  await page.keyboard.press(']');
  await page.locator('[data-view="chat"]').click();
  await page.getByRole('button', { name: 'Reset all chat' }).click();
  assert.equal(await handles.count(), 0);
  assert.equal((await chat.boundingBox()).width, 416);
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    for (const userscript of [false, true]) await check(browser, userscript);
    console.log('Login, settings and chat checks passed for both builds.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
