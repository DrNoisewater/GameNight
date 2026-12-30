// TV screen: lobby, game setup, game boards, and local seats (keyboard/mouse + gamepads on this machine).
import { connect, post, el, toast, fitNames, sfx, unlockAudio, startAudio, audioCtx, syncClock, serverNow, liveSender, onLive, emitLive, playerMap, setupPanel } from './net.js';
import { ICONS, tileHue } from './icons.js';
import { tileArt, KIND } from './tile-art.js';
import { applyGameTheme } from './game-themes.js';
import { rulebook } from './rulebook.js';
import * as yacht from './games/yacht-tv.js';
import * as wordtiles from './games/wordtiles-tv.js';
import * as wordhunt from './games/wordhunt-tv.js';
import * as seabattle from './games/seabattle-tv.js';
import * as wildcards from './games/wildcards-tv.js';
import * as checkers from './games/checkers-tv.js';
import * as chess from './games/chess-tv.js';
import * as connectfour from './games/connectfour-tv.js';
import * as gofish from './games/gofish-tv.js';
import * as poker from './games/poker-tv.js';
import * as chinesecheckers from './games/chinesecheckers-tv.js';
import * as quizboard from './games/quizboard-tv.js';
import * as spinsolve from './games/spinsolve-tv.js';

import * as sudokurace from './games/sudokurace-tv.js';
import * as pawnrush from './games/pawnrush-tv.js';
import * as solitaire from './games/solitaire-tv.js';
import * as lifepath from './games/lifepath-tv.js';
import * as landlord from './games/landlord-tv.js';
import * as poprace from './games/poprace-tv.js';
import * as sweettrail from './games/sweettrail-tv.js';
import * as ladders from './games/ladders-tv.js';
import * as orchard from './games/orchard-tv.js';
import * as blackjack from './games/blackjack-tv.js';
import * as cheat from './games/cheat-tv.js';
import * as memory from './games/memory-tv.js';
import * as conquest from './games/conquest-tv.js';
import * as hangman from './games/hangman-tv.js';
import * as twentyq from './games/twentyq-tv.js';
import * as guessface from './games/guessface-tv.js';
import * as stackwords from './games/stackwords-tv.js';
import * as ginrummy from './games/ginrummy-tv.js';
import * as tensteps from './games/tensteps-tv.js';
import * as euchre from './games/euchre-tv.js';
import * as hearts from './games/hearts-tv.js';
import * as spades from './games/spades-tv.js';
import * as crazyeights from './games/crazyeights-tv.js';
import * as spoons from './games/spoons-tv.js';
import * as war from './games/war-tv.js';
import * as doodle from './games/doodle-tv.js';
import * as oddoneout from './games/oddoneout-tv.js';
import * as fibfinder from './games/fibfinder-tv.js';
import * as mystery from './games/mystery-tv.js';
import * as pool from './games/pool-tv.js';
import * as airhockey from './games/airhockey-tv.js';
import * as darts from './games/darts-tv.js';
import * as mancala from './games/mancala-tv.js';
import * as dominoes from './games/dominoes-tv.js';
import * as mahjong from './games/mahjong-tv.js';
import * as icebreak from './games/icebreak-tv.js';
import * as sleepydad from './games/sleepydad-tv.js';
import * as snotgame from './games/snotgame-tv.js';
import * as mousetrap from './games/mousetrap-tv.js';
import * as cuppong from './games/cuppong-tv.js';
import * as reflex from './games/reflex-tv.js';
import * as stacktower from './games/stacktower-tv.js';
import * as hippos from './games/hippos-tv.js';
import * as minigolf from './games/minigolf-tv.js';
const RENDERERS = { minigolf, yacht, wordtiles, wordhunt, seabattle, wildcards, checkers, chess, connectfour, gofish, poker, chinesecheckers, quizboard, spinsolve, sudokurace, pawnrush, solitaire, lifepath, landlord, poprace, sweettrail, ladders, orchard, blackjack, cheat, memory, conquest, hangman, twentyq, guessface, stackwords, ginrummy, tensteps, euchre, mystery, pool, airhockey, darts, mancala, dominoes, mahjong, icebreak, sleepydad, snotgame, mousetrap, cuppong, reflex, stacktower, hippos, hearts, spades, crazyeights, spoons, war, doodle, oddoneout, fibfinder };


