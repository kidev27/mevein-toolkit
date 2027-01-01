// The Wider Zoom switch and its key. The key turns wide view on and off; wide-zoom-live.js moves the camera.
(() => {
  const root = document.documentElement;
  if (!document.getElementById('game') || !document.getElementById('mevein-toolkit')) return;
  const wide = on => root.toggleAttribute('data-mtk-zoom-wide', on);

  const toast = document.createElement('div');
  toast.id = 'mtk-zoom-toast';
  toast.hidden = true;
  document.body.append(toast);
  let toastTimer;
  function show(text) {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 1200);
  }

  const isOn = meveinToolkit.register({
    id: 'wide-zoom', name: 'Wider Zoom', always: true,
    description: 'Press a key to zoom out further.',
    onChange: on => {
      root.toggleAttribute('data-mtk-zoom', on);
      if (!on) wide(false);
    }
  });
  root.toggleAttribute('data-mtk-zoom', isOn());

  meveinKeySetting({
    id: 'zoom', title: 'Wider zoom', name: 'zoom key', storageKey: 'mevein-toolkit.zoom.v1', fallback: 'KeyH',
    help: 'Zooms out, and back again. Free keys: H, T, U.',
    onPress() {
      const on = !root.hasAttribute('data-mtk-zoom-wide');
      wide(on);
      show(on ? 'Wide view on' : 'Wide view off');
    }
  });
})();
