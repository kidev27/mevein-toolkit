(() => {
  const byId = id => document.getElementById(id);
  const hud = byId('hud');
  if (!hud || byId('mevein-timers')) return;
  const model = meveinTimers;
  const names = { wolf: 'Werewolf', reaper: 'Demonic Reaper', angel: 'Archangel' };
  const short = { wolf: 'Wolf', reaper: 'Reaper', angel: 'Angel' };
  const labels = { wolf: 'Hunt cooldown', reaper: 'Crypt estimate', angel: 'Archangel estimate' };
  const panel = document.createElement('aside');
  panel.id = 'mevein-timers';
  panel.className = 'mgt-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Boss Timers');
  panel.innerHTML = `
    <header tabindex="0" aria-label="Move Boss Timers with arrow keys" title="Drag to move">
      <strong>Boss Timers</strong>
      <button type="button" data-role="toggle" aria-controls="mbt-details">Minimize</button>
    </header>
    <div id="mbt-details">
      <details>
        <summary>Adjust timers</summary>
        <form>
          <select aria-label="Boss"><option value="wolf">Werewolf</option><option value="reaper">Demonic Reaper</option><option value="angel">Archangel</option></select>
          <label>Minutes left <input type="number" min="1" max="60" required></label>
          <button>Set</button><button type="button" data-role="now" title="Start the boss's full timer from now, for a kill you just saw">Start now</button><button type="button" data-role="reset">Reset</button>
        </form>
        <button type="button" class="mbt-alerts">Alert settings</button>
      </details>
    </div>
    <div data-role="compact" hidden></div>
    <div role="status" hidden></div>
    <button class="mgt-resize" type="button" aria-label="Resize Boss Timers with arrow keys" title="Drag to resize"></button>`;
  const details = panel.querySelector('#mbt-details');
  const controls = details.querySelector('details');
  const toggle = panel.querySelector('header button');
  const compact = panel.querySelector('[data-role="compact"]');
  const notice = panel.querySelector('[role="status"]');
  const rows = {};
  for (const [boss, title] of Object.entries(names)) {
    const row = document.createElement('div');
    row.className = 'mbt-row';
    row.innerHTML = '<b></b><span></span><small></small>';
    row.firstChild.textContent = title;
    rows[boss] = row;
    details.insertBefore(row, controls);
  }
  document.body.append(panel);
  const layout = createMeveinTrackerLayout(panel, { key: 'mevein-toolkit.timers-layout.v1', width: 292, align: 'left' });
  const enabled = meveinToolkit.register({
    panel, layout,
    setCollapsed(value) { minimized = value; setMinimized(); },
    id: 'timers', name: 'Boss Timers', description: 'Track your Werewolf cooldown and estimated Crypt and Archangel returns.',
    onChange: () => update(true)
  });
  const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  let minimized = meveinToolkit.startMinimized('timers');
  let key = '';
  let state = {};
  let previous = Date.now();
  let noticeUntil = 0;
  let audio;
  const form = controls.querySelector('form');
  const minutes = form.querySelector('input');
  const selected = form.querySelector('select');
  controls.querySelector('.mbt-alerts').onclick = () => meveinToolkit.toggle(true, 'alerts');
  const alerts = meveinToolkit.alerts.querySelector('[value="alerts"]');
  const sound = meveinToolkit.alerts.querySelector('[value="sound"]');
  const lead = meveinToolkit.alerts.querySelector('select');
  // Seconds before a timer ends.
  const setLead = seconds => { lead.value = [...lead.options].some(option => option.value === String(seconds)) ? seconds : 10; };
  const settingsKey = 'mevein-toolkit.timer-alerts.v1';
  try {
    const saved = JSON.parse(localStorage.getItem(settingsKey));
    alerts.checked = saved?.alerts === true;
    sound.checked = saved?.sound === true;
    setLead(saved?.lead);
  } catch { /* Alerts default to off. */ }

  lead.disabled = sound.disabled = !alerts.checked;
  const preferences = () => ({ alerts: alerts.checked, sound: sound.checked, lead: Number(lead.value) });
  function enableSound() {
    if (!key || !alerts.checked || !sound.checked || !window.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  }
  document.addEventListener('pointerdown', enableSound, { passive: true });
  for (const input of [alerts, sound, lead]) input.onchange = () => {
    lead.disabled = sound.disabled = !alerts.checked;
    try {
      localStorage.setItem(settingsKey, JSON.stringify(preferences()));
    } catch { /* Keep the selection for this session. */ }
    enableSound();
  };

  meveinProfiles.register('alerts', preferences, next => {
    alerts.checked = next.alerts === true;
    sound.checked = next.sound === true;
    setLead(next.lead);
    alerts.onchange();
  });

  function chime() {
    if (!sound.checked || audio?.state !== 'running') return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = 740;
    gain.gain.value = 0.07;
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.35);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.36);
  }

  function save() {
    if (!key) return;
    try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* Session only. */ }
  }

  function describe(boss, timer, running) {
    if (!timer) return boss === 'wolf' ? 'Visit Ravenmoor Graveyard' : 'No confirmed defeat';
    if (!running) {
      if (timer.source === 'Manual') return 'Manual estimate ended';
      if (boss === 'wolf') return 'Personal cooldown ended';
      const when = new Date(timer.at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      return 'Last defeated ' + when + (timer.killer ? ' · ' + timer.killer : '');
    }
    const source = timer.source + (timer.killer ? ' · ' + timer.killer : '');
    const ends = { wolf: 'Cooldown ends ', reaper: 'Est. Crypt reopening ', angel: 'Est. back ' }[boss];
    return ends + time.format(timer.end) + ' · ' + source;
  }

  function render(now) {
    const messages = [];
    const lines = [];
    for (const boss of Object.keys(names)) {
      const timer = state[boss];
      const left = model.countdown(timer, now);
      const row = rows[boss];
      row.querySelector('span').textContent = left;
      row.querySelector('small').textContent = describe(boss, timer, left !== '-');
      lines.push(short[boss] + ' ' + left);
      const seconds = Number(lead.value);
      if (!alerts.checked || !model.crossing(timer, previous, now, seconds)) continue;
      (timer.sent ??= []).push(seconds);
      messages.push(labels[boss] + (seconds ? ' · ' + lead.selectedOptions[0].text.replace('before', 'left') : ' ended'));
    }
    previous = now;
    if (messages.length) {
      save();
      notice.textContent = messages.join(' · ');
      noticeUntil = now + 10000;
      chime();
    }
    const hide = now >= noticeUntil;
    if (notice.hidden !== hide) {
      notice.hidden = hide;
      layout.fit();
    }
    compact.textContent = lines.join('  ·  ');
  }

  const hunt = byId('huntbox');
  const crypt = byId('cryptbox');
  const player = () => (byId('name')?.title || byId('name')?.textContent || '').trim();
  const visible = node => node?.getClientRects().length && getComputedStyle(node).visibility !== 'hidden';
  let lastHunt = '';
  let lastCrypt = '';
  function update(force = false) {
    const now = Date.now();
    const name = player();
    const next = enabled() && name && !hud.hidden && getComputedStyle(hud).display !== 'none'
      ? model.accountKey(byId('slots-sub')?.textContent ?? '', name) : '';
    panel.hidden = !next;
    const changed = key !== next || force;
    if (changed) {
      key = next;
      lastHunt = lastCrypt = '';
      previous = now;
      noticeUntil = 0;
      minutes.value = '';
      controls.open = false;
      state = {};
      if (key) {
        try { state = model.load(localStorage.getItem(key), now); } catch { /* Session only. */ }
      }
    }
    if (!key) return;
    const huntText = visible(hunt) ? hunt.textContent.trim() : '';
    const seconds = model.huntSeconds(huntText);
    if (seconds && huntText !== lastHunt) {
      const synced = model.syncHunt(state.wolf, seconds, now);
      if (synced !== state.wolf) {
        state.wolf = synced;
        save();
      }
    }
    lastHunt = huntText;
    const cryptText = visible(crypt) ? crypt.textContent.trim() : '';
    // An altar ready for summoning or a walking Reaper proves the Crypt is open.
    if (state.reaper?.end > now && cryptText !== lastCrypt && /· the (altar burns|Demonic Reaper walks)$/.test(cryptText)) {
      state.reaper.end = now;
      previous = now;
      save();
    }
    lastCrypt = cryptText;
    render(now);
    if (changed) layout.fit();
  }

  function receive(node, root) {
    if (node.nodeType !== 1 || !enabled()) return;
    if (root.id === 'chat-lines') {
      // System lines have no sender, channel prefix, item links or player spans.
      if (!node.matches('.line[data-ch=""]') || node.childElementCount) return;
    } else if (!node.matches(root.id === 'announce' ? '.line' : '.toast')) return;
    const signal = model.event(node.textContent.trim(), player());
    if (!signal) return;
    update();
    if (!key) return;
    const now = Date.now();
    const timer = model.start(state[signal.boss], signal, now);
    if (state[signal.boss] === timer) return;
    state[signal.boss] = timer;
    save();
    render(now);
    layout.fit();
  }

  const seen = new WeakSet();
  for (const id of ['chat-lines', 'announce', 'toasts']) {
    const root = byId(id);
    if (!root) continue;
    for (const node of root.children) seen.add(node);
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (seen.has(node)) continue;
        seen.add(node);
        receive(node, root);
      }
    }).observe(root, { childList: true });
  }

  form.onsubmit = event => {
    event.preventDefault();
    const now = Date.now();
    state[selected.value] = { at: now, end: now + minutes.valueAsNumber * 60000, source: 'Manual' };
    save();
    controls.open = false;
    render(now);
  };
  form.querySelector('[data-role="now"]').onclick = () => {
    const now = Date.now();
    state[selected.value] = { at: now, end: now + model.durations[selected.value], source: 'Manual' };
    save();
    controls.open = false;
    render(now);
  };
  form.querySelector('[data-role="reset"]').onclick = () => {
    delete state[selected.value];
    save();
    controls.open = false;
    render(Date.now());
  };
  controls.ontoggle = () => layout.fit();
  function setMinimized() {
    details.hidden = minimized;
    compact.hidden = !minimized;
    meveinToolkit.setToggle(toggle, minimized);
    layout.setMinimized(minimized);
  }
  toggle.onclick = () => { minimized = !minimized; setMinimized(); };
  window.addEventListener('storage', event => {
    if (event.key !== key) return;
    state = model.load(event.newValue, Date.now());
    render(Date.now());
  });
  setMinimized();
  update();
  setInterval(() => update(), 1000);
})();
