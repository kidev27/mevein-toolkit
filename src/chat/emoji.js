// Shows codes such as :skull: in players' chat messages as emojis. Only what you see changes: the message itself is
// still sent as text, so players without the Toolkit read the code.
const meveinEmoji = (() => {
  const names = Object.fromEntries((
    'skull 💀 joy 😂 sob 😭 rofl 🤣 smile 😄 grin 😁 sweat_smile 😅 wink 😉 smirk 😏 heart_eyes 😍 kiss 😘 sunglasses 😎 ' +
    'thinking 🤔 neutral 😐 unamused 😒 rolling_eyes 🙄 pleading 🥺 cry 😢 angry 😠 rage 😡 scream 😱 flushed 😳 ' +
    'sleeping 😴 sick 🤢 clown 🤡 nerd 🤓 cold 🥶 hot 🥵 mindblown 🤯 party 🥳 salute 🫡 shush 🤫 devil 😈 ghost 👻 ' +
    'robot 🤖 poop 💩 eyes 👀 brain 🧠 thumbsup 👍 thumbsdown 👎 ok 👌 clap 👏 pray 🙏 wave 👋 muscle 💪 shrug 🤷 ' +
    'facepalm 🤦 handshake 🤝 heart ❤️ broken_heart 💔 fire 🔥 100 💯 star ⭐ sparkles ✨ boom 💥 tada 🎉 crown 👑 gem 💎 ' +
    'gold 🪙 moneybag 💰 trophy 🏆 gift 🎁 sword ⚔️ shield 🛡️ bow 🏹 dragon 🐉 wolf 🐺 goat 🐐 rat 🐀 snake 🐍 frog 🐸 ' +
    'fish 🐟 beer 🍺 popcorn 🍿 salt 🧂 warning ⚠️ check ✅ x ❌ question ❓ zzz 💤 clock ⏰ rip 🪦'
  ).split(' ').reduce((pairs, word, i) => (i % 2 ? pairs.at(-1).push(word) : pairs.push([word]), pairs), []));
  // :skull: anywhere, or :skull as a word of its own.
  const code = /:([a-z0-9_]+):|(?<!\S):([a-z0-9_]+)(?!\S)/gi;
  const replace = text => text.replace(code, (typed, closed, open) => {
    const name = (closed ?? open).toLowerCase();
    return Object.hasOwn(names, name) ? names[name] : typed;
  });
  return { names, replace };
})();
(() => {
  const lines = document.getElementById('chat-lines');
  if (!lines) return;
  function show(line) {
    // Only what players say: system lines have no sender. Names and item links sit in their own elements.
    if (!line.matches?.('.line') || !line.querySelector('.from')) return;
    for (const node of line.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      const next = meveinEmoji.replace(node.data);
      if (next !== node.data) node.data = next;
    }
  }
  for (const line of lines.children) show(line);
  new MutationObserver(records => {
    for (const { addedNodes } of records) for (const node of addedNodes) show(node);
  }).observe(lines, { childList: true });

  const list = document.createElement('details');
  list.innerHTML = '<summary>Emojis</summary><small>Type a code in chat, such as :skull: or :skull. Players with the Toolkit see the emoji. Others see the code.</small><p></p>';
  list.querySelector('p').textContent = Object.entries(meveinEmoji.names).map(([name, emoji]) => `${emoji} :${name}:`).join('   ');
  document.querySelector('#mevein-toolkit [data-section="chat"]')?.append(list);
})();
