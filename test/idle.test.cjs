const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('the idle warning is answered with one step and back, only when switched on', () => {
  class Socket extends EventTarget { readyState = 1; sent = []; send(data) { this.sent.push(JSON.parse(data)); } }
  let on = false;
  const state = { pos: { x: 0, y: 0 }, dead: false, update: (seconds, { dx }) => [{ t: 'cmd', dx, fx: 1, fy: 0 }] };
  const window = { WebSocket: Socket, m2: { state } };
  vm.runInNewContext(read('src/core/socket-watch.js') + read('src/idle/idle-live.js'), {
    window, performance, document: { documentElement: { hasAttribute: () => on } }
  });
  const socket = new window.WebSocket();
  const receive = message => { socket.sent = []; socket.dispatchEvent(Object.assign(new Event('message'), { data: JSON.stringify(message) })); return socket.sent.map(step => step.dx); };
  const warning = { t: 'msg', text: 'Idle: logged out in 30 s.' };
  assert.deepEqual(receive(warning), []);
  on = true;
  assert.deepEqual(receive(warning), [1, -1, 0]);
  assert.deepEqual(receive({ t: 'b', m: [{ t: 'snap' }, warning] }), [1, -1, 0]);
  assert.deepEqual(receive({ t: 'msg', text: 'Well fed!' }), []);
  // Another player typing the warning never moves you.
  assert.deepEqual(receive({ t: 'chat', from: 'Bob', text: warning.text }), []);
  // Moving would reel the line in, so fishing only turns: away from the water, then back.
  state.myFish = 1;
  assert.deepEqual(receive(warning), [0, 0]);
  assert.deepEqual(socket.sent.map(step => step.fx), [-1, 1]);
  state.dead = true;
  assert.deepEqual(receive(warning), []);
});
