// Life Path — TV: the winding board, glossy cars, the big wheel and the event card.
// Everything is played in order through lifepath-flow.js: spin the wheel, the car hops space by space
// (the camera follows it), then the event card is held so people can read it. Late views queue up.
import { el, helpBox, morph, sfx } from '../net.js';
import { CSS, IC, icon, money, moneyK, makeWheel, pegs, careerCard, houseCard, tallyTable } from './lifepath-common.js';
import { createFlow, STEP_MS } from './lifepath-flow.js';

const css = CSS + `
.lpt { display: flex; gap: 22px; height: 100%; }
.lpt-left { width: 1010px; flex-shrink: 0; display: flex; flex-direction: column; gap: 12px; }
.lpt-board { width: 1010px; height: 623px; flex-shrink: 0; border-radius: 26px; overflow: hidden; box-shadow: 0 14px 34px rgba(0,0,0,.5), inset 0 0 0 2px rgba(255,255,255,.07), 0 0 0 3px #0a1a14; position: relative; }
.lpt-board svg { display: block; width: 100%; height: 100%; }
.lp-cam { transition: transform .8s cubic-bezier(.4,0,.2,1); }
.lp-cam.follow { transition: transform .36s linear; }
.lp-car { transition: transform .3s ease-in-out; }
.lp-car .inner.hop { animation: lphop .33s ease-out; }
@keyframes lphop { 45% { transform: translateY(-17px) scale(1.07, .93); } 100% { transform: none; } }
.lp-fly { animation: lpfly 1.8s ease-out forwards; font-family: var(--serif); font-weight: 800; font-size: 28px; fill: #fff; stroke: #14304f; stroke-width: 6px; paint-order: stroke; text-anchor: middle; }
@keyframes lpfly { from { transform: translateY(0); opacity: 1; } to { transform: translateY(-52px); opacity: 0; } }
.lp-pop { animation: lppop .45s ease-out both; transform-origin: center; }
@keyframes lppop { from { opacity: 0; transform: translateY(14px) scale(.6); } to { opacity: 1; transform: none; } }
.lp-ripple { animation: lpripple .8s ease-out forwards; }
@keyframes lpripple { from { opacity: .9; transform: scale(.5); } to { opacity: 0; transform: scale(1.9); } }
.lp-pulse { animation: lppulse 1s ease-in-out infinite alternate; }
@keyframes lppulse { from { opacity: .35; } to { opacity: 1; } }
.lpt-players { display: grid; grid-template-columns: repeat(var(--n, 4), minmax(0, 1fr)); gap: 10px; }
.lpt-p { background: var(--panel); border: 2px solid transparent; border-radius: 16px; padding: 10px 14px; display: flex; flex-direction: column; gap: 3px; min-width: 0; position: relative; transition: background .3s; }
.lpt-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); box-shadow: 0 0 22px rgba(var(--gold-rgb), .35); }
.lpt-p .t { display: flex; align-items: center; gap: 8px; }
.lpt-p .nm { font-weight: 800; font-size: 19px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.lpt-p .cash { font-family: var(--serif); font-weight: 800; font-size: 31px; line-height: 1.05; font-variant-numeric: tabular-nums; }
.lpt-p .sub { font-size: 13.5px; color: var(--mint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lpt-p.on .sub { color: var(--ink-soft); }
.lpt-p .debt { color: #ff9b86; font-weight: 700; } .lpt-p.on .debt { color: #b3361f; }
.lpt-p .delta { position: absolute; right: 10px; top: 8px; font-family: var(--serif); font-weight: 800; font-size: 20px; padding: 2px 10px; border-radius: 999px; animation: lppop .45s ease-out both; }
.lpt-p .delta.up { background: #1f7a4b; color: #fff; } .lpt-p .delta.down { background: #b3361f; color: #fff; }
.lpt-right { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12px; height: 100%; }
.lpt-title { font-family: var(--serif); font-size: 24px; font-weight: 700; color: var(--gold); }
.lpt-status { font-family: var(--serif); font-size: 34px; font-weight: 800; line-height: 38px; height: 76px; overflow: hidden; }
.lpt-sub { font-size: 18px; color: var(--mint); line-height: 24px; height: 24px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 4px; }
.lpt-wheelrow { display: flex; align-items: center; gap: 18px; padding: 8px 4px 0 14px; }
.lpt-spun { font-family: var(--serif); font-weight: 800; font-size: 20px; color: var(--mint); line-height: 1.15; min-width: 150px; }
.lpt-spun b { display: block; font-size: 80px; color: var(--cream); line-height: 1; min-height: 80px; animation: lppop .4s ease-out both; }
.lpt-card { flex: 1; min-height: 0; background: var(--cream); color: var(--ink); border-radius: 22px; padding: 18px 22px; display: flex; flex-direction: column; gap: 10px; box-shadow: 0 14px 30px rgba(0,0,0,.35); overflow: hidden; position: relative; }
.lpt-card.fresh { animation: lppop .5s ease-out both; }
.lpt-card.g { border-top: 10px solid #2f9e68; } .lpt-card.b { border-top: 10px solid #d9573f; } .lpt-card.n { border-top: 10px solid var(--gold); }
.lpt-card.empty { background: var(--panel); color: var(--cream); box-shadow: inset 0 0 0 1px var(--line); justify-content: center; border-top: 0; }
.lpt-card .who { display: flex; align-items: center; gap: 10px; font-size: 15px; font-weight: 700; color: var(--ink-soft); letter-spacing: .6px; text-transform: uppercase; }
.lpt-card .ico { width: 52px; height: 52px; border-radius: 50%; background: #14304f; color: var(--gold); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.lpt-card h3 { font-family: var(--serif); font-size: 34px; line-height: 1.05; margin: 0; }
.lpt-card p { font-size: 21px; line-height: 1.3; margin: 0; }
.lpt-card.small h3 { font-size: 26px; } .lpt-card.small p { font-size: 18px; }
.lpt-chips { display: flex; gap: 10px; flex-wrap: wrap; }
.lpt-chip { font-family: var(--serif); font-weight: 800; font-size: 30px; padding: 4px 18px; border-radius: 999px; animation: lppop .5s .15s ease-out both; }
.lpt-chip.up { background: #1f7a4b; color: #fff; } .lpt-chip.down { background: #b3361f; color: #fff; } .lpt-chip.flat { background: var(--gold); color: #14304f; }
.lpt-opts { display: grid; gap: 10px; grid-template-columns: 1fr 1fr; margin-top: auto; }
.lpt-opts .lp-card { padding: 10px 12px; gap: 3px; background: #14304f; }
.lpt-opts .lp-card .nm { font-size: 18px; } .lpt-opts .lp-card .big { font-size: 24px; } .lpt-opts .lp-card .sub { font-size: 12.5px; }
.lpt-wait { font-size: 17px; font-weight: 700; color: var(--gold-deep); }
.lpt-board { box-shadow: 0 14px 34px rgba(0,0,0,.4), 0 0 0 6px #fff6dc, 0 0 0 9px #ff8a5c; }
.lpt-title { font-size: 30px; color: #ff8a5c; text-shadow: 0 2px 0 rgba(255,255,255,.25); }
.lpt-status { text-shadow: 0 3px 0 rgba(0,0,0,.25); }
.lpt-p { background: #fffaf0; color: #1d4f87; border: 3px solid #bfe0ff; border-radius: 12px; box-shadow: 0 4px 0 rgba(0,0,0,.22); }
.lpt-p .sub { color: #5a7a9a; } .lpt-p .cash { color: #1f7a4b; }
.lpt-p.on { background: #fff; border-color: #ff8a5c; box-shadow: 0 0 0 4px rgba(255,138,92,.45), 0 4px 0 rgba(0,0,0,.22); } .lpt-p.on .sub { color: #5a7a9a; } .lpt-p .debt, .lpt-p.on .debt { color: #c9472f; }
.lpt-card { border: 4px solid #1d4f87; border-top-width: 14px; border-radius: 16px; background: #fffaf0; outline: 3px solid #fff6dc; outline-offset: -11px; }
.lpt-card.empty { background: var(--panel); border: 0; outline: 0; }
.lpt-card .ico { background: #ff8a5c; color: #fff; }
.lpt-opts .lp-card { color: #fff6dc; border-color: #3a6aa0; } .lpt-opts .lp-card .big { color: var(--gold); } .lpt-opts .lp-card .sub { color: var(--mint); } .lpt-opts .lp-card .tag { color: #14304f; background: var(--mint); }
.lpt-fin { flex-direction: column; justify-content: center; align-items: stretch; gap: 14px; }
.lpt-tallybox { width: 1010px; flex-shrink: 0; }
`;
function ensureCss() { if (!document.getElementById('lp-tv-css')) document.head.append(el('style', { id: 'lp-tv-css' }, css)); }

