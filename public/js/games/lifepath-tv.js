// Life Path — TV: the winding board, cars with pegs, the big wheel and the event card.
import { el, put, helpBox, sfx } from '../net.js';
import { CSS, IC, icon, money, moneyK, makeWheel, pegs, careerCard, houseCard, tallyTable, bfs } from './lifepath-common.js';

const css = CSS + `
.lpt { display: flex; gap: 22px; height: 100%; }
.lpt-left { width: 1010px; flex-shrink: 0; display: flex; flex-direction: column; gap: 12px; }
.lpt-board { width: 1010px; height: 623px; flex-shrink: 0; border-radius: 26px; overflow: hidden; box-shadow: 0 14px 34px rgba(0,0,0,.45), inset 0 0 0 2px rgba(255,255,255,.07); }
.lpt-board svg { display: block; width: 100%; height: 100%; }
.lp-car { transition: transform .26s ease-in-out; }
.lp-fly { animation: lpfly 1.6s ease-out forwards; font-family: var(--serif); font-weight: 800; font-size: 26px; fill: #fff; stroke: #10291f; stroke-width: 5px; paint-order: stroke; text-anchor: middle; }
@keyframes lpfly { from { transform: translateY(0); opacity: 1; } to { transform: translateY(-46px); opacity: 0; } }
.lp-pulse { animation: lppulse 1s ease-in-out infinite alternate; }
@keyframes lppulse { from { opacity: .35; } to { opacity: 1; } }
.lpt-players { display: grid; grid-template-columns: repeat(var(--n, 4), minmax(0, 1fr)); gap: 10px; }
.lpt-p { background: var(--panel); border: 2px solid transparent; border-radius: 16px; padding: 10px 14px; display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.lpt-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.lpt-p .t { display: flex; align-items: center; gap: 8px; }
.lpt-p .nm { font-weight: 800; font-size: 19px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.lpt-p .cash { font-family: var(--serif); font-weight: 800; font-size: 31px; line-height: 1.05; font-variant-numeric: tabular-nums; }
.lpt-p .sub { font-size: 13.5px; color: var(--mint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lpt-p.on .sub { color: var(--ink-soft); }
.lpt-p .debt { color: #ff9b86; font-weight: 700; } .lpt-p.on .debt { color: #b3361f; }
.lpt-right { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12px; height: 100%; }
.lpt-title { font-family: var(--serif); font-size: 24px; font-weight: 700; color: var(--gold); }
.lpt-status { font-family: var(--serif); font-size: 38px; font-weight: 800; line-height: 1.05; }
.lpt-sub { font-size: 17px; color: var(--mint); min-height: 22px; margin-top: 4px; }
.lpt-wheelrow { display: flex; align-items: center; gap: 18px; padding: 8px 4px 0 14px; }
.lpt-spun { font-family: var(--serif); font-weight: 800; font-size: 20px; color: var(--mint); line-height: 1.15; }
.lpt-spun b { display: block; font-size: 82px; color: var(--cream); line-height: 1; }
.lpt-card { flex: 1; min-height: 0; background: var(--cream); color: var(--ink); border-radius: 22px; padding: 18px 22px; display: flex; flex-direction: column; gap: 10px; box-shadow: 0 14px 30px rgba(0,0,0,.35); overflow: hidden; }
.lpt-card.empty { background: var(--panel); color: var(--cream); box-shadow: inset 0 0 0 1px var(--line); justify-content: center; }
.lpt-card .who { display: flex; align-items: center; gap: 10px; font-size: 15px; font-weight: 700; color: var(--ink-soft); letter-spacing: .6px; text-transform: uppercase; }
.lpt-card .ico { width: 52px; height: 52px; border-radius: 50%; background: #10291f; color: var(--gold); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.lpt-card h3 { font-family: var(--serif); font-size: 34px; line-height: 1.05; margin: 0; }
.lpt-card p { font-size: 22px; line-height: 1.35; margin: 0; }
.lpt-card.small h3 { font-size: 26px; } .lpt-card.small p { font-size: 18px; }
.lpt-opts { display: grid; gap: 10px; grid-template-columns: 1fr 1fr; margin-top: auto; }
.lpt-opts .lp-card { padding: 10px 12px; gap: 3px; background: #10291f; }
.lpt-opts .lp-card .nm { font-size: 18px; } .lpt-opts .lp-card .big { font-size: 24px; } .lpt-opts .lp-card .sub { font-size: 12.5px; }
.lpt-wait { font-size: 17px; font-weight: 700; color: var(--gold-deep); }
.lpt-fin { flex-direction: column; justify-content: center; align-items: stretch; gap: 14px; }
`;
function ensureCss() { if (!document.getElementById('lp-tv-css')) document.head.append(el('style', { id: 'lp-tv-css' }, css)); }

