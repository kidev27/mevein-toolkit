(() => {
  const root = document.documentElement;
  const section = document.querySelector('#mevein-toolkit [data-section="pvp"]');
  if (!section) return;
  const key = 'mevein-toolkit.pvp.v1';
  const load = saved => ({ tab: saved?.tab === true });
  let prefs;
  try { prefs = load(JSON.parse(localStorage.getItem(key))); } catch { prefs = load(); }

  section.innerHTML = `
    <h3>Targeting</h3>
    <label class="mtk-setting"><b>Tab targets players only</b><input type="checkbox" role="switch" name="tab"></label>
    <small>The game's own Tab, without monsters: the next enemy player in range. If none is in range, Tab does nothing.</small>
    <small id="mtk-pvp-status"></small>`;
  const tab = section.querySelector('[name="tab"]');

  function apply() {
    root.toggleAttribute('data-mtk-pvp-tab', prefs.tab);
  }
  function save() {
    tab.checked = prefs.tab;
    apply();
    try { localStorage.setItem(key, JSON.stringify(prefs)); } catch { section.querySelector('#mtk-pvp-status').textContent = 'Session only'; }
  }
  tab.onchange = () => { prefs.tab = tab.checked; save(); };
  tab.checked = prefs.tab;
  apply();
  meveinProfiles.register('pvp', () => prefs, next => { prefs = load(next); save(); });
})();