const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v); for (const k of kids.flat(Infinity)) if (k != null) n.append(k); return n; };
const TONE = { g: ['#8be0ae', '#2f9e68'], b: ['#ff9d86', '#c9472f'], n: ['#ffe08a', '#e0a02a'] };
const STOP_LABEL = { start: ['START', 0, 52, 'middle'], careerday: ['CAREER DAY', 0, -42, 'middle'], wedding: ['WEDDING', 0, 54, 'middle'], house: ['HOUSE HUNT', 0, 54, 'middle'], retire: ['RETIRE', 0, -44, 'middle'] };
const SANS = 'Plus Jakarta Sans, Inter, sans-serif';
const ZOOM = 1.5;

const ui = { key: null, svg: null, cam: null, fx: null, carLayer: null, cars: new Map(), shown: {}, wheel: makeWheel(220), spun: null, step: null, caption: null, reveal: true,
  ctx: null, root: null, shell: null, flow: null, v: null };

function iconG(name, x, y, size, color) {
  const g = svgEl('g', { transform: `translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})`, fill: 'none', stroke: color, 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  g.innerHTML = IC[name] || IC.info; return g;
}
const grad = (id, a, b, cx = '35%', cy = '28%') => svgEl('radialGradient', { id, cx, cy, r: '85%' }, svgEl('stop', { offset: '0', 'stop-color': a }), svgEl('stop', { offset: '1', 'stop-color': b }));

function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function scenery(B, edges) {
  const g = svgEl('g');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const far = (x, y, m) => { for (const [a, b] of edges) if (distSeg(x, y, B[a][0], B[a][1], B[b][0], B[b][1]) < m) return false; return true; };
  const things = [];
  for (let i = 0; i < 260 && things.length < 54; i++) {
    const x = 20 + rnd() * 1160, y = 18 + rnd() * 704, k = rnd();
    if (!far(x, y, 54)) continue;
    if (things.some(t => Math.hypot(t[0] - x, t[1] - y) < 44)) continue;
    things.push([x, y, k]);
  }
  for (const [x, y, k] of things) {
    if (k < .5) { // tree
      const s = .8 + rnd() * .5;
      g.append(svgEl('ellipse', { cx: x + 4, cy: y + 10, rx: 20 * s, ry: 7 * s, fill: 'rgba(0,0,0,.28)' }), svgEl('rect', { x: x - 3, y: y - 2, width: 6, height: 12, rx: 2, fill: '#6b4a2b' }),
        svgEl('circle', { cx: x, cy: y - 14 * s, r: 17 * s, fill: '#2f8a5a' }), svgEl('circle', { cx: x - 5 * s, cy: y - 19 * s, r: 10 * s, fill: '#46a874', opacity: .9 }));
    } else if (k < .68) { // bush with flowers
      g.append(svgEl('ellipse', { cx: x + 2, cy: y + 7, rx: 16, ry: 5, fill: 'rgba(0,0,0,.25)' }), svgEl('ellipse', { cx: x, cy: y, rx: 15, ry: 10, fill: '#37996a' }));
      for (let j = 0; j < 3; j++) g.append(svgEl('circle', { cx: x - 7 + j * 7, cy: y - 3 + (j % 2) * 4, r: 2.6, fill: ['#ff8fa3', '#ffe08a', '#fff'][j] }));
    } else if (k < .8) { // pond
      g.append(svgEl('ellipse', { cx: x, cy: y, rx: 30, ry: 17, fill: '#1b5d78' }), svgEl('ellipse', { cx: x - 3, cy: y - 2, rx: 25, ry: 12, fill: '#3b97b8' }), svgEl('path', { d: `M${x - 14} ${y - 3}q6 -4 12 0`, stroke: '#fff', 'stroke-opacity': .5, 'stroke-width': 2, fill: 'none', 'stroke-linecap': 'round' }));
    } else if (k < .92) { // little house
      g.append(svgEl('ellipse', { cx: x + 4, cy: y + 12, rx: 24, ry: 6, fill: 'rgba(0,0,0,.3)' }), svgEl('rect', { x: x - 15, y: y - 8, width: 30, height: 20, rx: 2, fill: '#f0dcb4' }),
        svgEl('path', { d: `M${x - 19} ${y - 7}L${x} ${y - 24}L${x + 19} ${y - 7}Z`, fill: ['#d9573f', '#4d8fd1', '#a974d6'][Math.floor(rnd() * 3)] }), svgEl('rect', { x: x - 4, y: y, width: 8, height: 12, rx: 1.5, fill: '#7a5230' }), svgEl('rect', { x: x + 6, y: y - 4, width: 6, height: 6, fill: '#bfe6ff' }));
    } else { // rock
      g.append(svgEl('ellipse', { cx: x, cy: y + 4, rx: 15, ry: 9, fill: '#7d8c86' }), svgEl('ellipse', { cx: x - 3, cy: y, rx: 11, ry: 6, fill: '#a9b8b1' }));
    }
  }
  return g;
}

function buildBoard(v) {
  const B = v.board;
  const svg = svgEl('svg', { viewBox: '0 0 1200 740', preserveAspectRatio: 'xMidYMid meet' });
  const defs = svgEl('defs', {}, svgEl('radialGradient', { id: 'lpbg', cx: '40%', cy: '30%', r: '90%' }, svgEl('stop', { offset: '0', 'stop-color': '#66b85a' }), svgEl('stop', { offset: '1', 'stop-color': '#2f7a46' })),
    grad('lpg-g', ...TONE.g), grad('lpg-b', ...TONE.b), grad('lpg-n', ...TONE.n), grad('lpg-pay', '#9af0b8', '#2a9a5a'), grad('lpg-enrol', '#bcd6ff', '#5a86cc'), grad('lpg-junc', '#ffffff', '#cfc8b4'), grad('lpg-stop', '#fff0b0', '#e3a021'),
    svgEl('linearGradient', { id: 'lproad', x1: '0', y1: '0', x2: '0', y2: '1' }, svgEl('stop', { offset: '0', 'stop-color': '#efe6cc' }), svgEl('stop', { offset: '1', 'stop-color': '#cdbf9c' })));
  svg.append(defs);
  svg.append(svgEl('rect', { x: 0, y: 0, width: 1200, height: 740, fill: 'url(#lpbg)' }));
  const cam = svgEl('g', { class: 'lp-cam' }); svg.append(cam);
  // painted zones
  for (const [x, y, rx, ry, c] of [[330, 112, 330, 78, '#3c8f9a'], [830, 200, 340, 120, '#c58a4a'], [330, 300, 340, 90, '#c9667a'], [640, 470, 640, 60, '#8a6fc4'], [880, 470, 300, 100, '#4a9a6c'], [600, 650, 640, 66, '#d8a53c'], [200, 600, 160, 60, '#4d8fd1']]) cam.append(svgEl('ellipse', { cx: x, cy: y, rx, ry, fill: c, opacity: .16 }));
  const edges = [];
  B.forEach((s, i) => s[4].forEach(n => edges.push([i, n])));
  cam.append(scenery(B, edges));
  for (const [t, x, y] of [['SCHOOL & WORK', 330, 128], ['HOME & FAMILY', 330, 330], ['LIFE\'S BIG ROAD', 860, 470], ['GOLDEN YEARS', 620, 706]]) cam.append(svgEl('text', { x, y, 'text-anchor': 'middle', 'font-size': 34, 'font-weight': 800, fill: '#fff', opacity: .1, 'font-family': SANS, 'letter-spacing': 6 }, t));
  const roads = svgEl('g', { 'stroke-linecap': 'round', fill: 'none' });
  for (const [w, c, d, dy] of [[40, 'rgba(0,0,0,.35)', null, 6], [36, '#0a1a14', null, 0], [28, '#ddd1b0', null, 0], [22, '#ece3c6', null, -2], [3, '#a79b7a', '9 11', 0]]) {
    for (const [a, b] of edges) roads.append(svgEl('line', { x1: B[a][0], y1: B[a][1] + dy, x2: B[b][0], y2: B[b][1] + dy, stroke: c, 'stroke-width': w, 'stroke-dasharray': d }));
  }
  cam.append(roads);
  // branch labels
  B.forEach((s, i) => { const o = v.opts[i]; if (!o || i === 0) return; o.forEach((op, k) => { let ti = s[4][k]; if (/^(Family|Adventure)/.test(op.label)) for (let d = 0; d < 3; d++) ti = B[ti][4][0]; const t = B[ti]; cam.append(svgEl('text', { x: t[0], y: t[1] + (k === 0 ? -30 : 50), 'text-anchor': 'middle', 'font-size': 17, 'font-weight': 800, fill: '#f1efe8', stroke: '#0b221a', 'stroke-width': 4, 'paint-order': 'stroke', 'font-family': SANS, 'letter-spacing': 1 }, op.label.toUpperCase())); }); });
  const spaces = svgEl('g');
  B.forEach((s, i) => {
    const [x, y, t, ic, , tone] = s;
    const stop = ['start', 'careerday', 'wedding', 'house', 'retire'].includes(t);
    const r = stop ? 29 : t === 'junction' ? 22 : 19;
    const gid = stop ? 'lpg-stop' : t === 'junction' ? 'lpg-junc' : t === 'pay' ? 'lpg-pay' : t === 'enrol' ? 'lpg-enrol' : 'lpg-' + (TONE[tone] ? tone : 'n');
    spaces.append(svgEl('ellipse', { cx: x + 2, cy: y + 6, rx: r + 3, ry: r + 1, fill: 'rgba(0,0,0,.45)' }), svgEl('circle', { cx: x, cy: y, r: r + 3.5, fill: '#0a1a14' }), svgEl('circle', { cx: x, cy: y, r, fill: `url(#${gid})`, stroke: stop ? '#fff6dc' : 'rgba(255,255,255,.55)', 'stroke-width': stop ? 2.5 : 1.5 }),
      svgEl('ellipse', { cx: x - r * .28, cy: y - r * .5, rx: r * .5, ry: r * .26, fill: '#fff', opacity: .35 }), iconG(ic || 'info', x, y + 1, stop ? 32 : t === 'junction' ? 22 : 23, '#14304f'));
    const lab = STOP_LABEL[t];
    if (lab) {
      const w = lab[0].length * 12 + 20;
      spaces.append(svgEl('rect', { x: x + lab[1] - w / 2, y: y + lab[2] - 20, width: w, height: 28, rx: 14, fill: '#14304f', stroke: '#f4b942', 'stroke-width': 2, opacity: .92 }),
        svgEl('text', { x: x + lab[1], y: y + lab[2], 'text-anchor': lab[3], 'font-size': 18, 'font-weight': 800, fill: '#f6e7b4', 'font-family': SANS, 'letter-spacing': 1 }, lab[0]));
    }
  });
  cam.append(spaces);
  const fx = svgEl('g'), cars = svgEl('g');
  cam.append(cars, fx);
  ui.svg = svg; ui.cam = cam; ui.fx = fx; ui.carLayer = cars; ui.cars = new Map();
}

function carNode() {
  const g = svgEl('g', { class: 'lp-car' });
  g.append(svgEl('circle', { class: 'ring lp-pulse', r: 36, fill: 'none', stroke: '#f4b942', 'stroke-width': 4, opacity: 0 }), svgEl('g', { class: 'inner' }));
  return g;
}
function paintCar(g, color, p, current, initial) {
  const inner = g.querySelector('.inner');
  inner.replaceChildren();
  const dk = '#14304f';
  inner.append(
    svgEl('ellipse', { cx: 2, cy: 15, rx: 27, ry: 7, fill: 'rgba(0,0,0,.4)' }),
    svgEl('circle', { cx: -13, cy: 11, r: 6.5, fill: dk }), svgEl('circle', { cx: 13, cy: 11, r: 6.5, fill: dk }), svgEl('circle', { cx: -13, cy: 11, r: 2.6, fill: '#cfd6d2' }), svgEl('circle', { cx: 13, cy: 11, r: 2.6, fill: '#cfd6d2' }),
    svgEl('rect', { x: -24, y: -10, width: 48, height: 23, rx: 9, fill: color, stroke: dk, 'stroke-width': 3 }),
    svgEl('rect', { x: -21, y: -8, width: 42, height: 8, rx: 4, fill: '#fff', opacity: .28 }),
    svgEl('rect', { x: -10, y: -8, width: 20, height: 8, rx: 3, fill: '#dff3ff', opacity: .9, stroke: dk, 'stroke-width': 1.2 }),
    svgEl('circle', { cx: 21, cy: 3, r: 2.6, fill: '#fff4a8' }));
  const spots = p.partner ? [[-8, -15], [8, -15]] : [[0, -15]];
  spots.forEach(([x, y], i) => inner.append(svgEl('circle', { cx: x, cy: y, r: 7.5, fill: color, stroke: '#fff', 'stroke-width': 2.6 }), svgEl('ellipse', { cx: x - 2, cy: y - 3, rx: 3, ry: 1.8, fill: '#fff', opacity: .5 })));
  for (let k = 0; k < Math.min(p.kids, 5); k++) inner.append(svgEl('circle', { cx: -16 + k * 8, cy: -28, r: 4.2, fill: color, stroke: '#fff', 'stroke-width': 1.8 }));
  const lab = svgEl('text', { x: 0, y: 6.5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 800, fill: '#fff', stroke: dk, 'stroke-width': 3, 'paint-order': 'stroke', 'font-family': SANS }); lab.textContent = initial; inner.append(lab);
  g.querySelector('.ring').style.display = current ? '' : 'none';
}
function placeCars(v) {
  const groups = new Map();
  for (const id of v.order) { const pos = ui.shown[id]; if (!groups.has(pos)) groups.set(pos, []); groups.get(pos).push(id); }
  for (const [pos, ids] of groups) {
    const [x, y] = v.board[pos];
    ids.forEach((id, i) => {
      let dx = 0, dy = -8;
      if (ids.length > 1) { const a = (-90 + i * 360 / ids.length) * Math.PI / 180; dx = Math.cos(a) * 28; dy = Math.sin(a) * 18 - 4; }
      const g = ui.cars.get(id);
      if (g) g.style.transform = `translate(${Math.round(x + dx)}px, ${Math.round(y + dy)}px)`;
    });
  }
}
function hop(id) { const g = ui.cars.get(id); if (!g) return; const inn = g.querySelector('.inner'); inn.classList.remove('hop'); g.getBoundingClientRect(); inn.classList.add('hop'); }

// camera: centre on a board space at zoom s (s = 1 shows everything)
function camTo(x, y, s, follow) {
  if (!ui.cam) return;
  ui.cam.classList.toggle('follow', !!follow);
  if (s <= 1) { ui.cam.style.transform = 'translate(0px, 0px) scale(1)'; return; }
  const tx = Math.max(1200 - 1200 * s, Math.min(0, 600 - x * s)), ty = Math.max(740 - 740 * s, Math.min(0, 370 - y * s));
  ui.cam.style.transform = `translate(${Math.round(tx)}px, ${Math.round(ty)}px) scale(${s})`;
}
function fly(v, at, text, dy = -36) {
  const [x, y] = v.board[at];
  const t = svgEl('text', { x, y: y + dy, class: 'lp-fly' }, text);
  ui.fx.append(t); setTimeout(() => t.remove(), 1900);
}
function ripple(v, at, color) {
  const [x, y] = v.board[at];
  const c = svgEl('circle', { cx: x, cy: y, r: 30, fill: 'none', stroke: color || '#fff', 'stroke-width': 5, class: 'lp-ripple', style: `transform-origin:${x}px ${y}px` });
  ui.fx.append(c); setTimeout(() => c.remove(), 900);
}
function setCaption(v, at, text, tone) {
  ui.fx.querySelectorAll('.lp-cap').forEach(n => n.remove());
  if (!text) return;
  const [x, y] = v.board[at];
  const w = Math.max(120, text.length * 15 + 36), cx = Math.max(w / 2 + 6, Math.min(1194 - w / 2, x)), cy = y < 120 ? y + 66 : y - 62;
  const g = svgEl('g', { class: 'lp-cap lp-pop', style: `transform-origin:${cx}px ${cy}px` },
    svgEl('rect', { x: cx - w / 2 + 3, y: cy - 20 + 5, width: w, height: 42, rx: 21, fill: 'rgba(0,0,0,.4)' }),
    svgEl('rect', { x: cx - w / 2, y: cy - 20, width: w, height: 42, rx: 21, fill: tone === 'up' ? '#1f7a4b' : tone === 'down' ? '#b3361f' : '#14304f', stroke: '#fff6dc', 'stroke-width': 3 }),
    svgEl('text', { x: cx, y: cy + 8, 'text-anchor': 'middle', 'font-size': 23, 'font-weight': 800, fill: '#fff', 'font-family': SANS }, text));
  ui.fx.append(g);
}

// money / kids / memories gained or lost between two views, for one player
function diffOf(a, b, id) {
  const x = a.players[id], y = b.players[id], out = [];
  if (!x || !y) return out;
  if (y.cash !== x.cash) out.push({ t: (y.cash > x.cash ? '+' : '-') + moneyK(Math.abs(y.cash - x.cash)).replace('-', ''), full: (y.cash > x.cash ? '+' : '-') + money(Math.abs(y.cash - x.cash)).replace('-', ''), up: y.cash > x.cash });
  if (y.kids !== x.kids) out.push({ t: `${y.kids > x.kids ? '+' : '-'}${Math.abs(y.kids - x.kids)} kid${Math.abs(y.kids - x.kids) > 1 ? 's' : ''}`, up: y.kids > x.kids });
  if (y.mem !== x.mem) out.push({ t: `${y.mem > x.mem ? '+' : '-'}${Math.abs(y.mem - x.mem)} memor${Math.abs(y.mem - x.mem) > 1 ? 'ies' : 'y'}`, up: y.mem > x.mem });
  return out;
}
const sameName = (v, id) => ui.ctx.players.get(id)?.name || '?';

// ---- playback hooks ----------------------------------------------------------------
const hooks = {
  reset(v) {
    ui.v = v; buildBoard(v);
    for (const id of v.order) { ui.shown[id] = v.players[id].pos; const g = carNode(); ui.cars.set(id, g); ui.carLayer.append(g); }
    ui.spun = v.last && !v.last.cont ? { pid: v.last.pid, spin: v.last.spin } : null;
    if (ui.spun) ui.wheel.set(ui.spun.spin);
    ui.step = null; ui.reveal = true; ui.caption = null;
    ui.shell = null;
  },
  enter(stage, item, f) {
    const v = item.v, L = v.last, ctx = ui.ctx;
    if (stage === 'spin') {
      ui.spun = { pid: L.pid, spin: null }; ui.reveal = true; ui.step = null; setCaption(v, L.from != null ? L.from : v.players[L.pid].pos, '');
      camTo(0, 0, 1);
      ui.wheel.spinTo(L.spin, 2300); sfx.rattle();
      f.later(2350, () => { ui.spun.spin = L.spin; sfx.tick(); paint(); });
      if (L.invest && L.invest.length) f.later(2500, () => { sfx.chime(); L.invest.forEach(iv => fly(v, v.players[iv.id].pos, '+' + moneyK(iv.amt))); });
    } else if (stage === 'move') {
      const path = L.path.slice(1), pid = L.pid;
      ui.step = { n: 0, of: path.length, pid };
      const startPos = L.path[0];
      camTo(v.board[startPos][0], v.board[startPos][1], ZOOM, false);
      path.forEach((n, i) => f.later(260 + i * STEP_MS, () => {
        ui.shown[pid] = n; placeCars(v); hop(pid); sfx.tick(); ui.step.n = i + 1;
        camTo(v.board[n][0], v.board[n][1], ZOOM, true);
        for (const p of L.pays) if (p.at === n && p.id === pid) { fly(v, n, '+' + moneyK(p.amt)); sfx.chime(); }
        if (i === path.length - 1) ripple(v, n, '#f4b942'); else if (v.board[n][2] === 'pay') ripple(v, n, '#5cc08b');
        paint();
      }));
      if (!path.length) camTo(0, 0, 1);
    } else if (stage === 'card') {
      for (const id of v.order) ui.shown[id] = v.players[id].pos;
      placeCars(v);
      const c = v.card, who = c && item.newCard ? c.pid : L ? L.pid : v.current, pos = v.players[who].pos;
      if (item.newCard && c) {
        const d = diffOf(f.done, v, c.pid);
        ui.chipsFor = { seq: c.seq, d };
        const title = c.title.replace(/!$/, '');
        const money1 = d.find(x => /\$/.test(x.t));
        setCaption(v, pos, `${title}${money1 ? '  ' + money1.t : d[0] ? '  ' + d[0].t : ''}`, d.length ? (d[0].up ? 'up' : 'down') : null);
        if ({ storm: 1, ring: 1, kid: 1, house: 1 }[c.ic]) sfx.play({ storm: 'thunder', ring: 'bell', kid: 'sparkle', house: 'woodKnock' }[c.ic]);
        else if (d.length) { if (d[0].up) sfx.chime(); else sfx.chime(false); }
        ui.reveal = c.spin == null;
        if (c.spin != null) {
          ui.wheel.spinTo(c.spin, 1700); sfx.rattle(); ui.cardSpin = c.spin;
          if (c.spin2 != null) { f.later(1800, () => { ui.wheel.spinTo(c.spin2, 1500); sfx.rattle(); ui.cardSpin = c.spin2; paint(); }); f.later(3500, () => { ui.reveal = true; paint(); }); }
          else f.later(1900, () => { ui.reveal = true; paint(); });
        }
      } else setCaption(v, pos, '');
      camTo(v.board[pos][0], v.board[pos][1], 1.45, false);
    } else if (stage === 'end') { sfx.play('fanfare'); camTo(0, 0, 1); setCaption(v, 0, ''); }
  },
  idle() { ui.step = null; setCaption(ui.v, 0, ''); camTo(0, 0, 1); },
  render() { paint(); },
};

// ---- painting --------------------------------------------------------------------
function ensureShell() {
  if (ui.shell && ui.shell.isConnected && ui.shell.parentNode === ui.root) return ui.shell;
  const S = {};
  S.boardWrap = el('div', { class: 'lpt-board' }, ui.svg);
  S.strip = el('div', { class: 'lpt-players' });
  S.left = el('div', { class: 'lpt-left' }, S.boardWrap, S.strip);
  S.tally = el('div', { class: 'lpt-left', style: { display: 'none' } });
  S.header = el('div', {});
  S.spunBox = el('div', { class: 'lpt-spun' });
  S.wheelRow = el('div', { class: 'lpt-wheelrow' }, ui.wheel.node, S.spunBox);
  S.card = el('div', {});
  S.right = el('div', { class: 'lpt-right' }, S.header, S.wheelRow, S.card);
  S.root = el('div', { class: 'lpt' }, S.left, S.tally, S.right);
  ui.S = S; ui.shell = S.root; ui.root.replaceChildren(S.root); ui.lastCardKey = null;
  return S.root;
}

function paint() {
  const f = ui.flow, ctx = ui.ctx, root = ui.root;
  if (!f || !f.latest || !root) return;
  ensureShell();
  const S = ui.S, P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const FALL = ['#e0654f', '#4d8fd1', '#4fb286', '#f4b942', '#a974d6', '#e88aa6'];
  const color = id => P.get(id)?.color || FALL[Math.max(0, latest0.order.indexOf(id)) % 6];
  const latest0 = f.latest;
  const dv = f.data(), stage = f.stage, item = f.item, latest = f.latest;
  const L = item ? item.v.last : dv.last;
  const showFinal = dv.finished && (stage === 'idle' || stage === 'end');
  const focus = item ? (stage === 'card' && item.v.card ? item.v.card.pid : L && L.pid) : dv.current;
  const cur = dv.current;

  // header
  let status, sub = '';
  if (showFinal) { const w = dv.results.filter(r => r.win).map(r => name(r.id)); status = w.length > 1 ? 'A tie at the top!' : `${w[0]} retires richest!`; sub = 'Everyone has retired. Final fortunes below.'; }
  else if (stage === 'spin') { status = `${name(L.pid)} spins the wheel`; sub = ui.spun && ui.spun.spin != null ? `A ${ui.spun.spin}! ${L.invest && L.invest.length ? L.invest.map(i => `${name(i.id)} wins their lucky stake. `).join('') : ''}` : 'Round and round...'; }
  else if (stage === 'move') { status = `${name(L.pid)} drives ${ui.step ? ui.step.of : L.path.length - 1} space${(L.path.length - 1) === 1 ? '' : 's'}`; sub = ui.step && ui.step.n ? `Space ${ui.step.n} of ${ui.step.of}` : 'Off we go...'; }
  else if (stage === 'card') { status = `${name(focus)}'s turn`; sub = item.v.card ? item.v.card.title : ''; }
  else if (stage === 'end') { status = 'The road ends'; sub = ''; }
  else {
    status = `${name(cur)}'s turn`;
    sub = dv.thinking ? 'Thinking...' : { spin: 'Spin the wheel on your phone', fork: 'Choose a road on your phone', career: 'Choosing a career', house: 'Choosing a house', offer: 'Deciding on an offer', invest: 'Picking a lucky number', target: 'Choosing who to take to court' }[dv.phase] || '';
  }
  morph(S.header, el('div', { class: 'lpt-title' }, 'Life Path'), el('div', { class: 'lpt-status' }, status), el('div', { class: 'lpt-sub' }, sub));

  // spun number
  const spun = ui.spun;
  const spunKey = spun ? spun.pid + ':' + spun.spin : 'none';
  if (S.spunKey !== spunKey) {
    S.spunKey = spunKey;
    S.spunBox.replaceChildren(...(spun ? [name(spun.pid), el('b', {}, spun.spin != null ? String(spun.spin) : '')] : ['Waiting for the first spin']));
  }

  // card
  const dvc = (stage === 'card' || stage === 'end') ? item.v : dv;
  const c = item && stage !== 'card' && stage !== 'end' ? null : dvc.card;
  const wait = { fork: 'is choosing a road', career: 'is choosing a career', house: 'is choosing a house', offer: 'is deciding', invest: 'is picking a number', target: 'is choosing a rival' }[dvc.phase];
  const cardKey = showFinal ? 'final' : c ? `c${c.seq}:${ui.reveal ? 1 : 0}:${dvc.phase}:${dvc.current}` : `e${stage}:${dvc.phase}:${dvc.current}`;
  if (S.cardKey !== cardKey) {
    S.cardKey = cardKey;
    let cardBox;
    if (showFinal) {
      const winner = dv.results[0];
      cardBox = el('div', { class: 'lpt-card lpt-fin' }, el('div', { class: 'who' }, 'Final result'), el('h3', {}, `${name(winner.id)} wins with ${money(winner.score)}`),
        el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, dv.results.map((r, i) => el('div', { style: { display: 'flex', gap: '10px', alignItems: 'center', fontSize: '22px', fontWeight: 700 } }, el('span', { style: { width: '28px', color: 'var(--gold-deep)' } }, i + 1), el('span', { class: 'swatch', style: { background: color(r.id) } }), name(r.id), el('span', { style: { marginLeft: 'auto', fontFamily: 'var(--serif)' } }, money(r.score))))),
        el('div', { style: { display: 'flex', gap: '12px', marginTop: 'auto' } }, el('button', { class: 'btn', 'data-nav': 'again', onclick: () => ctx.restart() }, 'Play again'), el('button', { class: 'btn ghost', 'data-nav': 'tolobby', style: { color: 'var(--ink)', boxShadow: 'inset 0 0 0 1.5px rgba(0,0,0,.25)' }, onclick: () => ctx.toLobby() }, 'Back to games')));
    } else if (c) {
      const pend = dvc.pend, dcur = dvc.current;
      const showWait = wait && c.pid === dcur;
      let opts = null;
      if (c.pid !== dcur) opts = null;
      else if (dvc.phase === 'career' && pend) opts = el('div', { class: 'lpt-opts' }, pend.cards.map(x => careerCard({ ...x, deg: pend.deg })));
      else if (dvc.phase === 'house' && pend) opts = el('div', { class: 'lpt-opts' }, pend.cards.map(x => houseCard(x)));
      else if (dvc.phase === 'fork') opts = el('div', { class: 'lpt-opts' }, (dvc.opts[dvc.players[dcur].pos] || []).map(o => el('div', { class: 'lp-card' }, el('div', { class: 'nm' }, o.label), el('div', { class: 'sub' }, o.desc))));
      const d = ui.chipsFor && ui.chipsFor.seq === c.seq ? ui.chipsFor.d : [];
      const tone = d.length ? (d[0].up ? 'g' : 'b') : 'n';
      const chips = d.length && ui.reveal ? el('div', { class: 'lpt-chips' }, d.map(x => el('span', { class: `lpt-chip ${x.up ? 'up' : 'down'}` }, x.full || x.t))) : null;
      const spinning = c.spin != null && !ui.reveal;
      cardBox = el('div', { class: `lpt-card ${tone}${opts ? ' small' : ''}${item && stage === 'card' ? ' fresh' : ''}` },
        el('div', { class: 'who' }, el('span', { class: 'ico' }, icon(c.ic, 28)), el('span', { class: 'swatch', style: { background: color(c.pid) } }), name(c.pid)),
        el('h3', {}, c.title), spinning ? el('p', {}, 'Spinning for the result...') : el('p', {}, c.text), chips,
        showWait ? el('div', { class: 'lpt-wait' }, `${name(c.pid)} ${wait}...`) : null, opts);
    } else if (dv.phase === 'fork' && !item) {
      cardBox = el('div', { class: 'lpt-card small' }, el('div', { class: 'who' }, el('span', { class: 'swatch', style: { background: color(dv.current) } }), name(dv.current)), el('h3', {}, dv.players[dv.current].pos === 0 ? 'Choose how your journey begins' : 'Which road?'), el('p', {}, 'Decided on their phone...'),
        el('div', { class: 'lpt-opts' }, (dv.opts[dv.players[dv.current].pos] || []).map(o => el('div', { class: 'lp-card' }, el('div', { class: 'nm' }, o.label), el('div', { class: 'sub' }, o.desc)))));
    } else {
      const msg = stage === 'spin' ? 'Spinning...' : stage === 'move' ? 'On the road...' : dv.finished ? '' : 'Spin to start the journey';
      cardBox = el('div', { class: 'lpt-card empty' }, el('h3', { style: { color: 'var(--cream)' } }, msg), item || dv.seq ? null : helpBox(ctx.help));
    }
    S.card.replaceChildren(cardBox);
  }

  // players
  const base = f.done || dv;
  S.strip.style.setProperty('--n', String(dv.order.length));
  morph(S.strip, ...dv.order.map(id => {
    const p = dv.players[id];
    const on = id === focus && !showFinal;
    const d = stage === 'card' && item.newCard ? diffOf(f.done, item.v, id).filter(x => /^[+-]\$|^[+-][0-9.]+k/.test(x.t))[0] : null;
    return el('div', { class: `lpt-p${on ? ' on' : ''}` },
      el('div', { class: 't' }, pegs(color(id), p.kids, p.partner, 0), el('span', { class: 'nm' }, name(id))),
      el('div', { class: 'cash' }, money(p.cash)),
      d ? el('span', { class: `delta ${d.up ? 'up' : 'down'}` }, d.t) : null,
      el('div', { class: 'sub' }, p.loans ? el('span', { class: 'debt' }, `${p.loans} loan${p.loans > 1 ? 's' : ''}  `) : null, p.retired ? `Retired #${p.rank}` : p.career ? p.career.name : p.college ? 'Student' : 'Starting out'),
      el('div', { class: 'sub' }, [p.house ? p.house.name : 'No house', p.mem ? ` - ${p.mem} mem` : '', p.insured ? ' - covered' : '', p.invest ? ` - stake ${p.invest}` : ''].join('')));
  }));
  // cars
  for (const id of dv.order) { const g = ui.cars.get(id); if (g) paintCar(g, color(id), dv.players[id], id === focus && !showFinal, (name(id)[0] || '?').toUpperCase()); }
  if (!item) { for (const id of latest.order) ui.shown[id] = latest.players[id].pos; placeCars(latest); }
  // final tally swaps the board out
  S.left.style.display = showFinal ? 'none' : '';
  S.tally.style.display = showFinal ? '' : 'none';
  if (showFinal && !S.tallyDone) { S.tallyDone = true; S.tally.replaceChildren(el('div', { class: 'lpt-card', style: { height: '100%', padding: '24px' } }, el('div', { class: 'who' }, 'The final tally'), tallyTable(dv, dv.results.map(r => r.id), name, color, null))); }
  if (!showFinal) S.tallyDone = false;
}

export function render(root, v, ctx) {
  ensureCss();
  ui.ctx = ctx; ui.v = v;
  if (ui.root !== root) { ui.root = root; ui.shell = null; }
  if (!ui.flow) ui.flow = createFlow(hooks);
  const f = ui.flow;
  const before = ui.shell;
  f.feed(v);
  if (!ui.shell || ui.shell !== before) ui.shell = ui.shell; // shell rebuilt lazily in paint()
  paint();
}
export const ownResults = true;
