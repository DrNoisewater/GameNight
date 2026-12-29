// Landlords — TV: the board of Marlow Bay with animated tokens, owners, houses, cash panel and the current card.
import { el, put, morph, dieFace } from '../net.js';
import { CSS, GCOL, money, colorOf, SHAPES, svg, tokenIcon, sqPos, eventText, deed } from './landlord-common.js';

const css = CSS + `
.llt { display: flex; gap: 30px; height: 100%; align-items: flex-start; }
.llt-board { position: relative; width: 840px; height: 840px; flex-shrink: 0; }
.llt-board > svg { display: block; width: 840px; height: 840px; border-radius: 18px; box-shadow: 0 16px 44px rgba(0,0,0,.5); }
.llt-tg { transition: transform .3s ease-in-out; }
.llt-hop { animation: llhop .3s ease-out; }
@keyframes llhop { 45% { transform: translateY(-14px) scale(1.12, .9); } 100% { transform: none; } }
.llt-fly { animation: llfly 2s ease-out forwards; font-family: var(--serif); font-weight: 800; font-size: 30px; stroke: #10211b; stroke-width: 7px; paint-order: stroke; text-anchor: middle; }
@keyframes llfly { from { transform: translateY(0); opacity: 1; } 75% { opacity: 1; } to { transform: translateY(-60px); opacity: 0; } }
.llt-c { position: absolute; left: 105px; top: 105px; width: 630px; height: 630px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 14px 18px 18px; pointer-events: none; }
.llt-title { text-align: center; line-height: 1; }
.llt-title b { display: block; font-family: var(--serif); font-size: 46px; font-weight: 800; letter-spacing: 5px; color: #f6e3a6; text-shadow: 0 3px 0 rgba(0,0,0,.35); }
.llt-title span { font-size: 15px; letter-spacing: 4px; text-transform: uppercase; color: #a9d4c2; font-weight: 700; }
.llt-slot { flex: 1; display: flex; align-items: center; justify-content: center; width: 100%; min-height: 0; }
.llt-slot .ll-deed { width: 300px; }
.llt-note { margin-top: 8px; text-align: center; font-size: 19px; font-weight: 700; color: #f6e3a6; }
.llt-card { width: 380px; background: #fbf5e0; color: #171f1b; border-radius: 16px; box-shadow: 0 14px 30px rgba(0,0,0,.5); overflow: hidden; transform: rotate(-2deg); animation: lltCard .5s var(--ease) both; }
@keyframes lltCard { from { transform: translateY(40px) rotate(6deg) scale(.8); opacity: 0; } to { transform: rotate(-2deg); opacity: 1; } }
.llt-card h4 { margin: 0; padding: 10px 14px; font-family: var(--serif); font-size: 22px; letter-spacing: 2px; text-transform: uppercase; text-align: center; color: #fff; }
.llt-card.luck h4 { background: #e08a1e; } .llt-card.hall h4 { background: #3a63c4; }
.llt-card p { margin: 0; padding: 18px 20px 22px; font-size: 25px; line-height: 1.25; font-weight: 600; text-align: center; }
.llt-auc { display: flex; gap: 22px; align-items: center; }
.llt-auc .big { font-family: var(--serif); font-size: 62px; font-weight: 800; color: #f6e3a6; line-height: 1; font-variant-numeric: tabular-nums; }
.llt-auc .lab { font-size: 14px; letter-spacing: 2px; text-transform: uppercase; color: #a9d4c2; font-weight: 700; margin-top: 12px; }
.llt-auc .who { font-size: 24px; font-weight: 700; }
.llt-auc .t { font-family: var(--serif); font-size: 44px; font-weight: 800; }
.llt-auc .t.low { color: #ff8f7a; }
.llt-dice { display: flex; gap: 22px; margin: 6px 0; }
.llt-side { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12px; height: 100%; }
.llt-head { display: flex; justify-content: space-between; align-items: baseline; }
.llt-ttl { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); }
.llt-meta { font-size: 18px; color: var(--mint); font-weight: 600; }
/* Status always takes two lines and the sub line one, so the players and log below never jump between turns. */
.llt-status { font-family: var(--serif); font-size: 38px; font-weight: 700; line-height: 1.08; height: 2.16em; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.llt-sub { font-size: 18px; color: var(--mint); margin-top: 4px; height: 24px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.llt-pl { display: flex; flex-direction: column; gap: 8px; }
.llt-p { display: flex; align-items: center; gap: 14px; background: var(--panel); border: 2px solid transparent; border-radius: 16px; padding: 8px 16px; }
.llt-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.llt-p.out { opacity: .4; }
.llt-p .nm { font-weight: 800; font-size: 22px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.llt-p .sub { font-size: 13.5px; color: var(--mint); margin-top: 1px; white-space: nowrap; }
.llt-p.on .sub { color: var(--ink-soft); }
.llt-p .mid { flex: 1; min-width: 0; }
.llt-p .cash { font-family: var(--serif); font-size: 32px; font-weight: 800; font-variant-numeric: tabular-nums; }
.llt-pips { display: flex; flex-wrap: wrap; gap: 3px; margin-top: 4px; min-height: 12px; }
.llt-pips i { width: 12px; height: 12px; border-radius: 3px; display: block; box-sizing: border-box; }
.llt-pips i.m { background: transparent !important; border: 2px solid; }
.llt-log { background: var(--panel); border-radius: 16px; padding: 10px 16px; box-shadow: inset 0 0 0 1px var(--line); display: flex; flex-direction: column; gap: 3px; min-height: 0; overflow: hidden; }
.llt-log div { font-size: 16.5px; color: var(--cream); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; opacity: .75; }
.llt-log div:last-child { opacity: 1; font-weight: 700; }
.llt-log .tr { color: var(--gold); opacity: 1; }
.llt-ttl { align-self: flex-start; color: #2a1a00; background: linear-gradient(#f6dc86, #c99a2a); padding: 4px 18px; border-radius: 6px; border: 2px solid #7a5a10; box-shadow: 0 3px 0 rgba(0,0,0,.35); letter-spacing: 1px; }
.llt-head { align-items: center; }
.llt-p { background: #e4eccb; color: #1d3a22; border: 3px double #3a6b3a; border-radius: 8px; box-shadow: 0 3px 0 rgba(0,0,0,.3); }
.llt-p .sub { color: #4a6a4a; } .llt-p .cash { color: #1f5a2a; text-shadow: 1px 1px 0 rgba(255,255,255,.6); }
.llt-p.on { background: #fff4c4; border: 3px solid #c08f1a; box-shadow: 0 0 0 3px rgba(var(--gold-rgb), .55), 0 3px 0 rgba(0,0,0,.3); } .llt-p.on .sub { color: #6b5a2a; } .llt-p.on .cash { color: #17501f; }
.llt-log { background: #f6efd8 repeating-linear-gradient(0deg, transparent 0 25px, rgba(60,90,140,.18) 25px 26px); border: 0; border-left: 8px solid #c0463a; border-radius: 6px; box-shadow: 0 4px 0 rgba(0,0,0,.3); }
.llt-log div { color: #3a2f1a; opacity: .8; } .llt-log .tr { color: #8a2a1a; }
.llt-status { text-shadow: 0 3px 0 rgba(0,0,0,.3); }
`;
function ensureCss() { if (!document.getElementById('ll-tv-css')) document.head.append(el('style', { id: 'll-tv-css' }, css)); }

