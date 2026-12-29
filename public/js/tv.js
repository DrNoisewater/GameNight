// TV screen: lobby, game setup, game boards, and local seats (keyboard/mouse + gamepads on this machine).
import { connect, post, el, toast, sfx, unlockAudio, syncClock, serverNow, playerMap, setupPanel } from './net.js';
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
import * as minigolf from './games/minigolf-tv.js';

const RENDERERS = { yacht, wordtiles, wordhunt, seabattle, wildcards, checkers, chess, connectfour, gofish, poker, chinesecheckers, minigolf };

const ICONS = {
  yacht: '<svg class="game-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><rect x="6" y="6" width="36" height="36" rx="8"/><circle cx="16" cy="16" r="2.5" fill="currentColor"/><circle cx="24" cy="24" r="2.5" fill="currentColor"/><circle cx="32" cy="32" r="2.5" fill="currentColor"/></svg>',
  wordtiles: '<svg class="game-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><rect x="5" y="14" width="18" height="18" rx="3"/><rect x="25" y="14" width="18" height="18" rx="3"/><path d="M11 28l3-10 3 10M12 25h4M31 18v10h6"/></svg>',
  wordhunt: '<svg class="game-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><rect x="6" y="6" width="36" height="36" rx="6"/><path d="M18 6v36M30 6v36M6 18h36M6 30h36"/></svg>',
  seabattle: '<svg class="game-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M6 30h36l-5 8H11z"/><path d="M24 30V10l10 14H24"/><path d="M4 44c4-3 8 3 12 0s8 3 12 0 8 3 12 0"/></svg>',
  checkers: '<svg class="game-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><ellipse cx="24" cy="20" rx="16" ry="7"/><path d="M8 20v8c0 4 7 7 16 7s16-3 16-7v-8"/></svg>',
  chess: '<svg class="game-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M16 42h16M18 38h12l-2-14h-8zM19 24c-3-3-3-8 1-11l4-4 4 4c4 3 4 8 1 11"/></svg>',
  connectfour: '<svg class="game-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><rect x="5" y="9" width="38" height="32" rx="5"/><circle cx="15" cy="19" r="3.5"/><circle cx="24" cy="19" r="3.5"/><circle cx="33" cy="19" r="3.5" fill="currentColor"/><circle cx="15" cy="30" r="3.5" fill="currentColor"/><circle cx="24" cy="30" r="3.5" fill="currentColor"/><circle cx="33" cy="30" r="3.5"/></svg>',
  gofish: '<svg class="game-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" aria-hidden="true"><path d="M6 24c6-9 18-11 27-3l8-6v18l-8-6c-9 8-21 6-27-3z"/><circle cx="14" cy="22" r="1.6" fill="currentColor"/></svg>',
  poker: '<svg class="game-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="9"/><path d="M24 7v6M24 35v6M7 24h6M35 24h6M12 12l4 4M32 32l4 4M36 12l-4 4M16 32l-4 4"/></svg>',
  chinesecheckers: '<svg class="game-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" aria-hidden="true"><path d="M24 4l6 10h12l-6 10 6 10H30l-6 10-6-10H6l6-10L6 14h12z"/><circle cx="24" cy="24" r="2.5" fill="currentColor"/></svg>',
  minigolf: '<svg class="game-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" aria-hidden="true"><ellipse cx="24" cy="37" rx="19" ry="7"/><path d="M27 37V6l13 6-13 6"/><circle cx="15" cy="37" r="3" fill="currentColor"/></svg>',
  dealnight: '<svg class="game-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><rect x="8" y="8" width="24" height="32" rx="3"/><rect x="16" y="12" width="24" height="30" rx="3"/><path d="M28 20v14M24 24h6a3 3 0 010 6h-5"/></svg>',
  wildcards: '<svg class="game-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><rect x="8" y="10" width="20" height="30" rx="4" transform="rotate(-10 18 25)"/><rect x="20" y="8" width="20" height="30" rx="4" transform="rotate(8 30 23)"/></svg>',
};

const $ = (s) => document.querySelector(s);
const stage = $('#stage');
let room = null, view = null, prevView = null, session = null, joinInfo = null;
let paused = false, overlay = null, setupFor = null;
let focusKey = null;

