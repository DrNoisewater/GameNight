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
const { Worker } = require('worker_threads');
const QRCode = require('./vendor/qrcode');
const QRErrorCorrectLevel = require('./vendor/qrcode/QRErrorCorrectLevel');

const PORT = Number(process.env.PORT) || 8080;
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/+$/, '');
const PUBLIC_DIR = path.join(__dirname, 'public');
const APP_VERSION = process.env.APP_VERSION || 'dev';
const ROOM_IDLE_MS = 1000 * 60 * 60 * 12; // forget rooms idle for 12h

// ---- Game registry -------------------------------------------------------
const GAME_ORDER = ['yacht', 'wordtiles', 'wordhunt', 'seabattle', 'wildcards', 'gofish', 'poker', 'checkers', 'chinesecheckers', 'chess', 'connectfour', 'minigolf', 'quizboard', 'spinsolve', 'dealnight', 'sudokurace'];
const GAMES = {};
for (const f of fs.readdirSync(path.join(__dirname, 'games'))) {
  if (!f.endsWith('.js')) continue;
  const g = require(path.join(__dirname, 'games', f));
  if (g && g.id) GAMES[g.id] = g;
}
// Lobby sections, in the order they appear. A game names its section with `category`.
const GROUPS = [
  { id: 'board', name: 'Board games', short: 'Board' },
  { id: 'cards', name: 'Card games', short: 'Cards' },
  { id: 'words', name: 'Words & puzzles', short: 'Words' },
  { id: 'party', name: 'Trivia & party', short: 'Party' },
  { id: 'dice', name: 'Dice & tiles', short: 'Dice' },
  { id: 'action', name: 'Action & skill', short: 'Action' },
];
const DEFAULT_CATEGORY = { hippos: 'action', stacktower: 'action', reflex: 'action', cuppong: 'action', mousetrap: 'action', snotgame: 'action', sleepydad: 'action', icebreak: 'action', mahjong: 'dice', dominoes: 'dice', mancala: 'board', darts: 'action', minigolf: 'action', airhockey: 'action', pool: 'action', mystery: 'board', euchre: 'cards', tensteps: 'cards', ginrummy: 'cards', stackwords: 'words', guessface: 'party', twentyq: 'party', hangman: 'words', conquest: 'board', memory: 'cards', cheat: 'cards', blackjack: 'cards', orchard: 'board', ladders: 'board', sweettrail: 'board', poprace: 'board', landlord: 'board', lifepath: 'board', solitaire: 'cards', pawnrush: 'board', sudokurace: 'words', yacht: 'dice', wordtiles: 'words', wordhunt: 'words', spinsolve: 'words', seabattle: 'board', checkers: 'board', chinesecheckers: 'board', chess: 'board', connectfour: 'board', wildcards: 'cards', gofish: 'cards', poker: 'cards', quizboard: 'party' };
const categoryOf = (g) => g.category || DEFAULT_CATEGORY[g.id] || 'party';
const orderOf = (id) => { const i = GAME_ORDER.indexOf(id); return i < 0 ? 999 : i; };
const gameList = () => Object.values(GAMES).sort((a, b) => orderOf(a.id) - orderOf(b.id) || a.name.localeCompare(b.name));
// The game list never changes while the server runs, so it is built once and sent
// only when a screen connects (not with every move: that kept every update large).
const GAMES_PAYLOAD = gameList().map(g => ({ id: g.id, name: g.name, blurb: g.blurb, help: g.help || null, category: categoryOf(g), minPlayers: g.minPlayers, maxPlayers: g.maxPlayers, setup: g.setup || {} }));

// ---- Rooms ---------------------------------------------------------------
const COLORS = ['#d9573b', '#3b7dd9', '#e6b85c', '#5bb07a', '#9b6bd1', '#e07aa8', '#47b5c4', '#c98a4b'];
const rooms = new Map();

function makeCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c;
  do { c = Array.from({ length: 4 }, () => A[crypto.randomInt(A.length)]).join(''); } while (rooms.has(c));
  return c;
}

function createRoom() {
  const room = {
    code: makeCode(),
    tvToken: crypto.randomUUID(),
    players: [],          // {id, name, color, kind: 'phone'|'local', input, connected}
    game: null,           // {id, state}
    tvClients: new Set(),
    playerClients: new Map(), // pid -> Set(res)
    touched: Date.now(),
  };
  rooms.set(room.code, room);
  return room;
}

