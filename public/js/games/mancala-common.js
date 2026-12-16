// Mancala — shared drawing and animation (TV + phone).
import { el } from '../net.js';

// Board: 0-5 side A pits, 6 A store, 7-12 side B pits, 13 B store (see games/mancala.js).
export const SEED_COLORS = ['#e2573f', '#f4b942', '#3fb59c', '#5e9be6', '#c37be0', '#f0e8d4'];

export const CSS = `
.mc-board { position: relative; display: grid; grid-template-columns: var(--mc-st, 14%) repeat(6, minmax(0, 1fr)) var(--mc-st, 14%); grid-template-rows: auto auto; gap: var(--mc-gap, 10px); padding: var(--mc-pad, 16px);
  border-radius: var(--mc-r, 30px); background: linear-gradient(180deg, rgba(255,255,255,.07), rgba(0,0,0,.12)), repeating-linear-gradient(92deg, #8b5a2c 0 14px, #7f5127 14px 19px, #94632f 19px 33px, #86562a 33px 38px); box-shadow: 0 14px 34px rgba(0,0,0,.5), 0 0 0 5px #4a2a10, 0 0 0 8px #2c1808, inset 0 2px 0 rgba(255,255,255,.22), inset 0 0 0 3px rgba(40,20,5,.45), inset 0 -6px 0 rgba(0,0,0,.28); }
.mc-board::after { content: ''; position: absolute; left: 14px; right: 14px; top: 14px; bottom: 14px; border-radius: calc(var(--mc-r, 30px) - 10px); border: 2px solid rgba(40,20,5,.35); box-shadow: 0 1px 0 rgba(255,220,160,.2); pointer-events: none; }
.mc-pit, .mc-store { position: relative; border: none; padding: 0; margin: 0; font: inherit; color: inherit; background: radial-gradient(circle at 50% 38%, #2b180a 0%, #1f1106 62%, #4a2f18 100%); box-shadow: inset 0 8px 14px rgba(0,0,0,.75), inset 0 -3px 0 rgba(255,220,160,.18), 0 2px 0 rgba(255,220,160,.28), 0 -2px 0 rgba(0,0,0,.4); }
.mc-store { background: radial-gradient(ellipse at 50% 30%, #2b180a 0%, #1f1106 70%, #3c2412 100%); }
.mc-pit { height: 0; padding-top: 100%; border-radius: 50%; }
.mc-store { border-radius: var(--mc-sr, 999px); grid-row: 1 / span 2; min-height: 40px; }
.mc-store.left { grid-column: 1; } .mc-store.right { grid-column: 8; }
.mc-in { position: absolute; left: 0; top: 0; right: 0; bottom: 0; }
.mc-seed { position: absolute; width: var(--sd, 17%); padding-top: var(--sd, 17%); border-radius: 50%; transform: translate(-50%, -50%); box-shadow: inset -2px -3px 0 rgba(0,0,0,.3), inset 2px 2px 0 rgba(255,255,255,.55), 0 2px 3px rgba(0,0,0,.55); }
.mc-seed::after { content: ''; position: absolute; left: 22%; top: 16%; width: 30%; height: 22%; border-radius: 50%; background: rgba(255,255,255,.75); transform: rotate(-30deg); }
.mc-n { position: absolute; right: 4%; bottom: 3%; min-width: 26%; text-align: center; font-weight: 800; font-size: var(--mc-nf, 22px); line-height: 1.15; color: #ffe9bf; background: rgba(25,12,3,.82); box-shadow: 0 0 0 1px rgba(255,210,140,.35); font-family: var(--serif); border-radius: 999px; padding: 1px 4px; z-index: 2; }
.mc-store .mc-n { right: auto; left: 50%; bottom: 6%; transform: translateX(-50%); min-width: 0; padding: 2px 12px; font-size: var(--mc-sf, 34px); }
button.mc-pit { cursor: pointer; -webkit-tap-highlight-color: transparent; }
button.mc-pit:hover, .mc-pit.hot { box-shadow: inset 0 6px 12px rgba(0,0,0,.65), 0 0 0 4px rgba(var(--gold-rgb), .7); }
.mc-pit.mine.live { box-shadow: inset 0 6px 12px rgba(0,0,0,.65), 0 0 0 3px rgba(var(--gold-rgb), .45); }
.mc-pit.sel { box-shadow: inset 0 6px 12px rgba(0,0,0,.65), 0 0 0 5px var(--gold); }
.mc-pit.path { box-shadow: inset 0 6px 12px rgba(0,0,0,.65), 0 0 0 3px rgba(var(--mint-rgb), .75); }
.mc-pit.land, .mc-store.land { box-shadow: inset 0 6px 12px rgba(0,0,0,.65), 0 0 0 5px #7be0b0, 0 0 22px #7be0b0; }
.mc-pit.victim { box-shadow: inset 0 6px 12px rgba(0,0,0,.65), 0 0 0 5px #ff7a5c, 0 0 22px #ff7a5c; }
.mc-pit.hi, .mc-store.hi { box-shadow: inset 0 6px 12px rgba(0,0,0,.65), 0 0 0 4px rgba(255,255,255,.85); }
.mc-pit.dim .mc-seed { opacity: .5; }
.mc-pit.empty { opacity: .8; }
.mc-hand { position: absolute; left: 50%; top: -18px; transform: translate(-50%, -100%); background: var(--cream); color: var(--ink); border-radius: 999px; padding: 6px 18px; font-weight: 800; font-size: 20px; box-shadow: 0 6px 16px rgba(0,0,0,.35); z-index: 5; white-space: nowrap; }
.mc-board.phone { grid-template-columns: repeat(6, minmax(0, 1fr)); grid-template-rows: auto auto auto auto; --mc-gap: 7px; --mc-pad: 12px; --mc-r: 24px; --mc-nf: 14px; }
.mc-board.phone .mc-store { height: 58px; min-height: 0; border-radius: 18px; grid-row: auto; }
.mc-board.phone .mc-store .mc-n { left: auto; right: 12px; bottom: 50%; transform: translateY(50%); font-size: 22px; padding: 1px 12px; }
.mc-board.phone .mc-hand { top: -6px; }
@keyframes mcpop { 0% { transform: translate(-50%, -50%) scale(1.5); } 100% { transform: translate(-50%, -50%) scale(1); } }
.mc-seed.new { animation: mcpop .28s ease-out; }
`;

