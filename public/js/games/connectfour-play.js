// Connect Four — phone.
import { el, put, paintSides, sfx } from '../net.js';
import { CSS, HEX, NAME, boardNode } from './connectfour-common.js';

const css = CSS + `
.c4p-board { --c4-pad: 8px; --c4-r: 16px; }
.c4p-status { font-family: var(--serif); font-size: 26px; font-weight: 700; text-align: center; }
.c4p-sub { font-size: 14px; color: var(--mint); text-align: center; margin-top: 2px; }
.c4p-vs { display: flex; justify-content: space-between; gap: 10px; }
.c4p-vs span { display: flex; align-items: center; gap: 8px; font-weight: 600; background: var(--panel); border-radius: 999px; padding: 6px 12px; border: 2px solid transparent; }
.c4p-vs span.on { border-color: var(--gold); }
.c4p-vs i { width: 20px; height: 20px; border-radius: 50%; box-shadow: inset 0 0 0 3px rgba(0,0,0,.18), inset 0 2px 0 rgba(255,255,255,.3); }
.c4p-vs span { background: #1c5ae0; border: 3px solid #0d2f86; color: #fff; box-shadow: 0 3px 0 #0a2468; font-family: var(--serif); font-weight: 400; }
.c4p-vs span.on { background: var(--gold); color: var(--on-accent); border-color: #fff; }
.c4p-status { text-shadow: 0 2px 0 rgba(0,0,0,.35); }
`;
function ensureCss() { if (!document.getElementById('c4-play-css')) document.head.append(el('style', { id: 'c4-play-css' }, css)); }
const S = { seen: null };

export function render(app, v, ctx) {
  ensureCss();
  const P = ctx.players;
  paintSides('c4-side', v.seats, P);
  const name = id => P.get(id)?.name || '?';
  const me = ctx.pid;
  const mySide = Object.keys(v.seats).find(s => v.seats[s] === me);
  const fresh = v.last && S.seen !== null && S.seen !== v.last.seq;
  if (fresh && S.seen !== null && v.last.by !== me) { try { navigator.vibrate?.(25); } catch {} }
  if (v.last) S.seen = v.last.seq; else S.seen = -1; // empty board: the first disc should animate
  const mine = v.current === me;
  let status, sub = '';
  if (v.finished) { status = v.winner === me ? 'You won!' : v.winner ? `${name(v.winner)} wins` : 'Draw'; }
  else if (mine) { status = 'Your turn'; sub = 'Tap a column to drop your disc'; }
  else { status = mySide ? (v.thinking ? `${name(v.current)} is thinking…` : `${name(v.current)}'s turn`) : `${name(v.current)}'s turn`; }
  const extras = v.finished ? [
    el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'connectfour', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
    el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games')] : [];
  put(app,
    el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Connect Four'), el('span', { class: 'muted', style: { fontSize: '13px' } }, mySide ? 'Your discs are your colour' : 'Watching')),
    el('div', { class: 'c4p-vs' }, ['r', 'y'].map(s => el('span', { class: v.seats[s] === v.current ? 'on' : '' }, el('i', { style: { background: HEX[s] } }), name(v.seats[s])))),
    el('div', { class: 'c4p-board' }, boardNode({ board: v.board, last: v.last, line: v.line, full: v.full, fresh, onCol: mine ? (c) => { sfx.flip(); ctx.act({ type: 'drop', col: c }).catch(() => {}); } : null })),
    el('div', {}, el('div', { class: 'c4p-status' }, status), el('div', { class: 'c4p-sub' }, sub)), ...extras);
}
export function hotkey(key, v, ctx) {
  if (v.current !== ctx.pid || !/^[1-7]$/.test(key)) return false;
  ctx.act({ type: 'drop', col: Number(key) - 1 }).catch(() => {}); return true;
}
