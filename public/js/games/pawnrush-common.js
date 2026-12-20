// Pawn Rush — shared board art (SVG), cards and wording for the TV and phone renderers.
import { el } from '../net.js';

export const N = 60, PER = 15, START = -1, LANE = 100, HOME = 200;
export const FALLBACK = ['#e0583c', '#3c9be0', '#f6e7bf', '#4fc08d'];
const SLIDE_DEF = [[5, 7], [10, 13]];
const NS = 'http://www.w3.org/2000/svg';
const STEP_MS = 300, DIRECT_MS = 700;

export const CARD_INFO = {
  1: ['1', 'Leave Start or move 1'], 2: ['2', 'Leave Start or move 2, then draw again'], 3: ['3', 'Move 3'], 4: ['4', 'Move back 4'],
  5: ['5', 'Move 5'], 7: ['7', 'Move 7, or split it between two pawns'], 8: ['8', 'Move 8'], 10: ['10', 'Move 10, or back 1'],
  11: ['11', 'Move 11, or swap with a rival'], 12: ['12', 'Move 12'], B: ['Bump', 'A pawn from Start replaces any rival on the track'],
};
export const cardWord = (c) => (c === 'B' ? 'Bump' : String(c));

// ---- geometry (cell units, board is 16 x 16) ----------------------------------------
export function trackXY(idx) {
  idx = ((idx % N) + N) % N;
  if (idx < 15) return [idx + 0.5, 0.5];
  if (idx < 30) return [15.5, idx - 15 + 0.5];
  if (idx < 45) return [15.5 - (idx - 30), 15.5];
  return [0.5, 15.5 - (idx - 45)];
}
function rot(s, x, y) { for (let k = 0; k < s; k++) { const nx = 16 - y; y = x; x = nx; } return [x, y]; }
const SLOT = [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]];
export const START_C = [5.25, 2.95], HOME_C = [2.5, 7.3];
export function posXY(sector, pos, i) {
  if (pos === START) { const [ox, oy] = SLOT[i]; return rot(sector, START_C[0] + ox, START_C[1] + oy); }
  if (pos === HOME) { const [ox, oy] = SLOT[i]; return rot(sector, HOME_C[0] + ox * 0.62, HOME_C[1] + oy * 0.62); }
  if (pos >= LANE) return rot(sector, 2.5, 1.5 + (pos - LANE));
  return trackXY(pos);
}

function S(tag, attrs = {}, ...kids) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) n.setAttribute(k, v);
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) n.append(k.nodeType ? k : document.createTextNode(String(k)));
  return n;
}

// ---- cards (HTML) -------------------------------------------------------------------
export const CSS = `
.pr-card { font-family: var(--serif); position: relative; width: var(--pr-cw, 190px); aspect-ratio: 5 / 7; border-radius: 16px; background: #f4ecd6; color: #2a2a2a; box-shadow: 0 10px 26px rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; flex-direction: column; overflow: hidden; border: 4px solid #fff9e8; outline: 2px solid #8a1a20; outline-offset: -2px; }
.pr-card::before { content: ''; position: absolute; inset: 7px; border-radius: 11px; border: 2px solid var(--pr-acc, #b9ad8c); background: repeating-linear-gradient(45deg, transparent 0 14px, rgba(0,0,0,.035) 14px 15px), repeating-linear-gradient(-45deg, transparent 0 14px, rgba(0,0,0,.035) 14px 15px); }
.pr-card .n { position: relative; font-family: var(--serif); font-weight: 800; font-size: calc(var(--pr-cw, 190px) * .56); line-height: 1; color: var(--pr-acc, #2a2a2a); }
.pr-card.word .n { font-size: calc(var(--pr-cw, 190px) * .3); }
.pr-card .c { position: absolute; font-weight: 800; font-size: calc(var(--pr-cw, 190px) * .13); color: var(--pr-acc, #2a2a2a); }
.pr-card .c.tl { top: 11px; left: 15px; } .pr-card .c.br { bottom: 11px; right: 15px; transform: rotate(180deg); }
.pr-card.back { background: #a3191f; --pr-acc: #f6e7bf; }
.pr-card.back::before { background: repeating-linear-gradient(45deg, transparent 0 12px, rgba(246,231,191,.25) 12px 14px), repeating-linear-gradient(-45deg, transparent 0 12px, rgba(246,231,191,.25) 12px 14px); }
.pr-card.dir-back { --pr-acc: #c2402a; } .pr-card.special { --pr-acc: #a8741a; } .pr-card.swap { --pr-acc: #2a6aa8; }
.pr-card.b { --pr-acc: #7a2fa0; }
@keyframes prflip { from { transform: rotateY(90deg) scale(.9); opacity: 0; } to { transform: none; opacity: 1; } }
.pr-card.fresh { animation: prflip .38s ease-out; }
.pr-pulse { animation: prpulse .9s ease-in-out infinite alternate; }
@keyframes prpulse { from { opacity: .35; } to { opacity: 1; } }
`;
export function cardEl(card, opts = {}) {
  if (!card) return el('div', { class: 'pr-card back', style: opts.style || null });
  const [face, cap] = CARD_INFO[card];
  const cls = card === '4' ? 'dir-back' : card === 'B' ? 'b' : card === '11' ? 'swap' : (card === '7' || card === '10' || card === '2' || card === '1') ? 'special' : '';
  return el('div', { class: `pr-card ${cls}${face.length > 2 ? ' word' : ''}${opts.fresh ? ' fresh' : ''}`, title: cap, style: opts.style || null },
    el('span', { class: 'c tl' }, card === 'B' ? '★' : face), el('span', { class: 'n' }, face), el('span', { class: 'c br' }, card === 'B' ? '★' : face));
}

