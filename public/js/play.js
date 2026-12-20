// Player controller: phones (touch) and PCs (keyboard + mouse) in a browser.
import { connect, post, el, toast, unlockAudio, syncClock, serverNow, playerMap, setupPanel } from './net.js';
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

const RENDERERS = { yacht, wordtiles, wordhunt, seabattle, wildcards, checkers, chess, connectfour, gofish, poker, chinesecheckers };
const COLORS = ['#d9573b', '#3b7dd9', '#e6b85c', '#5bb07a', '#9b6bd1', '#e07aa8', '#47b5c4', '#c98a4b'];
const app = document.getElementById('app');
const params = new URLSearchParams(location.search);

let code = (params.get('room') || localStorage.getItem('gn.lastRoom') || '').toUpperCase();
let pid = null, room = null, view = null, prevView = null, stream = null, sheet = null;

const pidKey = () => `gn.pid.${code}`;

function act(action) {
  return post(`/api/rooms/${code}/action`, { pid, action }).catch(e => { toast(e.message); throw e; });
}

// ---- Screens --------------------------------------------------------------
function joinScreen(error) {
  const nameIn = el('input', { type: 'text', id: 'name', maxlength: '16', autocomplete: 'nickname', placeholder: 'Your name', value: localStorage.getItem('gn.name') || '' });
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
      const r = await post(`/api/rooms/${code}/join`, { name, kind: 'phone' });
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
      el('button', { class: 'btn wide', type: 'submit' }, 'Join')));
  (nameIn.value ? codeIn.value ? null : codeIn : nameIn)?.focus();
}

function lobbyScreen() {
  const me = room.players.find(p => p.id === pid);
  const taken = new Set(room.players.filter(p => p.id !== pid).map(p => p.color));
  app.replaceChildren(
    el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, `Game Night · Table ${room.code}`), el('span', { class: 'muted', style: { fontSize: '14px' } }, `${room.players.length} at the table`)),
    el('div', {}, el('h1', {}, `You're in, ${me?.name || ''}`), el('div', { class: 'sub' }, 'Pick a game here or on the TV. Everyone plays from their own screen.')),
    el('div', { class: 'panel' }, el('label', {}, 'Your colour'),
      el('div', { class: 'colors' }, COLORS.map(c => el('button', {
        class: `color${me?.color === c ? ' on' : ''}`, style: { background: c }, disabled: taken.has(c), 'aria-label': `Colour ${c}`,
        onclick: () => act({ type: 'color', color: c }).catch(() => {}) })))),
    el('div', { class: 'panel' }, el('label', {}, 'Players'),
      el('div', { class: 'plist' }, room.players.map(p => el('div', { class: 'prow' },
        el('span', { class: 'swatch', style: { background: p.color } }), el('span', {}, p.name),
        el('span', { class: 'you' }, p.id === pid ? 'YOU' : p.kind === 'local' ? 'ON TV' : ''))))),
    el('div', { class: 'glist' },
      room.games.map(g => el('button', { class: 'gbtn', onclick: () => openSheet(g) }, g.name, el('span', {}, `${playersLabel(g)} ›`)))),
    el('button', { class: 'link', onclick: leave }, 'Leave table'));
}
function playersLabel(g) { return g.minPlayers === g.maxPlayers ? `${g.minPlayers} players` : `${g.minPlayers}–${g.maxPlayers} players`; }

// The setup sheet sits outside #app, so lobby updates (someone joining) don't redraw or re-animate it.
function openSheet(g) {
  const kinds = g.setup?.seatKinds || ['phone', 'keyboard', 'gamepad'];
  const allOk = room.players.every(p => kinds.includes(p.kind === 'phone' ? 'phone' : p.input));
  if (!(g.setup?.options?.length) && allOk && room.players.length <= g.maxPlayers) return act({ type: 'start', game: g.id }).catch(() => {});
  closeSheet();
  const panel = setupPanel(g, room.players, { compact: true });
  const node = el('div', { class: 'sheet-bg', onclick: (e) => { if (e.target === node) closeSheet(); } },
    el('div', { class: 'sheet', role: 'dialog', 'aria-label': g.name },
      el('h2', {}, g.name),
      el('div', { class: 'sub', style: { color: 'var(--ink-soft)', marginTop: 0 } }, g.blurb || ''),
      panel.node,
      el('button', { class: 'btn wide', onclick: () => act({ type: 'start', game: g.id, ...panel.getChoice() }).then(closeSheet).catch(() => {}) }, `Start ${g.name}`),
      el('button', { class: 'link', style: { color: 'var(--ink-soft)' }, onclick: closeSheet }, 'Cancel')));
  sheet = node;
  document.body.append(node);
}
function closeSheet() { sheet?.remove(); sheet = null; }

async function leave() {
  try { await act({ type: 'remove' }); } catch {}
  localStorage.removeItem(pidKey()); pid = null; stream?.close(); closeSheet(); joinScreen();
}

