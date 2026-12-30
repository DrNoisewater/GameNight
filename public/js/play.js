// Player controller: phones (touch) and PCs (keyboard + mouse) in a browser.
import { fitNames, connect, post, el, morph, toast, unlockAudio, syncClock, serverNow, liveSender, onLive, emitLive, playerMap, setupPanel } from './net.js';
import { ICONS, tileHue } from './icons.js';
import { tileArt } from './tile-art.js';
import { applyGameTheme } from './game-themes.js';
import { rulebook } from './rulebook.js';
import { savedSolo, forgetSolo, openSolo, tablePicture, pictureHeight, unlockPicture, noTvTalk } from './solo.js';
import * as yacht from './games/yacht-play.js';
import * as wordtiles from './games/wordtiles-play.js';
import * as wordhunt from './games/wordhunt-play.js';
import * as seabattle from './games/seabattle-play.js';
import * as wildcards from './games/wildcards-play.js';
import * as checkers from './games/checkers-play.js';
import * as chess from './games/chess-play.js';
import * as connectfour from './games/connectfour-play.js';
import * as gofish from './games/gofish-play.js';
import * as poker from './games/poker-play.js';
import * as chinesecheckers from './games/chinesecheckers-play.js';
import * as quizboard from './games/quizboard-play.js';
import * as spinsolve from './games/spinsolve-play.js';

import * as sudokurace from './games/sudokurace-play.js';
import * as pawnrush from './games/pawnrush-play.js';
import * as solitaire from './games/solitaire-play.js';
import * as lifepath from './games/lifepath-play.js';
import * as landlord from './games/landlord-play.js';
import * as poprace from './games/poprace-play.js';
import * as sweettrail from './games/sweettrail-play.js';
import * as ladders from './games/ladders-play.js';
import * as orchard from './games/orchard-play.js';
import * as blackjack from './games/blackjack-play.js';
import * as cheat from './games/cheat-play.js';
import * as memory from './games/memory-play.js';
import * as conquest from './games/conquest-play.js';
import * as hangman from './games/hangman-play.js';
import * as twentyq from './games/twentyq-play.js';
import * as guessface from './games/guessface-play.js';
import * as stackwords from './games/stackwords-play.js';
import * as ginrummy from './games/ginrummy-play.js';
import * as tensteps from './games/tensteps-play.js';
import * as euchre from './games/euchre-play.js';
import * as hearts from './games/hearts-play.js';
import * as spades from './games/spades-play.js';
import * as crazyeights from './games/crazyeights-play.js';
import * as spoons from './games/spoons-play.js';
import * as war from './games/war-play.js';
import * as doodle from './games/doodle-play.js';
import * as oddoneout from './games/oddoneout-play.js';
import * as fibfinder from './games/fibfinder-play.js';
import * as mystery from './games/mystery-play.js';
import * as pool from './games/pool-play.js';
import * as airhockey from './games/airhockey-play.js';
import * as darts from './games/darts-play.js';
import * as mancala from './games/mancala-play.js';
import * as dominoes from './games/dominoes-play.js';
import * as mahjong from './games/mahjong-play.js';
import * as icebreak from './games/icebreak-play.js';
import * as sleepydad from './games/sleepydad-play.js';
import * as snotgame from './games/snotgame-play.js';
import * as mousetrap from './games/mousetrap-play.js';
import * as cuppong from './games/cuppong-play.js';
import * as reflex from './games/reflex-play.js';
import * as stacktower from './games/stacktower-play.js';
import * as hippos from './games/hippos-play.js';
import * as minigolf from './games/minigolf-play.js';
const RENDERERS = { minigolf, yacht, wordtiles, wordhunt, seabattle, wildcards, checkers, chess, connectfour, gofish, poker, chinesecheckers, quizboard, spinsolve, sudokurace, pawnrush, solitaire, lifepath, landlord, poprace, sweettrail, ladders, orchard, blackjack, cheat, memory, conquest, hangman, twentyq, guessface, stackwords, ginrummy, tensteps, euchre, mystery, pool, airhockey, darts, mancala, dominoes, mahjong, icebreak, sleepydad, snotgame, mousetrap, cuppong, reflex, stacktower, hippos, hearts, spades, crazyeights, spoons, war, doodle, oddoneout, fibfinder };
const COLORS = ['#d9573b', '#3b7dd9', '#e6b85c', '#5bb07a', '#9b6bd1', '#e07aa8', '#47b5c4', '#c98a4b'];
const app = document.getElementById('app');
const params = new URLSearchParams(location.search);

