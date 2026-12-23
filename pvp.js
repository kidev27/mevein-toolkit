(() => {
  const root = document.documentElement;
  const section = document.querySelector('#mevein-toolkit [data-section="pvp"]');
  if (!section) return;
  const key = 'mevein-toolkit.pvp.v1';

  function load(saved) {
    const rules = meveinPvp.config(saved?.rules);
    return {
      alert: saved?.alert === true,
      sound: saved?.sound !== false,
      flash: saved?.flash !== false,
      tab: saved?.tab === true,
      rules: { flagged: rules.flagged, wars: rules.wars, guilds: rules.guilds.join(', '), players: rules.players.join(', ') }
    };
  }
  let prefs;
  try { prefs = load(JSON.parse(localStorage.getItem(key))); } catch { prefs = load(); }

  section.innerHTML = `
    <h3>Enemy alert</h3>
    <label class="mtk-setting"><b>Alert when an enemy comes on screen</b><input type="checkbox" role="switch" name="alert"></label>
    <small>Once per player, again if they've been gone for a minute. Your party and guild never count.</small>
    <label class="mtk-setting">Players flagged for PvP (red names)<input type="checkbox" role="switch" name="flagged"></label>
    <label class="mtk-setting">Guilds at war with yours<input type="checkbox" role="switch" name="wars"></label>
    <label class="mtk-field">Guilds to watch<input type="text" name="guilds" placeholder="OHIO, WOOF" spellcheck="false"></label>
    <label class="mtk-field">Players to watch<input type="text" name="players" placeholder="Name, Name" spellcheck="false"></label>
    <label class="mtk-setting">Play a sound<input type="checkbox" role="switch" name="sound"></label>
    <label class="mtk-setting">Flash the screen edges<input type="checkbox" role="switch" name="flash"></label>
    <small>Sound starts after a click in the game.</small>
    <h3>Targeting</h3>
    <label class="mtk-setting"><b>Tab targets players only</b><input type="checkbox" role="switch" name="tab"></label>
    <small>The game's own Tab, without monsters: the next enemy player in range. If none is in range, Tab does nothing.</small>
    <small id="mtk-pvp-status"></small>`;
  const field = name => section.querySelector(`[name="${name}"]`);
  const switches = ['alert', 'sound', 'flash', 'tab'];
  const ruleSwitches = ['flagged', 'wars'];
  const texts = ['guilds', 'players'];

  function sync() {
    for (const name of switches) field(name).checked = prefs[name];
    for (const name of ruleSwitches) field(name).checked = prefs.rules[name];
    for (const name of texts) field(name).value = prefs.rules[name];
    for (const name of [...ruleSwitches, ...texts, 'sound', 'flash']) field(name).disabled = !prefs.alert;
  }
  function apply() {
    if (!root.hasAttribute('data-mtk-playing') || !(prefs.alert || prefs.tab)) {
      root.removeAttribute('data-mtk-pvp');
      return;
    }
    root.setAttribute('data-mtk-pvp', JSON.stringify({ alert: prefs.alert, tab: prefs.tab, rules: prefs.rules }));
  }
  function save() {
    sync();
    apply();
    try { localStorage.setItem(key, JSON.stringify(prefs)); } catch { section.querySelector('#mtk-pvp-status').textContent = 'Session only'; }
    enableSound();
  }
  for (const name of switches) field(name).onchange = () => { prefs[name] = field(name).checked; save(); };
  for (const name of ruleSwitches) field(name).onchange = () => { prefs.rules[name] = field(name).checked; save(); };
  for (const name of texts) field(name).onchange = () => { prefs.rules[name] = field(name).value; save(); };
  sync();
  meveinProfiles.register('pvp', () => prefs, next => { prefs = load(next); save(); });
  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['data-mtk-playing'] });
  apply();

  // The alert: a short list at the top of the screen, a red flash around the edges and two quick beeps.
  const stack = document.createElement('div');
  stack.id = 'mtk-pvp-alerts';
  stack.setAttribute('role', 'status');
  const flash = document.createElement('div');
  flash.id = 'mtk-pvp-flash';
  flash.setAttribute('aria-hidden', 'true');
  document.body.append(stack, flash);

  let audio;
  function enableSound() {
    if (!prefs.alert || !prefs.sound || !window.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  }
  document.addEventListener('pointerdown', enableSound, { passive: true });
  function beep() {
    if (!prefs.sound || audio?.state !== 'running') return;
    for (const [frequency, start] of [[880, 0], [660, 0.16]]) {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const at = audio.currentTime + start;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.08, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.14);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.15);
    }
  }

  document.addEventListener('mtk-pvp-enemies', event => {
    if (!prefs.alert) return;
    let enemies;
    try { enemies = JSON.parse(event.detail); } catch { return; }
    if (!Array.isArray(enemies) || !enemies.length) return;
    for (const enemy of enemies.slice(0, 5)) {
      const line = document.createElement('div');
      line.textContent = '⚔ ' + meveinPvp.describe(enemy);
      stack.prepend(line);
      setTimeout(() => line.remove(), 6000);
    }
    while (stack.childElementCount > 5) stack.lastElementChild.remove();
    if (prefs.flash) {
      flash.classList.remove('on');
      void flash.offsetWidth;
      flash.classList.add('on');
    }
    beep();
  });
})();
