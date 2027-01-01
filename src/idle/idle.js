// Rings when the game warns that it's about to log you out for being idle, until you press something or time runs out.
// Stay Logged In is a separate switch, off unless you turn it on: idle-live.js then answers the warning with a small step.
(() => {
  const roots = ['chat-lines', 'announce', 'toasts'].map(id => document.getElementById(id)).filter(Boolean);
  if (!roots.length) return;
  let audio;
  const stop = () => { audio?.close().catch(() => {}); audio = null; };
  const isOn = meveinToolkit.register({
    id: 'idle', name: 'Idle Alert',
    description: 'A sound when the game is about to log you out for being idle, also from another tab.',
    onChange: on => { if (!on) stop(); }
  });

  const html = document.documentElement;
  const stay = on => html.toggleAttribute('data-mtk-stay', on);
  stay(meveinToolkit.register({
    id: 'stay', name: 'Stay Logged In', off: true,
    description: 'When the idle warning shows, takes one small step and back for you. This ends AFK and stops fishing.',
    onChange: stay
  })());

  function ring(seconds) {
    if (Date.now() - Number(html.dataset.mtkStayed ?? 0) < 3000) return;
    if (audio || !window.AudioContext) return; // The same warning can show in chat and on screen.
    audio = new AudioContext();
    audio.resume().catch(() => {});
    // Set all the rings now: browsers slow timers down in a background tab.
    for (let at = 0; at < seconds; at += 2) for (const [late, pitch] of [[0, 880], [0.2, 660]]) {
      const from = audio.currentTime + at + late;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.value = pitch;
      gain.gain.setValueAtTime(0.25, from);
      gain.gain.exponentialRampToValueAtTime(0.001, from + 0.18);
      tone.connect(gain).connect(audio.destination);
      tone.start(from);
      tone.stop(from + 0.19);
      tone.onended = at + 2 >= seconds && late ? stop : null;
    }
  }

  for (const root of roots) new MutationObserver(records => {
    if (!isOn()) return;
    for (const { addedNodes } of records) for (const node of addedNodes) {
      // In chat, only the game's own lines: they have no channel, sender or links.
      if (node.nodeType !== 1 || (root.id === 'chat-lines' && (!node.matches('.line[data-ch=""]') || node.childElementCount))) continue;
      const warning = /^Idle: logged out in (\d+) s\.$/.exec(node.textContent.trim());
      if (warning) ring(Math.min(60, Number(warning[1])));
    }
  }).observe(root, { childList: true });
  for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, () => { if (audio) stop(); }, { capture: true, passive: true });
})();