let code = (params.get('room') || localStorage.getItem('gn.lastRoom') || '').toUpperCase();
let catalog = { games: [], groups: [] };
let solo = null, stopReword = null; // playing on your own: { code, tvToken, pid } of this device's private table
let pid = null, room = null, view = null, prevView = null, stream = null, sheet = null;

const pidKey = () => `gn.pid.${code}`;

function act(action) {
  return post(`/api/rooms/${code}/action`, { pid, action }).catch(e => { toast(e.message); throw e; });
}

// ---- Screens --------------------------------------------------------------
function joinScreen(error) {
  document.body.classList.remove('my-turn', 'in-game');
  const nameIn = el('input', { type: 'text', id: 'name', maxlength: '16', autocomplete: 'nickname', placeholder: 'Your name', value: localStorage.getItem('gn.name') || '' });
  const gmIn = el('input', { type: 'checkbox', id: 'gm', style: { width: '22px', height: '22px', margin: 0, accentColor: 'var(--gold)' } });
  const codeIn = el('input', { type: 'text', id: 'code', class: 'code-in', maxlength: '4', autocapitalize: 'characters', placeholder: 'CODE', value: code });
  const go = async (e) => {
    e?.preventDefault();
    unlockAudio();
    code = codeIn.value.trim().toUpperCase();
    const name = nameIn.value.trim();
    if (!name) return nameIn.focus();
    if (code.length !== 4) return codeIn.focus();
    localStorage.setItem('gn.name', name);
    try {
      const r = await post(`/api/rooms/${code}/join`, { name, kind: 'phone', host: gmIn.checked });
      if (r.back) toast(r.host ? 'Welcome back, game master!' : 'Welcome back — you have your seat again.', 3500);
      else if (gmIn.checked && !r.host && r.hostName) toast(`${r.hostName} is already the game master.`, 4000);
      pid = r.pid; localStorage.setItem(pidKey(), pid); localStorage.setItem('gn.lastRoom', code);
      history.replaceState(null, '', `?room=${code}`);
      begin();
    } catch (err) { joinScreen(err.message); }
  };
  app.replaceChildren(
    el('div', {}, el('div', { class: 'eyebrow' }, 'Game Night'), el('h1', { style: { marginTop: '6px' } }, 'Join the table'),
      el('div', { class: 'sub' }, 'Your phone becomes your controller. Keep it handy — your turn shows up here.')),
    ...(error ? [el('div', { class: 'err' }, error)] : []),
    el('form', { onsubmit: go, style: { display: 'flex', flexDirection: 'column', gap: '14px' } },
      el('div', {}, el('label', { for: 'name' }, 'Name'), nameIn),
      el('div', {}, el('label', { for: 'code' }, 'Table code (on the TV)'), codeIn),
      el('label', { for: 'gm', style: { display: 'flex', alignItems: 'center', gap: '12px', fontSize: '16px', textTransform: 'none', letterSpacing: 0, cursor: 'pointer' } },
        gmIn, el('span', {}, el('b', {}, "I'm the game master"), el('br'), el('span', { class: 'muted', style: { fontSize: '13px' } }, 'Picks the games. Everyone else just plays.'))),
      el('button', { class: 'btn wide', type: 'submit' }, 'Join')),
    el('div', { class: 'or' }, 'or'),
    el('button', { class: 'btn ghost wide solo-btn', type: 'button', onclick: () => { unlockAudio(); goSolo(nameIn.value.trim()); } },
      el('b', {}, savedSolo() ? 'Carry on playing on your own' : 'Play on your own'), el('span', {}, 'No TV needed. The computer plays the others.')));
  (nameIn.value ? codeIn.value ? null : codeIn : nameIn)?.focus();
}

