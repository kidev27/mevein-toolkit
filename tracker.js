(() => {
  'use strict';

  const hud = document.getElementById('hud');
  const gold = document.getElementById('gold');
  if (!hud || !gold || document.getElementById('mevein-gold-tracker')) return;

  const storageKey = 'mevein-gold-tracker.v1';
  const name = document.getElementById('name');
  const xpBar = document.getElementById('xpbar');
  const seal = document.getElementById('lvl-seal');
  const xpKey = 'mevein-gold-tracker.xp.v1';
  const findKey = 'mevein-gold-tracker.find.v1';
  const sheet = document.getElementById('ch-fight');
  const compact = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
  const vault = document.getElementById('vault');
  const signed = new Intl.NumberFormat(undefined, { signDisplay: 'exceptZero' });
  const panel = document.createElement('aside');
  panel.id = 'mevein-gold-tracker';
  panel.className = 'mgt-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Mevein Gold / XP Tracker');
  panel.innerHTML = `
    <header tabindex="0" aria-label="Move Gold / XP Tracker with arrow keys" title="Drag to move">
      <strong>Gold / XP Tracker</strong>
      <span class="mgt-find" data-role="find">IF —</span>
      <button type="button" data-role="toggle" aria-expanded="true" aria-controls="mgt-details">Minimize</button>
    </header>
    <div id="mgt-details">
      <dl>
        <div><dt>Wallet change</dt><dd data-role="net">0</dd></div>
        <div><dt>Gold / hour</dt><dd data-role="rate">—</dd></div>
        <div><dt>Active time</dt><dd data-role="time">00:00</dd></div>
      </dl>
      <section class="mgt-xp" data-role="xpSection" hidden>
        <h3><span>Experience</span><button type="button" data-role="xpToggle" aria-controls="mgt-xp-details">Hide</button></h3>
        <dl id="mgt-xp-details" data-role="xpDetails">
          <div><dt>XP / hour</dt><dd data-role="xpRate">—</dd></div>
          <div><dt>XP this session</dt><dd data-role="xpGained">0</dd></div>
          <div><dt>Next level</dt><dd data-role="xpNext">—</dd></div>
          <div><dt>Levels gained</dt><dd data-role="xpLevels">0</dd></div>
          <div><dt>XP lost</dt><dd data-role="xpLost">0</dd></div>
        </dl>
        <p data-role="xpLine" hidden></p>
      </section>
      <p data-role="status" role="status"></p>
      <div class="mgt-actions">
        <button type="button" data-role="start">Start</button>
        <button type="button" data-role="end">End</button>
      </div>
    </div>
    <span data-role="compact" hidden></span>
    <button class="mgt-resize" type="button" aria-label="Resize Gold / XP Tracker with arrow keys" title="Drag to resize"></button>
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
    name: 'Gold / XP Tracker',
    description: 'Gold and XP per hour for a farming session, with your Item Find.',
    onChange: on => {
      // A session can't count gold while the tracker is off, so it pauses.
      if (!on && session?.status === 'running') stop('paused', Date.now());
      render();
    }
  });

  let session = load();
  let minimized = meveinToolkit.startMinimized('gold');
  // Hidden until the player shows it, so the tracker keeps its old height.
  let xpCollapsed = true;
  try { xpCollapsed = localStorage.getItem(xpKey) !== 'expanded'; } catch { /* Hidden for this page. */ }

  function load() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey));
      // Sessions saved before XP tracking start counting XP from zero.
      if (saved && !meveinXp.valid(saved.xp)) saved.xp = meveinXp.empty();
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
      const { status, delta, character, pauseReason, xp } = session;
      sessionStorage.setItem(storageKey, JSON.stringify({
        status, delta, character, pauseReason, xp, elapsedMs: elapsed(now)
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
    const character = characterName();
    return Number.isSafeInteger(value) && character ? { value, character } : null;
  }

  function experience() {
    return xpBar && seal ? meveinXp.read(xpBar.getAttribute('title'), seal.textContent) : null;
  }

  // Like the wallet, XP counts only while running, from a reading taken when the session starts or resumes.
  function trackXp(now) {
    const reading = experience();
    if (!reading) return;
    const last = session.xpLast;
    if (last && (reading.exp !== last.exp || reading.level !== last.level)) {
      session.xp = meveinXp.step(session.xp, last, reading);
      save(now);
    }
    session.xpLast = reading;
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
    } else {
      if (reading.value !== session.lastWallet) {
        session.delta += reading.value - session.lastWallet;
        session.lastWallet = reading.value;
        save(now);
      }
      trackXp(now);
    }
    return reading;
  }

  // The game fills Character's stats only while the sheet is open, so the last value read is kept per character.
  function itemFind() {
    const row = Array.from(sheet?.querySelectorAll('.row') ?? []).find(row => row.firstElementChild?.textContent.trim() === 'Item Find');
    if (!row || !characterName()) return;
    const finds = storedFinds();
    finds[characterName()] = row.querySelector('b')?.textContent.trim() ?? '';
    try { localStorage.setItem(findKey, JSON.stringify(finds)); } catch { /* Shown for this page only. */ }
    render();
  }

  function storedFinds() {
    try { return JSON.parse(localStorage.getItem(findKey)) || {}; } catch { return {}; }
  }

  function characterName() {
    return (name?.getAttribute('title') || name?.textContent || '').trim();
  }

  function render(now = Date.now()) {
    const reading = sample(now);
    const find = storedFinds()[characterName()];
    ui.find.textContent = 'IF ' + (find?.replace(/\s*\(.*\)$/, '') || '—');
    ui.find.title = find ? `Item Find: ${find}. Updates while Character is open.` : 'Open Character once to show your Item Find.';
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
    const xpNow = experience();
    const totals = session?.xp ?? meveinXp.empty();
    const perHour = ms >= 1000 ? totals.gained * 3600000 / ms : 0;
    const xpRate = ms >= 1000 ? compact.format(perHour) : '—';
    const until = ms >= 60000 ? meveinXp.untilLevel(xpNow, perHour) : null;
    const nextLevel = xpNow && xpNow.next <= 0 ? 'Max level' : until === null ? '—' : meveinXp.duration(until);
    const note = text => Object.assign(document.createElement('small'), { textContent: text });
    ui.xpSection.hidden = !xpNow;
    ui.xpRate.replaceChildren(xpRate, ...(ms >= 1000 && xpNow?.next > 0 ? [note(Math.round(perHour / xpNow.next * 100) + '% of a level')] : []));
    ui.xpGained.textContent = compact.format(totals.gained);
    ui.xpNext.textContent = nextLevel;
    ui.xpLevels.replaceChildren(totals.levels ? '+' + totals.levels : '0',
      ...(totals.levels && xpNow ? [note(`${xpNow.level - totals.levels} → ${xpNow.level}`)] : []));
    ui.xpLost.textContent = compact.format(totals.lost);
    ui.xpDetails.hidden = xpCollapsed;
    ui.xpLine.hidden = !xpCollapsed;
    ui.xpLine.textContent = `${xpRate} XP/h · next level ${nextLevel}`;
    ui.xpToggle.textContent = xpCollapsed ? 'Show' : 'Hide';
    ui.xpToggle.setAttribute('aria-expanded', String(!xpCollapsed));
    ui.compact.hidden = !minimized;
    ui.compact.textContent = session ? `${rate} gold/h · ${xpNow ? xpRate + ' XP/h · ' : ''}${clock(ms)}` : 'Ready';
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
        session = { delta: 0, elapsedMs: 0, character: reading.character, xp: meveinXp.empty() };
      }
      session.status = 'running';
      session.pauseReason = undefined;
      session.startedAt = now;
      session.lastWallet = reading.value;
      session.xpLast = experience();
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

  ui.xpToggle.addEventListener('click', () => {
    xpCollapsed = !xpCollapsed;
    try { localStorage.setItem(xpKey, xpCollapsed ? 'collapsed' : 'expanded'); } catch { /* This page only. */ }
    render();
    layout.fit();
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
  if (sheet) {
    new MutationObserver(itemFind).observe(sheet, { childList: true, subtree: true, characterData: true });
    itemFind();
  }
  if (xpBar) hudObserver.observe(xpBar, { attributes: true, attributeFilter: ['title'] });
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
