(() => {
  const tip = document.getElementById('tip');
  if (!tip) return;
  const camera = document.createElement('button');
  camera.id = 'mti-camera';
  camera.type = 'button';
  camera.title = 'Export tooltip image';
  camera.setAttribute('aria-label', camera.title);
  camera.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0"/></svg>';
  const panel = document.createElement('aside');
  panel.id = 'mti-preview';
  panel.setAttribute('aria-label', 'Item image preview');
  panel.innerHTML = `<div><strong>Item image</strong><button type="button" aria-label="Close item image">×</button></div>
    <section></section><div><button type="button">Copy image</button><button type="button">Save PNG</button></div>
    <small role="status"></small>`;
  const [close, copy, save] = panel.querySelectorAll('button');
  const status = panel.querySelector('small');
  const preview = panel.querySelector('section');
  let selection, png, timeout, frame;
  function hideCamera() {
    cancelAnimationFrame(frame);
    stopExit();
    camera.hidden = true;
    selection = null;
  }
  function dismiss() {
    hideCamera();
    panel.hidden = true;
    preview.replaceChildren();
    png = null;
    status.textContent = '';
  }
  dismiss();
  document.body.append(camera, panel);
  const isOn = meveinToolkit.register({
    id: 'tooltip-image', name: 'Tooltip Images',
    description: 'Hover gear, tools, pets or mounts and click the camera to copy or save a PNG.',
    onChange: on => { if (!on) dismiss(); }
  });

  // The game hides #tip on mouseout. Capture only rendered item lines and the
  // slot icon while hovered, without copying markup or taking a screen capture.
  function read(source) {
    const title = tip.querySelector('.title');
    if (!title || !tip.getClientRects().length) return;
    // Check eligibility before measuring rows or copying the icon.
    const name = title.textContent.trim().replace(/\s+\+\d+$/, '').toLowerCase();
    const { items, toolNames } = MEVEIN_GEAR_DATA;
    if (!Object.hasOwn(items, name) && !toolNames.includes(name)) {
      // Renamed pets display their species directly beneath the custom name.
      const species = title.nextElementSibling?.textContent.trim().toLowerCase();
      if (items[species]?.[1] !== 'pet') return;
    }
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
    return { rows, icon, name: title.textContent.trim() };
  }

  function render({ rows, icon }) {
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
    const height = y + 12;
    canvas.width = width * 2;
    canvas.height = height * 2;
    ctx.scale(2, 2);
    ctx.fillStyle = '#060d0b';
    ctx.strokeStyle = '#b59857';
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

  // Only track motion while crossing the gap between the item and the camera.
  let distance, centerX, centerY;
  function stopExit() {
    clearTimeout(timeout);
    timeout = undefined;
    document.removeEventListener('mousemove', approach, true);
  }
  function approach(event) {
    const next = (event.clientX - centerX) ** 2 + (event.clientY - centerY) ** 2;
    if (next >= distance) return;
    distance = next;
    clearTimeout(timeout);
    timeout = setTimeout(hideCamera, 120);
  }
  function startExit(event) {
    if (camera.hidden || timeout !== undefined) return;
    distance = Infinity;
    approach(event);
    document.addEventListener('mousemove', approach, true);
  }
  // Ignore synthetic hover events from inventory scanning and gear export.
  document.addEventListener('mouseover', event => {
    if (!event.isTrusted || !isOn() || !panel.hidden || event.buttons) return;
    if (camera.contains(event.target)) return stopExit();
    const source = event.target.closest?.('.islot.has, .ilink');
    if (!source) return startExit(event);
    hideCamera();
    frame = requestAnimationFrame(() => {
      if (!source.isConnected || !source.contains(document.elementFromPoint(event.clientX, event.clientY))) return;
      selection = read(source);
      if (!selection) return;
      const box = tip.getBoundingClientRect();
      const slot = source.getBoundingClientRect();
      // Prefer the near corner above the tooltip. Keep both the item and its text clear.
      const size = 28, gap = 4;
      const right = box.left + box.width / 2 > slot.left + slot.width / 2;
      const edge = right ? box.left - size - gap : box.right + gap;
      const near = right ? box.left : box.right - size;
      const positions = [
        [near, box.top - size - gap],
        [edge, slot.top - size - gap],
        [edge, slot.bottom + gap],
        [near, box.bottom + gap],
        [right ? box.right + gap : box.left - size - gap, box.top]
      ];
      const point = positions.find(([x, y]) =>
        x >= 0 && y >= 0 && x + size <= innerWidth && y + size <= innerHeight &&
        [slot, box].every(r => x + size <= r.left || x >= r.right || y + size <= r.top || y >= r.bottom));
      if (!point) return hideCamera();
      camera.style.left = point[0] + 'px';
      camera.style.top = point[1] + 'px';
      centerX = point[0] + size / 2;
      centerY = point[1] + size / 2;
      camera.hidden = false;
    });
  }, true);
  camera.onmouseleave = hideCamera;
  document.documentElement.addEventListener('mouseleave', hideCamera);
  window.addEventListener('blur', hideCamera);
  document.addEventListener('pointerdown', event => {
    if (!camera.contains(event.target)) hideCamera();
  }, true);
  camera.onclick = event => {
    event.stopPropagation();
    if (!selection) return;
    const canvas = render(selection);
    canvas.setAttribute('aria-label', selection.name);
    hideCamera();
    preview.replaceChildren(canvas);
    panel.hidden = false;
    copy.disabled = save.disabled = true;
    canvas.toBlob(blob => {
      if (!preview.contains(canvas)) return;
      png = blob;
      if (!blob) { status.textContent = 'Could not create image. Hover the item again.'; return; }
      save.disabled = false;
      copy.disabled = !navigator.clipboard?.write || typeof ClipboardItem === 'undefined';
      if (copy.disabled) status.textContent = 'Clipboard images unavailable. Save the PNG instead.';
    }, 'image/png');
  };
  close.onclick = dismiss;
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || panel.hidden) return;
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
  save.onclick = () => {
    const link = document.createElement('a');
    link.download = 'mevein-item.png';
    link.href = URL.createObjectURL(png);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  };
})();
