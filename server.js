// Game Night — zero-dependency game server.
// TV screens and player devices talk to this over plain HTTP:
//   - Server -> clients: Server-Sent Events (one stream per screen)
//   - Clients -> server: JSON POSTs
// Game rules run here (server-authoritative), so nobody can cheat by editing a page.

'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const zlib = require('zlib');
const QRCode = require('./vendor/qrcode');
const QRErrorCorrectLevel = require('./vendor/qrcode/QRErrorCorrectLevel');

const PORT = Number(process.env.PORT) || 8080;
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/+$/, '');
const PUBLIC_DIR = path.join(__dirname, 'public');
const APP_VERSION = process.env.APP_VERSION || 'dev';
const ROOM_IDLE_MS = 1000 * 60 * 60 * 12; // forget rooms idle for 12h
// Tables are saved here when the server stops (e.g. for an automatic update) and loaded again on start.
const STATE_FILE = process.env.STATE_FILE || path.join(__dirname, 'state', 'rooms.json');

// ---- Game registry -------------------------------------------------------
const GAME_ORDER = ['yacht', 'wordtiles', 'wordhunt', 'seabattle', 'wildcards', 'gofish', 'poker', 'checkers', 'chinesecheckers', 'chess', 'connectfour', 'dealnight'];
const GAMES = {};
for (const f of fs.readdirSync(path.join(__dirname, 'games'))) {
  if (!f.endsWith('.js')) continue;
  const g = require(path.join(__dirname, 'games', f));
  if (g && g.id) GAMES[g.id] = g;
}
const gameList = () => Object.values(GAMES).sort((a, b) => GAME_ORDER.indexOf(a.id) - GAME_ORDER.indexOf(b.id));

// ---- Rooms ---------------------------------------------------------------
const COLORS = ['#d9573b', '#3b7dd9', '#e6b85c', '#5bb07a', '#9b6bd1', '#e07aa8', '#47b5c4', '#c98a4b'];
const rooms = new Map();

function makeCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c;
  do { c = Array.from({ length: 4 }, () => A[crypto.randomInt(A.length)]).join(''); } while (rooms.has(c));
  return c;
}

function createRoom(code = makeCode(), tvToken = crypto.randomUUID()) {
  const room = {
    code,
    tvToken,
    players: [],          // {id, name, color, kind: 'phone'|'local', input}
    game: null,           // {id, state}
    tvClients: new Set(),
    playerClients: new Map(), // pid -> Set(res)
    touched: Date.now(),
  };
  rooms.set(room.code, room);
  return room;
}

function publicPlayer(room, p) {
  const connected = p.kind === 'local' || !!room.playerClients.get(p.id)?.size;
  return { id: p.id, name: p.name, color: p.color, kind: p.kind, input: p.input, connected };
}

function roomSnapshot(room) {
  return {
    code: room.code,
    players: room.players.map(p => publicPlayer(room, p)),
    games: gameList().map(g => ({ id: g.id, name: g.name, blurb: g.blurb, help: g.help || null, minPlayers: g.minPlayers, maxPlayers: g.maxPlayers, setup: g.setup || {} })),
    game: room.game ? { id: room.game.id, key: room.game.key, name: GAMES[room.game.id].name, seats: room.game.seats, options: room.game.options } : null,
  };
}

function send(res, data) {
  try { res.write(`data: ${JSON.stringify(data)}\n\n`); } catch (_) { /* closed */ }
}

function broadcast(room) {
  room.touched = Date.now();
  const snap = roomSnapshot(room);
  const g = room.game && GAMES[room.game.id];
  const pub = g ? g.publicView(room.game.state, room) : null;
  const now = Date.now();
  for (const res of room.tvClients) send(res, { type: 'state', room: snap, view: pub, now });
  for (const [pid, set] of room.playerClients) {
    const view = g ? g.privateView(room.game.state, pid, room) : null;
    for (const res of set) send(res, { type: 'state', room: snap, me: pid, view, now });
  }
  scheduleWake(room);
}

// Games can ask to be woken up later (computer players, countdown timers) by setting state.wakeAt.
function scheduleWake(room) {
  clearTimeout(room.wakeTimer);
  const game = room.game;
  const at = game && game.state && game.state.wakeAt;
  if (!at) return;
  room.wakeTimer = setTimeout(() => {
    if (room.game !== game) return;
    const g = GAMES[game.id];
    try { game.state = g.tick(game.state, Date.now()); } catch (e) { console.error('tick failed', e); game.state.wakeAt = null; }
    try { broadcast(room); } catch (e) { console.error('broadcast failed', e); }
  }, Math.max(0, at - Date.now()));
}