// A private table on this device: every game that works with one player, with no TV.
async function goSolo(name) {
  if (name) localStorage.setItem('gn.name', name);
  try {
    solo = await openSolo(name || localStorage.getItem('gn.name'));
    code = solo.code; pid = solo.pid;
    history.replaceState(null, '', '?solo');
    stopReword ||= noTvTalk(app);
    begin();
  } catch (err) { solo = null; joinScreen(err.message); }
}
function soloLobby() {
  const groups = gameGroups().map(gr => ({ ...gr, games: gr.games.filter(g => g.minPlayers <= 1) })).filter(gr => gr.games.length);
  if (!groups.some(gr => gr.id === pickedGroup)) pickedGroup = groups[0].id;
  morph(app,
    el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Game Night'), el('span', { class: 'muted', style: { fontSize: '14px' } }, 'On your own')),
    el('div', {}, el('h1', { class: 'hi' }, 'What are you playing?'), el('div', { class: 'sub' }, 'Everything happens on this screen. The computer plays the others.')),
    groupTabs(groups), gameTiles(groups.find(gr => gr.id === pickedGroup) || groups[0], true),
    el('button', { class: 'link', onclick: endSolo }, 'Back · join a table instead'),
    ...(sheet ? [sheetNode()] : []));
}
function endSolo() {
  stream?.close(); clearTimeout(checkTimer); checkTimer = null; tablePicture(null); stopReword?.(); stopReword = null;
  act({ type: 'remove' }).catch(() => {}); forgetSolo();
  solo = null; pid = null; room = null; view = null; sheet = null; tilesFor = null; code = (localStorage.getItem('gn.lastRoom') || '').toUpperCase();
  history.replaceState(null, '', location.pathname); joinScreen();
}

