(() => {
  'use strict';

  const hud = document.getElementById('hud');
  const gold = document.getElementById('gold');
  if (!hud || !gold || document.getElementById('mevein-gold-tracker')) return;

  const storageKey = 'mevein-gold-tracker.v1';
  const name = document.getElementById('name');
  const vault = document.getElementById('vault');
  const signed = new Intl.NumberFormat(undefined, { signDisplay: 'exceptZero' });
  const panel = document.createElement('aside');
  panel.id = 'mevein-gold-tracker';
  panel.className = 'mgt-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Mevein Gold Tracker');
  panel.innerHTML = `
    <header tabindex="0" aria-label="Move Gold Tracker with arrow keys" title="Drag to move">
      <strong>Gold Tracker</strong>
      <button type="button" data-role="toggle" aria-expanded="true" aria-controls="mgt-details">Minimize</button>
    </header>
    <div id="mgt-details">
      <dl>
        <div><dt>Wallet change</dt><dd data-role="net">0</dd></div>
        <div><dt>Gold / hour</dt><dd data-role="rate">—</dd></div>
        <div><dt>Active time</dt><dd data-role="time">00:00</dd></div>
      </dl>
      <p data-role="status" role="status"></p>
      <div class="mgt-actions">
        <button type="button" data-role="start">Start</button>
        <button type="button" data-role="end">End</button>
      </div>
    </div>
    <span data-role="compact" hidden></span>
    <button class="mgt-resize" type="button" aria-label="Resize Gold Tracker with arrow keys" title="Drag to resize"></button>
  `;

  const ui = Object.fromEntries(
    Array.from(panel.querySelectorAll('[data-role]'), element => [element.dataset.role, element])
  );
  const details = panel.querySelector('#mgt-details');
  document.body.append(panel);
  const layout = createMeveinTrackerLayout(panel, { key: 'mevein-gold-tracker.layout.v1' });
  const isOn = meveinToolkit.register({
    panel, layout,
    setCollapsed(value) { minimized = value; layout.setMinimized(value); },
    id: 'gold',
    name: 'Gold Tracker',
    description: 'Net gold and gold per hour for a farming session.',
    onChange: on => {
      // A session can't count gold while the tracker is off, so it pauses.
      if (!on && session?.status === 'running') stop('paused', Date.now());
      render();
    }
  });

  let session = load();
  let minimized = meveinToolkit.startMinimized('gold');

  function load() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey));
      if (saved && ['paused', 'ended'].includes(saved.status) &&
          Number.isSafeInteger(saved.delta) && Number.isFinite(saved.elapsedMs) &&
          saved.elapsedMs >= 0 && typeof saved.character === 'string') {
        return saved;
      }
      if (saved?.status === 'running' && Number.isSafeInteger(saved.delta) &&
          Number.isFinite(saved.elapsedMs) && saved.elapsedMs >= 0 &&
          typeof saved.character === 'string') {
        // An interrupted page has no trustworthy wallet baseline.
        return { ...saved, status: 'paused' };
      }
    } catch {
      // The tracker can still run for this page when storage is unavailable.
    }
    return null;
  }

  function save(now = Date.now()) {
    if (!session) return;
    try {
      const { status, delta, character, pauseReason } = session;
      sessionStorage.setItem(storageKey, JSON.stringify({
        status, delta, character, pauseReason, elapsedMs: elapsed(now)
      }));
    } catch {
      // Live tracking remains available without storage.
    }
  }

  function wallet() {
    if (hud.hidden || getComputedStyle(hud).display === 'none') return null;
    const label = gold.textContent.trim();
    if (!/^\d[\d,.\u00a0\u202f '’]*$/.test(label)) return null;
    const value = Number(label.replace(/[^\d]/g, ''));
    const character = (name?.getAttribute('title') || name?.textContent || '').trim();
    return Number.isSafeInteger(value) && character ? { value, character } : null;
  }

  function elapsed(now) {
    if (!session) return 0;
    const current = session.status === 'running' ? Math.max(0, now - session.startedAt) : 0;
    return session.elapsedMs + current;
  }

  function clock(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const pad = number => String(number).padStart(2, '0');
    const tail = `${pad(minutes % 60)}:${pad(seconds % 60)}`;
    return minutes >= 60 ? `${Math.floor(minutes / 60)}:${tail}` : tail;
  }

  function vaultOpen() {
    return !!vault && !vault.hidden && getComputedStyle(vault).display !== 'none';
  }

  function stop(status, now, pauseReason) {
    session.elapsedMs = elapsed(now);
    session.status = status;
    session.pauseReason = pauseReason;
    save(now);
  }

  function sample(now = Date.now()) {
    const reading = wallet();
    if (session?.status !== 'running') return reading;
    if (!reading || reading.character !== session.character) {
      stop('paused', now);
    } else if (vaultOpen()) {
      // Rebase only when the player resumes, including any late vault wallet update.
      stop('paused', now, 'vault');
    } else if (reading.value !== session.lastWallet) {
      session.delta += reading.value - session.lastWallet;
      session.lastWallet = reading.value;
      save(now);
    }
    return reading;
  }

  function render(now = Date.now()) {
    const reading = sample(now);
    const status = session?.status ?? 'ready';
    const ms = elapsed(now);
    const net = signed.format(session?.delta ?? 0);
    const rate = ms >= 1000 ? signed.format(Math.round(session.delta * 3600000 / ms)) : '—';
    const differentCharacter = !!reading && !!session && reading.character !== session.character;
    const wasHidden = panel.hidden;
    panel.hidden = !reading || !isOn();
    if (wasHidden && !panel.hidden) layout.fit();
    details.hidden = minimized;
    meveinToolkit.setToggle(ui.toggle, minimized);
    ui.net.textContent = net;
    ui.rate.textContent = rate;
    ui.time.textContent = clock(ms);
    ui.compact.hidden = !minimized;
    ui.compact.textContent = session ? `${rate} gold/h · ${clock(ms)}` : 'Ready';
    const atVault = vaultOpen();
    ui.start.disabled = !reading || atVault;
    ui.start.textContent = status === 'running' ? 'Pause'
      : status === 'paused' && !differentCharacter ? 'Resume'
      : status === 'ready' ? 'Start' : 'New session';
    ui.end.disabled = status !== 'running' && status !== 'paused';
    panel.dataset.session = status;
    const statusText = status === 'running' ? 'Tracking'
      : status === 'paused' ? 'Paused'
      : status === 'ended' ? 'Session ended' : 'Ready';
    const message = atVault ? 'Vault open · Close it before tracking.'
      : session?.pauseReason === 'vault' ? 'Vault transfer excluded · Resume when finished.'
      : `${statusText} · Tracks net wallet change.`;
    if (ui.status.textContent !== message) ui.status.textContent = message;
  }

  ui.start.addEventListener('click', () => {
    const now = Date.now();
    const reading = sample(now);
    if (!reading || vaultOpen()) return;
    if (session?.status === 'running') {
      stop('paused', now);
    } else {
      if (session?.status !== 'paused' || session.character !== reading.character) {
        session = { delta: 0, elapsedMs: 0, character: reading.character };
      }
      session.status = 'running';
      session.pauseReason = undefined;
      session.startedAt = now;
      session.lastWallet = reading.value;
      save(now);
    }
    render(now);
  });

  ui.end.addEventListener('click', () => {
    const now = Date.now();
    sample(now);
    if (session && session.status !== 'ended') stop('ended', now);
    render(now);
  });

  ui.toggle.addEventListener('click', () => {
    minimized = !minimized;
    render();
    layout.setMinimized(minimized);
  });

  // Watch only the wallet's text. Chat, inventory and combat DOM do not drive the meter.
  new MutationObserver(() => render()).observe(gold, {
    childList: true, characterData: true, subtree: true
  });
  const hudObserver = new MutationObserver(() => render());
  hudObserver.observe(hud, { attributes: true, attributeFilter: ['style', 'hidden'] });
  if (vault) hudObserver.observe(vault, { attributes: true, attributeFilter: ['style', 'hidden', 'class'] });
  if (name) hudObserver.observe(name, { childList: true, subtree: true, attributes: true, attributeFilter: ['title'] });
  setInterval(render, 1000);
  window.addEventListener('pagehide', () => {
    const now = Date.now();
    sample(now);
    if (session?.status === 'running') stop('paused', now);
  });
  render();
  layout.setMinimized(minimized);
})();
