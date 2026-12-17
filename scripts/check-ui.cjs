// Optional browser regression check. Run with Playwright on the module path.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const manifest = require('../manifest.json').content_scripts[0];
const file = name => path.resolve(__dirname, '..', name);

async function fixture(browser, userscript) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => route.request().url() === 'https://mevein.com/play'
    ? route.fulfill({ contentType: 'text/html', body: `
      <canvas id="game" style="position:fixed;inset:0"></canvas>
      <div id="login"><form id="login-form" hidden></form><div id="slots" hidden></div></div>
      <div id="hud" hidden><span id="name"></span><span id="gold">500</span></div>
      <div id="inspwin" style="position:fixed;left:400px;top:200px;z-index:100" hidden>
        <div id="in-name">River<span>★</span></div><div id="in-sub">Level 83 Dark Sigil</div><div id="in-eq"></div>
      </div>
      <div id="tip" style="display:none;position:fixed;left:450px;top:230px;pointer-events:none;font-size:12px;line-height:18px"></div>
      <div id="inv" hidden style="position:fixed;top:150px;left:40px;z-index:30000">
        <div class="head"><button class="x">×</button></div>
        <div id="inv-pages"><button data-page="0">I</button><button data-page="1">II</button></div>
        <div id="inv-bag"></div>
      </div>
      <div id="vault" hidden style="position:fixed;top:150px;left:240px;z-index:30000">
        <div class="head"><button class="x">×</button></div>
        <div id="vault-tabs"><button id="vault-tab-char">Character</button><button id="vault-tab-acct">Account</button></div>
        <div id="vault-bag"></div>
      </div>
      <div id="inv-eq"><div class="islot empty-corner"></div></div>
      <style>
        #in-eq { display:grid; grid-template-columns:repeat(3,42px); }
        #in-eq .islot { width:42px; height:42px; }
        #chat { position:fixed; bottom:14px; left:12px; width:400px; padding:8px; }
        #chat.faded { opacity: 0; }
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
  await page.route('https://mevein.com/wiki/items', route => route.fulfill({
    contentType: 'text/html',
    body: `<html><body><script>
      document.addEventListener('DOMContentLoaded', () => {
        for (const canvas of document.querySelectorAll('canvas[data-item]')) canvas.getContext('2d').fillRect(2, 2, 12, 12);
      });
    </script></body></html>`
  }));
  let checks = 0, tag = 'v0.1.0';
  await page.route('https://api.github.com/repos/kidev27/mevein-toolkit/releases/latest', route => {
    checks++;
    return route.fulfill({ status: tag ? 200 : 503, headers: { 'Access-Control-Allow-Origin': '*' },
      json: { tag_name: tag, body: 'New features <iframe>\n## Install or update\nInstructions' } });
  });
  async function load() {
    await page.goto('https://mevein.com/play');
    if (userscript === null) return;
    await page.evaluate(({ userscript, version }) => {
      if (userscript) {
        window.unsafeWindow = window;
        window.GM_info = { script: { version } };
        window.GM_xmlhttpRequest = async options => {
          const r = await fetch(options.url);
          options.onload({ status: r.status, response: await r.json() });
        };
      } else window.chrome.runtime = { getManifest: () => ({ version }) };
    }, { userscript, version: require('../manifest.json').version });
    if (userscript) await page.addScriptTag({ path: file('mevein-toolkit.user.js') });
    else {
      for (const name of manifest.css) await page.addStyleTag({ path: file(name) });
      for (const name of require('../manifest.json').content_scripts.flatMap(script => script.js)) await page.addScriptTag({ path: file(name) });
    }
  }
  const enter = () => page.evaluate(() => {
    document.getElementById('name').title = 'Hero';
    document.getElementById('hud').hidden = false;
    document.getElementById('login').hidden = true;
  });
  return { page, load, enter, errors, get checks() { return checks; }, set tag(value) { tag = value; } };
}

module.exports = fixture;

async function check(browser, userscript, incoming) {
  const game = await fixture(browser, userscript);
  const { page, load, enter, errors } = game;
  const visible = () => page.locator('.mgt-panel:visible, #mevein-gear-export:visible').count();
  await load();
  await page.keyboard.press(']');
  assert.equal(await visible(), 0);
  await page.evaluate(() => {
    document.getElementById('slots').hidden = false;
    document.getElementById('name').title = 'Hero';
    document.getElementById('hud').hidden = false;
  });
  assert.equal(await visible(), 0);
  assert.equal(game.checks, 0);
  await enter();
  assert.equal(await visible(), 4);
  await require('./check-exports.cjs')(page);
  await page.locator('#chat-input').press(']');
  assert.equal(await visible(), 4);
  await page.locator('#mevein-timers [aria-label="Toolkit settings"]').click();
  const chat = page.locator('#chat');
  const handles = page.locator('.mtc-handles');
  assert.equal(await handles.count(), 0);
  await page.locator('[data-view="chat"]').click();
  await page.getByRole('switch', { name: 'Customize chat' }).click();
  await chat.evaluate(el => el.classList.add('faded'));
  const opacity = () => chat.evaluate(el => getComputedStyle(el).opacity);
  assert.equal(await opacity(), '0');
  await page.getByRole('switch', { name: 'Always show chat' }).click();
  assert.equal(await opacity(), '1');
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
  const drag = async (locator, dx, dy) => {
    const box = await locator.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 3 });
    await page.mouse.up();
  };
  await page.locator('#mevein-timers [data-role="toggle"]').click();
  await drag(page.locator('#chat-tabs'), 80, -60);
  const moved = await chat.boundingBox();
  assert.equal(moved.x, before.x + 85);
  assert.equal(moved.y, larger.y - 60);
  for (const edge of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
    const grip = page.locator('.mtc-edges [data-edge="' + edge + '"]');
    await drag(grip, 20, 20);
    const box = await chat.boundingBox();
    assert.equal(box.x, moved.x + (edge.includes('w') ? 20 : 0), edge);
    assert.equal(box.y, moved.y + (edge.includes('n') ? 20 : 0), edge);
    assert.equal(box.width, moved.width + (edge.includes('e') ? 20 : edge.includes('w') ? -20 : 0), edge);
    assert.equal(box.height, moved.height + (edge.includes('s') ? 20 : edge.includes('n') ? -20 : 0), edge);
    await drag(grip, -20, -20);
  }
  await page.evaluate(() => { document.getElementById('layedit').hidden = false; });
  assert.equal(await handles.count(), 0);
  assert.equal(await line.evaluate(el => getComputedStyle(el).color), 'rgb(255, 0, 0)');
  await page.evaluate(() => { document.getElementById('layedit').hidden = true; });
  await page.keyboard.press(']');
  await page.locator('[data-view="layout"]').click();
  await page.getByRole('combobox', { name: 'Boss Timers' }).selectOption('mini');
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
  assert.equal(await page.locator('.mtc-edges').isVisible(), false);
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
  assert.ok(await page.locator('html[data-mtk-snap]').count());
  assert.equal((await chat.boundingBox()).width, larger.width);
  await page.keyboard.press(']');
  await page.locator('[data-view="chat"]').click();
  assert.ok(await page.locator('[name=alwaysShow]').isChecked());
  await page.getByRole('button', { name: 'Reset all chat' }).click();
  assert.equal(await chat.getAttribute('data-mtc-always'), null);
  assert.equal(await handles.count(), 0);
  assert.equal((await chat.boundingBox()).width, 416);
  await page.locator('[data-view=updates]').click();
  const manual = page.getByRole('button', { name: 'Check now' });
  const notice = page.locator('#mtk-update');
  assert.equal(game.checks, 1); // Reload within 24 hours used the cache.
  game.tag = 'v9.10.0';
  await manual.click();
  await notice.waitFor({ timeout: 3000 });
  assert.equal(await notice.locator('a').getAttribute('href'), userscript
    ? 'https://raw.githubusercontent.com/kidev27/mevein-toolkit/v9.10.0/mevein-toolkit.user.js'
    : 'https://github.com/kidev27/mevein-toolkit/releases/tag/v9.10.0');
  const updateLink = () => page.locator('.mtk-release a');
  const confirmReloadActions = async link => {
    const url = await link.getAttribute('href');
    await page.context().route(url, route => route.fulfill({ body: 'Update fixture' }));
    const opened = page.waitForEvent('popup', { timeout: 3000 });
    await link.click();
    const popup = await opened;
    await popup.waitForURL(url, { timeout: 3000 });
    await popup.close();
    await notice.getByRole('button', { name: 'Reload', exact: true }).waitFor({ timeout: 3000 });
    await page.locator('.mtk-release').getByRole('button', { name: 'Reload', exact: true }).waitFor({ timeout: 3000 });
    assert.equal(await notice.locator('a').isVisible(), false);
    assert.equal(await updateLink().isVisible(), false);
    await page.context().unroute(url);
  };
  await confirmReloadActions(notice.locator('a'));
  await notice.locator('button').first().click();
  assert.equal(await page.locator('.mtk-release details p').innerText(), 'New features <iframe>');
  assert.equal(await notice.isVisible(), false);
  await page.getByRole('button', { name: 'Skip this version' }).click();
  assert.equal(await page.locator('html[data-mtk-update]').count(), 0);
  await load();
  await enter();
  assert.equal(await notice.isVisible(), false);
  assert.equal(game.checks, 2);
  await page.keyboard.press(']');
  await page.locator('[data-view=updates]').click();
  game.tag = 'v9.10.1';
  await manual.click();
  await notice.getByRole('button', { name: 'Later' }).click({ timeout: 3000 });
  assert.equal(await notice.isVisible(), false);
  game.tag = null;
  await manual.click();
  await page.getByText(/Could not check GitHub/).waitFor({ timeout: 3000 });
  game.tag = 'v9.10.2';
  await page.evaluate(() => {
    const key = 'mevein-toolkit.release.v1';
    const cached = JSON.parse(localStorage.getItem(key));
    cached.at -= 86400001;
    localStorage.setItem(key, JSON.stringify(cached));
  });
  await load();
  assert.equal(game.checks, 4);
  await enter();
  await notice.getByText(/9.10.2/).waitFor({ timeout: 3000 });
  assert.equal(game.checks, 5);
  await page.evaluate(() => { document.getElementById('login').hidden = false; });
  assert.equal(await notice.isVisible(), false);
  await enter();
  await page.keyboard.press(']');
  await page.locator('[data-view=loot]').click();
  const markers = page.locator('#mtl-layer > div');
  await page.evaluate(() => {
    const drop = (id, extra = {}) => ({ x: 110, y: 120, item: { id }, ...extra });
    window.m2 = { zoom: 1, cam: { x: 100, y: 100 }, state: { loot: [
      drop('refine_stone'), drop('wolf_pelt'), drop('flame_crown'), drop('pet_skaldir'), drop('sword_1', { boss: true }),
      drop('refine_stone', { locked: 1 }), drop('sword_2'), drop('sword_1', { x: 99999, boss: true })
    ] } };
  });
  assert.equal(await markers.count(), 0);
  await page.locator('#mtl-on').click();
  const count = n => page.waitForFunction(n => document.querySelectorAll('#mtl-layer > div').length === n, n, { timeout: 2000 });
  await count(4);
  assert.match(await markers.allTextContents().then(names => names.join(' ')), /Flame King's Crown/);
  assert.doesNotMatch(await markers.allTextContents().then(names => names.join(' ')), /Wolf Pelt/);
  const tops = await markers.locator('span').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().top));
  assert.equal(new Set(tops).size, 4);
  assert.equal(await markers.first().evaluate(el => getComputedStyle(el).pointerEvents), 'none');
  await page.evaluate(() => { m2.cam.x = 95; m2.zoom = 2; });
  await page.waitForFunction(() => document.querySelector('#mtl-layer > div')?.getBoundingClientRect().x === innerWidth / 2 + 30, null, { timeout: 2000 });
  await page.locator('#mtl-search').fill('sword_2');
  await page.locator('#mtl-results button').first().click();
  await count(5);
  await page.locator('#mtl-items select').selectOption('Exclude');
  await count(4);
  await page.evaluate(() => { m2.state.loot.shift(); });
  await count(3);
  await page.evaluate(() => { m2.state.loot = Array.from({length: 500}, () => m2.state.loot.find(drop => drop.item.id === 'flame_crown')); });
  await count(64);
  assert.ok(await page.locator('#mtl-layer span:visible').count() <= 6);
  await page.evaluate(() => { m2.state.loot = []; });
  await count(0);
  await page.evaluate(() => { delete window.m2; });
  await page.locator('#mtl-layer[data-unavailable]').waitFor({ state: 'attached', timeout: 2000 });
  await load();
  await enter();
  await page.evaluate(() => {
    window.m2 = { zoom: 1, cam: { x: 0, y: 0 }, state: { loot: [
      { x: 0, y: 0, item: { id: 'sword_2', q: 99 }, boss: true },
      { x: 0, y: 0, item: { id: 'sword_1', q: 30 }, boss: true },
      { x: 0, y: 0, item: { id: 'refine_stone' } }
    ] } };
  });
  await count(2);
  await page.keyboard.press(']');
  await page.locator('[data-view=loot]').click();
  await page.locator('[data-section=loot] input[type=range]').last().evaluate(input => {
    input.value = '50';
    input.dispatchEvent(new Event('input'));
  });
  await count(1);
  assert.equal(await markers.innerText(), 'Refinement Stone');
  await page.locator('#mtl-on').click();
  await count(0);
  // A saved snapshot and code should restore the interface without transferring inventory.
  await page.evaluate(n => {
    localStorage.setItem('mevein-toolkit.upgrade.v2', JSON.stringify({
      characters: { Hero: { have: { refine_stone: n } } }, smith: 'guild', from: 4, item: 'sword_2'
    }));
    localStorage.setItem('mevein-gold-tracker.layout.v1', JSON.stringify({ left: 750, top: -45, width: 320 }));
  }, userscript ? 22 : 11);
  await load();
  await enter();
  const profiles = page.locator('[data-view=profiles]');
  const click = id => page.locator('#mtp-' + id).click({ timeout: 3000 });
  await page.keyboard.press(']');
  await page.locator('[data-view=chat]').click();
  await page.locator('[name=enabled]').click();
  await page.locator('[data-view=alerts]').click();
  await page.locator('[value=alerts]').click();
  await page.locator('[data-view=loot]').click();
  await page.locator('#mtl-on').click();
  await profiles.click();
  await page.locator('#mtp-name').fill('Monitor Main');
  await click('save');
  assert.equal(await page.locator('#mtp-select').inputValue(), 'Monitor Main');
  await click('share');
  await page.waitForFunction(() => document.getElementById('mtp-code').value.startsWith('mtk1:'), null, { timeout: 3000 });
  const exported = await page.locator('#mtp-code').inputValue();
  await page.locator('[data-view=layout]').click();
  await page.locator('.mtk-reset').click();
  await page.locator('[name=snap]').click();
  await page.locator('[data-view=loot]').click();
  await page.locator('#mtl-on').click();
  await profiles.click();
  await click('use');
  assert.ok(await page.locator('#mtl-on').isChecked());
  assert.ok(await page.locator('[name=snap]').isChecked());
  const restored = await page.locator('#mevein-gold-tracker').boundingBox();
  assert.equal(restored.x, 750);
  assert.equal(restored.y, 8);
  await click('undo');
  assert.equal(await page.locator('#mtl-on').isChecked(), false);
  await page.locator('#mtp-code').fill('mtk1:invalid');
  await click('preview');
  await page.getByText('Invalid or incomplete settings code.').waitFor({ timeout: 3000 });
  assert.equal(await page.locator('#mtp-apply').isVisible(), false);
  await page.setViewportSize({ width: 700, height: 650 });
  await page.locator('#mtp-code').fill(incoming || exported);
  await click('preview');
  await page.locator('#mtp-apply').waitFor({ timeout: 3000 });
  assert.equal(await page.locator('#mtl-on').isChecked(), false);
  await click('apply');
  assert.ok(await page.locator('#mtl-on').isChecked());
  assert.ok(await page.locator('[value=alerts]').isChecked());
  assert.ok(await page.locator('[name=enabled]').isChecked());
  const position = await page.locator('#mevein-gold-tracker').boundingBox();
  assert.ok(position.x >= 0 && position.x + position.width <= 700);
  await load();
  await enter();
  const planner = await page.evaluate(() => JSON.parse(localStorage.getItem('mevein-toolkit.upgrade.v2')));
  assert.equal(planner.characters.Hero.have.refine_stone, userscript ? 22 : 11);
  assert.equal(planner.smith, 'guild');
  assert.ok(await page.locator('#mtl-on').isChecked());
  assert.equal(await page.locator('#mtp-select').inputValue(), 'Monitor Main');
  await page.keyboard.press(']');
  await profiles.click();
  await page.locator('#mtp-name').fill('monitor main');
  await click('save');
  assert.equal(await page.locator('#mtp-select option').count(), 1);
  page.once('dialog', dialog => dialog.accept('Bosses'));
  await click('rename');
  assert.equal(await page.locator('#mtp-select').inputValue(), 'Bosses');
  page.once('dialog', dialog => dialog.accept());
  await click('update');
  await click('export');
  await page.waitForFunction(() => document.getElementById('mtp-code').value.startsWith('mtk1:'), null, { timeout: 3000 });
  page.once('dialog', dialog => dialog.accept());
  await click('delete');
  assert.equal(await page.locator('#mtp-library').isVisible(), false);
  assert.equal(await page.locator('#mtp-undo').isEnabled(), true);
  // A character swap reuses the session. A full sign-out and re-entry must
  // discover a new release despite a fresh cache, without polling the login UI.
  assert.equal(game.checks, 5);
  await page.evaluate(() => {
    document.getElementById('login').hidden = false;
    document.getElementById('slots').hidden = false;
  });
  await enter();
  await page.evaluate(() => {
    document.getElementById('login').hidden = false;
    document.getElementById('slots').hidden = true;
    document.getElementById('login-form').hidden = false;
  });
  await page.evaluate(() => {
    document.getElementById('login-form').hidden = true;
    document.getElementById('slots').hidden = false;
  });
  assert.equal(game.checks, 5);
  game.tag = 'v9.10.3';
  await enter();
  await notice.getByText(/9\.10\.3/).waitFor({ timeout: 3000 });
  assert.equal(game.checks, 6);
  await require('./check-pins.cjs')(page, load, enter);
  await page.evaluate(() => {
    document.getElementById('inv').hidden = true;
    document.getElementById('vault').hidden = true;
  });
  await page.keyboard.press('Escape');
  await page.keyboard.press(']');
  await page.locator('[data-view=updates]').click();
  await confirmReloadActions(updateLink());
  const reloaded = page.waitForEvent('framenavigated', { timeout: 3000 });
  await notice.getByRole('button', { name: 'Reload', exact: true }).click();
  assert.equal((await reloaded).url(), 'https://mevein.com/play');
  assert.deepEqual(errors, []);
  await page.close();
  return exported;
}

if (require.main === module) (async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const code = await check(browser, false);
    await check(browser, true, code);
    console.log('Login, settings, updates, chat, loot, profiles, exports and pin checks passed for both builds.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