const $ = (s) => document.querySelector(s);
const stage = $('#stage');
let catalog = { games: [], groups: [] };
let room = null, view = null, prevView = null, session = null, joinInfo = null;
let paused = false, overlay = null, setupFor = null;
let focusKey = null;

// ---- Fit the 1600x900 stage to any screen ---------------------------------
function fit() {
  const s = Math.min(innerWidth / 1600, innerHeight / 900);
  // The old LG browser forgets to paint parts of a scaled-up page once something on it has its own layer
  // (Checkers lost its last row and column at 1920x1080), so it gets zoom, which lays the page out at full size.
  if (window.GN_LEGACY) stage.style.zoom = s;
  else stage.style.transform = `scale(${s})`;
}
addEventListener('resize', fit); fit();

// ---- Local seats (keyboard / gamepads on this machine) ----------------------
function seatsKey() { return `gn.seats.${session.code}`; }
function seats() { try { return JSON.parse(localStorage.getItem(seatsKey())) || {}; } catch { return {}; } }
function saveSeats(s) { localStorage.setItem(seatsKey(), JSON.stringify(s)); }
function padOwner(index) { const s = seats(); return Object.keys(s).find(pid => s[pid].pad === index && room?.players.some(p => p.id === pid)); }

async function addLocal(input, pad) {
  const n = room.players.filter(p => p.kind === 'local' && p.input === input).length + 1;
  try {
    const name = input === 'gamepad' ? `Controller ${n}` : (n > 1 ? `Keyboard ${n}` : 'Keyboard');
    const { pid } = await post(`/api/rooms/${session.code}/join`, { kind: 'local', input, name, tvToken: session.tvToken });
    const s = seats(); s[pid] = { input, pad }; saveSeats(s);
    sfx.chime();
  } catch (e) { toast(e.message); }
}

// ---- Server connection ------------------------------------------------------
async function openSession() {
  if (SOLO) { session = { code: SOLO[1], tvToken: SOLO[2] }; joinInfo = {}; return; }
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('gn.tv')); } catch {}
  if (saved) {
    const r = await fetch(`/api/rooms/${saved.code}/join-info`);
    if (r.ok) { session = saved; joinInfo = await r.json(); return; }
  }
  session = await post('/api/rooms', {});
  localStorage.setItem('gn.tv', JSON.stringify(session));
  joinInfo = await (await fetch(`/api/rooms/${session.code}/join-info`)).json();
}

