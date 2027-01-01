// Runs in the page world, before the other page-world parts. Lets them read the game's own server messages:
// it watches each connection the game opens from now on and hands every text message to the listeners. It never
// changes, delays or sends anything itself. The game connects when you log in, after the Toolkit has loaded.
(() => {
  const page = typeof unsafeWindow === 'undefined' ? window : unsafeWindow;
  const key = Symbol.for('mevein-toolkit.socket-listeners');
  if (page[key]) return;
  const listeners = page[key] = [];
  const Socket = page.WebSocket;
  if (typeof Socket !== 'function') return;
  const Watched = function (...args) {
    const socket = new Socket(...args);
    try {
      socket.addEventListener('message', event => {
        if (typeof event.data !== 'string') return;
        for (const listen of listeners) {
          try { listen(event.data, socket); } catch { /* One part failing never affects the game or the others. */ }
        }
      });
    } catch { /* Never break the game's connection. */ }
    return socket;
  };
  Watched.prototype = Socket.prototype;
  Object.setPrototypeOf(Watched, Socket);
  page.WebSocket = Watched;
})();

// Parse a server message (a single one or a batch) and return its parts with the given type.
function meveinSocketParts(data, type) {
  if (!data.includes(`"${type}"`)) return [];
  let message;
  try { message = JSON.parse(data); } catch { return []; }
  const list = message?.t === 'b' && Array.isArray(message.m) ? message.m : [message];
  return list.filter(part => part?.t === type);
}
function meveinOnSocket(listen) {
  const page = typeof unsafeWindow === 'undefined' ? window : unsafeWindow;
  page[Symbol.for('mevein-toolkit.socket-listeners')]?.push(listen);
}
