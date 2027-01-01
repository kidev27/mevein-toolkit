// Wire version is independent of Toolkit releases. Keep the v1 reader for old codes.
const meveinProfiles = (() => {
  const sections = new Map();
  const prefix = 'mtk1:';
  const limit = 65536;
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  function check(ok) {
    if (!ok) throw Error('Invalid Toolkit settings.');
  }
  const bool = value => typeof value === 'boolean';
  const color = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
  const pixels = value => Number.isFinite(value) && value >= 0 && value <= 100000;
  const offset = value => Number.isFinite(value) && Math.abs(value) <= 100000;
  const validKey = value => typeof value === 'string' && /^(Key[A-Z]|Digit\d|F\d{1,2}|Backquote|Minus|Equal|Backslash|Comma|Period|Slash|Semicolon|Quote)$/.test(value);
  const integer = (min, max) => value => Number.isInteger(value) && value >= min && value <= max;
  function fields(source, schema) {
    if (source === undefined) return {};
    check(object(source));
    const result = {};
    for (const [key, valid] of Object.entries(schema)) {
      if (!Object.hasOwn(source, key)) continue;
      check(valid(source[key]));
      result[key] = source[key];
    }
    return result;
  }
  const panels = { gold: bool, upgrade: bool, timers: bool, books: bool };
  const tools = { ...panels, pins: bool, 'gear-export': bool, 'tooltip-image': bool, 'multi-copy': bool,
    'cast-bars': bool, 'wide-zoom': bool, horn: bool, idle: bool };
  const geometry = { left: pixels, top: pixels, width: pixels, height: pixels };
  const anchor = value => value === null || pixels(value);
  // Explicit allowlist. Never include local storage keys or arbitrary module state.
  function normalize(input) {
    check(object(input) && object(input.layout));
    const layout = fields(input.layout, { locked: bool, snap: bool, opacity: integer(50, 100) });
    layout.enabled = fields(input.layout.enabled, tools);
    layout.minimized = fields(input.layout.minimized, panels);
    layout.collapsed = fields(input.layout.collapsed, panels);
    for (const key of ['settings', ...Object.keys(panels)]) layout[key] = fields(input.layout[key], geometry);
    const chat = fields(input.chat, {
      enabled: bool, timestamps: bool, alwaysShow: bool, background: color,
      size: integer(10, 24), opacity: integer(0, 100), gap: integer(0, 10),
      width: pixels, height: pixels, left: anchor, bottom: anchor
    });
    chat.colors = fields(input.chat?.colors, Object.fromEntries(Object.keys(meveinChatModel.channels).map(id => [id, color])));
    const alerts = fields(input.alerts, { alerts: bool, sound: bool, lead: integer(0, 3600) });
    const planner = fields(input.planner, {
      item: v => typeof v === 'string' && /^[a-z0-9_]{0,100}$/.test(v),
      from: integer(0, 100), smith: v => typeof v === 'string' && /^[a-z0-9_]{1,40}$/.test(v)
    });
    const loot = fields(input.loot, { enabled: bool, size: integer(11, 22), quality: integer(0, 100) });
    loot.groups = {};
    if (input.loot?.groups !== undefined) check(object(input.loot.groups));
    for (const id of ['boss', 'rare', 'materials']) {
      loot.groups[id] = fields(input.loot?.groups?.[id], { on: bool, color });
    }
    loot.items = Object.create(null);
    if (input.loot?.items !== undefined) {
      check(object(input.loot.items));
      for (const [id, value] of Object.entries(input.loot.items)) {
        check(/^[a-z0-9][a-z0-9_]{0,99}$/.test(id) && (value === false || color(value)));
        if ([MEVEIN_LOOT_DATA, MEVEIN_UPGRADE_DATA.items, MEVEIN_UPGRADE_DATA.materials].some(map => Object.hasOwn(map, id))) {
          loot.items[id] = value;
        }
      }
    }
    const fight = fields(input.fight, { on: bool, dx: offset, dy: offset });
    const zoom = fields(input.zoom, { key: validKey });
    const swap = fields(input.swap, { key: validKey, on: bool });
    return { layout, chat, alerts, planner, loot, fight, zoom, swap };
  }
  async function transform(bytes, stream) {
    const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
    const output = new Uint8Array(limit);
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) return output.subarray(0, size);
      if (size + value.length > limit) {
        await reader.cancel();
        throw Error('Settings code is too large.');
      }
      output.set(value, size);
      size += value.length;
    }
  }
  async function encode(snapshot) {
    const bytes = new TextEncoder().encode(JSON.stringify(normalize(snapshot)));
    check(bytes.length <= limit);
    const zip = await transform(bytes, new CompressionStream('gzip'));
    return prefix + btoa(String.fromCharCode(...zip)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  }
  async function decode(raw) {
    const code = raw.trim();
    if (!code.startsWith(prefix)) throw Error('Unsupported code. Check your Toolkit version.');
    try {
      check(code.length <= limit && /^mtk1:[\w-]+$/.test(code));
      const zip = atob(code.slice(prefix.length).replaceAll('-', '+').replaceAll('_', '/'));
      const bytes = await transform(Uint8Array.from(zip, ch => ch.charCodeAt(0)), new DecompressionStream('gzip'));
      return normalize(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)));
    } catch { throw Error('Invalid or incomplete settings code.'); }
  }
  function snapshot() {
    return normalize(Object.fromEntries([...sections].map(([id, adapter]) => [id, adapter.read()])));
  }
  function apply(value) {
    const next = normalize(value);
    for (const [id, adapter] of sections) adapter.restore(next[id]);
  }
  return { register(id, read, restore) { sections.set(id, { read, restore }); }, snapshot, apply, encode, decode, normalize, validKey };
})();