// #solo=CODE:token = the small table picture inside a phone that plays on its own (see solo.js): it shows that phone's table.
const SOLO = location.hash.match(/^#solo=(\w{4}):([\w-]+)$/);
function newTable() {
  if (SOLO) return; // the phone deals with it
  localStorage.removeItem('gn.tv'); location.reload(); }

let checkTimer = null;
function start() {
  connect(`/api/rooms/${session.code}/stream?role=tv&token=${encodeURIComponent(session.tvToken)}`, (msg) => {
    if (msg.type === 'error') return newTable(); // the saved table code now belongs to another TV
    if (msg.type === 'games') { catalog = { games: msg.games, groups: msg.groups }; return; }
    if (msg.type === 'state') {
      syncClock(msg.now);
      const wasGame = room?.game?.id;
      room = { ...msg.room, games: catalog.games, groups: catalog.groups }; view = msg.view;
      if (room.game) setupFor = null;
      if (wasGame && room.game?.id !== wasGame) RENDERERS[wasGame]?.leave?.(); // a game that draws outside #game cleans up here
      scheduleRender();
    } else if (msg.type === 'live') { if (msg.game === room?.game?.id) emitLive(msg); }
    else if (msg.type === 'toast') toast(msg.message);
  }, (ok) => {
    $('#conn').hidden = ok;
    if (ok) { clearTimeout(checkTimer); checkTimer = null; return; }
    // Each retry reports another error; don't let those keep pushing the check back.
    if (checkTimer) return;
    checkTimer = setTimeout(async () => {
      checkTimer = null;
      // If the server restarted, our room is gone: start a fresh table.
      try { const r = await fetch(`/api/rooms/${session.code}/join-info`); if (r.status === 404) newTable(); } catch {}
    }, 4000);
  });
}

let liveSend = null;
function live(data) { (liveSend ||= liveSender(`/api/rooms/${session.code}/live`, () => ({ tvToken: session.tvToken })))(data); }

function act(action, pid) {
  return post(`/api/rooms/${session.code}/action`, { tvToken: session.tvToken, pid, action }).catch(e => { toast(e.message); throw e; });
}

// ---- Rendering --------------------------------------------------------------
// Updates that arrive within one frame are drawn once, on the next frame.
// prevView is the view last put on screen, not the last one received: on a slow TV two updates can arrive before
// one is drawn, and comparing with the one nobody saw made games miss the event (no dice sound, no animation).
let renderQueued = false, shownKey = null;
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; render(); });
}
function render() {
  const inGame = !!(room.game && view);
  if (gameKey() !== shownKey) { shownKey = gameKey(); prevView = null; }
  const rulesUp = !inGame && !!room.rules;
  // Hide before re-theming: a theme change restyles everything that is showing, and the lobby is the biggest page.
  if (inGame || rulesUp) keepLobbyScroll();
  $('#lobby').hidden = inGame || rulesUp;
  $('#game').hidden = !inGame;
  // Each game dresses the whole screen in its own look (and sound); the setup card and rule book preview it.
  applyGameTheme(inGame ? room.game.id : room.rules ? room.rules.game : setupFor ? setupFor.game.id : null);
  if (!inGame) { paused = false; if (!rulesUp) renderLobby(); }
  else renderGame();
  renderOverlay();
  applyFocus();
  prevView = inGame ? view : null;
}

