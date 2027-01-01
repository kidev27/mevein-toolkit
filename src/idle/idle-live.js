// Runs in the page world. With Stay Logged In on, the game's idle warning is answered with one small step to the side
// and back. While you fish it's a turn on the spot instead, because moving reels in your line. The game builds the
// steps itself, as if you had pressed the keys, so this also works in a background tab.
(() => {
  const root = document.documentElement;
  meveinOnSocket((data, socket) => {
    if (!root.hasAttribute('data-mtk-stay') || !data.includes('Idle: logged out in ')) return;
    // Players' chat arrives as "chat", so nobody can make you step by typing the warning.
    const warned = ['msg', 'announce'].some(type => meveinSocketParts(data, type).some(part => /^Idle: logged out in \d+ s\.$/.test(part.text)));
    const state = (typeof unsafeWindow === 'undefined' ? window : unsafeWindow).m2?.state;
    if (!warned || !state?.pos || state.dead || socket?.readyState !== 1) return;
    try {
      const fishing = state.myFish > 0;
      let turned = false;
      for (const [dx, seconds] of fishing ? [[0, 0.1], [0, 0.1]] : [[1, 0.1], [-1, 0.1], [0, 0.05]]) {
        const steps = state.update(seconds, { dx, dy: 0, attack: false, mouse: state.pos }, performance.now() / 1000);
        for (const step of steps) socket.send(JSON.stringify(fishing && !turned ? { ...step, fx: -step.fx, fy: -step.fy } : step));
        turned = true;
      }
    } catch { /* Never break the game. */ }
  });
})();