// Tell a removed player's screens they no longer have a seat, and hang up on them.
function dropPlayer(room, pid) {
  for (const res of room.playerClients.get(pid) || []) { send(res, { type: 'gone' }); res.end(); }
  room.playerClients.delete(pid);
}

function closeRoom(room) {
  clearTimeout(room.wakeTimer);
  for (const set of room.playerClients.values()) for (const res of set) res.end();
  rooms.delete(room.code);
}

function flash(room, message, to) {
  const msg = { type: 'toast', message };
  if (!to) { for (const res of room.tvClients) send(res, msg); }
  const sets = to ? [room.playerClients.get(to)] : [...room.playerClients.values()];
  for (const set of sets) if (set) for (const res of set) send(res, msg);
}

// ---- Join URL + QR -------------------------------------------------------
function lanAddress() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) return a.address;
  }
  return 'localhost';
}
function baseUrl(req) {
  if (PUBLIC_URL) return PUBLIC_URL;
  const host = req.headers.host || '';
  if (host && !/^(localhost|127\.|\[::1\])/.test(host)) return `http://${host}`;
  return `http://${lanAddress()}:${PORT}`;
}
function qrSvg(text) {
  const qr = new QRCode(-1, QRErrorCorrectLevel.M);
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount(), q = 2;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + q} ${r + q}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + q * 2} ${n + q * 2}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#f6eedc"/><path d="${d}" fill="#2b2118"/></svg>`;
}

// ---- HTTP helpers --------------------------------------------------------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2' };

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let b = '';
    req.on('data', c => { b += c; if (b.length > 1e5) { reject(new Error('too big')); req.destroy(); } });
    req.on('end', () => { try { resolve(b ? JSON.parse(b) : {}); } catch (e) { reject(e); } });
  });
}
// Static files are kept in memory (re-read if they change on disk), gzipped, and tagged so a
// reload only re-checks them: phones get a 304 instead of downloading every script again.
const staticCache = new Map();
async function loadStatic(file) {
  const st = await fs.promises.stat(file);
  if (!st.isFile()) throw new Error('not a file');
  const hit = staticCache.get(file);
  if (hit && hit.mtimeMs === st.mtimeMs && hit.size === st.size) return hit;
  const body = await fs.promises.readFile(file);
  const type = MIME[path.extname(file)] || 'application/octet-stream';
  const entry = {
    mtimeMs: st.mtimeMs, size: st.size, type, body,
    etag: `W/"${crypto.createHash('sha1').update(body).digest('base64url').slice(0, 20)}"`,
    gz: /^(text\/|image\/svg|application\/json)/.test(type) && body.length > 1024 ? zlib.gzipSync(body) : null,
  };
  staticCache.set(file, entry);
  return entry;
}
async function serveStatic(req, res, pathname) {
  if (pathname === '/') pathname = '/index.html';
  const file = path.join(PUBLIC_DIR, pathname);
  if (!file.startsWith(PUBLIC_DIR + path.sep)) { res.writeHead(403); return res.end(); }
  let f;
  try { f = await loadStatic(file); } catch { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
  const headers = { 'Content-Type': f.type, 'Cache-Control': 'no-cache', ETag: f.etag, Vary: 'Accept-Encoding' };
  if (req.headers['if-none-match'] === f.etag) { res.writeHead(304, headers); return res.end(); }
  const gzip = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  if (gzip) headers['Content-Encoding'] = 'gzip';
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : gzip ? f.gz : f.body);
}

function cleanName(s, fallback) {
  s = String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
  return s || fallback;
}

// ---- Actions -------------------------------------------------------------
function addPlayer(room, { name, kind, input, color }) {
  if (room.players.length >= 8) throw new Error('The table is full (8 players).');
  // Phones may join mid-game: they watch until the next game starts.
  if (room.game && kind === 'local') throw new Error('A game is in progress. Add seats when it ends.');
  const used = new Set(room.players.map(p => p.color));
  const p = {
    id: crypto.randomUUID(),
    name: cleanName(name, `Player ${room.players.length + 1}`),
    color: COLORS.includes(color) && !used.has(color) ? color : (COLORS.find(c => !used.has(c)) || COLORS[0]),
    kind: kind === 'local' ? 'local' : 'phone',
    input: kind === 'local' ? (input === 'gamepad' ? 'gamepad' : 'keyboard') : 'phone',
  };
  room.players.push(p);
  return p;
}