function deviceLabel(p) {
  if (p.kind === 'phone') return `${p.host ? '★ Game master · ' : ''}${p.connected ? 'Phone' : 'Phone · disconnected'}`;
  return p.input === 'gamepad' ? 'Controller on this screen' : 'Keyboard & mouse on this screen';
}
function deviceIcon(p) {
  const path = p.kind === 'phone'
    ? '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>'
    : p.input === 'gamepad'
      ? '<path d="M6 8h12a4 4 0 014 4v2a3 3 0 01-5.4 1.8L15 14H9l-1.6 1.8A3 3 0 012 14v-2a4 4 0 014-4z"/><path d="M7 11v2M6 12h2"/>'
      : '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>';
  return el('span', { html: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${path}</svg>`, style: { display: 'flex', color: 'var(--ink-soft)' } });
}
function playersLabel(g) { return g.minPlayers === g.maxPlayers ? `${g.minPlayers} players` : `${g.minPlayers}–${g.maxPlayers} players`; }

// The lobby is built in two parts: the game tiles once (56 illustrated pictures, slow to draw on a TV), and the
// side panel whenever the players change.
let lobbyTiles = null, lobbyTilesFor = null, lobbySideKey = '', lobbyScroll = 0;
function keepLobbyScroll() { const sc = $('#lobby .game-scroll'); if (sc && !$('#lobby').hidden) lobbyScroll = sc.scrollTop; }
function buildTiles() {
  const card = (g) => el('button', {
    class: 'game-card live', 'data-nav': `game:${g.id}`, onclick: () => chooseGame(g), style: { '--h': tileHue(room.games, g.id) },
  }, el('span', { class: 'gart', html: tileArt(g.id) || `<span class="gart-icon">${ICONS[g.id] || ICONS.yacht}</span>` }),
     el('span', { class: 'gtext' },
       el('span', { class: `gkind${(KIND[g.id] || '').length > 21 ? ' long' : ''}` }, KIND[g.id] || ''),
       el('span', { class: `gname${g.name.length > 18 ? ' xl' : g.name.length > 13 ? ' long' : ''}` }, g.name),
       el('span', { class: 'gmeta' }, g.setup?.cpu ? `${playersLabel(g)} · vs computer` : playersLabel(g))));
  const groups = (room.groups || []).map(gr => ({ ...gr, games: room.games.filter(g => g.category === gr.id) })).filter(gr => gr.games.length);
  const cards = groups.length ? groups.map(gr => el('section', { class: 'ggroup' },
    el('h2', { class: 'ghead' }, gr.name, el('span', { class: 'n' }, gr.games.length)),
    el('div', { class: 'games' }, gr.games.map(card)))) : [el('div', { class: 'games' }, room.games.map(card))];
  return el('div', { class: 'lobby-main' },
    el('div', {}, el('div', { class: 'eyebrow' }, 'Game Night'), el('h1', { class: 'lobby-title' }, 'What are we playing?')),
    el('div', { class: 'game-scroll' }, cards));
}
function renderLobby() {
  const root = $('#lobby');
  if (lobbyTilesFor !== room.games || !lobbyTiles) { lobbyTilesFor = room.games; lobbyTiles = buildTiles(); lobbySideKey = ''; }
  const sideKey = JSON.stringify([room.players, room.hostId]);
  if (sideKey !== lobbySideKey || lobbyTiles.parentNode !== root) {
    lobbySideKey = sideKey;
    const old = root.querySelector('.lobby-side'), side = lobbySide();
    if (lobbyTiles.parentNode === root && old) root.replaceChild(side, old); else root.replaceChildren(lobbyTiles, side);
  }
  const sc = root.querySelector('.game-scroll'); if (sc && lobbyScroll) { sc.scrollTop = lobbyScroll; lobbyScroll = 0; }
}
function lobbySide() {
  const players = room.players.length ? room.players.map(p => el('div', { class: `player-row${p.connected ? '' : ' offline'}` },
    el('span', { class: 'swatch', style: { background: p.color, width: '22px', height: '22px' } }),
    el('div', { style: { flex: 1, minWidth: 0 } },
      el('div', { class: 'pname', title: p.kind === 'local' ? 'Click to rename' : null, style: { cursor: p.kind === 'local' ? 'pointer' : 'default' },
        onclick: p.kind === 'local' ? () => renameLocal(p) : null }, p.name),
      el('div', { class: 'pdev' }, deviceLabel(p))),
    deviceIcon(p),
    el('button', { class: 'x', 'aria-label': `Remove ${p.name}`, 'data-nav': `rm:${p.id}`, onclick: () => removePlayer(p) }, '×')))
    : [el('div', { class: 'empty' }, 'Nobody has joined yet. Scan the code with a phone camera, or add a seat for someone playing on this screen.')];

  return el('aside', { class: 'lobby-side' + (room.players.length > 4 ? ' dense' : '') },
      el('div', { class: 'join' },
        qrImg('lobby', 'QR code to join this table'),
        el('div', {},
          el('div', { style: { fontWeight: 700, fontSize: '18px' } }, 'Join on your phone'),
          el('div', { style: { fontSize: '14px', color: 'var(--ink-soft)', margin: '4px 0 10px', wordBreak: 'break-all' } }, `${joinInfo.host}/play`),
          el('div', { style: { fontSize: '13px', color: 'var(--ink-soft)', fontWeight: 600, letterSpacing: '2px' } }, 'TABLE CODE'),
          el('div', { class: 'code' }, room.code))),
      el('div', { class: 'side-h' }, 'Players', el('span', { class: 'n' }, room.players.length)),
      el('div', { class: 'players' }, players),
      el('div', { class: 'side-actions' },
        el('button', { class: 'btn ghost', 'data-nav': 'add-kb', onclick: () => addLocal('keyboard') }, '+ Add keyboard & mouse player'),
        el('div', { class: 'hint' }, 'Controller players: press A on your controller to take a seat.')),
      el('div', { class: 'lobby-ver' }, `Version ${joinInfo.version || 'dev'}`));
}

function renameLocal(p) {
  const name = prompt('Player name', p.name);
  if (name) act({ type: 'rename', name }, p.id).catch(() => {});
}
function removePlayer(p) {
  act({ type: 'remove', target: p.id }).then(() => { const s = seats(); delete s[p.id]; saveSeats(s); }).catch(() => {});
}
function chooseGame(g) {
  unlockAudio();
  if (!room.players.length) return toast('Join the table first — scan the code or add a seat.');
  // Always open the setup card (even with nothing to choose), so the rule book is one press away before starting.
  setupFor = { game: g, panel: setupPanel(g, room.players, { navPrefix: 'su' }) };
  focusKey = 'su:start';
  render();
}
function startGame(id, choice = {}) {
  unlockAudio();
  act({ type: 'start', game: id, ...choice }).then(() => { setupFor = null; }).catch(() => {});
}

// The QR images are built once: re-creating them on every update made the TV decode them again.
const qrNodes = {};
function qrImg(slot, alt, style) {
  return qrNodes[slot] ||= el('img', { src: 'data:image/svg+xml;utf8,' + encodeURIComponent(joinInfo.qr), alt, style });
}

// New for every started game (including "Play again"): renderers reset their own per-game state on it.
function gameKey() { return room?.game ? `${room.game.id}:${room.game.key}` : null; }

function gameCtx() {
  const s = seats();
  return {
    gameKey: gameKey(),
    players: playerMap(room, view),
    help: room.games.find(g => g.id === view.game)?.help || null,
    seats: s,
    isLocal: (pid) => !!s[pid],
    act: (action) => act(action, view.current).catch(() => {}),
    live, onLive,
    actAs: (pid, action) => act(action, pid),
    restart: () => act({ type: 'start', game: view.game, seats: room.game.seats, options: room.game.options }).catch(() => {}),
    toLobby: () => act({ type: 'lobby' }).catch(() => {}),
    prev: prevView,
    now: serverNow,
    blocked: () => !!overlay,
    sfx, toast,
  };
}

function renderGame() {
  const r = RENDERERS[view.game];
  if (!r) { $('#game').replaceChildren(el('div', {}, 'Unknown game')); return; }
  r.render($('#game'), view, gameCtx());
  fitNames($('#game'), 14);
}

let overlayKey = '';
function renderOverlay() {
  const host = $('#overlay-host');
  // Same card as last time (the game master's phone reconnected, someone joined...): leave it alone.
  const kind = !room.game && room.rules ? `rules:${room.rules.game}` : null;
  if (kind && kind === overlayKey && overlay) return;
  overlayKey = kind || '';
  overlay = null;
  if (!room.game && room.rules) {
    const g = room.games.find(x => x.id === room.rules.game);
    const choice = setupFor && setupFor.game.id === g?.id ? setupFor.panel.getChoice() : {};
    if (g) overlay = el('div', { class: 'overlay rb-overlay' }, rulebook(g),
      el('div', { class: 'rb-btns' },
        el('button', { class: 'btn', 'data-nav': 'rb:start', onclick: () => startGame(g.id, choice) }, `Start ${g.name}`),
        el('button', { class: 'btn ghost', 'data-nav': 'rb:close', onclick: () => act({ type: 'rules', game: null }).catch(() => {}) }, 'Close the rules')));
  }
  if (!overlay && !room.game && setupFor) {
    const g = setupFor.game;
    overlay = el('div', { class: 'overlay' }, el('div', { class: 'card setup-card' },
      el('div', { class: 'eyebrow', style: { color: 'var(--gold-deep)' } }, 'New game'),
      el('h2', {}, g.name),
      setupFor.panel.node,
      el('div', { class: 'row-btns' },
        el('button', { class: 'btn', 'data-nav': 'su:start', onclick: () => startGame(g.id, setupFor.panel.getChoice()) }, `Start ${g.name}`),
        el('button', { class: 'btn ghost', 'data-nav': 'su:rules', onclick: () => act({ type: 'rules', game: g.id }).catch(() => {}) }, 'Show the rules'),
        el('button', { class: 'btn ghost', 'data-nav': 'su:cancel', onclick: () => { setupFor = null; render(); } }, 'Cancel'))));
  } else if (!overlay && room.game && view?.finished && view.results && !RENDERERS[view.game]?.ownResults && resultsReady()) {
    const P = playerMap(room, view);
    const ranks = view.results.map(r => ({ ...r, name: P.get(r.id)?.name || '?', color: P.get(r.id)?.color }));
    const winners = ranks.filter(x => x.win);
    const title = view.resultTitle || (winners.length > 1 ? 'It’s a tie!' : winners.length ? `${winners[0].name} wins!` : 'Game over');
    overlay = el('div', { class: 'overlay' }, el('div', { class: 'card' },
      el('div', { class: 'eyebrow', style: { color: 'var(--gold-deep)' } }, 'Game over'),
      el('h2', {}, title),
      view.resultNote ? el('div', { style: { fontSize: '18px', color: 'var(--ink-soft)' } }, view.resultNote) : null,
      el('div', { class: 'rank' }, ranks.map((x, i) => el('div', { class: `rank-row${x.win ? ' win' : ''}` },
        el('span', { class: 'rpos' }, i + 1), el('span', { class: 'swatch', style: { background: x.color } }),
        el('span', { class: 'rname' }, x.name), el('span', { class: 'rscore' }, x.label ?? x.score)))),
      el('div', { class: 'row-btns' },
        el('button', { class: 'btn', 'data-nav': 'again', onclick: () => act({ type: 'start', game: view.game, seats: room.game.seats, options: room.game.options }).catch(() => {}) }, 'Play again'),
        el('button', { class: 'btn ghost', 'data-nav': 'tolobby', onclick: () => act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'))));
    if (chimedFor !== resultsKey) { chimedFor = resultsKey; sfx.chime(); }
    if (RENDERERS[view.game]?.resultsBehind) overlay.classList.add('peek');
  } else if (room.game && paused) {
    overlay = el('div', { class: 'overlay' }, el('div', { class: 'card' },
      el('h2', {}, 'Paused'),
      joinInfo ? el('div', { style: { display: 'flex', alignItems: 'center', gap: '20px', margin: '6px 0 18px', textAlign: 'left' } },
        qrImg('pause', 'QR code to rejoin', { width: '170px', height: '170px', background: '#fff', borderRadius: '12px', padding: '6px' }),
        el('div', { style: { fontSize: '17px', lineHeight: 1.45, color: 'var(--ink-soft)' } },
          el('b', { style: { color: 'var(--ink)' } }, 'Lost your phone screen?'), el('br'),
          'Scan this, or open ', el('b', {}, `${joinInfo.host}/play`), el('br'),
          'and join with the same name to get your seat back.', el('br'),
          'Table code ', el('b', { style: { fontSize: '22px', letterSpacing: '2px', color: 'var(--ink)' } }, room.code))) : null,
      el('div', { class: 'row-btns' },
        el('button', { class: 'btn', 'data-nav': 'resume', onclick: () => { paused = false; render(); } }, 'Keep playing'),
        el('button', { class: 'btn ghost', 'data-nav': 'end', onclick: () => { paused = false; act({ type: 'lobby' }).catch(() => {}); } }, 'End game'))));
  }
  host.replaceChildren(...(overlay ? [overlay] : []));
}

// ---- Focus navigation (keyboard + gamepad) ---------------------------------
// Games can let their final animation play before the game-over card: export resultsDelay (ms, or fn(view) -> ms).
let resultsKey = null, resultsAt = 0, resultsTimer = null, chimedFor = null;
function resultsReady() {
  const r = RENDERERS[view.game], d = typeof r?.resultsDelay === 'function' ? r.resultsDelay(view) : (r?.resultsDelay || 0);
  const key = `${view.game}:${room.game?.seats?.join(',')}:${JSON.stringify(view.results)}`;
  if (key !== resultsKey) { resultsKey = key; resultsAt = Date.now() + d; clearTimeout(resultsTimer); if (d > 0) resultsTimer = setTimeout(() => render(), d + 20); }
  return Date.now() >= resultsAt;
}

function scopeEl() { return overlay || (room?.game && view ? $('#game') : $('#lobby')); }
function navItems() { return [...scopeEl().querySelectorAll('[data-nav]')].filter(e => !e.disabled && e.offsetParent !== null); }
function current() { return navItems().find(e => e.dataset.nav === focusKey); }
function applyFocus() {
  document.querySelectorAll('.nav-focus').forEach(e => e.classList.remove('nav-focus'));
  if (!focusKey) return;
  let c = current();
  if (!c) { c = navItems()[0]; focusKey = c?.dataset.nav || null; }
  c?.classList.add('nav-focus');
  // Keep the focused item on screen when the lobby list is longer than the TV.
  if (c && c.closest('.game-scroll')) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function move(dir) {
  const items = navItems();
  if (!items.length) return;
  const cur = current();
  if (!cur) { focusKey = items[0].dataset.nav; return applyFocus(); }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bestScore = Infinity;
  for (const e of items) {
    if (e === cur) continue;
    const b = e.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2;
    const dx = bx - ax, dy = by - ay;
    const primary = { left: -dx, right: dx, up: -dy, down: dy }[dir];
    if (primary <= 4) continue;
    const secondary = (dir === 'left' || dir === 'right') ? Math.abs(dy) : Math.abs(dx);
    const score = primary + secondary * 2.2;
    if (score < bestScore) { bestScore = score; best = e; }
  }
  if (best) { focusKey = best.dataset.nav; sfx.tick(); applyFocus(); }
}
function activate() { const c = current(); if (c) c.click(); else if (!focusKey) move('down'); }

// Who may steer right now?  source: 'kb' or a gamepad index.
function canSteer(source) {
  if (overlay || !room?.game || !view) return true;
  const s = seats();
  const r = RENDERERS[view.game];
  if (r?.canSteer) return r.canSteer(view, s, source);
  const mine = s[view.current];
  if (!mine) return false;
  return source === 'kb' ? mine.input === 'keyboard' : mine.pad === source;
}
function intent(source, k) {
  unlockAudio();
  if (k === 'pause') {
    if (setupFor && !room.game) { setupFor = null; return render(); }
    if (room?.game && !view?.finished) { paused = !paused; render(); }
    return;
  }
  // Games can claim a button press first (e.g. buzzing in from any controller).
  if (room?.game && view && !overlay && RENDERERS[view.game]?.onIntent?.(source, k, view, gameCtx())) return;
  if (!canSteer(source)) return;
  if (['up', 'down', 'left', 'right'].includes(k)) return move(k);
  if (k === 'ok') return activate();
  if (k === 'back') { if (paused) { paused = false; render(); } else if (setupFor) { setupFor = null; render(); } return; }
  if (room?.game && view && !overlay) RENDERERS[view.game]?.hotkey?.(k, view, gameCtx(), source);
}

addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (room?.game && view && !overlay && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const r = RENDERERS[view.game];
    if (r?.onKey && r.onKey(e, view, gameCtx())) { e.preventDefault(); return; }
  }
  const map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', ' ': 'ok', Escape: 'pause', Backspace: 'back', r: 'roll', R: 'roll', '1': 'k1', '2': 'k2', '3': 'k3', '4': 'k4', '5': 'k5' };
  // LG webOS remote: Back is keyCode 461. In a game it pauses; elsewhere it closes what's open.
  const k = e.keyCode === 461 ? (room?.game && !overlay ? 'pause' : 'back') : map[e.key];
  if (!k) return;
  e.preventDefault();
  if (k === 'ok' && !focusKey && !overlay && room?.game && view?.game === 'yacht' && view?.current && seats()[view.current]?.input === 'keyboard') return intent('kb', 'roll');
  intent('kb', k);
});
addEventListener('mousemove', () => { if (focusKey) { focusKey = null; applyFocus(); } }, { passive: true });

const padPrev = {};
function pollPads() {
  for (const gp of (navigator.getGamepads && !SOLO ? navigator.getGamepads() : [])) {
    if (!gp) continue;
    const b = (i) => !!gp.buttons[i]?.pressed;
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    const now = { ok: b(0), back: b(1), roll: b(2), y: b(3), pause: b(9), up: b(12) || ay < -0.6, down: b(13) || ay > 0.6, left: b(14) || ax < -0.6, right: b(15) || ax > 0.6 };
    const prev = padPrev[gp.index] || {};
    // Games that need held buttons and sticks (golf) read the pad directly; Pause still works.
    const golf = room?.game && view ? RENDERERS[view.game] : null, taken = golf?.onPad ? golf.onPad(gp, view, gameCtx()) : false;
    for (const k of Object.keys(now)) {
      if (!now[k] || prev[k] || (taken && k !== 'pause')) continue;
      if (k === 'ok' && room && !room.game && !setupFor && !padOwner(gp.index)) { addLocal('gamepad', gp.index); continue; }
      if (k === 'ok' && room?.game && view && !overlay && RENDERERS[view.game]?.onIntent?.(gp.index, k, view, gameCtx())) continue;
      if (!focusKey && ['up', 'down', 'left', 'right', 'ok'].includes(k) && canSteer(gp.index)) { focusKey = navItems()[0]?.dataset.nav || null; applyFocus(); continue; }
      intent(gp.index, k);
    }
    padPrev[gp.index] = now;
  }
  requestAnimationFrame(pollPads);
}
if (!SOLO) addEventListener('gamepadconnected', () => toast('Controller connected — press A to join'));

window.gnUnlock = unlockAudio; // a phone playing on its own starts this page's sound with a tap
// Let game renderers move focus (e.g. after a selection) and re-render.
window.gnTv = { focus(key) { focusKey = key; applyFocus(); }, rerender: () => { prevView = view; render(); }, get focusKey() { return focusKey; }, get gameKey() { return gameKey(); } };

// ---- Keep the TV awake ----------------------------------------------------------
// Smart TVs start their screensaver after a few minutes without remote presses, even mid-game.
function keepTvAwake() {
  // 1) Screen Wake Lock, where the browser has it (newer TVs and browsers).
  const lock = () => { try { navigator.wakeLock?.request('screen').catch(() => {}); } catch {} };
  lock();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') lock(); });
  // 2) LG webOS (inside the Game Night TV app): answer the TV's "may I start the screensaver?" requests with no.
  try {
    if (window.PalmServiceBridge) {
      const sub = new window.PalmServiceBridge();
      sub.onservicecallback = (msg) => {
        try {
          const m = JSON.parse(msg);
          if (m.timestamp) new window.PalmServiceBridge().call('luna://com.webos.service.tvpower/power/responseScreenSaverRequest', JSON.stringify({ clientName: 'gamenight', ack: false, timestamp: m.timestamp }));
        } catch {}
      };
      sub.call('luna://com.webos.service.tvpower/power/registerScreenSaverRequest', JSON.stringify({ subscribe: true, clientName: 'gamenight' }));
      window.gnSaverSub = sub; // keep the subscription alive
    }
  } catch {}
  // 3) Everywhere: a tiny silent looping video. TVs don't start the screensaver while media is playing.
  const v = document.createElement('video');
  v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
  v.src = '/media/keepawake.mp4';
  Object.assign(v.style, { position: 'fixed', right: '0', bottom: '0', width: '2px', height: '2px', opacity: '0.01', pointerEvents: 'none' });
  document.body.append(v);
  const play = () => v.play().catch(() => {});
  play();
  document.addEventListener('pointerdown', play, { once: true });
  document.addEventListener('keydown', play, { once: true });
  setInterval(() => { if (v.paused) play(); }, 30000);
}

// ---- Sound ----------------------------------------------------------------------
// Browsers keep a page silent until someone presses something on that very screen. When games are run from phones,
// nobody ever touches the TV, so it stayed mute without a word. Say so, and any press turns the sound on.
function watchSound() {
  const chip = $('#sound-off'), ctx = startAudio();
  if (!ctx) return;
  const show = () => { const c = audioCtx(); chip.hidden = !!SOLO || !c || c.state === 'running'; };
  ctx.onstatechange = show;
  chip.addEventListener('click', () => { unlockAudio(); setTimeout(show, 150); });
  setTimeout(show, 1500); setInterval(show, 3000);
}
// Fetch every game's lettering while the lobby is idle, so titles and rule books don't redraw when a font arrives.
function warmFonts() { try { document.fonts.forEach(f => { if (f.status === 'unloaded' && /^(\d+|normal|bold)$/.test(f.weight)) f.load().catch(() => {}); }); } catch {} }

// ---- Boot -------------------------------------------------------------------
keepTvAwake();
document.addEventListener('pointerdown', unlockAudio, { once: true });
openSession().then(() => { start(); pollPads(); watchSound(); setTimeout(warmFonts, 2500); }).catch(e => {
  document.body.append(el('div', { style: { position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', fontSize: '24px' } }, 'Could not reach the Game Night server. ' + e.message));
});