function gameKey() { return room?.game ? `${room.game.id}:${room.game.key}` : null; }

function render() {
  if (!room) return;
  if (room.game && view) {
    const r = RENDERERS[view.game];
    r.render(app, view, { room, pid, act, prev: prevView, toast, now: serverNow, players: playerMap(room, view), gameKey: gameKey(), rerender: () => { prevView = view; render(); } });
    addHelpButton();
    document.body.classList.toggle('my-turn', view.current === pid && !view.finished);
  } else { closeHelp(); document.body.classList.remove('my-turn'); lobbyScreen(); }
}

// ---- In-game "How to play" (a "?" button in the header bar opens a bottom sheet) ----
let helpEl = null;
function closeHelp() { helpEl?.remove(); helpEl = null; }
function addHelpButton() {
  const g = room?.games?.find(x => x.id === view.game);
  if (!g?.help?.length) return;
  const bar = app.querySelector('.bar');
  if (!bar) return;
  const right = bar.lastElementChild && bar.children.length > 1 ? bar.lastElementChild : null;
  const btn = el('button', { class: 'help-fab', type: 'button', 'aria-label': 'How to play', onclick: () => openHelp(g) }, '?');
  if (right) { const wrap = el('span', { class: 'bar-end' }); bar.replaceChild(wrap, right); wrap.append(right, btn); }
  else bar.append(btn);
}
function openHelp(g) {
  closeHelp();
  // Ending the game sends everyone back to the lobby, so it takes two taps.
  let armed = null;
  const endBtn = el('button', { class: 'link', style: { color: 'var(--ink-soft)' }, onclick: () => {
    if (!armed) { endBtn.textContent = 'Tap again to end the game for everyone'; armed = setTimeout(() => { armed = null; endBtn.textContent = 'End this game'; }, 3000); return; }
    clearTimeout(armed); closeHelp(); act({ type: 'lobby' }).catch(() => {});
  } }, 'End this game');
  helpEl = el('div', { class: 'sheet-bg', onclick: (e) => { if (e.target === helpEl) closeHelp(); } },
    el('div', { class: 'sheet', role: 'dialog', 'aria-label': 'How to play' },
      el('div', { class: 'eyebrow', style: { color: 'var(--gold-deep)' } }, 'How to play'),
      el('h2', {}, g.name),
      el('ol', { class: 'help-list' }, g.help.map(h => el('li', {}, h))),
      el('button', { class: 'btn wide', onclick: closeHelp }, 'Got it'),
      view && !view.finished && room?.game?.seats?.includes(pid) ? endBtn : null));
  document.body.append(helpEl);
}

// ---- Connection -----------------------------------------------------------
function begin() {
  stream?.close();
  stream = connect(`/api/rooms/${code}/stream?role=player&pid=${encodeURIComponent(pid)}`, (msg) => {
    if (msg.type === 'state') {
      syncClock(msg.now);
      const wasGame = room?.game?.id;
      prevView = view; room = msg.room; view = msg.view;
      if (!room.game || room.game.id !== wasGame) prevView = null;
      if (room.game) closeSheet();
      const wasMine = prevView && prevView.current === pid;
      if (view && view.current === pid && !wasMine && !view.finished) { try { navigator.vibrate?.([60, 40, 60]); } catch {} }
      render();
    } else if (msg.type === 'gone') {
      seatLost('You were removed from the table.');
    } else if (msg.type === 'toast') toast(msg.message);
  }, (ok) => {
    document.getElementById('conn').hidden = ok;
    if (ok) { clearTimeout(checkTimer); checkTimer = null; } else if (!checkTimer) checkTimer = setTimeout(checkSeat, 4000);
  });
  keepAwake();
}

// Still not connected after a few seconds: find out whether the table (or our seat) is gone,
// e.g. after the server restarted, instead of showing "Reconnecting…" forever.
let checkTimer = null;
async function checkSeat() {
  checkTimer = null;
  if (!pid) return;
  try {
    const r = await fetch(`/api/rooms/${code}/join`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pid }) });
    if (r.status === 404) seatLost('That table has closed. Enter the code shown on the TV now.', true);
    else if (r.status === 410) seatLost('Your seat was cleared. Join again.');
  } catch { /* server unreachable: keep retrying */ }
}

// The old code is no use once its table is gone: don't pre-fill it.
function forgetTable() { localStorage.removeItem('gn.lastRoom'); code = ''; history.replaceState(null, '', location.pathname); }

function seatLost(message, tableClosed = false) {
  stream?.close(); clearTimeout(checkTimer); checkTimer = null;
  localStorage.removeItem(pidKey()); pid = null; room = null; view = null;
  if (tableClosed) forgetTable();
  closeSheet(); closeHelp(); document.body.classList.remove('my-turn');
  document.getElementById('conn').hidden = true;
  joinScreen(message);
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
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && pid) { keepAwake(); stream?.revive(); } });

// ---- Boot -----------------------------------------------------------------
(async function boot() {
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