// ---- wording ---------------------------------------------------------------------------
const uniq = (a) => [...new Set(a)];
export function describe(last, name) {
  if (!last) return '';
  const who = name(last.by), c = cardWord(last.card);
  if (last.none) return `${who} drew ${c}: no move possible${last.again ? ', draws again' : ''}`;
  if (last.drew) return `${who} drew ${c}`;
  const m = last.move; let t;
  if (!m) return `${who} drew ${c}`;
  if (m.k === 'out') t = `brought pawn ${m.p + 1} out of Start`;
  else if (m.k === 'fwd') t = `moved pawn ${m.p + 1} forward ${m.n}`;
  else if (m.k === 'back') t = `moved pawn ${m.p + 1} back ${m.n}`;
  else if (m.k === 'split') t = `split the 7: pawn ${m.a.p + 1} forward ${m.a.n}, pawn ${m.b.p + 1} forward ${m.b.n}`;
  else if (m.k === 'swap') t = `swapped with ${name(m.tp)}`;
  else if (m.k === 'bump') t = `bumped ${name(m.tp)} with pawn ${m.p + 1}`;
  const fx = last.fx || { bump: [] };
  const rivals = uniq(fx.bump.filter(b => b.pid !== last.by).map(b => name(b.pid)));
  if (fx.slide) t += ' and slid';
  if (rivals.length && m.k !== 'bump') t += `, bumping ${rivals.join(' and ')}`;
  else if (rivals.length && fx.slide) t += `, bumping ${rivals.join(' and ')}`;
  if (fx.bump.some(b => b.pid === last.by)) t += ' (own pawn bumped too)';
  if (fx.home) t += fx.home > 1 ? ', two pawns Home' : ', reaching Home';
  if (last.again) t += ', draws again';
  return `${who} drew ${c} and ${t}`;
}
export function moveLabel(m, name) {
  const tags = [];
  const fx = m.fx || { bump: [] };
  const rivals = uniq(fx.bump.map(p => name(p)));
  if (rivals.length) tags.push(`Bumps ${rivals.join(' and ')}`);
  if (fx.self) tags.push('Bumps your own pawn!');
  if (fx.slide) tags.push('Slide!');
  if (fx.home) tags.push('Home!');
  let title;
  if (m.k === 'out') title = `Pawn ${m.p + 1}: leave Start`;
  else if (m.k === 'fwd') title = `Pawn ${m.p + 1}: ${m.n} forward`;
  else if (m.k === 'back') title = `Pawn ${m.p + 1}: ${m.n} back`;
  else if (m.k === 'swap') title = `Pawn ${m.p + 1}: swap with ${name(m.tp)}'s pawn ${m.ti + 1}`;
  else if (m.k === 'bump') { title = `Bump ${name(m.tp)}'s pawn ${m.ti + 1}`; tags.length = 0; tags.push(`Pawn ${m.p + 1} takes its place`); }
  else title = `Pawn ${m.a.p + 1}: ${m.a.n}  +  Pawn ${m.b.p + 1}: ${m.b.n}`;
  return { title, sub: tags.join(' · ') };
}

