// Uses the same local mock page as check-ui.cjs. No game connection or login.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const fixture = require('./check-ui.cjs');

// Drive the real controls with a deterministic animation clock. No wall-clock
// sleeps are needed to cover a full run, background pause and history rollover.
async function checkTiming(browser) {
  const page = await browser.newPage();
  await page.evaluate(() => {
    let callback;
    window.requestAnimationFrame = fn => { callback = fn; return 1; };
    window.cancelAnimationFrame = () => { callback = null; };
    window.framePending = () => !!callback;
    window.step = t => {
      const fn = callback;
      callback = null;
      fn(t);
    };
    window.GM_registerMenuCommand = (_, fn) => { window.openMonitor = fn; };
    window.GM_getValue = () => [];
    window.GM_setValue = (_, value) => { window.runs = structuredClone(value); };
  });
  await page.addScriptTag({ path: path.resolve(__dirname, '../diagnostics/mevein-performance.user.js') });
  const result = await page.evaluate(() => {
    window.openMonitor();
    const root = document.querySelector('#mevein-performance').shadowRoot;
    const record = () => root.querySelector('#record').click();
    const hide = hidden => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
      document.dispatchEvent(new Event('visibilitychange'));
    };
    root.querySelector('#duration').value = '30';
    record();
    step(0);
    step(10);
    hide(true);
    const paused = !framePending();
    hide(false);
    step(100000);
    step(100020);
    step(100090);
    record();
    const manual = runs[0];
    function fullRun() {
      record();
      for (let stamp = 0; stamp <= 30000; stamp += 20) step(stamp);
    }
    fullRun();
    const baseline = runs.at(-1);
    document.body.append(Object.assign(document.createElement('div'), { id: 'mevein-gold-tracker' }));
    record();
    const refused = !framePending();
    root.querySelector('#build').value = 'extension';
    fullRun();
    const comparison = root.querySelector('output').textContent;
    for (let i = 0; i < 19; i++) {
      record();
      step(0);
      step(25);
      record();
    }
    return { paused, refused, manual, baseline, comparison, count: runs.length, pending: framePending() };
  });
  assert.ok(result.paused && result.refused && !result.pending);
  assert.equal(result.manual.seconds, 0.1);
  assert.equal(result.manual.fps, 30);
  assert.equal(result.manual.medianMs, 20);
  assert.equal(result.manual.p95Ms, 70);
  assert.equal(result.manual.p99Ms, 70);
  assert.equal(result.manual.longFrames, 1);
  assert.ok(result.baseline.complete);
  assert.equal(result.baseline.fps, 50);
  assert.match(result.comparison, /vs Off/);
  assert.equal(result.count, 18);
  await page.close();
}

async function exercise(browser, build) {
  const { page, enter, load, errors } = await fixture(browser, build === 'off' ? null : build === 'userscript');
  await load();
  await enter();
  await page.evaluate(() => {
    window.GM_registerMenuCommand = (_, open) => { window.openMonitor = open; };
    window.GM_getValue = (_, fallback) => fallback;
    window.GM_setValue = (_, value) => { window.runs = structuredClone(value); };
  });
  const cpu = await page.context().newCDPSession(page);
  await cpu.send('Performance.enable');
  const taskMs = async () => (await cpu.send('Performance.getMetrics')).metrics.find(m => m.name === 'TaskDuration').value * 1000;
  const requests = [];
  page.on('request', req => requests.push(req.resourceType()));
  await page.addScriptTag({ path: path.resolve(__dirname, '../diagnostics/mevein-performance.user.js') });
  await page.keyboard.press('Alt+Shift+P');
  const panel = page.locator('#mevein-performance');
  const click = id => panel.locator('#' + id).click({ timeout: 2500 });
  await panel.locator('#build').selectOption(build);
  const results = [];
  for (const scene of ['Idle', 'Combat', 'Inventory']) {
    await panel.locator('#scene').selectOption(scene);
    await page.evaluate(scene => {
      const bag = document.getElementById('inv-bag');
      document.getElementById('inv').hidden = scene !== 'Inventory';
      const ctx = document.getElementById('game').getContext('2d');
      let n = 0;
      function animate() {
        if (scene === 'Combat') {
          ctx.clearRect(0, 0, 300, 150);
          for (let i = 0; i < 250; i++) ctx.fillRect((i + n) % 300, i * 7 % 150, 2, 2);
        }
        if (scene === 'Inventory' && n % 12 === 0) {
          bag.replaceChildren(...Array.from({ length: 30 }, (_, i) => {
            const slot = document.createElement('div');
            slot.className = 'islot has';
            slot.dataset.ref = String((i + n) % 30);
            return slot;
          }));
        }
        n++;
        window.sceneFrame = requestAnimationFrame(animate);
      }
      animate();
    }, scene);
    await page.waitForTimeout(250);
    // Bracket each sample with two equal windows using the external browser counter.
    const windowMs = async () => {
      const start = await taskMs();
      await page.waitForTimeout(1100);
      return (await taskMs()) - start;
    };
    const before = await windowMs();
    await click('record');
    const during = await windowMs();
    await click('record');
    const after = await windowMs();
    await page.evaluate(() => cancelAnimationFrame(window.sceneFrame));
    const row = await page.evaluate(() => window.runs.at(-1));
    assert.equal(row.scene, scene);
    assert.equal(row.build, build);
    assert.ok(row.intervals > 0 && row.seconds >= 1 && row.fps > 0);
    assert.ok(row.medianMs <= row.p95Ms && row.p95Ms <= row.p99Ms);
    results.push({ build, scene, fps: row.fps, callbackMs: row.samplingCallbackMs,
      taskDeltaMs: Math.round((during - (before + after) / 2) * 100) / 100 });
  }
  const download = page.waitForEvent('download', { timeout: 3000 });
  await click('export');
  const report = fs.readFileSync(await (await download).path(), 'utf8');
  assert.equal(JSON.parse(report).runs.length, 3);
  assert.doesNotMatch(report, /Hero|https?:|mevein\.com/);
  await click('clear');
  assert.deepEqual(await page.evaluate(() => window.runs), []);
  await click('close');
  assert.equal(await panel.count(), 0);
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  await page.close();
  return results;
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    await checkTiming(browser);
    const rows = [];
    for (const build of ['off', 'userscript', 'extension']) rows.push(...await exercise(browser, build));
    console.table(rows);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