function publicPlayer(p) {
  return { id: p.id, name: p.name, color: p.color, kind: p.kind, input: p.input, connected: isConnected(p), host: hostOf(p._room) === p.id };
}
// The game master: the one phone allowed to pick, start and end games (the TV always can too).
// Until someone claims it, anyone can.
function hostOf(room) { return room.hostId && room.players.some(p => p.id === room.hostId) ? room.hostId : null; }
function isConnected(p) {
  if (p.kind === 'local') return true;
  const set = currentRoomOf(p)?.playerClients.get(p.id);
  return !!(set && set.size);
}
function currentRoomOf(p) { return p._room; }

function roomSnapshot(room) {
  return {
    code: room.code,
    players: room.players.map(publicPlayer),
    hostId: hostOf(room),
    game: room.game ? { id: room.game.id, key: room.game.key, name: GAMES[room.game.id].name, seats: room.game.seats, options: room.game.options } : null,
    rules: !room.game && room.rules && GAMES[room.rules.game] ? room.rules : null, // the rule book open on the TV: { game, page }
  };
}

function send(res, data) {
  try { res.write(`data: ${JSON.stringify(data)}\n\n`); } catch (_) { /* closed */ }
}
function sendRaw(res, json) {
  try { res.write(`data: ${json}\n\n`); } catch (_) { /* closed */ }
}

function broadcast(room) {
  room.touched = Date.now();
  const snap = roomSnapshot(room);
  const g = room.game && GAMES[room.game.id];
  const pub = g ? g.publicView(room.game.state, room) : null;
  const now = Date.now();
  // The TV goes first: it is the screen everyone watches.
  if (room.tvClients.size) { const msg = JSON.stringify({ type: 'state', room: snap, view: pub, now }); for (const res of room.tvClients) sendRaw(res, msg); }
  for (const [pid, set] of room.playerClients) {
    const view = g ? g.privateView(room.game.state, pid, room) : null;
    for (const res of set) send(res, { type: 'state', room: snap, me: pid, view, now });
  }
  scheduleWake(room);
}

// Someone is mid-game (any game not finished, with a move in the last 45 minutes) or gathered in the lobby
// (a screen connected and something happened in the last 10 minutes). Restarting then would drop the table.
function anyoneBusy(now = Date.now()) {
  for (const room of rooms.values()) {
    const connected = room.tvClients.size > 0 || [...room.playerClients.values()].some(set => set.size > 0);
    const idle = now - room.touched;
    if (room.game && room.game.state && !room.game.state.finished && idle < 45 * 60 * 1000) return true;
    if (connected && idle < 10 * 60 * 1000) return true;
  }
  return false;
}

// Games with a deep-thinking computer player (slowTick: true) take their turn on a worker thread.
let brain = null, brainId = 0;
const brainJobs = new Map();
function brainTick(room, game) {
  try {
    if (!brain) {
      brain = new Worker(path.join(__dirname, 'lib', 'brain-worker.js'));
      brain.unref();
      brain.on('message', ({ id, state, error }) => { const done = brainJobs.get(id); brainJobs.delete(id); done?.(state, error); });
      brain.on('error', (e) => { console.error('brain worker failed', e); brain = null; const all = [...brainJobs.values()]; brainJobs.clear(); all.forEach(done => done(null, 'worker stopped')); });
    }
    const before = game.state, id = ++brainId;
    game.thinkingOn = before;
    brainJobs.set(id, (state, error) => {
      game.thinkingOn = null;
      if (room.game !== game || game.state !== before) return; // someone resigned or ended the game meanwhile
      if (error) { console.error('tick failed', error); game.state = { ...before, wakeAt: null }; } else game.state = state;
      try { broadcast(room); } catch (e) { console.error('broadcast failed', e); }
    });
    brain.postMessage({ id, game: game.id, state: before, now: Date.now() });
    return true;
  } catch (e) { console.error('brain worker unavailable', e.message); game.thinkingOn = null; return false; }
}

