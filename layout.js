/* A panel's desktop geometry is independent of what the panel shows. */
function createMeveinTrackerLayout(panel, { key, width: defaultWidth = 348, align = 'center' }) {
  const header = panel.querySelector('header');
  const grip = panel.querySelector('.mgt-resize');
  const margin = 8;
  let minimized = false;
  let gesture = null;
  let saved = {};

  try {
    const value = JSON.parse(localStorage.getItem(key));
    if (value && !Array.isArray(value) && typeof value === 'object') saved = value;
  } catch {
    // Positioning still works when local storage is unavailable.
  }

  const limited = (value, min, max) => Math.max(min, Math.min(max, value));
  const valid = (value, fallback) => Number.isFinite(value) ? value : fallback;

  function fit() {
    const widthAvailable = Math.max(1, document.documentElement.clientWidth - 2 * margin);
    const heightAvailable = Math.max(1, document.documentElement.clientHeight - 2 * margin);
    const width = minimized
      ? Math.min(276, widthAvailable)
      : limited(valid(saved.width, defaultWidth), Math.min(230, widthAvailable), widthAvailable);
    panel.style.width = `${width}px`;
    panel.style.maxHeight = `${heightAvailable}px`;
    panel.style.height = !minimized && Number.isFinite(saved.height)
      ? `${limited(saved.height, Math.min(168, heightAvailable), heightAvailable)}px`
      : 'auto';

    const height = Math.min(panel.offsetHeight, heightAvailable);
    const defaultLeft = margin + (align === 'left' ? 0 : align === 'right' ? widthAvailable - width : (widthAvailable - width) / 2);
    panel.style.left = `${limited(valid(saved.left, defaultLeft), margin, margin + widthAvailable - width)}px`;
    panel.style.top = `${limited(valid(saved.top, align === 'settings' ? (heightAvailable - height) / 2 + margin : align === 'left' ? 180 : align === 'right' ? 80 : 12), margin, margin + heightAvailable - height)}px`;
  }

  function remember() {
    try {
      localStorage.setItem(key, JSON.stringify(saved));
    } catch {
      // Keep the geometry in memory for this page.
    }
  }

  function change(resize, rect, dx, dy) {
    if (resize) {
      const maxWidth = Math.max(1, document.documentElement.clientWidth - rect.left - margin);
      const maxHeight = Math.max(1, document.documentElement.clientHeight - rect.top - margin);
      saved.width = limited(rect.width + dx, Math.min(230, maxWidth), maxWidth);
      saved.height = limited(rect.height + dy, Math.min(168, maxHeight), maxHeight);
      saved.left = rect.left;
      saved.top = rect.top;
    } else {
      saved.left = rect.left + dx;
      saved.top = rect.top + dy;
    }
    fit();
  }

  const locked = () => align !== 'settings' && document.documentElement.hasAttribute('data-mtk-locked');
  function bindHandle(handle, resize) {
    handle.addEventListener('pointerdown', event => {
      if (locked() || event.pointerType === 'touch' || event.button !== 0 || gesture ||
          (!resize && event.target.closest('button'))) return;
      event.preventDefault();
      gesture = {
        id: event.pointerId, x: event.clientX, y: event.clientY,
        rect: panel.getBoundingClientRect()
      };
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove', event => {
      if (gesture?.id !== event.pointerId) return;
      change(resize, gesture.rect, event.clientX - gesture.x, event.clientY - gesture.y);
    });
    const finish = event => {
      if (gesture?.id !== event.pointerId) return;
      gesture = null;
      remember();
    };
    handle.addEventListener('pointerup', finish);
    handle.addEventListener('pointercancel', finish);
    handle.addEventListener('lostpointercapture', finish);
    handle.addEventListener('keydown', event => {
      if (locked() || event.target !== handle) return;
      const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0],
        ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!direction) return;
      event.preventDefault();
      event.stopPropagation();
      const step = event.shiftKey ? 28 : 8;
      change(resize, panel.getBoundingClientRect(), direction[0] * step, direction[1] * step);
      remember();
    });
  }

  bindHandle(header, false);
  bindHandle(grip, true);
  window.addEventListener('resize', fit);
  return {
    fit,
    reset() { saved = {}; remember(); fit(); },
    setMinimized(value) {
      minimized = value;
      grip.hidden = minimized;
      fit();
    }
  };
}