function groupTabs(groups) {
  return groups.length > 1 ? el('div', { class: 'gtabs', role: 'tablist' }, groups.map(gr => el('button', { class: gr.id === pickedGroup ? 'on' : '', role: 'tab', 'aria-selected': gr.id === pickedGroup ? 'true' : 'false',
    onclick: () => { pickedGroup = gr.id; try { localStorage.setItem('gn.group', gr.id); } catch {} render(); } }, gr.short || gr.name))) : null;
}
function lobbyScreen() {
  if (solo) return soloLobby();
  const me = room.players.find(p => p.id === pid);
  const taken = new Set(room.players.filter(p => p.id !== pid).map(p => p.color));
  const hostP = room.players.find(p => p.id === room.hostId);
  const amHost = !!hostP && hostP.id === pid;
  const canPick = !hostP || amHost;
  const intro = amHost ? "You're the game master. Pick a game here or on the TV."
    : hostP ? `${hostP.name} is the game master and picks the game. Sit tight!`
    : 'Pick a game here or on the TV. Everyone plays from their own screen.';
  const chip = (p) => {
    const mine = p.id === pid, inner = [el('span', { class: 'swatch', style: { background: p.color } }), el('span', { class: 'nm' }, p.name), p.host ? el('b', {}, '★') : null, mine ? el('i', {}, 'you') : p.kind === 'local' ? el('i', {}, 'on TV') : null];
    return amHost && !mine ? el('button', { class: 'pchip', 'aria-label': `${p.name}: options`, onclick: () => playerSheet(p) }, inner, el('i', {}, '⋯')) : el('span', { class: `pchip${mine ? ' me' : ''}` }, inner);
  };
  const groups = gameGroups();
  if (!groups.some(gr => gr.id === pickedGroup)) pickedGroup = groups[0].id;
  morph(app,
    el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, `Table ${room.code}`), el('span', { class: 'muted', style: { fontSize: '14px' } }, `${room.players.length} at the table`)),
    el('div', {}, el('h1', { class: 'hi' }, `You're in, ${me?.name || ''}`), el('div', { class: 'sub' }, intro)),
    el('div', { class: 'panel who' },
      el('div', { class: 'colors' }, COLORS.map(c => el('button', {
        class: `color${me?.color === c ? ' on' : ''}`, style: { background: c }, disabled: taken.has(c), 'aria-label': `Colour ${c}`,
        onclick: () => act({ type: 'color', color: c }).catch(() => {}) }))),
      el('div', { class: 'pchips' }, room.players.map(chip),
        !hostP && me?.kind === 'phone' ? el('button', { class: 'pchip gm', onclick: () => act({ type: 'host' }).catch(() => {}) }, '★ Be the game master') : null)),
    groupTabs(groups),
    gameTiles(groups.find(gr => gr.id === pickedGroup) || groups[0], canPick),
    el('button', { class: 'link', onclick: leave }, 'Leave table'),
    ...(sheet ? [sheetNode()] : []));
}
let pickedGroup = null;
try { pickedGroup = localStorage.getItem('gn.group'); } catch {}
// The drawings are heavy, so each group's tiles are made once and kept.
let tileCache = new Map(), tilesFor = null;
function gameTiles(gr, canPick) {
  if (tilesFor !== room.games) { tilesFor = room.games; tileCache = new Map(); }
  const key = `${gr.id}:${canPick}`;
  if (!tileCache.has(key)) tileCache.set(key, el('div', { class: 'glist', 'data-k': key },
    gr.games.map(g => el('button', { class: 'gbtn', disabled: !canPick, style: { '--h': tileHue(room.games, g.id), opacity: canPick ? null : '.55' }, onclick: () => openSheet(room.games.find(x => x.id === g.id) || g) },
      el('span', { class: 'gart', html: tileArt(g.id) || `<span class="gart-icon">${ICONS[g.id] || ICONS.yacht}</span>` }),
      el('span', { class: 'gtext' }, el('span', { class: 'gname' }, g.name),
        solo ? null : el('span', { class: 'gmeta' }, g.minPlayers === g.maxPlayers ? `${g.minPlayers} players` : `${g.minPlayers}–${g.maxPlayers} players`))))));
  return tileCache.get(key);
}
// The game master taps a player: hand over the job, or remove them.
function playerSheet(p) {
  closeHelp();
  const go = (action) => { closeHelp(); act(action).catch(() => {}); };
  helpEl = el('div', { class: 'sheet-bg', onclick: (e) => { if (e.target.classList.contains('sheet-bg')) closeHelp(); } },
    el('div', { class: 'sheet', role: 'dialog', 'aria-label': p.name }, el('h2', {}, p.name),
      p.kind === 'phone' ? el('button', { class: 'btn wide', onclick: () => go({ type: 'host', target: p.id }) }, 'Make game master') : null,
      el('button', { class: 'btn ghost wide sheet-ghost', onclick: () => go({ type: 'remove', target: p.id }) }, 'Remove from the table'),
      el('button', { class: 'link', style: { color: 'var(--ink-soft)' }, onclick: closeHelp }, 'Cancel')));
  document.body.append(helpEl);
}

function gameGroups() {
  const groups = (room.groups || []).map(gr => ({ ...gr, games: room.games.filter(g => g.category === gr.id) })).filter(gr => gr.games.length);
  return groups.length ? groups : [{ id: 'all', name: '', games: room.games }];
}