// ---- board -----------------------------------------------------------------------------
function pawnShape(color, num) {
  return [
    S('ellipse', { cx: 0, cy: 0.3, rx: 0.34, ry: 0.13, fill: '#000', opacity: 0.35 }),
    S('path', { d: 'M-0.3 0.3 Q-0.27 0 -0.11 -0.1 L0.11 -0.1 Q0.27 0 0.3 0.3 Z', fill: color, stroke: '#07151b', 'stroke-width': 0.06, 'stroke-linejoin': 'round' }),
    S('ellipse', { cx: 0, cy: -0.09, rx: 0.17, ry: 0.06, fill: color, stroke: '#07151b', 'stroke-width': 0.05 }),
    S('circle', { cx: 0, cy: -0.25, r: 0.17, fill: color, stroke: '#07151b', 'stroke-width': 0.06 }),
    S('ellipse', { cx: -0.06, cy: -0.31, rx: 0.06, ry: 0.04, fill: '#fff', opacity: 0.5 }),
    num ? S('text', { x: 0, y: 0.24, 'text-anchor': 'middle', 'font-size': 0.27, 'font-weight': 800, fill: '#fff', stroke: '#07151b', 'stroke-width': 0.05, 'paint-order': 'stroke', 'font-family': 'sans-serif' }, num) : null,
  ];
}

