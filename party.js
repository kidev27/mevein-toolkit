// The Party settings page: how the game's party panel looks. The page-world part (party-live.js) adds the HP,
// buffs and debuffs; this sets the attributes and sizes it and party.css read.
(() => {
  const root = document.documentElement;
  const section = document.querySelector('#mevein-toolkit [data-section="party"]');
  if (!section) return;
  const key = 'mevein-toolkit.party.v1';
  const choices = { hp: ['numbers', 'percent', 'off'], effects: ['all', 'debuffs', 'off'], fxStyle: ['icons', 'text'], bar: ['hp', 'class', 'game'] };
  const ranges = { height: [3, 12, 4], width: [200, 360, 240], size: [10, 15, 12] };
  const switches = { clean: true, level: true, cls: false, extras: true };
  function load(saved) {
    const prefs = {};
    for (const [id, on] of Object.entries(switches)) prefs[id] = typeof saved?.[id] === 'boolean' ? saved[id] : on;
    for (const [id, values] of Object.entries(choices)) prefs[id] = values.includes(saved?.[id]) ? saved[id] : values[0];
    for (const [id, [min, max, start]] of Object.entries(ranges)) {
      prefs[id] = Number.isInteger(saved?.[id]) && saved[id] >= min && saved[id] <= max ? saved[id] : start;
    }
    return prefs;
  }
  let prefs;
  try { prefs = load(JSON.parse(localStorage.getItem(key))); } catch { prefs = load(); }

  const toggle = (id, label) => `<label class="mtk-setting"><b>${label}</b><input type="checkbox" role="switch" name="${id}"></label>`;
  const select = (id, label, options) => `<label class="mtk-setting">${label}<select name="${id}">${options.map(([value, text]) => `<option value="${value}">${text}</option>`).join('')}</select></label>`;
  const range = (id, label) => `<label class="mtk-setting">${label} <output></output><input type="range" name="${id}" min="${ranges[id][0]}" max="${ranges[id][1]}"></label>`;
  section.innerHTML = `
    <h3>Look</h3>
    ${toggle('clean', 'Clean style')}
    <small>One tidy line per member with a class-coloured dot and a slim bar. Off keeps the game's own look. Not on phones.</small>
    ${select('bar', 'Bar colour', [['hp', 'By HP (yellow, then red)'], ['class', 'By class'], ['game', "Game's green"]])}
    ${range('height', 'Bar height')}
    ${range('width', 'Panel width')}
    ${range('size', 'Text size')}
    <h3>Show</h3>
    ${select('hp', 'HP', [['numbers', 'Numbers when near'], ['percent', 'Percentage'], ['off', 'Off']])}
    <small>Members out of view or on another map always show a percentage.</small>
    ${select('effects', 'Buffs and debuffs', [['all', 'Buffs and debuffs'], ['debuffs', 'Debuffs only'], ['off', 'Off']])}
    ${select('fxStyle', 'Shown as', [['icons', 'Icons (hover for the name)'], ['text', 'Text']])}
    <small>Only for members near you; the game doesn't send how long they last.</small>
    ${toggle('level', 'Level')}
    ${toggle('cls', 'Class')}
    ${toggle('extras', 'Party Item Find and loot rules')}
    <div class="mtc-actions"><button type="button" data-role="reset">Reset party settings</button></div>
    <small id="mtk-party-status"></small>`;
  const field = id => section.querySelector(`[name="${id}"]`);

  function apply() {
    const words = [prefs.clean && 'clean', prefs.clean && prefs.bar !== 'game' && 'bar-' + prefs.bar,
      !prefs.level && 'no-level', prefs.fxStyle === 'text' && 'fx-text', !prefs.cls && 'no-class', !prefs.extras && 'no-extras'].filter(Boolean);
    root.setAttribute('data-mtk-party', words.join(' '));
    root.setAttribute('data-mtk-party-hp', prefs.hp);
    root.setAttribute('data-mtk-party-fx', prefs.effects);
    root.style.setProperty('--mtk-party-bar', prefs.height + 'px');
    root.style.setProperty('--mtk-party-width', prefs.width + 'px');
    root.style.setProperty('--mtk-party-size', prefs.size + 'px');
  }
  function show() {
    for (const id of Object.keys(switches)) field(id).checked = prefs[id];
    for (const id of Object.keys(choices)) field(id).value = prefs[id];
    for (const id of Object.keys(ranges)) {
      field(id).value = prefs[id];
      field(id).previousElementSibling.textContent = prefs[id] + 'px';
    }
    for (const id of ['bar', 'height', 'width', 'size']) field(id).closest('label').classList.toggle('mtk-off', !prefs.clean);
  }
  function save() {
    show();
    apply();
    try { localStorage.setItem(key, JSON.stringify(prefs)); } catch { section.querySelector('#mtk-party-status').textContent = 'Session only'; }
  }
  for (const id of Object.keys(switches)) field(id).onchange = () => { prefs[id] = field(id).checked; save(); };
  for (const id of Object.keys(choices)) field(id).onchange = () => { prefs[id] = field(id).value; save(); };
  for (const id of Object.keys(ranges)) field(id).oninput = () => { prefs[id] = Number(field(id).value); save(); };
  section.querySelector('[data-role="reset"]').onclick = () => { prefs = load(); save(); };
  show();
  apply();
  meveinProfiles.register('party', () => prefs, next => { prefs = load(next); save(); });
})();