function openSheet(g) {
  const kinds = g.setup?.seatKinds || ['phone', 'keyboard', 'gamepad'];
  const allOk = room.players.every(p => kinds.includes(p.kind === 'phone' ? 'phone' : p.input));
  // The sheet always opens (even with nothing to choose) so the game master can put the rule book on the TV first.
  sheet = { game: g, panel: setupPanel(g, room.players, { compact: true, solo: !!solo }), quick: !(g.setup?.options?.length) && allOk && room.players.length <= g.maxPlayers };
  render();
}
function sheetNode() {
  const g = sheet.game, onTv = room.rules?.game === g.id;
  return el('div', { class: 'sheet-bg', onclick: (e) => { if (e.target.classList.contains('sheet-bg')) { sheet = null; if (onTv) act({ type: 'rules', game: null }).catch(() => {}); render(); } } },
    el('div', { class: 'sheet' },
      el('h2', { style: { fontFamily: 'var(--serif)' } }, g.name),
      el('div', { class: 'sub', style: { color: 'var(--ink-soft)', marginTop: 0 } }, g.blurb || ''),
      sheet.quick ? null : sheet.panel.node,
      el('button', { class: 'btn wide', onclick: () => act({ type: 'start', game: g.id, ...(sheet.quick ? {} : sheet.panel.getChoice()) }).then(() => { sheet = null; }).catch(() => {}) }, `Start ${g.name}`),
      solo ? null : onTv
        ? el('button', { class: 'btn ghost wide sheet-ghost', onclick: () => act({ type: 'rules', game: null }).catch(() => {}) }, 'Take the rules off the TV')
        : el('button', { class: 'btn ghost wide sheet-ghost', onclick: () => act({ type: 'rules', game: g.id }).catch(() => {}) }, '📖 Show the rules on the TV'),
      el('details', { class: 'sheet-rules' }, el('summary', {}, 'Read the rules here'), rulebook(g, { compact: true })),
      el('button', { class: 'link', style: { color: 'var(--ink-soft)' }, onclick: () => { sheet = null; if (onTv) act({ type: 'rules', game: null }).catch(() => {}); render(); } }, 'Cancel')));
}

async function leave() {
  if (!confirm(room?.hostId === pid ? 'Leave the table? You are the game master, so someone else will need to take over.' : 'Leave the table?')) return;
  try { await act({ type: 'remove' }); } catch {}
  localStorage.removeItem(pidKey()); pid = null; stream?.close(); joinScreen();
}

// What can really be seen (on iPhones 100vh reaches behind the browser's bars, so pages always scrolled a little).
function sizeVh() { document.documentElement.style.setProperty('--vh', `${window.innerHeight - pictureHeight()}px`); }
sizeVh(); window.addEventListener('resize', sizeVh);

let turnTimer = null, pendingBuzz = false;
function buzz() { try { navigator.vibrate?.([60, 40, 60]); } catch {} }

function render() {
  if (!room) return;
  tablePicture(solo, room.game && view ? view.game : null);
  applyGameTheme(room.game && view ? room.game.id : sheet ? sheet.game.id : room.rules ? room.rules.game : null);
  if (room.game && view) {
    const r = RENDERERS[view.game];
    r.render(app, view, { room, pid, act, live, onLive, prev: prevView, toast, now: serverNow, players: playerMap(room, view), gameKey: gameKey(), shell: () => { addHelpButton(); fitNames(app); }, rerender: () => { prevView = view; render(); } });
    addHelpButton(); fitNames(app);
    document.body.classList.toggle('one-screen', !!app.querySelector('.onescreen'));
    // Only the game master (or anyone, if there isn't one) gets "Play again" / "Back to games".
    if (room.hostId && room.hostId !== pid) {
      const hs = app.querySelectorAll('[data-host]');
      if (hs.length) { hs[0].replaceWith(el('div', { class: 'sub', style: { textAlign: 'center' } }, 'Waiting for the game master to pick what’s next…')); hs.forEach(n => n.remove()); }
    }
    // Paced games send view.hold (ms the TV still needs to finish showing the last move): announce the turn after it.
    const mine = view.current === pid && !view.finished && !view.watching; // `watching`: still your turn, but nothing to do (your ball is rolling)
    clearTimeout(turnTimer);
    if (mine && view.hold > 0) { document.body.classList.remove('my-turn'); turnTimer = setTimeout(() => { if (view.current === pid && !view.finished) { document.body.classList.add('my-turn'); buzz(); } }, view.hold); }
    else { if (mine && !document.body.classList.contains('my-turn') && pendingBuzz) buzz(); document.body.classList.toggle('my-turn', mine); }
    pendingBuzz = false;
    document.body.classList.add('in-game');
  } else { if (document.body.classList.contains('in-game')) closeHelp(); document.body.classList.remove('my-turn', 'in-game', 'one-screen'); lobbyScreen(); }
}

