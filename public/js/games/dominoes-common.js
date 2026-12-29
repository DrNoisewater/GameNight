// Dominoes — shared tile drawing and line layout (TV + phone).
import { el } from '../net.js';

export const CSS = `
.dm-tile { position: absolute; box-sizing: border-box; padding: 2px; }
.dm-tile svg { display: block; width: 100%; height: 100%; filter: drop-shadow(0 3px 3px rgba(0,0,0,.45)); }
.dm-tile.endl::after, .dm-tile.endr::after { content: ''; position: absolute; left: 0; top: 0; right: 0; bottom: 0; border-radius: 9px; box-shadow: 0 0 0 3px var(--gold), 0 0 16px rgba(var(--gold-rgb), .7); pointer-events: none; animation: dmglow 1.1s ease-in-out infinite alternate; }
@keyframes dmglow { to { opacity: .45; } }
.dm-tile.new svg { animation: dmpop .45s cubic-bezier(.2,.9,.3,1.3); }
@keyframes dmpop { 0% { transform: scale(1.5); opacity: .2; } 100% { transform: scale(1); opacity: 1; } }
.dm-line { position: relative; margin: 0 auto; }
.dm-hand-tile { position: relative; display: block; border: none; background: none; padding: 0; margin: 0; width: 100%; height: 0; padding-top: 200%; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: transform .12s; }
.dm-hand-tile svg { position: absolute; left: 0; top: 0; width: 100%; height: 100%; filter: drop-shadow(0 3px 3px rgba(0,0,0,.45)); border-radius: 10px; }
.dm-hand-tile.ok svg { box-shadow: 0 0 0 3px var(--gold); }
.dm-hand-tile.ok::after { content: ''; position: absolute; left: -2px; top: -2px; right: -2px; bottom: -2px; border-radius: 12px; border: 3px solid var(--gold); box-shadow: 0 0 14px rgba(var(--gold-rgb), .6); pointer-events: none; }
.dm-hand-tile.no { opacity: .42; cursor: default; }
.dm-hand-tile.sel { transform: translateY(-10px); }
.dm-hand-tile.sel::after { border-color: #7be0b0; box-shadow: 0 0 18px #7be0b0; }
`;

// pip positions in a 50x50 half
const P = { tl: [13, 13], tr: [37, 13], ml: [13, 25], c: [25, 25], mr: [37, 25], bl: [13, 37], br: [37, 37] };
const F = { 0: [], 1: ['c'], 2: ['tl', 'br'], 3: ['tl', 'c', 'br'], 4: ['tl', 'tr', 'bl', 'br'], 5: ['tl', 'tr', 'c', 'bl', 'br'], 6: ['tl', 'tr', 'ml', 'mr', 'bl', 'br'] };
const COL = { 0: '#1c2420', 1: '#1c2420', 2: '#1c2420', 3: '#1c2420', 4: '#1c2420', 5: '#1c2420', 6: '#1c2420' };

function half(n, ox, oy, rot) {
  return F[n].map(k => {
    let [x, y] = P[k];
    if (rot) { const t = x; x = y; y = t; }
    return `<circle cx="${ox + x}" cy="${oy + y}" r="5.6" fill="url(#dmp)"/>`;
  }).join('');
}
// Crisp vector tile. vertical: first half on top. back: face-down tile.
export function tileSvg(a, b, vertical, back) {
  const w = vertical ? 50 : 100, h = vertical ? 100 : 50;
  const defs = `<defs><linearGradient id="dmv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf4"/><stop offset=".7" stop-color="#f1e9d2"/><stop offset="1" stop-color="#ddd0b0"/></linearGradient><radialGradient id="dmp" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#555"/><stop offset=".5" stop-color="#16120e"/><stop offset="1" stop-color="#000"/></radialGradient></defs>`;
  const body = `<rect x="1.5" y="3.5" width="${w - 3}" height="${h - 5}" rx="8" fill="${back ? '#17392e' : '#b7a98a'}"/><rect x="1.5" y="1.5" width="${w - 3}" height="${h - 4}" rx="8" fill="${back ? '#2f6f5a' : 'url(#dmv)'}" stroke="${back ? '#1d4a3b' : '#a89b7c'}" stroke-width="1.5"/>`;
  if (back) return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}<rect x="8" y="8" width="${w - 16}" height="${h - 18}" rx="5" fill="none" stroke="#c9a85a" stroke-width="1.5" opacity=".7"/></svg>`;
  const mid = vertical ? [25, 50] : [50, 25];
  const div = vertical ? `<line x1="8" y1="50" x2="42" y2="50" stroke="#8d8268" stroke-width="2" stroke-linecap="round"/>` : `<line x1="50" y1="8" x2="50" y2="42" stroke="#8d8268" stroke-width="2" stroke-linecap="round"/>`;
  const pin = `<circle cx="${mid[0]}" cy="${mid[1]}" r="3.2" fill="#c9a24a" stroke="#7a5c1c" stroke-width=".8"/>`;
  const pips = vertical ? half(a, 0, 0, false) + half(b, 0, 50, false) : half(a, 0, 0, false) + half(b, 50, 0, false);
  return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${a} and ${b}">${defs}${body}${div}${pips}${pin}</svg>`;
}