// ---- Fit the 1600x900 stage to any screen ---------------------------------
function fit() {
  const s = Math.min(innerWidth / 1600, innerHeight / 900);
  stage.style.transform = `scale(${s})`;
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

let checkTimer = null;
function start() {
  connect(`/api/rooms/${session.code}/stream?role=tv&token=${encodeURIComponent(session.tvToken)}`, (msg) => {
    if (msg.type === 'state') {
      syncClock(msg.now);
      const wasGame = room?.game?.id;
      prevView = view; room = msg.room; view = msg.view;
      if (!room.game || room.game.id !== wasGame) { prevView = null; if (wasGame) RENDERERS[wasGame]?.leave?.(); }
      if (room.game) setupFor = null;
      render();
    } else if (msg.type === 'live') { if (room?.game) RENDERERS[view?.game]?.live?.(msg.d, msg.pid, view); }
    else if (msg.type === 'toast') toast(msg.message);
  }, (ok) => {
    $('#conn').hidden = ok;
    clearTimeout(checkTimer);
    if (!ok) checkTimer = setTimeout(async () => {
      // If the server restarted, our room is gone: start a fresh table.
      try { const r = await fetch(`/api/rooms/${session.code}/join-info`); if (r.status === 404) { localStorage.removeItem('gn.tv'); location.reload(); } } catch {}
    }, 4000);
  });
}

function act(action, pid) {
  return post(`/api/rooms/${session.code}/action`, { tvToken: session.tvToken, pid, action }).catch(e => { toast(e.message); throw e; });
}

// ---- Rendering --------------------------------------------------------------
function render() {
  const inGame = !!(room.game && view);
  $('#lobby').hidden = inGame;
  $('#game').hidden = !inGame;
  if (!inGame) { paused = false; renderLobby(); }
  else renderGame();
  renderOverlay();
  applyFocus();
}

function deviceLabel(p) {
  if (p.kind === 'phone') return p.connected ? 'Phone' : 'Phone · disconnected';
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

function renderLobby() {
  const root = $('#lobby');
  const cards = room.games.map(g => el('button', {
    class: 'game-card live', 'data-nav': `game:${g.id}`, onclick: () => chooseGame(g),
  }, el('span', { html: ICONS[g.id] || ICONS.yacht, style: { display: 'flex', color: 'var(--gold-deep)' } }),
     el('span', { class: 'gname' }, g.name), el('span', { class: 'gdesc' }, g.blurb || ''),
     el('span', { class: 'gmeta' }, g.setup?.cpu ? `${playersLabel(g)} · vs computer` : playersLabel(g))));

  const players = room.players.length ? room.players.map(p => el('div', { class: `player-row${p.connected ? '' : ' offline'}` },
    el('span', { class: 'swatch', style: { background: p.color, width: '22px', height: '22px' } }),
    el('div', { style: { flex: 1, minWidth: 0 } },
      el('div', { class: 'pname', title: p.kind === 'local' ? 'Click to rename' : null, style: { cursor: p.kind === 'local' ? 'pointer' : 'default' },
        onclick: p.kind === 'local' ? () => renameLocal(p) : null }, p.name),
      el('div', { class: 'pdev' }, deviceLabel(p))),
    deviceIcon(p),
    el('button', { class: 'x', 'aria-label': `Remove ${p.name}`, 'data-nav': `rm:${p.id}`, onclick: () => removePlayer(p) }, '×')))
    : [el('div', { class: 'empty' }, 'Nobody has joined yet. Scan the code with a phone camera, or add a seat for someone playing on this screen.')];

  root.replaceChildren(
    el('div', { class: 'lobby-main' },
      el('div', {}, el('div', { class: 'eyebrow' }, 'Game Night'), el('h1', { class: 'lobby-title' }, 'What are we playing?')),
      el('div', { class: 'games' }, cards)),
    el('aside', { class: 'lobby-side' },
      el('div', { class: 'join' },
        el('img', { src: 'data:image/svg+xml;utf8,' + encodeURIComponent(joinInfo.qr), alt: 'QR code to join this table' }),
        el('div', {},
          el('div', { style: { fontWeight: 700, fontSize: '17px' } }, 'Join on your phone'),
          el('div', { style: { fontSize: '14px', color: 'var(--ink-soft)', margin: '4px 0 10px', wordBreak: 'break-all' } }, `${joinInfo.host}/play`),
          el('div', { style: { fontSize: '13px', color: 'var(--ink-soft)', fontWeight: 600, letterSpacing: '2px' } }, 'TABLE CODE'),
          el('div', { class: 'code' }, room.code))),
      el('div', { style: { fontWeight: 700, fontSize: '15px', letterSpacing: '2px', color: 'var(--ink-soft)' } }, `PLAYERS · ${room.players.length}`),
      el('div', { class: 'players' }, players),
      el('div', { class: 'side-actions' },
        el('button', { class: 'btn ghost', 'data-nav': 'add-kb', onclick: () => addLocal('keyboard') }, '+ Add keyboard & mouse player'),
        el('div', { class: 'hint' }, 'Controller players: press A on your controller to take a seat.'))),
  );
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
  const kinds = g.setup?.seatKinds || ['phone', 'keyboard', 'gamepad'];
  const allOk = room.players.every(p => kinds.includes(p.kind === 'phone' ? 'phone' : p.input));
  if (!(g.setup?.options?.length) && allOk && room.players.length <= g.maxPlayers) return startGame(g.id);
  setupFor = { game: g, panel: setupPanel(g, room.players, { navPrefix: 'su' }) };
  focusKey = 'su:start';
  render();
}
function startGame(id, choice = {}) {
  unlockAudio();
  act({ type: 'start', game: id, ...choice }).then(() => { setupFor = null; }).catch(() => {});
}

function gameCtx() {
  const s = seats();
  return {
    players: playerMap(room, view),
    seats: s,
    isLocal: (pid) => !!s[pid],
    act: (action) => act(action, view.current).catch(() => {}),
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
}

function renderOverlay() {
  const host = $('#overlay-host');
  overlay = null;
  if (!room.game && setupFor) {
    const g = setupFor.game;
    overlay = el('div', { class: 'overlay' }, el('div', { class: 'card setup-card' },
      el('div', { class: 'eyebrow', style: { color: 'var(--gold-deep)' } }, 'New game'),
      el('h2', {}, g.name),
      setupFor.panel.node,
      el('div', { class: 'row-btns' },
        el('button', { class: 'btn', 'data-nav': 'su:start', onclick: () => startGame(g.id, setupFor.panel.getChoice()) }, `Start ${g.name}`),
        el('button', { class: 'btn ghost', 'data-nav': 'su:cancel', onclick: () => { setupFor = null; render(); } }, 'Cancel'))));
  } else if (room.game && view?.finished && view.results && !RENDERERS[view.game]?.ownResults) {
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
    if (!prevView?.finished) sfx.chime();
    if (RENDERERS[view.game]?.resultsBehind) overlay.classList.add('peek');
  } else if (room.game && paused) {
    overlay = el('div', { class: 'overlay' }, el('div', { class: 'card' },
      el('h2', {}, 'Paused'),
      el('div', { class: 'row-btns' },
        el('button', { class: 'btn', 'data-nav': 'resume', onclick: () => { paused = false; render(); } }, 'Keep playing'),
        el('button', { class: 'btn ghost', 'data-nav': 'end', onclick: () => { paused = false; act({ type: 'lobby' }).catch(() => {}); } }, 'End game'))));
  }
  host.replaceChildren(...(overlay ? [overlay] : []));
}

// ---- Focus navigation (keyboard + gamepad) ---------------------------------
function scopeEl() { return overlay || (room?.game && view ? $('#game') : $('#lobby')); }
function navItems() { return [...scopeEl().querySelectorAll('[data-nav]')].filter(e => !e.disabled && e.offsetParent !== null); }
function current() { return navItems().find(e => e.dataset.nav === focusKey); }
function applyFocus() {
  document.querySelectorAll('.nav-focus').forEach(e => e.classList.remove('nav-focus'));
  if (!focusKey) return;
  let c = current();
  if (!c) { c = navItems()[0]; focusKey = c?.dataset.nav || null; }
  c?.classList.add('nav-focus');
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
  const k = map[e.key];
  if (!k) return;
  e.preventDefault();
  if (k === 'ok' && !focusKey && !overlay && room?.game && view?.game === 'yacht' && view?.current && seats()[view.current]?.input === 'keyboard') return intent('kb', 'roll');
  intent('kb', k);
});
addEventListener('mousemove', () => { if (focusKey) { focusKey = null; applyFocus(); } }, { passive: true });

const padPrev = {};
function pollPads() {
  for (const gp of (navigator.getGamepads ? navigator.getGamepads() : [])) {
    if (!gp) continue;
    const b = (i) => !!gp.buttons[i]?.pressed;
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    const now = { ok: b(0), back: b(1), roll: b(2), y: b(3), pause: b(9), up: b(12) || ay < -0.6, down: b(13) || ay > 0.6, left: b(14) || ax < -0.6, right: b(15) || ax > 0.6 };
    const prev = padPrev[gp.index] || {};
    // Games that need held buttons and sticks (golf) read the pad directly; Pause still works.
    const r = room?.game && view ? RENDERERS[view.game] : null;
    const taken = r?.onPad ? r.onPad(gp, view, gameCtx()) : false;
    for (const k of Object.keys(now)) {
      if (!now[k] || prev[k] || (taken && k !== 'pause')) continue;
      if (k === 'ok' && room && !room.game && !setupFor && !padOwner(gp.index)) { addLocal('gamepad', gp.index); continue; }
      if (!focusKey && ['up', 'down', 'left', 'right', 'ok'].includes(k) && canSteer(gp.index)) { focusKey = navItems()[0]?.dataset.nav || null; applyFocus(); continue; }
      intent(gp.index, k);
    }
    padPrev[gp.index] = now;
  }
  requestAnimationFrame(pollPads);
}
addEventListener('gamepadconnected', () => toast('Controller connected — press A to join'));

// Let game renderers move focus (e.g. after a selection) and re-render.
window.gnTv = { focus(key) { focusKey = key; applyFocus(); }, rerender: () => { prevView = view; render(); }, get focusKey() { return focusKey; } };

// ---- Boot -------------------------------------------------------------------
document.addEventListener('pointerdown', unlockAudio, { once: true });
openSession().then(() => { start(); pollPads(); }).catch(e => {
  document.body.append(el('div', { style: { position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', fontSize: '24px' } }, 'Could not reach the Game Night server. ' + e.message));
});