// ---- In-game "How to play" (a "?" button in the header bar opens a bottom sheet) ----
// Fast lane for real-time games: positions go straight to the TV, never through the game state.
let liveSend = null, liveCode = null;
function live(data, opts) { if (liveCode !== code) { liveCode = code; liveSend = liveSender(`/api/rooms/${code}/live`, () => ({ pid })); } liveSend(data, opts); }

let helpEl = null;
function closeHelp() { helpEl?.remove(); helpEl = null; }
function addHelpButton() {
  const g = room?.games?.find(x => x.id === view.game);
  const bar = app.querySelector('.bar');
  if (bar ? bar.querySelector('.help-fab') : app.querySelector('.fab-float')) return;
  const btns = [];
  if (g?.help?.length) btns.push(el('button', { class: 'help-fab', type: 'button', 'aria-label': 'How to play', onclick: () => openHelp(g) }, '?'));
  // The game master (or anyone, when nobody is) can always end the game from any screen.
  if (!room.hostId || room.hostId === pid) btns.push(el('button', { class: 'help-fab gm-fab', type: 'button', 'aria-label': 'Game master menu', onclick: () => openGmMenu(g) }, '☰'));
  if (!btns.length) return;
  // A screen without a .bar header still gets the buttons, floating top right, so the menu is never lost.
  if (!bar) { app.append(el('div', { class: 'fab-float' }, ...btns)); return; }
  const right = bar.lastElementChild && bar.children.length > 1 ? bar.lastElementChild : null;
  if (right) { const wrap = el('span', { class: 'bar-end' }); bar.replaceChild(wrap, right); wrap.append(right, ...btns); }
  else bar.append(el('span', { class: 'bar-end' }, ...btns));
}
function openGmMenu(g) {
  closeHelp();
  const restart = () => { closeHelp(); act({ type: 'start', game: view.game, seats: room.game?.seats, options: room.game?.options }).catch(e => toast(e.message)); };
  const end = () => { closeHelp(); act({ type: 'lobby' }).catch(e => toast(e.message)); };
  helpEl = el('div', { class: 'sheet-bg', onclick: (e) => { if (e.target.classList.contains('sheet-bg')) closeHelp(); } },
    el('div', { class: 'sheet', role: 'dialog', 'aria-label': 'Game master' },
      solo ? null : el('div', { class: 'eyebrow', style: { color: 'var(--gold-deep)' } }, 'Game master'),
      el('h2', {}, g?.name || 'This game'),
      el('p', { class: 'sub' }, solo ? 'Pick another game, or start this one over.' : 'Not feeling it? End this game for everyone and pick another, or start it over.'),
      el('button', { class: 'btn wide', onclick: end }, view.finished ? 'Back to games' : 'End game · back to games'),
      el('button', { class: 'btn ghost wide', style: { marginTop: '10px' }, onclick: restart }, 'Start this game over'),
      el('button', { class: 'link', style: { marginTop: '12px', color: 'var(--ink-soft)' }, onclick: closeHelp }, 'Keep playing')));
  document.body.append(helpEl);
}
function openHelp(g) {
  closeHelp();
  helpEl = el('div', { class: 'sheet-bg', onclick: (e) => { if (e.target.classList.contains('sheet-bg')) closeHelp(); } },
    el('div', { class: 'sheet rb-sheet', role: 'dialog', 'aria-label': 'How to play' },
      rulebook(g, { compact: true }),
      el('button', { class: 'btn wide', onclick: closeHelp }, 'Got it')));
  document.body.append(helpEl);
}