// Snake layout in cell units. Horizontal tiles are 2x1, turn tiles 1x2. Never wider than `cols`.
export function layoutChain(n, cols) {
  const out = []; let r = 0, d = 1, c = 0, maxX = 0, maxY = 0;
  for (let i = 0; i < n; i++) {
    let it;
    if (d === 1) {
      if (c + 2 <= cols - 1) { it = { i, x: c, y: r, w: 2, h: 1, flip: false, turn: false }; c += 2; }
      else { it = { i, x: c, y: r, w: 1, h: 2, flip: false, turn: true }; r += 1; d = -1; c = c - 1; }
    } else {
      if (c >= 2) { it = { i, x: c - 1, y: r, w: 2, h: 1, flip: true, turn: false }; c -= 2; }
      else { it = { i, x: c, y: r, w: 1, h: 2, flip: false, turn: true }; r += 1; d = 1; c = c + 1; }
    }
    out.push(it);
    maxX = Math.max(maxX, it.x + it.w); maxY = Math.max(maxY, it.y + it.h);
  }
  return { items: out, cols: maxX, rows: maxY };
}

// The whole line of play, snaked to fit. opts: cols, u (px per cell), minX centring is automatic, lastAt (index to pulse).
export function lineNode(chain, o) {
  const cols = o.cols, u = o.u;
  const lay = layoutChain(chain.length, cols);
  const minX = lay.items.length ? Math.min(...lay.items.map(i => i.x)) : 0;
  const usedW = lay.cols - minX;
  const node = el('div', { class: 'dm-line', style: { width: `${usedW * u}px`, height: `${Math.max(1, lay.rows) * u}px` } });
  for (const it of lay.items) {
    const t = chain[it.i];
    const [a, b] = it.flip ? [t[1], t[0]] : [t[0], t[1]];
    const first = it.i === 0, last = it.i === chain.length - 1;
    node.append(el('div', {
      'data-k': `t${t[0]}-${t[1]}`,
      class: `dm-tile${o.lastAt === it.i ? ' new' : ''}${o.marks && first ? ' endl' : ''}${o.marks && last ? ' endr' : ''}`,
      style: { left: `${(it.x - minX) * u}px`, top: `${it.y * u}px`, width: `${it.w * u}px`, height: `${it.h * u}px` },
      html: tileSvg(a, b, it.h === 2),
    }));
  }
  return node;
}

export function logText(e, name) {
  switch (e.kind) {
    case 'lead': return `Round ${e.n}: ${name(e.by)} leads`;
    case 'pass': return `${name(e.by)} can’t play and passes`;
    case 'draw': return `${name(e.by)} drew from the boneyard`;
    case 'win': return `${name(e.by)} wins the round for ${e.n}`;
    case 'blocked': return 'Blocked: nobody scores';
    default: return '';
  }
}

// Largest cell size at which the snaked line of n tiles fits W x H. Returns { cols, u }.
export function fitLine(n, W, H, maxU = 96) {
  let best = { cols: 15, u: 10 };
  for (let cols = 5; cols <= 19; cols++) {
    const lay = layoutChain(Math.max(1, n), cols);
    const u = Math.min(maxU, Math.floor(W / lay.cols), Math.floor(H / lay.rows));
    if (u > best.u) best = { cols, u };
  }
  return best;
}
