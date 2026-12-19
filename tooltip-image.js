(() => {
  const tip = document.getElementById('tip');
  const menu = document.getElementById('menu');
  if (!tip || !menu) return;
  // Copy feedback, shown just above where the item was right-clicked.
  const toast = document.createElement('div');
  toast.id = 'mti-toast';
  toast.setAttribute('role', 'status');
  const panel = document.createElement('aside');
  panel.id = 'mti-preview';
  panel.setAttribute('aria-label', 'Item image preview');
  panel.innerHTML = `<div><strong>Item image</strong><button type="button" aria-label="Close item image">×</button></div>
    <section></section><div><button type="button">Copy image</button><button type="button">Save PNG</button></div>
    <small role="status"></small>`;
  const [close, copy, save] = panel.querySelectorAll('button');
  const status = panel.querySelector('small');
  const preview = panel.querySelector('section');
  // The options added to the game's right-click menu. Add, remove or reorder entries here.
  const options = [
    ['Copy code', (selection, at) => copyCode(selection, at)],
    ['Item image', selection => exportImage(selection)]
  ];
  let png, toastTimer, fileName = 'mevein-item.png';
  function hideToast() {
    clearTimeout(toastTimer);
    toast.hidden = true;
    toast.replaceChildren();
  }
  function dismiss() {
    hideToast();
    panel.hidden = true;
    preview.replaceChildren();
    png = null;
    status.textContent = '';
  }
  dismiss();
  document.body.append(panel, toast);
  const isOn = meveinToolkit.register({
    id: 'tooltip-image', name: 'Tooltip Images',
    description: 'Right-click gear, tools, pets or mounts to copy a code for MeveinX or export a PNG.',
    onChange: on => { if (!on) dismiss(); }
  });

  // The game hides #tip on mouseout. Capture only rendered item lines and the
  // slot icon while hovered, without copying markup or taking a screen capture.
  function read(source) {
    const title = tip.querySelector('.title');
    if (!title || !tip.getClientRects().length) return;
    const item = meveinTooltipItem(MEVEIN_GEAR_DATA, title.textContent, title.nextElementSibling?.textContent);
    if (!item) return;
    const rows = [];
    for (const line of tip.children) {
      if (!line.getClientRects().length) continue;
      if (line.matches('.cmp-head, .cmp')) break;
      const style = getComputedStyle(line);
      const text = line.innerText.trim();
      if (line.matches('.hint') && text.startsWith('[')) continue;
      rows.push({ text, title: line === title, color: style.color,
        font: style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily,
        height: Math.ceil(parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5) });
    }
    const art = source.querySelector('canvas');
    let icon;
    if (art?.width && art.height) {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 80;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(art, 0, 0, 80, 80);
        ctx.getImageData(0, 0, 1, 1); // Omit inaccessible art rather than taint the export.
        icon = canvas;
      } catch { /* The text can still be exported. */ }
    }
    return { rows, icon, item, name: title.textContent.trim() };
  }

  // Multi Copy passes a size, so every tile in its picture comes out the same; and a border colour.
  function render({ rows, icon }, { width: minWidth = 0, height: minHeight = 0, border = '#b59857' } = {}) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const lines = [];
    let y = 12, width = 240, iconY;
    // Measure at native font sizes and draw at double resolution for Discord.
    for (const row of rows) {
      if (!row.text) { y += 6; continue; }
      ctx.font = row.font;
      const left = row.title && icon ? 62 : 14;
      const start = y;
      const flush = text => {
        lines.push({ ...row, text, x: left, y: y + row.height / 2 });
        width = Math.max(width, Math.ceil(ctx.measureText(text).width) + left + 14);
        y += row.height;
      };
      for (const part of row.text.split('\n')) {
        let line = '';
        for (const word of part.split(/(\s+)/u)) {
          if (ctx.measureText(line + word).width > 360 - left && line) {
            flush(line.trimEnd());
            line = '';
          }
          for (const char of word) {
            if (ctx.measureText(line + char).width > 360 - left) { flush(line); line = ''; }
            line += char;
          }
        }
        if (line.trim()) flush(line.trimEnd());
      }
      if (row.title) {
        if (icon) {
          iconY = start;
          const pad = Math.max(0, 40 - (y - start));
          for (const line of lines) if (line.title) line.y += pad / 2;
          y += pad;
        }
        y += 5;
      }
    }
    width = Math.max(width, minWidth);
    const height = Math.max(y + 12, minHeight);
    canvas.width = width * 2;
    canvas.height = height * 2;
    ctx.scale(2, 2);
    ctx.fillStyle = '#060d0b';
    ctx.strokeStyle = border;
    ctx.beginPath();
    ctx.roundRect(1, 1, width - 2, height - 2, 6);
    ctx.fill();
    ctx.stroke();
    ctx.textBaseline = 'middle';
    if (icon && iconY !== undefined) ctx.drawImage(icon, 13, iconY, 40, 40);
    for (const line of lines) {
      ctx.font = line.font;
      ctx.fillStyle = line.color;
      ctx.fillText(line.text, line.x, line.y);
    }
    canvas.style.width = width + 'px';
    return canvas;
  }

  function say(at, ...content) {
    hideToast();
    toast.append(...content);
    toast.hidden = false;
    toast.style.left = Math.max(4, Math.min(at.x, innerWidth - toast.offsetWidth - 4)) + 'px';
    toast.style.top = Math.max(4, at.y - toast.offsetHeight - 8) + 'px';
  }
  async function copyCode(selection, at) {
    let code;
    try {
      code = meveinItemCode(MEVEIN_GEAR_DATA, selection.item, selection.rows.map(row => row.text));
    } catch (error) {
      say(at, error.message);
      toastTimer = setTimeout(hideToast, 4000);
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      say(at, 'Copied for /builditem');
      toastTimer = setTimeout(hideToast, 1500);
    } catch {
      const field = document.createElement('textarea');
      field.readOnly = true;
      field.value = code;
      field.setAttribute('aria-label', 'Item share code');
      say(at, 'Press Ctrl+C or ⌘C to copy.', field);
      field.focus();
      field.select();
    }
  }
  function exportImage(selection) {
    showImage(render(selection), selection.name);
  }
  // Opens the preview with Copy image and Save PNG. Multi Copy shows its picture of several items here too.
  function showImage(canvas, label, name = 'mevein-item.png', heading = 'Item image') {
    canvas.setAttribute('aria-label', label);
    panel.querySelector('strong').textContent = heading;
    fileName = name;
    hideToast();
    preview.replaceChildren(canvas);
    panel.hidden = false;
    copy.disabled = save.disabled = true;
    canvas.toBlob(blob => {
      if (!preview.contains(canvas)) return;
      png = blob;
      if (!blob) { status.textContent = 'Could not create image. Right-click the item again.'; return; }
      save.disabled = false;
      copy.disabled = !navigator.clipboard?.write || typeof ClipboardItem === 'undefined';
      if (copy.disabled) status.textContent = 'Clipboard images unavailable. Save the PNG instead.';
    }, 'image/png');
  }
  function addOptions(selection, at) {
    const entries = options.map(([label, run]) => {
      const entry = document.createElement('div');
      entry.className = 'opt mti-opt';
      entry.textContent = label;
      entry.onclick = event => {
        event.stopPropagation();
        menu.style.display = 'none';
        run(selection, at);
      };
      return entry;
    });
    if (menu.style.display !== 'none') {
      menu.append(...entries);
    } else {
      // Windows with no item menu of their own (another player's gear, stalls, chat links): open the
      // game's menu with just these options.
      const title = document.createElement('div');
      title.className = 'title';
      title.textContent = selection.name;
      menu.replaceChildren(title, ...entries);
      menu.style.display = '';
      menu.style.left = menu.style.top = '0px';
    }
    // Place in the game's units (its UI scale), keeping the longer menu on screen.
    const scale = menu.getBoundingClientRect().width / menu.offsetWidth || 1;
    const { width, height } = menu.getBoundingClientRect();
    menu.style.left = Math.max(4, Math.min(at.x, innerWidth - width - 4)) / scale + 'px';
    menu.style.top = Math.max(4, Math.min(at.y, innerHeight - height - 4)) / scale + 'px';
  }

  document.addEventListener('contextmenu', event => {
    if (!event.isTrusted || !isOn()) return;
    const source = event.target.closest?.('.islot.has, .ilink');
    // The game shows the hovered item's tooltip; right-clicking reads that before its menu hides it.
    const selection = source && read(source);
    if (!selection) return;
    event.preventDefault();
    const at = { x: event.clientX, y: event.clientY };
    // The game builds its own menu in a later contextmenu listener.
    setTimeout(() => addOptions(selection, at));
  }, true);
  document.addEventListener('pointerdown', event => {
    if (!toast.contains(event.target)) hideToast();
  }, true);
  close.onclick = dismiss;
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || panel.hidden && toast.hidden) return;
    event.preventDefault();
    event.stopPropagation();
    dismiss();
  }, true);
  copy.onclick = async () => {
    const image = png;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': image })]);
      if (png === image) status.textContent = 'Copied. Paste into Discord with Ctrl+V.';
    } catch {
      if (png === image) status.textContent = 'Clipboard blocked. Use Save PNG instead.';
    }
  };
  // For Multi Copy: read a hovered item's tooltip, draw it, and show a finished picture.
  globalThis.meveinItemImage = { read, render, show: showImage };
  save.onclick = () => {
    const link = document.createElement('a');
    link.download = fileName;
    link.href = URL.createObjectURL(png);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  };
})();