// ---- Connection -----------------------------------------------------------
function begin() {
  stream?.close();
  stream = connect(`/api/rooms/${code}/stream?role=player&pid=${encodeURIComponent(pid)}`, (msg) => {
    if (msg.type === 'games') { catalog = { games: msg.games, groups: msg.groups }; return; }
    if (msg.type === 'state') {
      syncClock(msg.now);
      const wasGame = room?.game?.id;
      prevView = view; room = { ...msg.room, games: catalog.games, groups: catalog.groups }; view = msg.view;
      if (!room.game || room.game.id !== wasGame) prevView = null;
      if (room.game) sheet = null;
      const wasMine = prevView && prevView.current === pid;
      if (view && view.current === pid && !wasMine && !view.finished) pendingBuzz = true;
      render();
    } else if (msg.type === 'live') { if (msg.game === room?.game?.id) emitLive(msg); }
    else if (msg.type === 'gone') seatLost('You were removed from the table.');
    else if (msg.type === 'toast') toast(msg.message);
  }, (ok) => {
    document.getElementById('conn').hidden = ok;
    if (ok) { clearTimeout(checkTimer); checkTimer = null; } else if (!checkTimer) checkTimer = setTimeout(checkSeat, 4000);
  });
  keepAwake();
  guardBack();
}

// New for every started game (including "Play again"): renderers reset their own per-game state on it.
function gameKey() { return room?.game ? `${room.game.id}:${room.game.key}` : null; }

// Still not connected after a few seconds: find out whether the table (or our seat) is gone, e.g. after the
// server restarted, instead of showing "Reconnecting…" forever.
let checkTimer = null;
async function checkSeat() {
  checkTimer = null;
  if (!pid) return;
  try {
    const r = await fetch(`/api/rooms/${code}/join`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pid }) });
    if (r.status === 404) seatLost('That table has closed. Enter the code shown on the TV now.', true);
    else if (r.status === 410) seatLost('Your seat was cleared. Join again.');
  } catch { /* server unreachable: the stream keeps retrying */ }
}
function seatLost(message, tableClosed = false) {
  if (solo) { const name = localStorage.getItem('gn.name'); forgetSolo(); tablePicture(null); stream?.close(); room = null; view = null; sheet = null; return goSolo(name); } // the server restarted: open a new private table
  stream?.close(); clearTimeout(checkTimer); checkTimer = null;
  localStorage.removeItem(pidKey()); pid = null; room = null; view = null;
  if (tableClosed) forgetTable();
  sheet = null; closeHelp(); document.body.classList.remove('my-turn', 'in-game');
  document.getElementById('conn').hidden = true;
  joinScreen(message);
}
// The old code is no use once its table is gone: don't pre-fill it.
function forgetTable() { localStorage.removeItem('gn.lastRoom'); code = ''; history.replaceState(null, '', location.pathname); }

// A stray swipe or Back press shouldn't drop you off the table: stay on the page and say how to leave.
let guarded = false;
function guardBack() {
  if (guarded) return;
  guarded = true;
  history.pushState({ gn: 1 }, '');
  addEventListener('popstate', () => {
    if (!pid) return;
    history.pushState({ gn: 1 }, '');
    if (solo && sheet) { sheet = null; return render(); }
    toast(solo ? (room?.game ? 'To stop this game, use ☰ at the top.' : 'To go back, use the link under the games.') : 'You’re still at the table. To leave, use “Leave table” in the lobby.');
  });
}

addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || !view || !room?.game) return;
  const r = RENDERERS[view.game];
  if (r?.hotkey && r.hotkey(e.key, view, { pid, act, rerender: () => { prevView = view; render(); }, event: e, gameKey: gameKey() })) e.preventDefault();
});

let wake = null;
async function keepAwake() {
  try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && pid) keepAwake(); });

// ---- Boot -----------------------------------------------------------------
addEventListener('pointerdown', unlockPicture);
(async function boot() {
  if (params.has('solo')) return goSolo();
  if (!code) return joinScreen();
  pid = localStorage.getItem(pidKey());
  if (!pid) return joinScreen();
  try {
    await post(`/api/rooms/${code}/join`, { pid });
    begin();
  } catch (e) {
    localStorage.removeItem(pidKey()); pid = null;
    const closed = /code was not found/i.test(e.message);
    if (closed) forgetTable();
    joinScreen(closed ? 'That table has closed. Enter the code shown on the TV now.' : null);
  }
})();
