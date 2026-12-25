// Chinese Checkers — phone.
import { el, put, sfx } from '../net.js';
import { CSS, starNode } from './chinesecheckers-common.js';

const css = CSS + `
.ccp-wrap { flex: 1 1 0; min-height: 0; position: relative; display: flex; }
.ccp-box { flex: 1; min-width: 0; min-height: 0; overflow: auto; border-radius: 16px; background: radial-gradient(circle, #101d4a, #040a1f); box-shadow: 0 0 0 2px #b8913d; display: flex; -webkit-overflow-scrolling: touch; }
.ccp-box > .cc-star { margin: auto; flex-shrink: 0; }
.ccp-zoom { position: absolute; right: 4px; bottom: 4px; z-index: 5; min-height: 40px; min-width: 40px; padding: 0 12px; border-radius: 999px; border: 2px solid #b8913d; background: #0b1535; color: #e9eeff; font-size: 13px; font-weight: 700; }
.ccp-says { flex-shrink: 0; }
.ccp-status { font-family: var(--serif); font-size: 24px; font-weight: 700; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; height: 30px; line-height: 30px; }
.ccp-sub { height: 18px; line-height: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 14px; color: var(--mint); text-align: center; }
.ccp-ps { flex-shrink: 0; display: grid; grid-template-columns: repeat(var(--cc-cols, 2), minmax(0, 1fr)); gap: 6px; }
.ccp-ps > span { display: flex; align-items: center; gap: 5px; border-radius: 999px; padding: 4px 8px; font-size: 13px; font-weight: 600; border: 2px solid transparent; background: #0b1535; color: #e9eeff; min-width: 0; }
.ccp-ps > span.on { border-color: var(--gold); }
.ccp-ps i { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; }
.ccp-ps b { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: inherit; }
.ccp-ps em { flex-shrink: 0; font-style: normal; font-variant-numeric: tabular-nums; color: var(--mint); }
.ccp-go { flex-shrink: 0; display: flex; gap: 8px; } .ccp-go .btn { flex: 1; margin: 0; }
`;
function ensureCss() { if (!document.getElementById('cc-play-css')) document.head.append(el('style', { id: 'cc-play-css' }, css)); }
const S = { sel: null, zoom: false, key: null, scroll: null, recenter: false, fitH: 0, seen: null, slide: null };
let last = null;
const redraw = () => last?.ctx.rerender();

export function render(app, view, ctx) {
  let v = view;
  ensureCss();
  last = { app, v, ctx };
  const P = ctx.players;
  // Human players' marbles use their lobby colour; computer players keep the board's colours.
  v = { ...v, colors: Object.fromEntries(Object.entries(v.colors).map(([id, c]) => [id, P.get(id)?.kind !== 'cpu' && P.get(id)?.color || c])) };
  const name = id => P.get(id)?.name || '?';
  const me = ctx.pid, mine = v.current === me;
  const gk = ctx.gameKey ?? v.order.join();
  if (S.key !== gk) { S.key = gk; S.sel = null; S.zoom = false; S.scroll = null; S.seen = null; S.slide = null; }
  if (v.last && S.seen !== null && S.seen !== v.last.seq) S.slide = v.last.seq;
  S.seen = v.last ? v.last.seq : -1;
  if (!mine) S.sel = null;
  const box = app.querySelector('.ccp-box');
  if (box && !S.recenter) S.scroll = [box.scrollLeft, box.scrollTop];
  const moves = v.moves || {};
  const can = new Set(Object.keys(moves).filter(k => moves[k].length).map(Number));
  const targets = new Set(S.sel != null ? moves[S.sel] || [] : []);
  const H = S.zoom ? 760 : S.fitH || Math.min((Math.min(innerWidth, 700) - 40) * 26.4 / 23, innerHeight - 260);
  const board = starNode({ v, H, sel: S.sel, targets, can, slide: S.slide,
    onHole: mine ? (i) => {
      if (S.sel != null && targets.has(i)) { sfx.flip(); ctx.act({ type: 'move', from: S.sel, to: i }).catch(() => {}); S.sel = null; return; }
      sfx.tick(); S.sel = can.has(i) && S.sel !== i ? i : null; try { navigator.vibrate?.(6); } catch {} redraw();
    } : null, clickable: (i) => can.has(i) || targets.has(i) });
  let status, sub = '';
  if (v.finished) status = v.winner === me ? 'You won!' : v.winner ? `${name(v.winner)} wins` : 'Game over';
  else if (mine) { status = 'Your turn'; sub = S.sel != null ? 'Tap a glowing hole — jumps can chain' : 'Tap one of your bouncing marbles'; }
  else status = v.thinking ? `${name(v.current)} is thinking…` : `${name(v.current)}'s turn`;
  const extras = v.finished ? [
    el('button', { class: 'btn', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'chinesecheckers', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
    el('button', { class: 'btn ghost', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games')] : [];
  put(app, el('div', { class: 'onescreen' },
    el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Chinese Checkers'), v.order.includes(me) ? el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px' } }, 'You', el('i', { style: { width: '14px', height: '14px', borderRadius: '50%', background: v.colors[me], display: 'inline-block' } })) : null),
    el('div', { class: 'ccp-says' }, el('div', { class: 'ccp-status' }, status), el('div', { class: 'ccp-sub' }, sub)),
    el('div', { class: 'ccp-wrap' }, el('div', { class: `ccp-box${S.zoom ? ' zoom' : ''}` }, board),
      el('button', { class: 'ccp-zoom', onclick: () => { sfx.tick(); S.zoom = !S.zoom; S.recenter = true; redraw(); } }, S.zoom ? 'Zoom out' : 'Zoom in')),
    el('div', { class: 'ccp-ps', style: { '--cc-cols': v.order.length > 2 && v.order.length !== 4 ? 3 : 2 } }, v.order.map(id => el('span', { class: id === v.current ? 'on' : '' }, el('i', { style: { background: v.colors[id] } }), el('b', {}, name(id)), el('em', {}, `${v.inGoal[id]}/10`)))),
    extras.length ? el('div', { class: 'ccp-go' }, extras) : null));
  const nb = app.querySelector('.ccp-box');
  if (!S.zoom && nb.clientHeight) {
    const fit = Math.floor(Math.min(nb.clientHeight - 6, (nb.clientWidth - 6) * 26.4 / 23));
    if (Math.abs(fit - H) > 2 && fit !== S.fitH) { S.fitH = fit; return render(app, view, ctx); }
  }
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
