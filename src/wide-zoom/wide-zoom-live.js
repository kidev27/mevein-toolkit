// Runs in the page world. While wide view is on, eases the camera out until the whole range the server sends you
// fits from top to bottom (about 1,400 px each way), then back to your own zoom when it's turned off. Scrolling the
// mouse wheel also ends wide view and gives the zoom back to the game. Sends nothing to the server.
(() => {
  const root = document.documentElement;
  const canvas = document.getElementById('game');
  if (!canvas || root.hasAttribute('data-mtk-zoom-live')) return;
  root.setAttribute('data-mtk-zoom-live', '');
  const client = () => (typeof unsafeWindow === 'undefined' ? window : unsafeWindow).m2;
  // The game's own numbers: the server's view radius minus its margin, and Photo mode's furthest zoom.
  const range = 1500 - 100, furthest = 0.3;
  const target = () => Math.max(furthest, innerHeight / 2 / range);
  let wide = false, saved = null, goal = null, set = null;

  canvas.addEventListener('wheel', () => {
    if (wide) root.removeAttribute('data-mtk-zoom-wide');
  }, { capture: true, passive: true });

  function frame() {
    requestAnimationFrame(frame);
    const m2 = client();
    if (!m2 || !(m2.zoom > 0)) return;
    const want = root.hasAttribute('data-mtk-zoom-wide');
    if (want && !wide) { wide = true; saved = m2.zoomGoal; goal = target(); set = null; }
    else if (!want && wide) {
      wide = false;
      // A wheel turn already gave the zoom back to the game.
      goal = set !== null && Math.abs(m2.zoomGoal / set - 1) > 0.001 ? null : saved;
      set = null;
    }
    if (wide) goal = target();
    if (goal === null) return;
    if (set !== null && Math.abs(m2.zoom / set - 1) > 0.001) { goal = null; set = null; return; } // A cutscene took over.
    const now = m2.zoom;
    const next = Math.abs(goal / now - 1) < 0.002 ? goal : now * (goal / now) ** 0.18;
    m2.zoom = set = next;
    if (!wide && next === goal) { goal = null; set = null; }
  }
  requestAnimationFrame(frame);
})();