// Seeds laid out in a sunflower spiral so pits look naturally filled. rx/ry = spread (% of the box).
export function seedsNode(n, o = {}) {
  const max = o.max || 22, shown = Math.min(n, max), rx = o.rx ?? 36, ry = o.ry ?? 36, seed = o.seed || 0;
  const kids = [];
  const N = Math.max(shown, o.fit || 7);
  for (let k = 0; k < shown; k++) {
    const r = Math.sqrt((k + 0.5) / N), th = k * 2.39996 + seed * 1.7;
    kids.push(el('i', { class: `mc-seed${o.fresh === k ? ' new' : ''}`, style: { left: `${50 + rx * r * Math.cos(th)}%`, top: `${50 + ry * r * Math.sin(th)}%`, background: SEED_COLORS[(k + seed) % SEED_COLORS.length], '--sd': o.sd } }));
  }
  return el('div', { class: 'mc-in' }, kids, o.count === false ? null : el('span', { class: 'mc-n' }, String(n)));
}

// Perspective: side 0 sees pits 0-5 along the bottom, side 1 sees 7-12 (a half-turn of the ring).
export function layoutFor(side) {
  const s = side * 7;
  return {
    bottom: Array.from({ length: 6 }, (_, c) => (c + s) % 14),
    top: Array.from({ length: 6 }, (_, c) => (12 - c + s) % 14),
    mine: (6 + s) % 14, theirs: (13 + s) % 14,
  };
}

// What would sowing `pit` do? { path, last, extra, capture }
export function predict(board, pit, side) {
  const skip = side ? 6 : 13, store = side ? 13 : 6;
  let n = board[pit], i = pit; const b = board.slice(); b[pit] = 0; const path = [];
  while (n > 0) { i = (i + 1) % 14; if (i === skip) continue; b[i]++; path.push(i); n--; }
  const extra = i === store;
  const capture = !extra && i >= side * 7 && i <= side * 7 + 5 && b[i] === 1 && b[12 - i] > 0 ? { from: 12 - i, n: b[12 - i] + 1 } : null;
  return { path, last: i, extra, capture };
}