const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v); for (const k of kids.flat(Infinity)) if (k != null) n.append(k); return n; };
const TONE = { g: '#5cc08b', b: '#e5705b', n: '#f2c35e' };
const STOP_LABEL = { start: ['START', 0, 46, 'middle'], careerday: ['CAREER DAY', 22, -38, 'start'], wedding: ['WEDDING', 0, 48, 'middle'], house: ['HOUSE HUNT', 0, 48, 'middle'], retire: ['RETIRE', 0, -42, 'middle'] };
const SPIN_MS = 2500, STEP_MS = 290;

const ui = { key: null, svg: null, cars: new Map(), fx: null, shown: {}, wheel: makeWheel(250), holding: false, seq: 0, token: 0, v: null, ctx: null, root: null, spun: null };

function iconG(name, x, y, size, color) {
  const g = svgEl('g', { transform: `translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})`, fill: 'none', stroke: color, 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  g.innerHTML = IC[name] || IC.info; return g;
}

function buildBoard(v) {
  const B = v.board;
  const svg = svgEl('svg', { viewBox: '0 0 1200 740', preserveAspectRatio: 'xMidYMid meet' });
  svg.append(svgEl('defs', {}, svgEl('radialGradient', { id: 'lpbg', cx: '40%', cy: '30%', r: '90%' }, svgEl('stop', { offset: '0', 'stop-color': '#1f5240' }), svgEl('stop', { offset: '1', 'stop-color': '#0b221a' }))));
  svg.append(svgEl('rect', { x: 0, y: 0, width: 1200, height: 740, fill: 'url(#lpbg)' }));
  // soft scenery
  for (const [x, y, rx, ry, c] of [[300, 220, 260, 70, '#2a6a52'], [850, 380, 230, 60, '#245f49'], [650, 560, 300, 70, '#2a6a52'], [200, 600, 160, 60, '#245f49'], [1020, 690, 190, 40, '#2a6a52']]) svg.append(svgEl('ellipse', { cx: x, cy: y, rx, ry, fill: c, opacity: .35 }));
  for (const [t, x, y] of [['SCHOOL & WORK', 280, 112], ['HOME & FAMILY', 300, 312], ['LIFE\'S BIG ROAD', 840, 478], ['GOLDEN YEARS', 560, 700]]) svg.append(svgEl('text', { x, y, 'text-anchor': 'middle', 'font-size': 30, 'font-weight': 800, fill: '#fff', opacity: .07, 'font-family': 'Plus Jakarta Sans, Inter, sans-serif', 'letter-spacing': 4 }, t));
  const roads = svgEl('g', { 'stroke-linecap': 'round', fill: 'none' });
  const edges = [];
  B.forEach((s, i) => s[4].forEach(n => edges.push([i, n])));
  for (const [w, c, d] of [[34, '#0a1a14', null], [24, '#d9cfb4', null], [3, '#9d9376', '9 11']]) {
    for (const [a, b] of edges) roads.append(svgEl('line', { x1: B[a][0], y1: B[a][1], x2: B[b][0], y2: B[b][1], stroke: c, 'stroke-width': w, 'stroke-dasharray': d }));
  }
  svg.append(roads);
  // branch labels
  B.forEach((s, i) => { const o = v.opts[i]; if (!o) return; o.forEach((op, k) => { let ti = s[4][k]; if (/^(Family|Adventure)/.test(op.label)) for (let d = 0; d < 3; d++) ti = B[ti][4][0]; const t = B[ti]; const above = k === 0; svg.append(svgEl('text', { x: t[0] + (i === 0 ? 8 : 0), y: t[1] + (above ? -28 : 44), 'text-anchor': i === 0 ? 'start' : 'middle', 'font-size': 21, 'font-weight': 800, fill: '#f4b942', 'font-family': 'Plus Jakarta Sans, Inter, sans-serif', stroke: '#0b221a', 'stroke-width': 4, 'paint-order': 'stroke' }, op.label.toUpperCase())); }); });
  const spaces = svgEl('g');
  B.forEach((s, i) => {
    const [x, y, t, ic, , tone] = s;
    const stop = ['start', 'careerday', 'wedding', 'house', 'retire'].includes(t);
    const r = stop ? 27 : t === 'junction' ? 21 : 18;
    const fill = stop ? '#f4b942' : t === 'junction' ? '#f1efe8' : t === 'pay' ? '#3fae6a' : t === 'enrol' ? '#7aa7e0' : TONE[tone] || TONE.n;
    spaces.append(svgEl('circle', { cx: x, cy: y, r: r + 3, fill: '#0a1a14' }), svgEl('circle', { cx: x, cy: y, r, fill }), iconG(ic || 'info', x, y, stop ? 30 : 22, '#10291f'));
    const lab = STOP_LABEL[t];
    if (lab) spaces.append(svgEl('text', { x: x + lab[1], y: y + lab[2], 'text-anchor': lab[3], 'font-size': 22, 'font-weight': 800, fill: '#f1efe8', stroke: '#0b221a', 'stroke-width': 5, 'paint-order': 'stroke', 'font-family': 'Plus Jakarta Sans, Inter, sans-serif', 'letter-spacing': 1 }, lab[0]));
  });
  svg.append(spaces);
  const fx = svgEl('g'), cars = svgEl('g');
  svg.append(cars, fx);
  ui.svg = svg; ui.fx = fx; ui.carLayer = cars; ui.cars = new Map();
}

function carNode(color) {
  const g = svgEl('g', { class: 'lp-car' });
  const inner = svgEl('g', { class: 'inner' });
  g.append(svgEl('circle', { class: 'ring lp-pulse', r: 32, fill: 'none', stroke: '#f4b942', 'stroke-width': 4, opacity: 0 }), inner);
  return g;
}
function paintCar(g, color, p, current) {
  const inner = g.querySelector('.inner');
  inner.replaceChildren();
  const dk = '#10291f';
  inner.append(
    svgEl('rect', { x: -21, y: -9, width: 42, height: 20, rx: 7, fill: color, stroke: dk, 'stroke-width': 3 }),
    svgEl('rect', { x: -9, y: -7, width: 18, height: 7, rx: 3, fill: '#dff3ff', opacity: .85 }),
    svgEl('circle', { cx: -12, cy: 11, r: 5, fill: dk }), svgEl('circle', { cx: 12, cy: 11, r: 5, fill: dk }));
  const spots = p.partner ? [[-8, -14], [8, -14]] : [[0, -14]];
  spots.forEach(([x, y]) => inner.append(svgEl('circle', { cx: x, cy: y, r: 6.5, fill: color, stroke: '#fff', 'stroke-width': 2.5 })));
  for (let k = 0; k < Math.min(p.kids, 5); k++) inner.append(svgEl('circle', { cx: -16 + k * 8, cy: -26, r: 3.8, fill: color, stroke: '#fff', 'stroke-width': 1.8 }));
  g.querySelector('.ring').setAttribute('opacity', current ? 1 : 0);
}
function placeCars(v) {
  const groups = new Map();
  for (const id of v.order) { const pos = ui.shown[id]; if (!groups.has(pos)) groups.set(pos, []); groups.get(pos).push(id); }
  for (const [pos, ids] of groups) {
    const [x, y] = v.board[pos];
    ids.forEach((id, i) => {
      let dx = 0, dy = -8;
      if (ids.length > 1) { const a = (-90 + i * 360 / ids.length) * Math.PI / 180; dx = Math.cos(a) * 26; dy = Math.sin(a) * 18 - 4; }
      const g = ui.cars.get(id);
      if (g) g.style.transform = `translate(${Math.round(x + dx)}px, ${Math.round(y + dy)}px)`;
    });
  }
}

function flyText(v, at, text) {
  const [x, y] = v.board[at];
  const t = svgEl('text', { x, y: y - 34, class: 'lp-fly' }, text);
  ui.fx.append(t); setTimeout(() => t.remove(), 1700);
}

function startMoves() {
  const v = ui.v, token = ++ui.token;
  let active = 0;
  const done = () => { if (token !== ui.token) return; ui.holding = false; ui.rerender(); };
  const last = v.last;
  for (const id of v.order) {
    const target = v.players[id].pos;
    const path = bfs(v.board, ui.shown[id], target);
    if (!path) { ui.shown[id] = target; continue; }
    if (!path.length) continue;
    active++;
    const run = (rest) => {
      if (token !== ui.token) return;
      if (!rest.length) { if (--active === 0) setTimeout(done, 350); return; }
      const [n, ...tail] = rest; ui.shown[id] = n; placeCars(v); sfx.tick();
      if (last && last.pid === id) {
        for (const p of last.pays) if (p.at === n && p.id === id) { flyText(v, n, '+' + moneyK(p.amt)); sfx.chime(); }
      }
      setTimeout(() => run(tail), STEP_MS);
    };
    run(path);
  }
  placeCars(v);
  if (!active) setTimeout(done, 200);
}

function reset(v, key) {
  ui.key = key; ui.seq = 0; ui.token++; ui.holding = false; ui.spun = null;
  buildBoard(v);
  for (const id of v.order) { ui.shown[id] = v.players[id].pos; const g = carNode(); ui.cars.set(id, g); ui.carLayer.append(g); }
}

export function render(root, v, ctx) {
  ensureCss();
  ui.v = v; ui.ctx = ctx; ui.root = root;
  ui.rerender = () => render(ui.root, ui.v, ui.ctx);
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const color = id => P.get(id)?.color || '#ccc';
  const key = v.order.join();
  const fresh0 = ui.key !== key || v.seq < ui.seq;
  if (fresh0) { reset(v, key); if (v.seq) { ui.seq = v.seq; if (v.last && !v.last.cont) ui.wheel.set(v.last.spin); ui.spun = v.last ? { pid: v.last.pid, spin: v.last.spin } : null; } }
  else if (v.seq !== ui.seq) {
    ui.seq = v.seq; ui.holding = true;
    const L = v.last;
    if (L && !L.cont) { ui.wheel.spinTo(L.spin, 2300); sfx.rattle(); ui.spun = { pid: L.pid, spin: L.spin, at: Date.now() }; setTimeout(startMoves, SPIN_MS); }
    else setTimeout(startMoves, 200);
  }
  for (const id of v.order) { const g = ui.cars.get(id); if (g) paintCar(g, color(id), v.players[id], id === v.current); }
  placeCars(v);

  const cur = v.current;
  let status, sub = '';
  if (v.finished) { const w = v.results.filter(r => r.win).map(r => name(r.id)); status = w.length > 1 ? 'A tie at the top!' : `${w[0]} retires richest!`; sub = 'Everyone has retired. Final fortunes below.'; }
  else {
    status = `${name(cur)}'s turn`;
    sub = v.thinking ? 'Thinking...' : { spin: 'Spin the wheel on your phone', fork: 'Choose a road on your phone', career: 'Choosing a career', house: 'Choosing a house', offer: 'Deciding on an offer', invest: 'Picking a lucky number', target: 'Choosing who to take to court' }[v.phase] || '';
  }
  const header = el('div', {}, el('div', { class: 'lpt-title' }, 'Life Path'), el('div', { class: 'lpt-status' }, status), el('div', { class: 'lpt-sub' }, sub));

  const spun = ui.spun;
  const wheelRow = el('div', { class: 'lpt-wheelrow' }, ui.wheel.node, el('div', { class: 'lpt-spun' }, spun ? [name(spun.pid), el('b', {}, ui.holding && spun.at && Date.now() - spun.at < 2200 ? '' : String(spun.spin))] : 'Waiting for the first spin'));

  // card
  let cardBox;
  const hide = ui.holding;
  const c = v.card;
  if (v.finished) {
    const winner = v.results[0];
    cardBox = el('div', { class: 'lpt-card lpt-fin' }, el('div', { class: 'who' }, 'Final result'), el('h3', {}, `${name(winner.id)} wins with ${money(winner.score)}`),
      el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, v.results.map((r, i) => el('div', { style: { display: 'flex', gap: '10px', alignItems: 'center', fontSize: '22px', fontWeight: 700 } }, el('span', { style: { width: '28px', color: 'var(--gold-deep)' } }, i + 1), el('span', { class: 'swatch', style: { background: color(r.id) } }), el('span', { style: { flex: 1 } }, name(r.id)), el('span', {}, money(r.score))))),
      el('div', { style: { display: 'flex', gap: '12px', marginTop: 'auto' } }, el('button', { class: 'btn', 'data-nav': 'again', onclick: () => ctx.restart() }, 'Play again'), el('button', { class: 'btn ghost', 'data-nav': 'tolobby', style: { color: 'var(--ink)', boxShadow: 'inset 0 0 0 1.5px rgba(0,0,0,.25)' }, onclick: () => ctx.toLobby() }, 'Back to games')));
  } else if (c && !hide) {
    const pend = v.pend;
    const wait = { fork: 'is choosing a road', career: 'is choosing a career', house: 'is choosing a house', offer: 'is deciding', invest: 'is picking a number', target: 'is choosing a rival' }[v.phase];
    const showWait = wait && c.pid === cur;
    let opts = null;
    if (v.phase === 'career' && pend) opts = el('div', { class: 'lpt-opts' }, pend.cards.map(x => careerCard({ ...x, deg: pend.deg })));
    else if (v.phase === 'house' && pend) opts = el('div', { class: 'lpt-opts' }, pend.cards.map(x => houseCard(x)));
    else if (v.phase === 'fork') opts = el('div', { class: 'lpt-opts' }, (v.opts[v.players[cur].pos] || []).map(o => el('div', { class: 'lp-card' }, el('div', { class: 'nm' }, o.label), el('div', { class: 'sub' }, o.desc))));
    cardBox = el('div', { class: `lpt-card${opts ? ' small' : ''}` },
      el('div', { class: 'who' }, el('span', { class: 'ico' }, icon(c.ic, 28)), el('span', { class: 'swatch', style: { background: color(c.pid) } }), name(c.pid)),
      el('h3', {}, c.title), el('p', {}, c.text),
      showWait ? el('div', { class: 'lpt-wait' }, `${name(c.pid)} ${wait}...`) : null, opts);
  } else {
    cardBox = el('div', { class: 'lpt-card empty' }, el('h3', { style: { color: 'var(--cream)' } }, hide ? '...' : 'Spin to start the journey'), hide ? null : helpBox(ctx.help));
  }
  const right = el('div', { class: 'lpt-right' }, header, wheelRow, cardBox);

  // players
  const strip = el('div', { class: 'lpt-players', style: { '--n': String(v.order.length) } }, v.order.map(id => {
    const p = v.players[id];
    const on = id === cur && !v.finished;
    return el('div', { class: `lpt-p${on ? ' on' : ''}` },
      el('div', { class: 't' }, pegs(color(id), p.kids, p.partner, 0), el('span', { class: 'nm' }, name(id))),
      el('div', { class: 'cash' }, money(p.cash)),
      el('div', { class: 'sub' }, p.loans ? el('span', { class: 'debt' }, `${p.loans} loan${p.loans > 1 ? 's' : ''}  `) : null, p.retired ? `Retired #${p.rank}` : p.career ? p.career.name : p.college ? 'Student' : 'Starting out'),
      el('div', { class: 'sub' }, [p.house ? p.house.name : 'No house', p.mem ? ` - ${p.mem} mem` : '', p.insured ? ' - covered' : '', p.invest ? ` - stake ${p.invest}` : ''].join('')));
  }));
  let left;
  if (v.finished) left = el('div', { class: 'lpt-left' }, el('div', { class: 'lpt-card', style: { height: '100%', padding: '24px' } }, el('div', { class: 'who' }, 'The final tally'), tallyTable(v, v.results.map(r => r.id), name, color, null)));
  else left = el('div', { class: 'lpt-left' }, el('div', { class: 'lpt-board' }, ui.svg), strip);
  put(root, el('div', { class: 'lpt' }, left, right));
  if (v.finished && !fresh0 && ctx.prev && !ctx.prev.finished) sfx.chime();
}
export const ownResults = true;