// The board keeps its SVG between renders so pawns can walk instead of jumping.
const isDirect = (a) => !!(a.late || a.direct || a.path.includes(START));
export function makeBoard({ numbers = true } = {}) {
  const svg = S('svg', { viewBox: '-0.2 -0.2 16.4 16.4', class: 'pr-board', preserveAspectRatio: 'xMidYMid meet', style: 'display:block;width:100%;height:100%' });
  const gStatic = S('g'), gCentre = S('g'), gGhost = S('g'), gPawns = S('g');
  svg.append(gStatic, gCentre, gGhost, gPawns);
  const pawns = new Map();
  const B = { node: svg, colorKey: null, animSeq: undefined, deckKey: null };

  function drawStatic(cols) {
    gStatic.replaceChildren();
    gStatic.append(
      S('rect', { x: -0.2, y: -0.2, width: 16.4, height: 16.4, rx: 0.6, fill: '#f1e3bd' }),
      S('defs', {}, (() => { const g = S('radialGradient', { id: 'prbg', cx: '50%', cy: '40%', r: '75%' }); g.append(S('stop', { offset: '0', 'stop-color': '#c0303a' }), S('stop', { offset: '1', 'stop-color': '#7c1419' })); return g; })()),
      S('rect', { x: 1.0, y: 1.1, width: 14.2, height: 14.2, rx: 0.5, fill: 'rgba(0,0,0,.4)' }),
      S('rect', { x: 0.9, y: 0.9, width: 14.2, height: 14.2, rx: 0.5, fill: 'url(#prbg)', stroke: '#e8d3a0', 'stroke-width': 0.12 }));
    for (let s = 0; s < 4; s++) {
      const c = cols[s], g = S('g');
      const [sx, sy] = rot(s, START_C[0], START_C[1]);
      g.append(S('circle', { cx: sx, cy: sy, r: 1.45, fill: c, opacity: 0.2 }), S('circle', { cx: sx, cy: sy, r: 1.45, fill: 'none', stroke: c, 'stroke-width': 0.1 }));
      for (let i = 0; i < 4; i++) { const [px, py] = posXY(s, START, i); g.append(S('circle', { cx: px, cy: py, r: 0.38, fill: '#000', opacity: 0.28 })); }
      for (let k = 0; k < 5; k++) {
        const [x, y] = rot(s, 2.5, 1.5 + k);
        g.append(S('rect', { x: x - 0.45, y: y - 0.45, width: 0.9, height: 0.9, rx: 0.16, fill: c, opacity: 0.38, stroke: c, 'stroke-width': 0.06 }));
        const a = [x, y];
        g.append(S('path', { d: 'M-0.16 -0.1 L0 0.1 L0.16 -0.1', fill: 'none', stroke: '#fff', 'stroke-width': 0.07, opacity: 0.55, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: `translate(${a[0]} ${a[1]}) rotate(${s * 90})` }));
      }
      const [hx, hy] = rot(s, HOME_C[0], HOME_C[1]);
      g.append(S('circle', { cx: hx, cy: hy, r: 1.05, fill: c, opacity: 0.35 }), S('circle', { cx: hx, cy: hy, r: 1.05, fill: 'none', stroke: c, 'stroke-width': 0.1 }),
        S('path', { d: 'M-0.55 0.08 L0 -0.4 L0.55 0.08 M-0.4 0 L-0.4 0.5 L0.4 0.5 L0.4 0', fill: 'none', stroke: '#fff', 'stroke-width': 0.08, opacity: 0.35, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', transform: `translate(${hx} ${hy - 0.95})` }));
      gStatic.append(g);
    }
    for (let i = 0; i < N; i++) {
      const [x, y] = trackXY(i), s = Math.floor(i / PER), local = i % PER;
      let fill = '#efe6d0', stroke = '#b9ad8c', sw = 0.04, extra = null;
      let slideOf = null;
      for (const [a, b] of SLIDE_DEF) if (local >= a && local <= b) slideOf = { a, b };
      if (slideOf) { fill = cols[s]; stroke = '#3a0a0a'; sw = 0.05; }
      gStatic.append(S('rect', { x: x - 0.42, y: y - 0.36, width: 0.9, height: 0.9, rx: 0.14, fill: 'rgba(0,0,0,.35)' }), S('rect', { x: x - 0.45, y: y - 0.45, width: 0.9, height: 0.9, rx: 0.14, fill, stroke, 'stroke-width': sw }), S('rect', { x: x - 0.4, y: y - 0.42, width: 0.8, height: 0.28, rx: 0.12, fill: '#fff', opacity: 0.22 }));
      if (slideOf) {
        const head = local === slideOf.a, tail = local === slideOf.b;
        gStatic.append(S('g', { transform: `translate(${x} ${y}) rotate(${s * 90})` },
          S('path', { d: 'M-0.2 -0.22 L0.12 0 L-0.2 0.22', fill: 'none', stroke: '#fff', 'stroke-width': 0.1, opacity: head ? 1 : 0.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
          head ? S('circle', { cx: -0.28, cy: 0, r: 0.07, fill: '#fff' }) : null,
          tail ? S('path', { d: 'M0.28 -0.3 L0.28 0.3', stroke: '#fff', 'stroke-width': 0.08, opacity: 0.8 }) : null));
      }
      if (local === 4) gStatic.append(S('rect', { x: x - 0.45, y: y - 0.45, width: 0.9, height: 0.9, rx: 0.14, fill: 'none', stroke: cols[s], 'stroke-width': 0.14 }), S('circle', { cx: x, cy: y, r: 0.12, fill: cols[s] }));
      if (local === 2) { gStatic.append(S('path', { d: 'M-0.16 -0.12 L0 0.12 L0.16 -0.12', fill: 'none', stroke: cols[s], 'stroke-width': 0.1, 'stroke-linecap': 'round', transform: `translate(${x} ${y}) rotate(${s * 90})` })); }
    }
    gStatic.append(S('text', { x: 8, y: 6.15, 'text-anchor': 'middle', 'font-size': 1.05, 'font-weight': 800, 'letter-spacing': 0.14, fill: '#f6e7bf', 'font-family': 'inherit' }, 'PAWN RUSH'),
      S('path', { d: 'M5.6 6.5 H10.4', stroke: '#f6e7bf', 'stroke-width': 0.06, opacity: 0.6 }));
  }

  function drawCentre(v) {
    gCentre.replaceChildren();
    const key = `${v.deckLeft}|${v.card}|${v.seq}`;
    const deck = S('g', { transform: 'translate(6.35 9.2)' }, S('rect', { x: -0.95, y: -1.3, width: 1.9, height: 2.6, rx: 0.2, fill: '#4a0a0d', stroke: '#f6e7bf', 'stroke-width': 0.07, transform: 'translate(0.12 0.12)' }),
      S('rect', { x: -0.95, y: -1.3, width: 1.9, height: 2.6, rx: 0.2, fill: '#a3191f', stroke: '#f6e7bf', 'stroke-width': 0.07 }),
      S('path', { d: 'M0 -0.7 L0.5 0 L0 0.7 L-0.5 0 Z', fill: 'none', stroke: '#f6e7bf', 'stroke-width': 0.07 }),
      S('text', { x: 0, y: 1.9, 'text-anchor': 'middle', 'font-size': 0.42, fill: '#f6e7bf', 'font-family': 'inherit' }, `${v.deckLeft} left`));
    gCentre.append(deck);
    const info = v.card ? CARD_INFO[v.card] : null;
    if (info) {
      const acc = v.card === '4' ? '#c2402a' : v.card === 'B' ? '#7a2fa0' : v.card === '11' ? '#2a6aa8' : '#2a2a2a';
      gCentre.append(S('g', { transform: 'translate(9.65 9.2)' }, S('rect', { x: -0.95, y: -1.3, width: 1.9, height: 2.6, rx: 0.2, fill: '#f4ecd6', stroke: '#fff', 'stroke-opacity': 0.4, 'stroke-width': 0.06 }),
        S('rect', { x: -0.8, y: -1.15, width: 1.6, height: 2.3, rx: 0.14, fill: 'none', stroke: acc, 'stroke-width': 0.05, opacity: 0.6 }),
        S('text', { x: 0, y: info[0].length > 2 ? 0.2 : 0.46, 'text-anchor': 'middle', 'font-size': info[0].length > 2 ? 0.62 : 1.45, 'font-weight': 800, fill: acc, 'font-family': 'inherit' }, info[0])));
    }
    B.deckKey = key;
  }

  B.update = function (v, o = {}) {
    const cols = [0, 1, 2, 3].map(s => (o.sectorColor && o.sectorColor[s]) || FALLBACK[s]);
    const ck = cols.join();
    if (ck !== B.colorKey) { B.colorKey = ck; drawStatic(cols); }
    drawCentre(v);
    const seqChanged = B.animSeq !== v.seq;
    const doAnim = o.animate !== false && B.animSeq !== undefined && seqChanged && v.last && v.last.anims;
    B.animSeq = v.seq;
    const animOf = new Map();
    if (doAnim) for (const a of v.last.anims) animOf.set(`${a.pid}:${a.i}`, a);
    // stop whatever is still moving, then plan new walks
    // (a redraw of the same view, e.g. picking a move on the phone, must not cut a walk short)
    for (const pw of pawns.values()) { if (!seqChanged && pw.raf) continue; if (pw.raf) cancelAnimationFrame(pw.raf); pw.raf = 0; pw.x = pw.tx; pw.y = pw.ty; }
    let moverMs = 0;
    for (const a of animOf.values()) if (!a.late) moverMs = Math.max(moverMs, (a.path.length - 1) * (isDirect(a) ? DIRECT_MS : STEP_MS));
    const live = new Set();
    for (const id of v.order) {
      const s = v.sector[id], col = (o.colorOf && o.colorOf(id)) || cols[s];
      v.pawns[id].forEach((pos, i) => {
        const key = `${id}:${i}`; live.add(key);
        let pw = pawns.get(key);
        if (!pw) {
          pw = { key, pid: id, i, g: S('g'), x: 0, y: 0, tx: 0, ty: 0, raf: 0, col: null };
          pw.hit = S('circle', { r: 0.62, fill: '#fff', opacity: 0.001, style: 'cursor:pointer' });
          pw.ring = S('circle', { r: 0.56, fill: 'none', stroke: '#ffd45a', 'stroke-width': 0.1, class: 'pr-pulse' });
          pw.body = S('g');
          pw.g.append(pw.ring, pw.body, pw.hit);
          const [x, y] = posXY(s, pos, i); pw.x = pw.tx = x; pw.y = pw.ty = y; 
          pawns.set(key, pw); gPawns.append(pw.g);
        }
        if (pw.col !== col) { pw.col = col; pw.body.replaceChildren(...pawnShape(col, numbers ? String(i + 1) : null)); }
        const [tx, ty] = posXY(s, pos, i); pw.tx = tx; pw.ty = ty;
        const hl = o.highlight && o.highlight.has(key);
        pw.ring.setAttribute('visibility', hl ? 'visible' : 'hidden');
        pw.hit.onclick = o.onPawn && hl ? () => o.onPawn(id, i) : null;
        pw.hit.style.pointerEvents = o.onPawn && hl ? 'all' : 'none';
        const an = animOf.get(key);
        if (an && an.path.length > 1) {
          const pts = an.path.map(p => posXY(s, p, i));
          const direct = isDirect(an);
          gPawns.append(pw.g);
          walk(pw, pts, an.late ? moverMs : 0, direct ? DIRECT_MS : STEP_MS, direct);
        } else if (seqChanged || !pw.raf) place(pw, pw.tx, pw.ty);
      });
    }
    for (const [k, pw] of pawns) if (!live.has(k)) { pw.g.remove(); pawns.delete(k); }
    gGhost.replaceChildren();
    for (const gh of o.ghosts || []) {
      const [x, y] = posXY(gh.sector, gh.pos, gh.i || 0);
      gGhost.append(S('circle', { cx: x, cy: y, r: 0.55, fill: '#ffd45a', 'fill-opacity': 0.25, stroke: '#ffd45a', 'stroke-width': 0.1, 'stroke-dasharray': '0.22 0.14', class: 'pr-pulse' }));
    }
    return { moverMs };
  };
  function place(pw, x, y) { pw.x = x; pw.y = y; pw.g.setAttribute('transform', `translate(${x} ${y})`); }
  function walk(pw, pts, delay, segMs, direct) {
    place(pw, pts[0][0], pts[0][1]);
    const t0 = performance.now() + delay, total = segMs * (pts.length - 1);
    const frame = (now) => {
      const t = now - t0;
      if (t < 0) { pw.raf = requestAnimationFrame(frame); return; }
      if (t >= total) { pw.raf = 0; place(pw, pw.tx, pw.ty); return; }
      const k = Math.min(pts.length - 2, Math.floor(t / segMs)), u = (t - k * segMs) / segMs;
      const e = direct ? u * u * (3 - 2 * u) : u;
      const x = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * e, y = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * e - (direct ? 0.25 * Math.sin(Math.PI * u) : 0.22 * Math.sin(Math.PI * u));
      pw.g.setAttribute('transform', `translate(${x} ${y})`);
      pw.raf = requestAnimationFrame(frame);
    };
    pw.raf = requestAnimationFrame(frame);
  }
  return B;
}

export function sectorColors(v, P) {
  const out = FALLBACK.slice(), byId = {};
  const rgb = (h) => [1, 3, 5].map(i => parseInt(String(h).slice(i, i + 2), 16) || 0);
  const dist = (x, y) => { const a = rgb(x), b = rgb(y); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };
  const used = v.order.map(id => { const p = P.get(id); return p && p.kind !== 'cpu' ? p.color : null; }).filter(Boolean);
  for (const id of v.order) {
    const p = P.get(id);
    let col = p && p.kind !== 'cpu' && p.color;
    if (!col) { // a computer seat: keep its sector colour unless it looks like someone's (cream vanishes into the track, so skip it)
      col = FALLBACK[v.sector[id]];
      if (col === FALLBACK[2] || used.some(u => dist(u, col) < 90)) {
        const pool = FALLBACK.filter(c => c !== FALLBACK[2]);
        col = pool.map(c => ({ c, d: Math.min(...used.map(u => dist(u, c)), 999) })).sort((x, y) => y.d - x.d)[0].c;
      }
      used.push(col);
    }
    out[v.sector[id]] = col; byId[id] = col;
  }
  return { sectorColor: out, colorOf: (id) => byId[id] };
}
