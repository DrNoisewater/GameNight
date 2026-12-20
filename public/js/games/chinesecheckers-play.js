// Chinese Checkers — phone.
import { el, put, sfx } from '../net.js';
import { CSS, starNode } from './chinesecheckers-common.js';

const css = CSS + `
.ccp-box { width: 100%; overflow: auto; border-radius: 16px; background: radial-gradient(circle, #101d4a, #040a1f); box-shadow: 0 0 0 2px #b8913d; display: flex; justify-content: center; -webkit-overflow-scrolling: touch; }
.ccp-box.zoom { justify-content: flex-start; height: 470px; }
.ccp-status { font-family: var(--serif); font-size: 24px; font-weight: 700; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; height: 1.3em; line-height: 1.3; }
.ccp-sub { height: 18px; line-height: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 14px; color: var(--mint); text-align: center; margin-top: 2px; }
.ccp-ps { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
.ccp-ps > span { display: inline-flex; align-items: center; gap: 6px; background: var(--panel); border-radius: 999px; padding: 5px 10px; font-size: 13px; font-weight: 600; border: 2px solid transparent; box-sizing: border-box; width: 104px; white-space: nowrap; overflow: hidden; font-variant-numeric: tabular-nums; }
.ccp-ps > span { background: #0b1535; color: #e9eeff; }
.ccp-ps > span.on { border-color: var(--gold); }
.ccp-ps i { width: 12px; height: 12px; border-radius: 50%; }
`;
function ensureCss() { if (!document.getElementById('cc-play-css')) document.head.append(el('style', { id: 'cc-play-css' }, css)); }
const S = { sel: null, zoom: false, key: null, scroll: null, recenter: false };
let last = null;
const redraw = () => last?.ctx.rerender();

export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  const P = ctx.players;
  // Human players' marbles use their lobby colour; computer players keep the board's colours.
  v = { ...v, colors: Object.fromEntries(Object.entries(v.colors).map(([id, c]) => [id, P.get(id)?.kind !== 'cpu' && P.get(id)?.color || c])) };
  const name = id => P.get(id)?.name || '?';
  const me = ctx.pid, mine = v.current === me;
  const gk = ctx.gameKey ?? v.order.join();
  if (S.key !== gk) { S.key = gk; S.sel = null; S.zoom = false; S.scroll = null; }
  if (!mine) S.sel = null;
  const box = app.querySelector('.ccp-box');
  if (box && !S.recenter) S.scroll = [box.scrollLeft, box.scrollTop];
  const moves = v.moves || {};
  const can = new Set(Object.keys(moves).filter(k => moves[k].length).map(Number));
  const targets = new Set(S.sel != null ? moves[S.sel] || [] : []);
  const H = S.zoom ? 760 : (Math.min(innerWidth - 32, 488) - 8) * 26.4 / 23;
  const board = starNode({ v, H, sel: S.sel, targets, can, fresh: false,
    onHole: mine ? (i) => {
      if (S.sel != null && targets.has(i)) { sfx.tick(); ctx.act({ type: 'move', from: S.sel, to: i }).catch(() => {}); S.sel = null; return; }
      S.sel = can.has(i) && S.sel !== i ? i : null; try { navigator.vibrate?.(6); } catch {} redraw();
    } : null, clickable: (i) => can.has(i) || targets.has(i) });
  let status, sub = '';
  if (v.finished) status = v.winner === me ? 'You won!' : v.winner ? `${name(v.winner)} wins` : 'Game over';
  else if (mine) { status = 'Your turn'; sub = S.sel != null ? 'Tap a glowing hole — jumps can chain' : 'Tap one of your bouncing marbles'; }
  else status = v.thinking ? `${name(v.current)} is thinking…` : `${name(v.current)}'s turn`;
  const extras = v.finished ? [
    el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'chinesecheckers', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
    el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games')] : [];
  put(app,
    el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Chinese Checkers'), v.order.includes(me) ? el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px' } }, 'You', el('i', { style: { width: '14px', height: '14px', borderRadius: '50%', background: v.colors[me], display: 'inline-block' } })) : null),
    el('div', {}, el('div', { class: 'ccp-status' }, status), el('div', { class: 'ccp-sub' }, sub)),
    el('div', { class: `ccp-box${S.zoom ? ' zoom' : ''}` }, board),
    el('button', { class: 'link', style: { padding: '2px 4px', fontSize: '14px', alignSelf: 'flex-end', marginTop: '-10px' }, onclick: () => { S.zoom = !S.zoom; S.recenter = true; redraw(); } }, S.zoom ? 'Zoom out' : 'Zoom in'),
    el('div', { class: 'ccp-ps' }, v.order.map(id => el('span', { class: id === v.current ? 'on' : '' }, el('i', { style: { background: v.colors[id] } }), `${name(id).slice(0, 9)} ${v.inGoal[id]}/10`))),
    ...extras);
  const nb = app.querySelector('.ccp-box');
  if (S.zoom) {
    if (S.recenter) {
      // centre on your marbles
      const mineIdx = v.board.map((p, i) => p === me ? i : -1).filter(i => i >= 0);
      const els = mineIdx.map(i => nb.querySelector(`[data-hole="${i}"]`)).filter(Boolean);
      if (els.length) { const xs = els.map(e => e.offsetLeft), ys = els.map(e => e.offsetTop); nb.scrollLeft = xs.reduce((a, b) => a + b) / xs.length - nb.clientWidth / 2; nb.scrollTop = ys.reduce((a, b) => a + b) / ys.length - nb.clientHeight / 2; }
      S.recenter = false;
    } else if (S.scroll) { nb.scrollLeft = S.scroll[0]; nb.scrollTop = S.scroll[1]; }
  }
}