const S = { caps: [], rolling: false, faces: null, again: null, wrap: null, svg: null, cells: [], toks: {}, disp: {}, mseq: null, rseq: null, seq: null, queue: [], running: false, v: null, center: null, pot: null, ctx: null };

// ---- building the board (once) ------------------------------------------------------------------
function lines(n) {
  const w = n.split(' ');
  if (w.length === 1 || n.length <= 9) return [n];
  let best = 0, gap = 99;
  for (let k = 1; k < w.length; k++) { const d = Math.abs(w.slice(0, k).join(' ').length - w.slice(k).join(' ').length); if (d < gap) { gap = d; best = k; } }
  return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
}
let FLIP = false; // top-row squares are turned half way round; their words are turned back so they read upright
const txt = (s, x, y, size, attrs = {}) => svg('text', { x, y, 'font-size': size, 'text-anchor': 'middle', 'font-weight': 800, fill: '#18241f', 'font-family': 'Inter, sans-serif', ...(FLIP && !attrs.transform ? { transform: `rotate(180 ${x} ${y - size * 0.3})` } : {}), ...attrs }, s);
function glyph(b) {
  const st = { fill: 'none', stroke: '#24372f', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
  if (b.t === 'tram') return svg('g', st, svg('path', { d: 'M-15 -8H15V10H-15Z' }), svg('path', { d: 'M-9 -2h6v6h-6zM3 -2h6v6h-6z' }), svg('path', { d: 'M-6 -8L-8 -16H8L6 -8M-10 10v4M10 10v4' }));
  if (b.t === 'util') return b.n === 'Tidal Power'
    ? svg('path', { ...st, d: 'M4 -17L-9 3H0L-4 17L10 -5H2Z', fill: '#f1cf3d' })
    : svg('path', { ...st, d: 'M0 -17C8 -5 13 1 13 8A13 13 0 0 1 -13 8C-13 1 -8 -5 0 -17Z', fill: '#8fd3ee' });
  if (b.t === 'luck') return svg('g', {}, svg('circle', { r: 17, fill: '#f29a3a', stroke: '#24372f', 'stroke-width': 3 }), txt('?', 0, 9, 26, { fill: '#fff' }));
  if (b.t === 'hall') return svg('path', { ...st, d: 'M-17 15V-1L0 -15L17 -1V15ZM-5 15V4h10v11', fill: '#9fb5f0' });
  if (b.t === 'tax') return svg('g', {}, svg('circle', { r: 16, fill: '#f1cf3d', stroke: '#24372f', 'stroke-width': 3 }), txt('$', 0, 8, 22));
  return null;
}
function drawCell(i, b) {
  const p = sqPos(i), g = svg('g', { transform: `translate(${p.x} ${p.y}) rotate(${p.rot})` });
  const ref = {};
  FLIP = p.rot === 180;
  if (p.corner) {
    g.append(svg('rect', { x: -60, y: -60, width: 120, height: 120, fill: 'url(#llpaper)', stroke: '#35493f', 'stroke-width': 1.5 }));
    if (b.t === 'start') {
      g.append(svg('path', { d: 'M38 0H-32M-14 -20L-34 0L-14 20', fill: 'none', stroke: '#d9453b', 'stroke-width': 11, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: 'translate(0 -10)' }),
        txt('OPENING DAY', 0, 28, 14.5), txt('Collect $200', 0, 46, 13, { 'font-weight': 600 }));
    } else if (b.t === 'jail') {
      g.append(svg('rect', { x: -52, y: -52, width: 66, height: 66, fill: '#f29a3a', stroke: '#35493f', 'stroke-width': 2 }),
        svg('path', { d: 'M-38 -46V8M-24 -46V8M-10 -46V8M4 -46V8', stroke: '#35493f', 'stroke-width': 4 }),
        txt('HOLDING CELLS', -4, 33, 11), txt('Just visiting', -2, 52, 11, { 'font-weight': 600 }));
    } else if (b.t === 'park') {
      g.append(svg('path', { d: 'M-34 -4A34 26 0 0 1 34 -4Z', fill: '#d9453b', stroke: '#35493f', 'stroke-width': 2.5 }), svg('path', { d: 'M-24 -4V20M24 -4V20', stroke: '#35493f', 'stroke-width': 3 }),
        txt('MARKET DAY', 0, 38, 14), (ref.pot = txt('', 0, 54, 14, { fill: '#b0261b' })));
    } else {
      g.append(svg('path', { d: 'M-34 -34L34 34M34 -34L-34 34', stroke: '#d9453b', 'stroke-width': 0 }),
        svg('path', { d: 'M0 -42V0M-18 -22L0 -42L18 -22', fill: 'none', stroke: '#d9453b', 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: 'translate(0 0)' }),
        txt('STRAIGHT', 0, 24, 14), txt('TO CELLS', 0, 41, 14));
    }
    return { g, ref };
  }
  g.append(svg('rect', { x: -40, y: -60, width: 80, height: 120, fill: 'url(#llpaper)', stroke: '#35493f', 'stroke-width': 1.5 }));
  const nl = lines(b.n); if (FLIP) nl.reverse();
  if (b.t === 'prop') {
    g.append(svg('rect', { x: -40, y: -60, width: 80, height: 30, fill: GCOL[b.g], stroke: '#35493f', 'stroke-width': 1.5 }), svg('rect', { x: -40, y: -60, width: 80, height: 30, fill: 'url(#llgloss)' }));
    ref.hs = svg('g', {}); g.append(ref.hs);
    nl.forEach((l, k) => g.append(txt(l, 0, -10 + k * 16 - (nl.length === 1 ? -8 : 0), 14.5)));
  } else {
    const gl = glyph(b); if (gl) g.append(svg('g', { transform: `translate(0 -36)${FLIP ? ' rotate(180)' : ''}` }, gl));
    nl.forEach((l, k) => g.append(txt(l, 0, -6 + k * 15, 13.5)));
  }
  if (b.t === 'tax') g.append(txt(`Pay $${b.amt}`, 0, 46, 15));
  else if (buyableT(b)) {
    ref.price = txt(`$${b.p}`, 0, 47, 17, { 'font-weight': 700 }); g.append(ref.price);
    ref.pill = svg('g', { transform: 'translate(0 40)', display: 'none' }, svg('rect', { x: -34, y: -16, width: 68, height: 32, rx: 9, 'stroke-width': 2.5, stroke: 'rgba(0,0,0,.55)' }), svg('g', { class: 'ico' }), svg('text', { class: 'mtxt', x: 0, y: 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 800, fill: '#fff' }));
    g.append(ref.pill);
  } else if (b.t === 'luck') g.append(txt('Draw a card', 0, 46, 13, { 'font-weight': 600 }));
  else if (b.t === 'hall') g.append(txt('Draw a card', 0, 46, 13, { 'font-weight': 600 }));
  return { g, ref };
}
const buyableT = (b) => b.t === 'prop' || b.t === 'tram' || b.t === 'util';

function build(v) {
  const root = svg('svg', { viewBox: '0 0 960 960' });
  const stop = (o, c, a) => svg('stop', { offset: o, 'stop-color': c, 'stop-opacity': a == null ? 1 : a });
  root.append(svg('defs', {},
    svg('linearGradient', { id: 'llgloss', x1: 0, y1: 0, x2: 0, y2: 1 }, stop(0, '#fff', .5), stop(.5, '#fff', .08), stop(1, '#000', .18)),
    svg('linearGradient', { id: 'llpaper', x1: 0, y1: 0, x2: 1, y2: 1 }, stop(0, '#fbf7e8'), stop(1, '#e6dec3')),
    svg('radialGradient', { id: 'llsea', cx: '50%', cy: '45%', r: '70%' }, stop(0, '#2f7a68'), stop(.7, '#1d5645'), stop(1, '#143b30'))));
  root.append(svg('rect', { width: 960, height: 960, rx: 18, fill: '#16342b' }),
    svg('rect', { x: 120, y: 120, width: 720, height: 720, fill: 'url(#llsea)' }));
  // harbour waves in the middle
  const waves = svg('g', { fill: 'none', stroke: 'rgba(255,255,255,.1)', 'stroke-width': 3 });
  for (let k = 0; k < 12; k++) waves.append(svg('path', { d: `M120 ${150 + k * 58}q45 -22 90 0t90 0t90 0t90 0t90 0t90 0t90 0t90 0` }));
  root.append(waves);
  // little boats and a lighthouse so the harbour is not empty
  const boat = (x, y, c, r) => svg('g', { transform: `translate(${x} ${y}) rotate(${r})` }, svg('ellipse', { cx: 4, cy: 12, rx: 30, ry: 7, fill: 'rgba(0,0,0,.25)' }), svg('path', { d: 'M-28 0H28L20 14H-20Z', fill: c, stroke: '#0e211a', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }), svg('path', { d: 'M0 -34V0M0 -34L20 -6H0Z', fill: '#f4efde', stroke: '#0e211a', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
  root.append(boat(250, 330, '#d9453b', -4), boat(700, 610, '#3a63c4', 5), boat(690, 250, '#e0a21e', 3));
  root.append(svg('g', { transform: 'translate(240 700)' }, svg('ellipse', { cx: 6, cy: 34, rx: 40, ry: 9, fill: 'rgba(0,0,0,.3)' }), svg('path', { d: 'M-18 34L-10 -30H10L18 34Z', fill: '#f4efde', stroke: '#0e211a', 'stroke-width': 3, 'stroke-linejoin': 'round' }), svg('path', { d: 'M-14 8H14M-12 -12H12', stroke: '#d9453b', 'stroke-width': 7 }), svg('rect', { x: -12, y: -48, width: 24, height: 18, rx: 3, fill: '#f6d86a', stroke: '#0e211a', 'stroke-width': 3 }), svg('path', { d: 'M-16 -48L0 -62L16 -48Z', fill: '#d9453b', stroke: '#0e211a', 'stroke-width': 3, 'stroke-linejoin': 'round' })));
  S.cells = v.board.map((b, i) => { const c = drawCell(i, b); root.append(c.g); return c.ref; });
  S.tokG = svg('g', {}); S.fx = svg('g', {}); root.append(S.tokG, S.fx);
  S.svg = root;
  S.center = el('div', { class: 'llt-c' });
  S.wrap = el('div', { class: 'llt-board' }, root, S.center);
}

// ---- tokens --------------------------------------------------------------------------------------
const SLOTS = [[-17, -8], [0, -8], [17, -8], [-17, 12], [0, 12], [17, 12]];
function tokenEl(v, pid, ctx) {
  const idx = v.order.indexOf(pid);
  const color = ctx.players.get(pid)?.color || '#ddd';
  let t = S.toks[pid];
  if (!t) {
    const g = svg('g', { class: 'llt-tg' });
    const hopg = svg('g', {});
    const inner = svg('g', { transform: 'scale(1.2)' }, svg('ellipse', { cx: 1, cy: 14, rx: 15, ry: 5, fill: 'rgba(0,0,0,.45)' }), svg('path', { d: SHAPES[idx % SHAPES.length], stroke: '#0b1612', 'stroke-width': 3, 'stroke-linejoin': 'round' }),
      svg('ellipse', { cx: -4, cy: -8, rx: 5, ry: 3, fill: '#fff', opacity: .45 }),
      svg('path', { class: 'bars', d: 'M-9 -9V9M-3 -9V9M3 -9V9M9 -9V9', stroke: '#fff', 'stroke-width': 2.5, display: 'none' }));
    hopg.append(inner); g.append(hopg); S.tokG.append(g);
    t = S.toks[pid] = { g, hop: hopg, shape: inner.children[1], bars: inner.lastChild };
  }
  t.shape.setAttribute('fill', color);
  return t;
}
function placeTokens(v, ctx) {
  const bySq = {};
  for (const pid of v.order) {
    if (v.bankrupt[pid]) { if (S.toks[pid]) S.toks[pid].g.setAttribute('display', 'none'); continue; }
    const t = tokenEl(v, pid, ctx); t.g.removeAttribute('display');
    const sq = S.disp[pid] ?? v.pos[pid];
    const jailed = v.jail[pid] !== undefined && sq === 10;
    t.bars.setAttribute('display', jailed ? 'inline' : 'none');
    (bySq[sq + (jailed ? 'j' : '')] = bySq[sq + (jailed ? 'j' : '')] || []).push(pid);
  }
  for (const key of Object.keys(bySq)) {
    const sq = parseInt(key, 10), jailed = /j$/.test(key), p = sqPos(sq);
    bySq[key].forEach((pid, k) => {
      let [dx, dy] = SLOTS[k % 6];
      if (sq === 10) { if (jailed) { dx = -36 + (k % 3) * 17; dy = -38 + Math.floor(k / 3) * 20; } else { dx = 38; dy = -34 + k * 20; } }
      else if (p.corner) { dy += 6; }
      else dy += 8;
      const t = S.toks[pid], tf = `translate(${p.x + dx} ${p.y + dy})`;
      t.g.setAttribute('transform', tf); t.g.style.transform = `translate(${p.x + dx}px, ${p.y + dy}px)`;
    });
  }
}
function stepsOf(m) {
  if (m.mode === 'j') return [m.to];
  const out = []; let at = m.from; const dir = m.mode === 'b' ? -1 : 1;
  while (at !== m.to && out.length < 40) { at = (at + dir + 40) % 40; out.push(at); }
  return out;
}
const HOP_MS = 300, DICE_MS = 1500;
function runQueue(ctx) {
  if (S.running) return;
  const step = S.queue.shift();
  if (!step) {
    S.disp = {}; S.rolling = false;
    if (S.v) { placeTokens(S.v, ctx); flushCaps(); S.again && S.again(); }
    return;
  }
  S.running = true;
  if (step.dice) {
    S.rolling = true; S.again && S.again();
    try { ctx.sfx.rattle(); } catch (e) { /* sound is optional */ }
    const iv = setInterval(() => { S.faces = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]; paintDice(); }, 110);
    setTimeout(() => { clearInterval(iv); S.rolling = false; S.faces = null; S.again && S.again(); S.running = false; runQueue(ctx); }, step.wait);
    return;
  }
  S.disp[step.pid] = step.sq;
  if (S.v) placeTokens(S.v, ctx);
  if (step.tick) { const t = S.toks[step.pid]; if (t) { t.hop.classList.remove('llt-hop'); t.g.getBoundingClientRect(); t.hop.classList.add('llt-hop'); } }
  try { if (step.tick) ctx.sfx.tick(); } catch (e) { /* sound is optional */ }
  setTimeout(() => { S.running = false; runQueue(ctx); }, step.wait);
}
function paintDice() {
  const box = S.center && S.center.querySelector('.llt-dice');
  if (!box || !S.faces) return;
  box.replaceChildren(dieNode(S.faces[0], true), dieNode(S.faces[1], true));
}
// floating captions ("+$200", "-$60 rent") over the square they happened on, shown once the token has landed
function flushCaps() {
  const caps = S.caps; S.caps = [];
  caps.forEach((c, k) => setTimeout(() => {
    if (!S.fx) return;
    const p = sqPos(c.sq);
    const t = svg('text', { x: p.x, y: p.y - 30 - (k % 2) * 6, class: 'llt-fly', fill: c.up ? '#8be8a8' : c.up === false ? '#ff9b86' : '#f6e3a6' }); t.textContent = c.text;
    S.fx.append(t); setTimeout(() => t.remove(), 2100);
  }, k * 350));
}

// ---- painting owners, houses, centre ---------------------------------------------------------------
function paintCells(v, ctx) {
  v.board.forEach((b, i) => {
    const r = S.cells[i]; if (!r) return;
    if (r.pot) r.pot.textContent = v.jackpot && v.pot ? money(v.pot) : '';
    if (r.hs) {
      const h = v.hs[i]; r.hs.replaceChildren();
      if (h === 5) r.hs.append(svg('rect', { x: -22, y: -55, width: 44, height: 20, rx: 4, fill: '#d9453b', stroke: '#fff', 'stroke-width': 2 }));
      else for (let k = 0; k < h; k++) r.hs.append(svg('rect', { x: -33 + k * 17, y: -55, width: 14, height: 20, rx: 2, fill: '#3fa860', stroke: '#fff', 'stroke-width': 1.8 }));
    }
    if (r.pill) {
      const o = v.own[i];
      r.price.setAttribute('display', o ? 'none' : 'inline');
      r.pill.setAttribute('display', o ? 'inline' : 'none');
      if (o) {
        const col = ctx.players.get(o)?.color || '#ccc', idx = v.order.indexOf(o);
        r.pill.firstChild.setAttribute('fill', col);
        r.pill.firstChild.setAttribute('opacity', v.mort[i] ? '.45' : '1');
        const ico = r.pill.querySelector('.ico'); ico.replaceChildren(svg('path', { d: SHAPES[idx % SHAPES.length], fill: 'rgba(0,0,0,.35)', stroke: '#fff', 'stroke-width': 2, transform: 'scale(.7) translate(0 0)' }));
        r.pill.querySelector('.mtxt').textContent = v.mort[i] ? '' : '';
        ico.setAttribute('opacity', v.mort[i] ? '.35' : '1');
        r.pill.querySelector('.mtxt').textContent = v.mort[i] ? 'MORTGAGED' : '';
        r.pill.querySelector('.mtxt').setAttribute('font-size', 8);
        r.pill.querySelector('.mtxt').setAttribute('fill', '#18241f');
      }
    }
  });
}
function dieNode(n, rolling) {
  return el('div', { class: `ll-die${rolling ? ' rolling' : ''}` }, dieFace(n));
}
function centerInfo(v, name, ctx) {
  if (S.queue.length || S.running) return el('div', { class: 'llt-note', style: { fontSize: '30px' } }, S.rolling ? `${name(v.current)} rolls...` : 'On the move...');
  const lastRoll = [...v.log].reverse().find(e => e.k === 'roll');
  const cardFresh = v.card && (!lastRoll || v.card.seq > lastRoll.seq);
  if (v.auction) {
    const b = v.board[v.auction.sq];
    return el('div', { class: 'llt-auc' }, deed(b, v, v.auction.sq),
      el('div', {}, el('div', { class: 'lab' }, 'Top bid'), el('div', { class: 'big' }, v.auction.bidder ? money(v.auction.bid) : '—'),
        el('div', { class: 'who' }, v.auction.bidder ? name(v.auction.bidder) : 'No bids yet'), el('div', { class: 'lab' }, 'Time left'),
        el('div', { class: 't', 'data-ends': String(v.auction.ends), 'data-fmt': 's' }, '')));
  }
  if (cardFresh) return el('div', { class: `llt-card ${v.card.deck}`, 'data-k': 'c' + v.card.seq }, el('h4', {}, v.card.deck === 'luck' ? 'Lucky Break' : 'City Hall'), el('p', {}, v.card.text));
  const sq = v.buy ? v.buy.sq : v.pos[v.current];
  const b = v.board[sq];
  if (b && (b.t === 'prop' || b.t === 'tram' || b.t === 'util')) return el('div', {}, deed(b, v, sq), el('div', { class: 'llt-note' }, v.own[sq] ? `Owned by ${name(v.own[sq])}${v.mort[sq] ? ' (mortgaged)' : ''}` : v.buy ? 'For sale' : ''));
  return el('div', { class: 'llt-note', style: { fontSize: '30px' } }, b ? b.n : '');
}
function statusOf(v, name, ctx) {
  const cur = v.current, who = name(cur), cpu = ctx.players.get(cur)?.kind === 'cpu';
  const sqn = v.board[v.pos[cur]]?.n;
  switch (v.phase) {
    case 'roll': return [`${who} to roll`, v.jail[cur] !== undefined ? 'In the Holding Cells: pay, use a card, or roll for doubles' : cpu ? 'Thinking…' : 'Waiting for their phone'];
    case 'buy': return [`${who} can buy ${v.board[v.buy.sq].n}`, `${money(v.board[v.buy.sq].p)} · or it goes to auction`];
    case 'auction': return [`Auction: ${v.board[v.auction.sq].n}`, 'Bid from your phone!'];
    case 'debt': return [`${who} owes ${money(v.debt.amt)}`, v.debt.to && v.debt.to !== 'bank' && v.debt.to !== 'pot' ? `to ${name(v.debt.to)} · raising cash…` : 'Raising cash…'];
    case 'end': return [`${who} is wrapping up`, `On ${sqn || 'the board'} · build, trade or end turn`];
    default: return ['Game over', ''];
  }
}
function pipsOf(v, pid) {
  const out = [];
  v.board.forEach((b, i) => { if (v.own[i] === pid) out.push(el('i', { class: v.mort[i] ? 'm' : '', style: { background: colorOf(b), borderColor: colorOf(b) } })); });
  return el('div', { class: 'llt-pips' }, out);
}
function sounds(v, ctx, first) {
  const fresh = first ? [] : v.log.filter(e => e.seq > S.seq);
  for (const e of fresh) {
    try {
      if (e.k === 'roll') ctx.sfx.rattle();
      else if (e.k === 'buy' || e.k === 'won' || e.k === 'salary' || e.k === 'deal') ctx.sfx.chime(true);
      else if (e.k === 'rent' || e.k === 'tax') ctx.sfx.splash();
      else if (e.k === 'jail' || e.k === 'bankrupt') ctx.sfx.boom();
      else if (e.k === 'card' || e.k === 'auction') ctx.sfx.flip();
      else if (e.k === 'bid') ctx.sfx.tick();
      else if (e.k === 'win') ctx.sfx.play('fanfare');
      else if (e.k === 'build') ctx.sfx.play('woodKnock');
      else if (e.k === 'mortgage') ctx.sfx.play('paper');
    } catch (err) { /* sound is optional */ }
  }
  S.seq = v.seq;
}

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  if (!S.svg) build(v);
  S.v = v; S.ctx = ctx; S.again = () => render(root, S.v, S.ctx);
  const first = S.mseq === null;
  // movement: queue the hops, otherwise snap
  if (first) { S.disp = {}; S.queue = []; }
  else if (v.mseq !== S.mseq && v.moves.length) {
    if (v.rseq !== S.rseq) S.queue.push({ dice: true, wait: DICE_MS });
    for (const m of v.moves) {
      if (S.disp[m.pid] === undefined) S.disp[m.pid] = m.from;
      const hops = stepsOf(m);
      hops.forEach((sq, k) => S.queue.push({ pid: m.pid, sq, wait: m.mode === 'j' ? 700 : HOP_MS, tick: true }));
      if (m.mode !== 'j') S.queue.push({ pid: m.pid, sq: m.to, wait: 260 });
    }
  } else if (v.rseq !== S.rseq && !first) S.queue.push({ dice: true, wait: DICE_MS });
  S.mseq = v.mseq;
  const rolling = S.rseq !== null && v.rseq !== S.rseq; S.rseq = v.rseq;
  if (!first) for (const e of v.log) if (e.seq > S.seq) {
    if (e.k === 'salary') S.caps.push({ sq: 0, text: `+${money(e.amt)}`, up: true });
    else if (e.k === 'rent') S.caps.push({ sq: e.sq, text: `-${money(e.amt)} rent`, up: false });
    else if (e.k === 'tax') S.caps.push({ sq: e.sq, text: `-${money(e.amt)} tax`, up: false });
    else if (e.k === 'buy') S.caps.push({ sq: e.sq, text: `Bought for ${money(e.amt)}`, up: null });
    else if (e.k === 'jail') S.caps.push({ sq: 10, text: 'Straight to the cells!', up: false });
  }
  sounds(v, ctx, first);
  paintCells(v, ctx);
  placeTokens(v, ctx);
  if (S.queue.length && !S.running) runQueue(ctx);
  else if (!S.queue.length && !S.running) flushCaps();

  morph(S.center,
    el('div', { class: 'llt-title' }, el('b', {}, 'LANDLORDS'), el('span', {}, 'Marlow Bay')),
    el('div', { class: 'llt-slot' }, centerInfo(v, name, ctx)),
    el('div', { class: 'llt-dice', 'data-k': `${v.rseq}:${S.rolling ? 1 : 0}` }, S.rolling ? (S.faces || v.dice).map(n => dieNode(n, true)) : [dieNode(v.dice[0], rolling), dieNode(v.dice[1], rolling)]));

  const [status, sub] = statusOf(v, name, ctx);
  const rows = v.order.map((pid, idx) => {
    const col = P.get(pid)?.color || '#ccc', out = v.bankrupt[pid];
    const bits = [`Worth ${money(v.worth[pid])}`];
    if (v.jail[pid] !== undefined) bits.push('in the cells');
    if (v.jcards[pid]) bits.push(`${v.jcards[pid]} get-out card${v.jcards[pid] > 1 ? 's' : ''}`);
    if (P.get(pid)?.kind === 'cpu') bits.push('computer');
    return el('div', { class: `llt-p${pid === v.current && !v.finished ? ' on' : ''}${out ? ' out' : ''}` },
      tokenIcon(idx, col, 38),
      el('div', { class: 'mid' }, el('div', { class: 'nm' }, name(pid)), el('div', { class: 'sub' }, out ? 'Bankrupt' : bits.join(' · ')), out ? null : pipsOf(v, pid)),
      el('div', { class: 'cash' }, out ? '—' : money(v.cash[pid])));
  });
  const trades = v.trades.map(t => {
    const part = (o) => [...o.props.map(i => v.board[i].n), o.cash ? money(o.cash) : null].filter(Boolean).join(' + ') || 'nothing';
    return el('div', { class: 'tr' }, `${name(t.from)} offers ${name(t.to)}: ${part(t.give)} for ${part(t.get)}`);
  });
  const logLines = v.log.filter(e => e.k !== 'bid' || e === v.log[v.log.length - 1]).slice(-5).map(e => el('div', {}, eventText(e, name, v.board)));
  // the board stays put (re-inserting that big SVG is slow on the TV); only the side column is patched
  if (!S.wrap.parentNode || S.wrap.parentNode.parentNode !== root) put(root, el('div', { class: 'llt' }, S.wrap, el('div', { class: 'llt-side' })));
  morph(S.wrap.parentNode.lastChild,
      el('div', { class: 'llt-head' }, el('span', { class: 'llt-ttl' }, 'Landlords'),
        el('span', { class: 'llt-meta' }, `${v.rounds ? `Round ${v.round} of ${v.rounds}` : `Round ${v.round}`}${v.jackpot ? ` · Jackpot ${money(v.pot)}` : ''}`)),
      el('div', {}, el('div', { class: 'llt-status' }, status), el('div', { class: 'llt-sub' }, sub)),
      el('div', { class: 'llt-pl' }, rows),
      el('div', { class: 'llt-log' }, trades, logLines),
      el('div', { style: { marginTop: 'auto' } }, el('span', { class: 'chip keyhint' }, 'Esc / Start to pause')));
}
export const resultsBehind = true;
