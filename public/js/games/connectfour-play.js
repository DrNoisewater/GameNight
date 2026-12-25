// Connect Four — phone.
import { el, morph, paintSides, sfx } from '../net.js';
import { CSS, HEX, NAME, boardNode } from './connectfour-common.js';

const css = CSS + `
.c4p-board { --c4-pad: 8px; --c4-r: 16px; flex: 1 1 0; min-height: 0; container-type: size; display: flex; align-items: center; justify-content: center; }
.c4p-board > .c4-board { width: min(100cqw, (100cqh - 34px) * 7 / 6 + 4px); margin-bottom: 14px; }
.c4p-status { font-family: var(--serif); font-size: 26px; line-height: 32px; font-weight: 700; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.c4p-sub { font-size: 14px; line-height: 18px; height: 18px; color: var(--mint); text-align: center; white-space: nowrap; overflow: hidden; }
.c4p-says { flex-shrink: 0; }
.c4p-go { flex-shrink: 0; display: flex; gap: 8px; } .c4p-go .btn { flex: 1; margin: 0; }
.c4p-vs { flex-shrink: 0; display: flex; justify-content: space-between; gap: 10px; }
.c4p-vs span { min-width: 0; max-width: 50%; display: flex; align-items: center; gap: 8px; font-weight: 600; background: var(--panel); border-radius: 999px; padding: 6px 12px; border: 2px solid transparent; }
.c4p-vs span.on { border-color: var(--gold); }
.c4p-vs b { font-weight: inherit; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.c4p-vs i { flex-shrink: 0; width: 20px; height: 20px; border-radius: 50%; box-shadow: inset 0 0 0 3px rgba(0,0,0,.18), inset 0 2px 0 rgba(255,255,255,.3); }
.c4p-vs span { background: #1c5ae0; border: 3px solid #0d2f86; color: #fff; box-shadow: 0 3px 0 #0a2468; font-family: var(--serif); font-weight: 400; }
.c4p-vs span.on { background: var(--gold); color: var(--on-accent); border-color: #fff; }
.c4p-status { text-shadow: 0 2px 0 rgba(0,0,0,.35); }
`;
function ensureCss() { if (!document.getElementById('c4-play-css')) document.head.append(el('style', { id: 'c4-play-css' }, css)); }
const S = { seen: null, drop: null };

export function render(app, v, ctx) {
  ensureCss();
  const P = ctx.players;
  paintSides('c4-side', v.seats, P);
  const name = id => P.get(id)?.name || '?';
  const me = ctx.pid;
  const mySide = Object.keys(v.seats).find(s => v.seats[s] === me);
  const fresh = v.last && S.seen !== null && S.seen !== v.last.seq;
  if (fresh && S.seen !== null && v.last.by !== me) { try { navigator.vibrate?.(25); } catch {} }
  if (fresh) S.drop = v.last.seq; else if (!v.last) S.drop = null;
  if (v.last) S.seen = v.last.seq; else S.seen = -1; // empty board: the first disc should animate
  const mine = v.current === me;
  let status, sub = '';
  if (v.finished) { status = v.winner === me ? 'You won!' : v.winner ? `${name(v.winner)} wins` : 'Draw'; }
  else if (mine) { status = 'Your turn'; sub = 'Tap a column to drop your disc'; }
  else { status = mySide ? (v.thinking ? `${name(v.current)} is thinking…` : `${name(v.current)}'s turn`) : `${name(v.current)}'s turn`; }
  const extras = v.finished ? [
    el('button', { class: 'btn', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'connectfour', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
    el('button', { class: 'btn ghost', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games')] : [];
  morph(app, el('div', { class: 'onescreen' },
    el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Connect Four'), el('span', { class: 'muted', style: { fontSize: '13px' } }, mySide ? 'Your colour' : 'Watching')),
    el('div', { class: 'c4p-vs' }, ['r', 'y'].map(s => el('span', { class: v.seats[s] === v.current ? 'on' : '' }, el('i', { style: { background: HEX[s] } }), el('b', {}, name(v.seats[s]))))),
    el('div', { class: 'c4p-board' }, boardNode({ board: v.board, last: v.last, line: v.line, full: v.full, fresh: !!v.last && S.drop === v.last.seq, onCol: mine ? (c) => { sfx.flip(); ctx.act({ type: 'drop', col: c }).catch(() => {}); } : null })),
    el('div', { class: 'c4p-says' }, el('div', { class: 'c4p-status' }, status), el('div', { class: 'c4p-sub' }, sub)),
    extras.length ? el('div', { class: 'c4p-go' }, extras) : null));
}
export function hotkey(key, v, ctx) {
  if (v.current !== ctx.pid || !/^[1-7]$/.test(key)) return false;
  ctx.act({ type: 'drop', col: Number(key) - 1 }).catch(() => {}); return true;
}
