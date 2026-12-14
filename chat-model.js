// Geometry uses game UI units. The anchor stays at the bottom as the input opens.
const meveinChatModel = (() => {
  const channels = { zone: 'Zone', party: 'Party', clan: 'Guild', whisper: 'Whispers',
    global: 'Global', loot: 'Loot', system: 'System' };
  const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
  const hex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
  function settings(raw) {
    let value;
    try { value = JSON.parse(raw); } catch { /* Defaults below. */ }
    const number = (key, fallback, min, max) => Number.isFinite(value?.[key])
      ? clamp(Math.round(value[key]), min, max) : fallback;
    return {
      enabled: value?.enabled === true,
      timestamps: value?.timestamps === true,
      size: number('size', 14, 10, 24),
      gap: number('gap', 2, 0, 10),
      opacity: number('opacity', 84, 0, 100),
      background: hex(value?.background) ? value.background : '#0a1613',
      colors: Object.fromEntries(Object.keys(channels).filter(id => hex(value?.colors?.[id]))
        .map(id => [id, value.colors[id]])),
      width: number('width', 500, 260, 10000),
      height: number('height', 260, 72, 10000),
      left: number('left', null, 0, 10000),
      bottom: number('bottom', null, 0, 10000)
    };
  }

  function fit(rect, width, height, extra) {
    const w = clamp(rect.width, Math.min(260, width), width);
    const h = clamp(rect.height, Math.min(72, height - extra), height - extra);
    return { width: w, height: Math.max(0, h),
      left: clamp(rect.left, 0, width - w),
      bottom: clamp(rect.bottom, 0, height - extra - h) };
  }

  function channel(code, sender) {
    if (!code) return sender ? 'zone' : 'system';
    return Object.hasOwn(channels, code) ? code : null;
  }
  return { channels, settings, fit, channel };
})();