// Games can ask to be woken up later (computer players, countdown timers) by setting state.wakeAt.
function scheduleWake(room) {
  clearTimeout(room.wakeTimer);
  const game = room.game;
  const at = game && game.state && game.state.wakeAt;
  if (!at) return;
  if (game.thinkingOn === game.state) return; // the worker is already on this move
  room.wakeTimer = setTimeout(() => {
    if (room.game !== game) return;
    const g = GAMES[game.id];
    if (g.slowTick && brainTick(room, game)) return;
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
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.mp4': 'video/mp4' };

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let b = '';
    req.on('data', c => { b += c; if (b.length > 1e5) { reject(userError('Too big.')); req.destroy(); } });
    req.on('end', () => { try { resolve(b ? JSON.parse(b) : {}); } catch { reject(userError('Bad request.')); } });
  });
}
// Static files are kept in memory (re-read when they change on disk), gzipped, and tagged, so a reload only
// re-checks them: screens get a 304 instead of downloading every script (and three.js) again.
const staticCache = new Map();
async function loadStatic(file) {
  const st = await fs.promises.stat(file);
  if (!st.isFile()) throw new Error('not a file');
  const hit = staticCache.get(file);
  if (hit && hit.mtimeMs === st.mtimeMs && hit.size === st.size) return hit;
  const data = await fs.promises.readFile(file);
  const type = MIME[path.extname(file)] || 'application/octet-stream';
  const entry = {
    mtimeMs: st.mtimeMs, size: st.size, type, data,
    etag: `W/"${crypto.createHash('sha1').update(data).digest('base64url').slice(0, 20)}"`,
    gz: /^(text\/|image\/svg|application\/json)/.test(type) && data.length > 1024 ? zlib.gzipSync(data) : null,
  };
  staticCache.set(file, entry);
  return entry;
}
// Mini Golf's 3D worlds (public/golf) are big and there are many: read from disk each time instead of kept in memory. They are asked for
// with ?v=<build>, so a screen keeps them for good. They are stored packed; saying so lets the browser unpack them itself, quicker on a TV.
async function serveWorld(req, res, file) {
  const ext = path.extname(file), st = await fs.promises.stat(file), tag = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`;
  const head = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': /[?&]v=/.test(req.url) ? 'public, max-age=31536000, immutable' : 'no-cache', ETag: tag, Vary: 'Accept-Encoding' };
  if (ext === '.bin' && /\bdeflate\b/.test(req.headers['accept-encoding'] || '')) head['Content-Encoding'] = 'deflate';
  if (req.headers['if-none-match'] === tag) { res.writeHead(304, head); return res.end(); }
  const data = await fs.promises.readFile(file);
  res.writeHead(200, head); res.end(req.method === 'HEAD' ? undefined : data);
}
async function serveStatic(req, res, pathname) {
  if (pathname === '/') pathname = '/index.html';
  if (pathname === '/play' || pathname === '/tv') pathname += '.html'; // the short address shown on the TV
  const file = path.join(PUBLIC_DIR, pathname);
  if (!file.startsWith(PUBLIC_DIR + path.sep)) { res.writeHead(403); return res.end(); }
  let f;
  try { if (file.startsWith(path.join(PUBLIC_DIR, 'golf') + path.sep)) return await serveWorld(req, res, file); f = await loadStatic(file); } catch { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
  const { data, type } = f;
  // TV media players ask for byte ranges (used by the keep-awake video).
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (m) {
    const start = m[1] ? Number(m[1]) : Math.max(0, data.length - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), data.length - 1) : data.length - 1;
    if (start >= data.length || start > end) { res.writeHead(416, { 'Content-Range': `bytes */${data.length}` }); return res.end(); }
    res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${data.length}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1, 'Cache-Control': 'no-cache' });
    return res.end(data.subarray(start, end + 1));
  }
  const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache', ETag: f.etag, Vary: 'Accept-Encoding' };
  if (req.headers['if-none-match'] === f.etag) { res.writeHead(304, headers); return res.end(); }
  const gzip = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  if (gzip) headers['Content-Encoding'] = 'gzip';
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : gzip ? f.gz : data);
}

function cleanName(s, fallback) {
  s = String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
  return s || fallback;
}

// ---- Actions -------------------------------------------------------------
// An error meant for the player: sent back as a 400 with its message, not logged as a crash.
const userError = (msg) => Object.assign(new Error(msg), { user: true });

function addPlayer(room, { name, kind, input, color, host }) {
  if (room.players.length >= 8) throw userError('The table is full (8 players).');
  if (room.game) throw userError('A game is in progress. Join when it ends — or, if you were already playing, join with exactly the same name to get your seat back.');
  const used = new Set(room.players.map(p => p.color));
  const p = {
    id: crypto.randomUUID(),
    name: cleanName(name, `Player ${room.players.length + 1}`),
    color: COLORS.includes(color) && !used.has(color) ? color : (COLORS.find(c => !used.has(c)) || COLORS[0]),
    kind: kind === 'local' ? 'local' : 'phone',
    input: kind === 'local' ? (input === 'gamepad' ? 'gamepad' : 'keyboard') : 'phone',
    _room: room,
  };
  room.players.push(p);
  if (host && p.kind === 'phone' && !hostOf(room)) room.hostId = p.id;
  return p;
}

function handleAction(room, body) {
  const isTv = body.tvToken && body.tvToken === room.tvToken;
  const actor = room.players.find(p => p.id === body.pid);
  // TV can act for its local players (keyboard / gamepad seats).
  if (actor && actor.kind === 'local' && !isTv) throw new Error('Not allowed.');
  if (!actor && !isTv) throw new Error('Unknown player — rejoin from the TV code.');
  const a = body.action || {};
  const host = hostOf(room);
  const isHost = !!actor && actor.id === host;
  const gmOnly = () => {
    if (isTv || !host || isHost) return;
    throw new Error(`Only the game master (${room.players.find(p => p.id === host).name}) can do that.`);
  };

  switch (a.type) {
    case 'start': {
      gmOnly();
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
      room.rules = null;
      return;
    }
    case 'rules': {
      // The game master (or the TV) opens a game's rule book on the TV before starting, turns its pages, closes it.
      gmOnly();
      if (!a.game) { room.rules = null; return; }
      const g = GAMES[a.game];
      if (!g) throw new Error('Unknown game.');
      room.rules = { game: g.id, page: Math.max(0, Math.min(20, Math.floor(Number(a.page) || 0))) };
      return;
    }
    case 'lobby':
      gmOnly();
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
      const target = (isTv || isHost) && a.target ? a.target : actor?.id; // players may only remove themselves
      room.players = room.players.filter(p => p.id !== target);
      dropPlayer(room, target);
      return;
    }
    case 'host': {
      // No game master yet: a phone player can claim it. The game master (or the TV) can hand it to another phone.
      const target = a.target ? room.players.find(p => p.id === a.target) : actor;
      if (!target || target.kind !== 'phone') throw new Error('Only a phone player can be the game master.');
      if (host && !isHost && !isTv) throw new Error('There is already a game master.');
      room.hostId = target.id;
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
    // A malformed path (e.g. "//[" or a broken %-escape) used to throw here, outside any try, and stop the server.
    let url, pathname;
    try { url = new URL(req.url, 'http://x'); pathname = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
    const parts = url.pathname.split('/').filter(Boolean);

    if (req.method === 'GET' && url.pathname === '/api/version') return json(res, 200, { version: APP_VERSION });
    // GET /api/game/<id>/...  -> fixed data a game wants its screens to have (map layouts and so on)
    if (req.method === 'GET' && parts[1] === 'game') {
      const g = Object.prototype.hasOwnProperty.call(GAMES, parts[2]) ? GAMES[parts[2]] : null, d = g && g.data ? g.data(parts.slice(3)) : null;
      return json(res, d ? 200 : 404, d || { error: 'Not found' });
    }

    // Asked by the auto-updater's pre-update hook (tools/pre-update.sh) from inside the container: "busy" makes it
    // put the update off until the next check, so a new release never restarts the server in the middle of a game.
    if (req.method === 'GET' && url.pathname === '/api/busy') {
      const local = /^(::1|127\.|::ffff:127\.)/.test(req.socket.remoteAddress || '');
      if (!local) return json(res, 404, { error: 'Not found' });
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
      return res.end(anyoneBusy() ? 'busy' : 'idle');
    }
    if (parts[0] !== 'api') return await serveStatic(req, res, pathname);

    // POST /api/rooms  -> new room (called by a TV)
    if (req.method === 'POST' && parts[1] === 'rooms' && parts.length === 2) {
      const room = createRoom();
      return json(res, 200, { code: room.code, tvToken: room.tvToken });
    }

    const room = rooms.get((parts[2] || '').toUpperCase());
    if (parts[1] !== 'rooms' || !room) return json(res, 404, { error: 'That table code was not found. Check the TV.' });
    const sub = parts[3];

    if (req.method === 'GET' && sub === 'join-info') {
      const joinUrl = `${baseUrl(req)}/play.html?room=${room.code}`;
      return json(res, 200, { joinUrl, qr: qrSvg(joinUrl), host: baseUrl(req).replace(/^https?:\/\//, ''), version: APP_VERSION });
    }

    if (req.method === 'GET' && sub === 'stream') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.socket?.setNoDelay(true); // send each update the moment it is written
      res.write('retry: 1500\n\n');
      send(res, { type: 'games', games: GAMES_PAYLOAD, groups: GROUPS });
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
      // A named event (not a comment) so screens can tell a silent, dead connection from a quiet one and reconnect.
      const ping = setInterval(() => { try { res.write('event: ping\ndata: 1\n\n'); } catch (_) {} }, 15000);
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
      const body = await readBody(req);
      // Rejoin with an existing id (phone refreshed / reconnected)
      if (body.pid) {
        if (room.players.some(p => p.id === body.pid)) return json(res, 200, { pid: body.pid });
        return json(res, 410, { error: 'Your seat was cleared — join again.' });
      }
      if (body.kind === 'local' && body.tvToken !== room.tvToken) return json(res, 403, { error: 'Only the TV can add local seats.' });
      // Lost your seat (new browser, private tab, cleared storage)? Joining with the same name takes it back,
      // as long as that phone isn't connected right now. This also gets the game master back in mid-game.
      const wanted = String(body.name || '').trim().toLowerCase();
      const back = body.kind !== 'local' && wanted && room.players.find(p => p.kind === 'phone' && p.name.toLowerCase() === wanted && !isConnected(p));
      if (back) {
        const h = hostOf(room);
        return json(res, 200, { pid: back.id, back: true, host: h === back.id, hostName: h ? room.players.find(x => x.id === h).name : null });
      }
      const p = addPlayer(room, body);
      broadcast(room);
      const h = hostOf(room);
      return json(res, 200, { pid: p.id, host: h === p.id, hostName: h ? room.players.find(x => x.id === h).name : null });
    }

    // POST /live: the fast lane for real-time games. A small JSON message is relayed straight to the other side
    // (phone -> TV, TV -> every phone) without touching the game state or re-sending anyone's full view, so aim lines,
    // mallets and pucks cost one tiny SSE line each. Nothing here is trusted for scoring: that still goes through /action.
    if (req.method === 'POST' && sub === 'live') {
      const body = await readBody(req);
      const fromTv = body.tvToken === room.tvToken;
      const from = fromTv ? (body.pid || 'tv') : body.pid;
      if (!room.game || (!fromTv && !room.players.some(p => p.id === from))) return json(res, 204, {});
      const msg = JSON.stringify({ type: 'live', game: room.game.id, from, tv: fromTv, data: body.data });
      if (msg.length > 4096) return json(res, 413, { error: 'Too big' });
      if (fromTv) { for (const set of room.playerClients.values()) for (const r of set) sendRaw(r, msg); }
      else {
        for (const r of room.tvClients) sendRaw(r, msg);
        // echo: the other phones get it too, straight from here (marked as relayed, as if the TV had passed it on).
        if (body.echo) { const relayed = JSON.stringify({ type: 'live', game: room.game.id, from, tv: true, data: body.data }); for (const [pid, set] of room.playerClients) if (pid !== from) for (const r of set) sendRaw(r, relayed); }
      }
      res.writeHead(204); return res.end();
    }

    if (req.method === 'POST' && sub === 'action') {
      const body = await readBody(req);
      const before = room.game && room.game.state;
      try {
        handleAction(room, body);
      } catch (e) {
        return json(res, 400, { error: e.message });
      }
      const g = room.game && GAMES[room.game.id];
      // Small steps that happen many times a second (pen strokes): a game's delta(before, after, action) sends just the
      // new bit to the other screens, instead of the whole game to everyone.
      const delta = g && g.delta && before && room.game.state !== before ? g.delta(before, room.game.state, body.action || {}) : null;
      if (delta) {
        room.touched = Date.now();
        const msg = JSON.stringify({ type: 'live', game: room.game.id, from: body.pid, tv: true, data: delta });
        for (const r of room.tvClients) sendRaw(r, msg);
        for (const [pid, set] of room.playerClients) if (pid !== body.pid) for (const r of set) sendRaw(r, msg);
        return json(res, 200, { ok: true });
      }
      // The TV acting for one of its local seats gets that seat's private view back.
      let mine = null;
      if (g && body.tvToken === room.tvToken && body.pid && room.game.state.order?.includes(body.pid)) mine = g.privateView(room.game.state, body.pid, room);
      broadcast(room);
      return json(res, 200, { ok: true, view: mine });
    }

    return json(res, 404, { error: 'Not found' });
  } catch (e) {
    if (e.user) return json(res, 400, { error: e.message });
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

// Docker stops the container with SIGTERM. Node ignores it by default (as process 1), so every stop or
// update used to wait the full 10 seconds before Docker killed it.
process.on('SIGTERM', () => process.exit(0));

server.listen(PORT, () => {
  console.log(`Game Night ${APP_VERSION} running on port ${PORT}`);
  // Load the word list now (about 150 ms) rather than in the middle of the first word game.
  setImmediate(() => { try { require('./lib/dict').size; } catch (e) { console.error('Word list failed to load:', e.message); } });
  console.log(`Open on the TV:  ${PUBLIC_URL || `http://${lanAddress()}:${PORT}`}/tv.html`);
  console.log(`Games loaded:    ${Object.values(GAMES).map(g => g.name).join(', ')}`);
});
