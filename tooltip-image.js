(() => {
  const tip = document.getElementById('tip');
  if (!tip) return;
  const camera = document.createElement('button');
  camera.id = 'mti-camera';
  camera.type = 'button';
  camera.title = 'Export tooltip image';
  camera.setAttribute('aria-label', camera.title);
  camera.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0"/></svg>';
  const actions = document.createElement('div');
  actions.id = 'mti-actions';
  const copyCode = document.createElement('button');
  copyCode.type = 'button';
  copyCode.textContent = 'Code';
  copyCode.title = 'Copy item code for MeveinX';
  copyCode.setAttribute('aria-label', 'Copy item code');
  actions.append(copyCode, camera);
  const codeStatus = document.createElement('div');
  codeStatus.id = 'mti-code-status';
  codeStatus.setAttribute('role', 'status');
  const panel = document.createElement('aside');
  panel.id = 'mti-preview';
  panel.setAttribute('aria-label', 'Item image preview');
  panel.innerHTML = `<div><strong>Item image</strong><button type="button" aria-label="Close item image">×</button></div>
    <section></section><div><button type="button">Copy image</button><button type="button">Save PNG</button></div>
    <small role="status"></small>`;
  const [close, copy, save] = panel.querySelectorAll('button');
  const status = panel.querySelector('small');
  const preview = panel.querySelector('section');
  // Resting on an item this long makes its tooltip clickable. Until then the tooltip lets the pointer
  // through, as the game's does, so sweeping across items shows each one instead of the card blocking them.
  const armDelay = 150;
  // After that rest, moving toward the buttons keeps this tooltip even when the path crosses
  // other items, for at most aimTime. The game draws the card beside the item, so from a middle
  // or right column item the way to the buttons runs over its neighbours.
  const aimTime = 300;
  let selection, png, timeout, frame, hoveredItem, arming, aim, aimEnd, pointer = { x: 0, y: 0 };
  function hideActions() {
    cancelAnimationFrame(frame);
    clearTimeout(timeout);
    clearTimeout(arming);
    clearTimeout(aimEnd);
    aimEnd = aim = undefined;
    timeout = undefined;
    delete tip.dataset.mtiArmed;
    actions.remove();
    codeStatus.remove();
    codeStatus.replaceChildren();
    hoveredItem = null;
    selection = null;
  }
  function dismiss() {
    hideActions();
    panel.hidden = true;
    preview.replaceChildren();
    png = null;
    status.textContent = '';
  }
  dismiss();
  document.body.append(panel);
  const isOn = meveinToolkit.register({
    id: 'tooltip-image', name: 'Tooltip Images',
    description: 'Hover gear, tools, pets or mounts and use the tooltip to copy a code or export a PNG.',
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

  function show(source, x, y) {
    frame = requestAnimationFrame(() => {
      if (!source.isConnected || !source.contains(document.elementFromPoint(x, y))) return;
      selection = read(source);
      if (!selection) return;
      hoveredItem = source;
      tip.append(actions, codeStatus);
      arming = setTimeout(() => { tip.dataset.mtiArmed = ''; }, armDelay);
    });
  }
  // Inside the shape spanned by where the pointer left the item and the buttons (padded): the
  // pointer is still on its way there.
  function aiming({ x, y }) {
    const pad = 12, r = actions.getBoundingClientRect();
    const box = [[r.left - pad, r.top - pad], [r.right + pad, r.top - pad], [r.right + pad, r.bottom + pad], [r.left - pad, r.bottom + pad]];
    if (x >= box[0][0] && x <= box[1][0] && y >= box[0][1] && y <= box[2][1]) return true;
    const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const p = [x, y], from = [aim.x, aim.y];
    return box.some((corner, i) => {
      const next = box[(i + 1) % 4], d = [cross(from, corner, p), cross(corner, next, p), cross(next, from, p)];
      return !(d.some(v => v < 0) && d.some(v => v > 0));
    });
  }
  // The pointer stopped short or turned away: hand hovering back to the item under it.
  function releaseAim() {
    clearTimeout(aimEnd);
    aimEnd = aim = undefined;
    const under = document.elementFromPoint(pointer.x, pointer.y);
    if (!under || tip.contains(under) || hoveredItem?.contains(under)) return;
    hideActions();
    under.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: pointer.x, clientY: pointer.y }));
    const source = under.closest?.('.islot.has, .ilink');
    if (source && isOn() && panel.hidden) show(source, pointer.x, pointer.y);
  }

  // The game hides the tooltip when the pointer leaves the item. Keep it
  // available across the small gap and for as long as the pointer is on it.
  document.addEventListener('mouseover', event => {
    if (!event.isTrusted || !isOn() || !panel.hidden || event.buttons) return;
    if (actions.isConnected && tip.contains(event.target)) {
      clearTimeout(timeout);
      timeout = undefined;
      return;
    }
    if (actions.isConnected && hoveredItem?.contains(event.target) && hoveredItem.contains(event.relatedTarget)) return;
    if (aim || 'mtiArmed' in tip.dataset && hoveredItem?.contains(event.relatedTarget)) {
      aim ??= { ...pointer };
      if (aiming({ x: event.clientX, y: event.clientY })) {
        // Keep the game from swapping in the item the pointer is crossing.
        event.stopPropagation();
        aimEnd ??= setTimeout(releaseAim, aimTime);
        return;
      }
      clearTimeout(aimEnd);
      aimEnd = aim = undefined;
    }
    const source = event.target.closest?.('.islot.has, .ilink');
    if (!source) {
      if (!actions.isConnected) return;
      const { left, right, top, bottom } = tip.getBoundingClientRect();
      const dx = Math.max(left - event.clientX, event.clientX - right, 0);
      const dy = Math.max(top - event.clientY, event.clientY - bottom, 0);
      // Allow the small gap from the slot to the card. Leaving the card itself
      // or moving elsewhere in the game should dismiss immediately.
      if (hoveredItem?.contains(event.relatedTarget) && Math.hypot(dx, dy) <= 24) {
        clearTimeout(timeout);
        timeout = setTimeout(hideActions, 120);
      } else {
        hideActions();
      }
      return;
    }
    hideActions();
    show(source, event.clientX, event.clientY);
  }, true);
  document.addEventListener('mousemove', event => {
    pointer = { x: event.clientX, y: event.clientY };
    if (aim && !aiming(pointer)) releaseAim();
  }, { capture: true, passive: true });
  document.documentElement.addEventListener('mouseleave', hideActions);
  window.addEventListener('blur', hideActions);
  document.addEventListener('pointerdown', event => {
    if (!actions.contains(event.target) && !codeStatus.contains(event.target)) hideActions();
  }, true);
  for (const type of ['pointerdown', 'mousedown']) {
    actions.addEventListener(type, event => event.stopPropagation());
    codeStatus.addEventListener(type, event => event.stopPropagation());
  }
  copyCode.onclick = async event => {
    event.stopPropagation();
    const snapshot = selection;
    if (!snapshot) return;
    let code;
    try {
      code = meveinItemCode(MEVEIN_GEAR_DATA, snapshot.item, snapshot.rows.map(row => row.text));
    } catch (error) {
      codeStatus.textContent = error.message;
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      if (selection === snapshot) codeStatus.textContent = 'Copied for /builditem';
    } catch {
      if (selection !== snapshot) return;
      const field = document.createElement('textarea');
      field.readOnly = true;
      field.value = code;
      field.setAttribute('aria-label', 'Item share code');
      codeStatus.replaceChildren('Press Ctrl+C or ⌘C to copy.', field);
      field.focus();
      field.select();
    }
  };
  camera.onclick = event => {
    event.stopPropagation();
    if (!selection) return;
    tip.style.display = 'none';
    const canvas = render(selection);
    canvas.setAttribute('aria-label', selection.name);
    hideActions();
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
    if (event.key !== 'Escape') return;
    if (panel.hidden) return hideActions();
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
