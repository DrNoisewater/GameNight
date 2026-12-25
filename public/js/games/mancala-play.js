// Mancala — phone.
import { el, morph, sfx } from '../net.js';
import { CSS, boardNode, sowAnim, predict } from './mancala-common.js';

const css = CSS + `
.mcp-vs { flex-shrink: 0; display: flex; justify-content: space-between; gap: 8px; }
.mcp-vs span { flex: 1; display: flex; align-items: center; gap: 8px; font-weight: 600; background: var(--panel); border-radius: 999px; padding: 6px 12px; border: 2px solid transparent; min-width: 0; font-size: 14px; }
.mcp-vs span.on { border-color: var(--gold); }
.mcp-vs i { width: 14px; height: 14px; border-radius: 50%; flex-shrink: 0; }
.mcp-vs em { font-style: normal; margin-left: auto; font-weight: 800; }
.mcp-vs u { text-decoration: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mcp-status { font-family: var(--serif); font-size: 26px; line-height: 32px; font-weight: 700; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mcp-sub { font-size: 14px; line-height: 20px; height: 20px; color: var(--mint); text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mcp-lab span { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin: 0 4px; }
.mcp-lab { display: flex; justify-content: space-between; font-size: 12px; letter-spacing: 1.2px; text-transform: uppercase; color: var(--mint); padding: 0 6px; margin: 0 0 4px; }
.mcp-act { flex-shrink: 0; display: flex; gap: 10px; min-height: 48px; }
.mcp-act .btn { margin: 0; }
@media (max-height: 600px) { .mc-board.phone { --mc-gap: 6px; --mc-pad: 9px; } .mc-board.phone .mc-store { height: 40px; } .mc-board.phone .mc-pit { padding-top: 84%; } }
.mcp-vs span { background: linear-gradient(180deg, #6e4521, #4f3016); color: #f6e3c0; border-color: #2c1808; box-shadow: inset 0 1px 0 rgba(255,220,160,.25); }
.mcp-vs span.on { background: linear-gradient(180deg, #f6dfae, #e2bf80); color: #2e1709; border-color: var(--gold); }
.mcp-act .btn { flex: 1; min-height: 48px; padding-top: 8px; padding-bottom: 8px; }
`;
function ensureCss() { if (!document.getElementById('mc-play-css')) document.head.append(el('style', { id: 'mc-play-css' }, css)); }
const S = { key: null, gid: null, busy: false, timer: 0, latest: null, sel: null };

function draw(app, v, ctx, f) {
  const P = ctx.players, me = ctx.pid;
  const name = id => P.get(id)?.name || '?';
  const side = v.seats.indexOf(me);
  const persp = side < 0 ? 0 : side;
  const mine = !f && !v.finished && v.current === me;
  if (!mine) S.sel = null;
  if (S.sel != null && v.board[S.sel] === 0) S.sel = null;
  const board = f ? f.board : v.board;
  const pred = mine && S.sel != null ? predict(board, S.sel, side) : null;
  let status, sub = '';
  if (f) { status = 'Sowing…'; }
  else if (v.finished) { status = v.winner === me ? 'You won!' : v.winner ? `${name(v.winner)} wins` : 'Draw'; sub = `${v.board[persp * 7 + 6]} – ${v.board[(1 - persp) * 7 + 6]}`; }
  else if (mine) {
    status = v.last?.extra && v.last.by === me ? 'Go again!' : 'Your turn';
    if (pred) {
      const n = board[S.sel];
      sub = pred.extra ? `${n} seed${n === 1 ? '' : 's'}: ends in your store, you go again` : pred.capture ? `${n} seed${n === 1 ? '' : 's'}: captures ${pred.capture.n} seeds` : Math.floor(pred.last / 7) === side ? `${n} seed${n === 1 ? '' : 's'}: ends in your own pit` : `${n} seed${n === 1 ? '' : 's'}: ends on your rival's side`;
    } else sub = 'Tap one of your pits (bottom row)';
  } else status = side >= 0 && v.thinking ? `${name(v.current)} is thinking…` : `${name(v.current)}'s turn`;
  const rival = v.seats[1 - persp], my = v.seats[persp];
  const chip = (id, s) => el('span', { class: id === v.current && !f ? 'on' : '' }, el('i', { style: { background: P.get(id)?.color || '#888' } }), el('u', {}, id === me ? 'You' : name(id)), el('em', {}, String(board[s * 7 + 6])));
  const extras = v.finished ? [
    el('button', { class: 'btn', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'mancala', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
    el('button', { class: 'btn ghost', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games')] : [];
  const onPit = (p) => { S.sel = S.sel === p ? null : p; sfx.tick(); draw(app, v, ctx, f); };
  morph(app, el('div', { class: 'onescreen' },
    el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Mancala'), el('span', { class: 'muted', style: { fontSize: '13px' } }, side >= 0 ? 'Your pits: bottom row' : 'Watching')),
    el('div', { class: 'mcp-vs' }, chip(rival, 1 - persp), chip(my, persp)),
    el('div', {}, el('div', { class: 'mcp-lab' }, el('span', {}, `Top: ${name(rival)}`), el('span', {}, 'Bottom: you')),
      boardNode({ board, mode: 'phone', persp, hi: f ? f.hi : null, hand: f ? f.hand : 0, fresh: f && f.kind === 'drop' ? f.fresh : null, sel: S.sel, pred, canTap: mine, onPit })),
    el('div', {}, el('div', { class: 'mcp-status' }, status), el('div', { class: 'mcp-sub' }, sub)),
    mine ? el('div', { class: 'mcp-act' }, pred ? [
      el('button', { class: 'btn ghost', onclick: () => { S.sel = null; draw(app, v, ctx, f); } }, 'Cancel'),
      el('button', { class: 'btn', onclick: () => { const p = S.sel; S.sel = null; sfx.flip(); ctx.act({ type: 'sow', pit: p }).catch(() => { draw(app, v, ctx, f); }); } }, `Sow ${board[S.sel]}`)] : null) : null,
    extras.length ? el('div', { class: 'mcp-act' }, extras) : null));
}

export function render(app, v, ctx) {
  ensureCss();
  const fresh = v.last && S.key !== `${v.gid}:${v.seq}`;
  if (fresh && S.key != null && v.last.by !== ctx.pid) { try { navigator.vibrate?.(25); } catch {} }
  sowAnim(S, v, ctx, (vv, cc, f) => draw(app, vv, cc, f), (f) => {
    if (f.kind === 'pick') sfx.flip(); else if (f.kind === 'drop') sfx.tick(); else if (f.kind === 'capture') sfx.chime();
    else if (f.kind === 'end' && f.view.finished) sfx.chime(f.view.winner === ctx.pid);
  });
}