function handleAction(room, body) {
  const isTv = body.tvToken && body.tvToken === room.tvToken;
  const actor = room.players.find(p => p.id === body.pid);
  // TV can act for its local players (keyboard / gamepad seats).
  if (actor && actor.kind === 'local' && !isTv) throw new Error('Not allowed.');
  if (!actor && !isTv) throw new Error('Unknown player — rejoin from the TV code.');
  const a = body.action || {};

  switch (a.type) {
    case 'start': {
      const g = GAMES[a.game];
      if (!g) throw new Error('Unknown game.');
      const setup = g.setup || {};
      let seats = Array.isArray(a.seats) && a.seats.length ? a.seats : room.players.map(p => p.id);
      seats = [...new Set(seats)].filter(id => room.players.some(p => p.id === id));
      if (!a.seats && seats.length > g.maxPlayers) seats = seats.slice(0, g.maxPlayers);
      const kinds = setup.seatKinds || ['phone', 'keyboard', 'gamepad'];
      for (const id of seats) {
        const p = room.players.find(x => x.id === id);
        const kind = p.kind === 'phone' ? 'phone' : p.input;
        if (!kinds.includes(kind)) {
          throw new Error(kind === 'gamepad'
            ? `${p.name} can't play ${g.name} with a controller — join on a phone instead.`
            : `${g.name} keeps hands secret, so ${p.name} needs their own screen. Open /play on a phone or the PC.`);
        }
      }
      const options = {};
      for (const o of setup.options || []) {
        const v = a.options && a.options[o.id];
        options[o.id] = o.choices.some(c => c.value === v) ? v : o.default;
      }
      if (seats.length > g.maxPlayers) throw new Error(`${g.name} is for up to ${g.maxPlayers} players — pick who's playing.`);
      const state = g.create(seats, options); // games throw friendly errors for bad seat counts
      // key is new for every start (including "Play again"), so screens can reset their own per-game state.
      room.game = { id: g.id, key: crypto.randomUUID().slice(0, 8), seats, options, state };
      return;
    }
    case 'lobby':
      room.game = null;
      clearTimeout(room.wakeTimer);
      return;
    case 'rename':
      if (actor && !room.game) actor.name = cleanName(a.name, actor.name);
      return;
    case 'color':
      if (actor && COLORS.includes(a.color) && !room.players.some(p => p.color === a.color)) actor.color = a.color;
      return;
    case 'remove': {
      if (room.game) throw new Error('Finish or end the game first.');
      const target = isTv ? a.target : actor?.id; // players may only remove themselves
      room.players = room.players.filter(p => p.id !== target);
      dropPlayer(room, target);
      return;
    }
    default: {
      if (!room.game) throw new Error('No game running.');
      if (!actor) throw new Error('Pick a player seat first.');
      const g = GAMES[room.game.id];
      room.game.state = g.action(room.game.state, actor.id, a);
    }
  }
}

// ---- Server --------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  try {
    let url, pathname;
    try { url = new URL(req.url, 'http://x'); pathname = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
    const parts = url.pathname.split('/').filter(Boolean);
    if (req.method === 'GET' && url.pathname === '/api/version') return json(res, 200, { version: APP_VERSION });
    if (parts[0] !== 'api') return await serveStatic(req, res, pathname);

    // POST /api/rooms  -> new room (called by a TV)
    if (req.method === 'POST' && parts[1] === 'rooms' && parts.length === 2) {
      const room = createRoom();
      return json(res, 200, { code: room.code, tvToken: room.tvToken });
    }

    const room = rooms.get((parts[2] || '').toUpperCase());
    if (parts[1] !== 'rooms' || !room) return json(res, 404, { error: 'That table code was not found. Check the TV.' });
    const sub = parts[3];
    room.touched = Date.now();

    if (req.method === 'GET' && sub === 'join-info') {
      const joinUrl = `${baseUrl(req)}/play.html?room=${room.code}`;
      return json(res, 200, { joinUrl, qr: qrSvg(joinUrl), host: baseUrl(req).replace(/^https?:\/\//, '') });
    }

    if (req.method === 'GET' && sub === 'stream') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write('retry: 1500\n\n');
      const role = url.searchParams.get('role');
      let pid = null;
      if (role === 'tv') {
        if (url.searchParams.get('token') !== room.tvToken) { send(res, { type: 'error', message: 'bad token' }); return res.end(); }
        room.tvClients.add(res);
      } else {
        pid = url.searchParams.get('pid');
        if (!room.players.some(p => p.id === pid)) { send(res, { type: 'gone' }); return res.end(); }
        if (!room.playerClients.has(pid)) room.playerClients.set(pid, new Set());
        room.playerClients.get(pid).add(res);
      }
      const ping = setInterval(() => { try { res.write(': ping\n\n'); } catch (_) {} }, 20000);
      req.on('close', () => {
        clearInterval(ping);
        room.tvClients.delete(res);
        if (pid) room.playerClients.get(pid)?.delete(res);
        broadcast(room);
      });
      broadcast(room);
      return;
    }

    if (req.method === 'POST' && sub === 'join') {
      let body;
      try { body = await readBody(req); } catch { return json(res, 400, { error: 'Bad request.' }); }
      // Rejoin with an existing id (phone refreshed / reconnected)
      if (body.pid) {
        if (room.players.some(p => p.id === body.pid)) return json(res, 200, { pid: body.pid });
        return json(res, 410, { error: 'Your seat was cleared — join again.' });
      }
      if (body.kind === 'local' && body.tvToken !== room.tvToken) return json(res, 403, { error: 'Only the TV can add local seats.' });
      let p;
      try { p = addPlayer(room, body); } catch (e) { return json(res, 400, { error: e.message }); }
      broadcast(room);
      return json(res, 200, { pid: p.id });
    }

    if (req.method === 'POST' && sub === 'action') {
      let body;
      try { body = await readBody(req); } catch { return json(res, 400, { error: 'Bad request.' }); }
      try {
        handleAction(room, body);
      } catch (e) {
        return json(res, 400, { error: e.message });
      }
      // The TV acting for one of its local seats gets that seat's private view back.
      const g = room.game && GAMES[room.game.id];
      let mine = null;
      if (g && body.tvToken === room.tvToken && body.pid && room.game.state.order?.includes(body.pid)) mine = g.privateView(room.game.state, body.pid, room);
      broadcast(room);
      return json(res, 200, { ok: true, view: mine });
    }

    return json(res, 404, { error: 'Not found' });
  } catch (e) {
    console.error(e);
    return json(res, 500, { error: 'Server error' });
  }
});

setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (now - room.touched > ROOM_IDLE_MS && room.tvClients.size === 0) closeRoom(room);
  }
}, 60 * 1000).unref();

// ---- Keep tables across restarts -------------------------------------------
// Docker (and Watchtower's automatic updates) stop the server with SIGTERM. Save every table to
// disk first, so the TV and phones reconnect to the same table and game when it comes back.
function saveRooms() {
  const list = [...rooms.values()].map(r => ({
    code: r.code, tvToken: r.tvToken, touched: r.touched,
    players: r.players.map(({ id, name, color, kind, input }) => ({ id, name, color, kind, input })),
    game: r.game,
  }));
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify({ savedAt: Date.now(), version: APP_VERSION, rooms: list }));
    console.log(`Saved ${list.length} table(s) to ${STATE_FILE}`);
  } catch (e) { console.error('Could not save tables:', e.message); }
}

function restoreRooms() {
  let data;
  try { data = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return; }
  try { fs.unlinkSync(STATE_FILE); } catch {} // read once: a bad file can never cause a restart loop
  if (!data || !Array.isArray(data.rooms) || Date.now() - data.savedAt > ROOM_IDLE_MS) return;
  let tables = 0, games = 0;
  for (const r of data.rooms) {
    try {
      if (!/^[A-Z0-9]{4}$/.test(r.code) || rooms.has(r.code)) continue;
      const room = createRoom(r.code, r.tvToken);
      room.touched = r.touched || Date.now();
      room.players = r.players.slice(0, 8);
      tables++;
      const g = r.game && GAMES[r.game.id];
      if (!g) continue;
      try {
        // Make sure this version of the game can still read the saved game before keeping it.
        g.publicView(r.game.state, room);
        for (const p of room.players) g.privateView(r.game.state, p.id, room);
        room.game = r.game;
        scheduleWake(room);
        games++;
      } catch (e) { console.error(`Could not resume ${g.name} at table ${room.code}:`, e.message); }
    } catch (e) { console.error('Skipped a saved table:', e.message); }
  }
  if (tables) console.log(`Restored ${tables} table(s) and ${games} game(s) in progress.`);
}

function shutdown() {
  saveRooms();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

restoreRooms();
server.listen(PORT, () => {
  console.log(`Game Night ${APP_VERSION} running on port ${PORT}`);
  // Load the word list now (about 150 ms) rather than in the middle of the first word game.
  setImmediate(() => { try { require('./lib/dict').size; } catch (e) { console.error('Word list failed to load:', e.message); } });
  console.log(`Open on the TV:  ${PUBLIC_URL || `http://${lanAddress()}:${PORT}`}/tv.html`);
  console.log(`Games loaded:    ${Object.values(GAMES).map(g => g.name).join(', ')}`);
});
