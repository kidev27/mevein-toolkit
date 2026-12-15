// ==UserScript==
// @name         Mevein Performance Monitor
// @namespace    https://github.com/kidev27/mevein-toolkit
// @author       kidev27
// @version      0.1.0
// @description  Optional local browser frame measurements with or without Mevein Toolkit.
// @match        https://mevein.com/play*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @run-at       document-idle
// @noframes
// ==/UserScript==

(() => {
  'use strict';
  const storage = 'runs-v1';
  const limit = 18;
  const round = n => Math.round(n * 1000) / 1000;
  const memory = () => performance.memory?.usedJSHeapSize ?? null;
  const detected = () => !!document.getElementById('mevein-gold-tracker');
  let runs = GM_getValue(storage, []).slice(-limit);
  let run, frame, ui;
  const host = document.createElement('div');
  host.id = 'mevein-performance';
  const root = host.attachShadow({ mode: 'open' });

  function build() {
    root.innerHTML = `
      <style>
        :host { all:initial; position:fixed; top:12px; right:12px; z-index:2147483001;
          font:13px/1.45 system-ui,sans-serif; color:#eee7d4; }
        section { width:min(310px,85vw); padding:14px; background:#0b1b17f7;
          border:1px solid #b49657; border-radius:8px; box-shadow:0 5px 22px #0008; }
        header,nav,label { display:flex; align-items:center; justify-content:space-between; gap:6px; }
        strong { color:#f5d48b; font: bold 18px Georgia,serif; }
        small { display:block; margin:6px 0 10px; color:#adbfba; font-size:12px; }
        button,select { font:inherit; background:#172e25; color:inherit; padding:5px 8px;
          border:1px solid #61786a; border-radius:4px; cursor:pointer; }
        select { width:56%; }
        label { margin:6px 0; }
        button:disabled { opacity:.5; cursor:default; }
        button:hover:enabled { border-color:#f5d48b; }
        #record { background:#e6c476; color:#171708; font-weight:bold; flex:1; }
        output { display:block; white-space:pre-line; font-variant-numeric:tabular-nums;
          border-block:1px solid #36473b; margin:12px 0; padding:9px 0; }
        section.active label,section.active small, section.active #clear, section.active #export { display:none; }
        section.active { width:220px; }
      </style>
      <section>
        <header><strong>Performance</strong><button id="close" aria-label="Stop and close">×</button></header>
        <small>Browser frame timing · Local only</small>
        <label>Toolkit<select id="build"><option value="off">Off</option><option value="userscript">Userscript</option><option value="extension">Extension</option></select></label>
        <label>Scene<select id="scene"><option>Idle</option><option>Combat</option><option>Inventory</option></select></label>
        <label>Duration<select id="duration"><option>30</option><option selected>60</option><option>120</option></select> s</label>
        <output aria-live="off"></output>
        <nav><button id="record">Start</button><button id="export">Save JSON</button><button id="clear">Clear</button></nav>
      </section>`;
    const get = id => root.getElementById(id);
    ui = { section: root.querySelector('section'), output: root.querySelector('output'),
      build: get('build'), scene: get('scene'), duration: get('duration'), record: get('record'),
      save: get('export'), clear: get('clear') };
    ui.build.value = detected() ? 'userscript' : 'off';
    get('close').onclick = toggle;
    ui.record.onclick = () => run ? stop() : start();
    ui.clear.onclick = () => {
      runs = [];
      GM_setValue(storage, runs);
      summary();
    };
    ui.save.onclick = () => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, runs }, null, 2)], { type: 'application/json' }));
      link.download = 'mevein-performance.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    };
    for (const type of ['keydown', 'keyup', 'pointerdown', 'click']) host.addEventListener(type, e => e.stopPropagation());
  }

  function summary() {
    ui.save.disabled = ui.clear.disabled = !runs.length;
    const last = runs.at(-1);
    if (!last) {
      ui.output.textContent = 'Choose your active build. Record Off first for a comparison.';
      return;
    }
    const lines = [
      last.scene + ' · ' + last.build + ' · ' + last.seconds + ' s · ' + last.intervals + ' intervals',
      last.fps + ' FPS · ' + last.longFrames + ' frames over 50 ms',
      'Median ' + last.medianMs + ' · P95 ' + last.p95Ms + ' · P99 ' + last.p99Ms + ' ms'
    ];
    const baseline = runs.findLast(r => r.build === 'off' && r.scene === last.scene &&
      r.viewport === last.viewport && r.targetSeconds === last.targetSeconds && r.complete);
    if (last.build !== 'off' && last.complete && baseline) {
      const delta = round(last.fps - baseline.fps);
      lines.push('vs Off   ' + (delta > 0 ? '+' : '') + delta + ' FPS · Δ P95 ' + round(last.p95Ms - baseline.p95Ms) + ' ms');
    }
    lines.push(runs.length + '/' + limit + ' runs saved locally');
    ui.output.textContent = lines.join('\n');
  }

  function observe(type, update) {
    if (!window.PerformanceObserver?.supportedEntryTypes?.includes(type)) return;
    const r = run;
    const collect = entries => {
      for (const entry of entries) if (entry.startTime >= r.since) update(entry);
    };
    const observer = new PerformanceObserver(list => { if (run === r && !document.hidden) collect(list.getEntries()); });
    observer.observe({ type });
    r.observers.push({ observer, collect });
  }

  function resume() {
    const r = run;
    r.since = performance.now();
    r.prev = null;
    observe('longtask', entry => { r.tasks++; r.taskMs += entry.duration; });
    observe('resource', entry => { r.resources++; r.bytes += entry.transferSize || 0; });
    frame = requestAnimationFrame(tick);
  }

  function pause() {
    cancelAnimationFrame(frame);
    for (const { observer, collect } of run.observers) {
      collect(observer.takeRecords());
      observer.disconnect();
    }
    run.observers.length = 0;
  }

  function visibility() {
    if (document.hidden) pause();
    else resume();
  }

  function start() {
    if (detected() !== (ui.build.value !== 'off')) {
      ui.output.textContent = detected() ? 'Toolkit detected. Disable both builds and reload to measure Off.' :
        'Toolkit not detected. Enable the selected build and reload, or select Off.';
      return;
    }
    run = {
      build: ui.build.value, scene: ui.scene.value, targetSeconds: Number(ui.duration.value),
      viewport: [innerWidth, innerHeight, devicePixelRatio].join('x'),
      samples: new Float64Array(65536), n: 0, elapsed: 0, long: 0, next: 1000,
      heapStart: memory(), observers: [], tasks: 0, taskMs: 0, bytes: 0, resources: 0, callbackMs: 0
    };
    ui.section.classList.add('active');
    ui.record.textContent = 'Stop';
    ui.output.textContent = 'Recording…';
    document.addEventListener('visibilitychange', visibility);
    if (!document.hidden) resume();
  }

  function tick(now) {
    const begin = performance.now();
    const r = run;
    if (r.prev !== null && now > r.prev) {
      const interval = now - r.prev;
      r.samples[r.n++] = interval;
      r.elapsed += interval;
      if (interval > 50) r.long++;
      if (r.elapsed >= r.next) {
        ui.output.textContent = (r.n * 1000 / r.elapsed).toFixed(1) + ' FPS · ' +
          Math.floor(r.elapsed / 1000) + ' / ' + r.targetSeconds + ' s';
        r.next = r.elapsed + 1000;
      }
    }
    r.prev = now;
    r.callbackMs += performance.now() - begin;
    if (r.elapsed >= r.targetSeconds * 1000 || r.n === r.samples.length) stop();
    else frame = requestAnimationFrame(tick);
  }

  function stop() {
    if (!run) return;
    const r = run;
    pause();
    document.removeEventListener('visibilitychange', visibility);
    run = null;
    ui.section.classList.remove('active');
    ui.record.textContent = 'Start';
    if (!r.n) return summary();
    const sorted = r.samples.subarray(0, r.n).sort();
    const pct = p => round(sorted[Math.ceil(r.n * p) - 1]);
    const types = window.PerformanceObserver?.supportedEntryTypes || [];
    runs.push({
      scene: r.scene, build: r.build, viewport: r.viewport, targetSeconds: r.targetSeconds,
      complete: r.elapsed >= r.targetSeconds * 1000, seconds: round(r.elapsed / 1000),
      intervals: r.n, fps: round(1000 * r.n / r.elapsed), medianMs: pct(.5), p95Ms: pct(.95),
      p99Ms: pct(.99), longFrames: r.long, samplingCallbackMs: round(r.callbackMs),
      heapStartBytes: r.heapStart, heapEndBytes: memory(),
      longTasks: types.includes('longtask') ? { count: r.tasks, durationMs: round(r.taskMs) } : null,
      resources: types.includes('resource') ? { count: r.resources, transferBytes: r.bytes } : null
    });
    runs = runs.slice(-limit);
    GM_setValue(storage, runs);
    summary();
  }

  function toggle() {
    if (host.isConnected) {
      stop();
      host.remove();
      return;
    }
    if (!ui) build();
    document.body.append(host);
    summary();
  }
  GM_registerMenuCommand('Performance monitor', toggle);
  window.addEventListener('keydown', e => {
    if (e.code === 'KeyP' && e.altKey && e.shiftKey && !e.repeat) {
      e.preventDefault();
      e.stopImmediatePropagation();
      toggle();
    }
  }, true);
  window.addEventListener('pagehide', stop);
})();
