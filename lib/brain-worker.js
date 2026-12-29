// Runs a computer player's thinking on its own thread, so a hard Chess move (2 seconds of searching) doesn't hold
// up every other phone and TV on the server. server.js sends { id, game, state, now } and gets { id, state } back.
'use strict';
const { parentPort } = require('worker_threads');
const path = require('path');
parentPort.on('message', ({ id, game, state, now }) => {
  try { parentPort.postMessage({ id, state: require(path.join(__dirname, '..', 'games', game + '.js')).tick(state, now) }); }
  catch (e) { parentPort.postMessage({ id, error: e.message }); }
});