// Frames for animating a move: pick up, drop one by one, capture.
export function framesOf(last) {
  const b = last.before.slice(), out = [];
  let n = b[last.pit]; b[last.pit] = 0;
  out.push({ board: b.slice(), hand: n, hi: last.pit, kind: 'pick' });
  for (const i of last.path) { b[i]++; n--; out.push({ board: b.slice(), hand: n, hi: i, kind: 'drop', fresh: i }); }
  if (last.capture) {
    const c = last.capture, st = last.side * 7 + 6;
    b[c.pit] = 0; b[c.from] = 0; b[st] += c.n;
    out.push({ board: b.slice(), hand: 0, hi: st, kind: 'capture' });
  }
  return out;
}

// Runs a move animation once per new move. draw(view, ctx, frame|null). S is the caller's module state.
export function sowAnim(S, v, ctx, draw, snd, ms = 320) {
  S.latest = [v, ctx];
  const key = `${v.gid}:${v.seq}`;
  if (S.busy) { if (S.key === key) return; clearTimeout(S.timer); S.busy = false; }
  const animate = S.key != null && S.key !== key && v.last && S.gid === v.gid;
  S.key = key; S.gid = v.gid;
  if (!animate) { draw(v, ctx, null); return; }
  const fr = framesOf(v.last); let i = 0; S.busy = true;
  const step = () => {
    const f = fr[i]; draw(v, ctx, f);
    if (snd) snd(f);
    i++;
    if (i < fr.length) S.timer = setTimeout(step, f.kind === 'pick' ? 480 : f.kind === 'drop' && fr[i].kind === 'capture' ? 520 : ms);
    else S.timer = setTimeout(() => {
      S.busy = false; const [lv, lc] = S.latest; draw(lv, lc, null);
      if (snd) snd({ kind: 'end', view: lv });
    }, 520);
  };
  step();
}

// opts: board, mode ('tv'|'phone'), persp (0|1), hi, hand, fresh, sel, pred, canTap, onPit, names
export function boardNode(o) {
  const L = layoutFor(o.persp), b = o.board, phone = o.mode === 'phone';
  const pitSide = p => (p < 7 ? 0 : 1);
  const cls = (p) => {
    let c = '';
    if (o.pred) {
      if (p === o.sel) c += ' sel';
      else if (p === o.pred.last) c += ' land';
      else if (o.pred.capture && p === o.pred.capture.from) c += ' victim';
      else if (o.pred.path.includes(p)) c += ' path';
    }
    if (o.hi === p) c += ' hi';
    return c;
  };
  const pit = (p, row, c) => {
    const mine = pitSide(p) === o.persp;
    const tap = o.canTap && mine && b[p] > 0;
    return el(tap ? 'button' : 'div', {
      class: `mc-pit${mine ? ' mine' : ''}${tap ? ' live' : ''}${b[p] ? '' : ' empty'}${cls(p)}`, style: { gridRow: phone ? row + 1 : row, gridColumn: phone ? c + 1 : c + 2 },
      'data-pit': String(p), 'aria-label': tap ? `Pit with ${b[p]} seeds` : null, onclick: tap ? () => o.onPit(p) : null,
    }, seedsNode(b[p], { seed: p, fresh: o.fresh === p ? b[p] - 1 : null, sd: '17%', max: 18 }));
  };
  const store = (p, pos) => {
    const big = !phone;
    return el('div', { class: `mc-store ${pos}${o.pred && o.pred.last === p ? ' land' : ''}${o.hi === p ? ' hi' : ''}`, 'data-store': String(p), style: phone ? { gridColumn: '1 / span 6', gridRow: pos === 'left' ? 1 : 4 } : null },
      seedsNode(b[p], { seed: p, fresh: o.fresh === p ? b[p] - 1 : null, sd: big ? '19%' : '4.6%', max: 34, rx: big ? 30 : 46, ry: big ? 42 : 30, fit: big ? 20 : 30 }));
  };
  const cells = [];
  L.top.forEach((p, c) => cells.push(pit(p, 1, c)));
  L.bottom.forEach((p, c) => cells.push(pit(p, 2, c)));
  return el('div', { class: `mc-board ${phone ? 'phone' : 'tv'}` },
    store(L.theirs, 'left'), cells, store(L.mine, 'right'),
    o.hand ? el('div', { class: 'mc-hand' }, `${o.hand} in hand`) : null);
}
