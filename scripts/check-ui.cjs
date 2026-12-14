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
      <input id="chat-input">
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
  await page.locator('[data-view="layout"]').click();
  await page.getByRole('combobox', { name: 'Boss Timers' }).selectOption('mini');
  await page.getByRole('switch', { name: 'Lock panel positions' }).click();
  assert.equal(await page.locator('#mevein-timers .mgt-resize').isVisible(), false);
  await page.evaluate(() => { document.getElementById('login').hidden = false; });
  assert.equal(await visible(), 0);
  await load();
  assert.equal(await visible(), 0);
  await enter();
  assert.equal(await visible(), 4);
  assert.equal(await page.locator('#mbt-details').isVisible(), false);
  await page.getByRole('button', { name: 'Expand', exact: true }).click();
  assert.equal(await page.locator('#mbt-details').isVisible(), true);
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    for (const userscript of [false, true]) await check(browser, userscript);
    console.log('Login and settings checks passed for both builds.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
