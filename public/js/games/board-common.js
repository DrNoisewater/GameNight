// Shared 8x8 board for Chess and Checkers (TV + phone).
import { el } from '../net.js';

export const CSS = `
.bd-frame { background: linear-gradient(#6b4528, #4a2f1a); padding: var(--bd-pad, 16px); border-radius: var(--bd-r, 16px); box-shadow: 0 14px 34px rgba(0,0,0,.4), inset 0 0 0 2px #7d5434; position: relative; }
.bd { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); aspect-ratio: 1; border-radius: 4px; overflow: hidden; box-shadow: 0 0 0 2px #2e1c0f; }
.bd-sq { position: relative; aspect-ratio: 1; border: none; padding: 0; display: flex; align-items: center; justify-content: center; }
.bd-sq.l { background: #ecdcb8; } .bd-sq.d { background: #a46e43; }
.bd-sq.last.l { background: #f1d784; } .bd-sq.last.d { background: #c79a48; }
.bd-sq.sel { box-shadow: inset 0 0 0 var(--bd-sel, 5px) var(--gold); }
.bd-sq.chk { background: radial-gradient(circle, #ff6a4d 0%, #d2563c 45%, transparent 75%) !important; }
.bd-sq .dot { position: absolute; width: 30%; height: 30%; border-radius: 50%; background: rgba(43,33,24,.35); pointer-events: none; }
.bd-sq .ring { position: absolute; inset: 6%; border-radius: 50%; box-shadow: inset 0 0 0 var(--bd-ring, 5px) rgba(43,33,24,.4); pointer-events: none; }
.bd-sq .co { position: absolute; font-size: var(--bd-cfs, 12px); font-weight: 700; opacity: .75; pointer-events: none; }
.bd-sq .co.f { right: 6%; bottom: 3%; } .bd-sq .co.r { left: 6%; top: 3%; }
.bd-sq.l .co { color: #a46e43; } .bd-sq.d .co { color: #ecdcb8; }
button.bd-sq { cursor: pointer; }
.pc { width: 86%; height: 86%; pointer-events: none; filter: drop-shadow(0 3px 2px rgba(0,0,0,.35)); }
.pc.moved { animation: pcin .35s cubic-bezier(.2,1.2,.4,1); }
@keyframes pcin { from { transform: scale(.6); opacity: .3; } }
.ck { width: 78%; height: 78%; border-radius: 50%; position: relative; pointer-events: none; box-shadow: 0 4px 0 rgba(0,0,0,.35), 0 6px 10px rgba(0,0,0,.3); display: flex; align-items: center; justify-content: center; }
/* Checkers take each player's lobby colour (see paintSides); the gradient on top gives the shine. */
.ck.r { background: radial-gradient(circle at 35% 30%, rgba(255,255,255,.38), rgba(255,255,255,0) 45%, rgba(0,0,0,.32)), var(--ck-side-r, #c4442a); }
.ck.b { background: radial-gradient(circle at 35% 30%, rgba(255,255,255,.28), rgba(255,255,255,0) 45%, rgba(0,0,0,.32)), var(--ck-side-b, #2b2118); }
.ck::before { content: ''; position: absolute; inset: 14%; border-radius: 50%; border: 2px solid rgba(255,255,255,.22); }
.ck svg { width: 58%; height: 58%; position: relative; }
.ck.moved { animation: pcin .35s cubic-bezier(.2,1.2,.4,1); }
/* The piece just moved slides in from its old square (--dx/--dy are in its own widths). */
.pc.slide, .ck.slide { animation: bdslide .6s ease-in-out backwards; }
@keyframes bdslide { from { transform: translate(var(--dx), var(--dy)); } }
.bd-sq.to { z-index: 2; }
.ck.gone { opacity: .25; }
.k-checkers .bd-frame { background: linear-gradient(#2a1a10, #170d07); box-shadow: 0 16px 0 #0d0704, 0 24px 30px rgba(0,0,0,.5), inset 0 0 0 3px #7a342c, inset 0 0 0 6px #111; }
.k-checkers .bd { box-shadow: 0 0 0 3px #d9cdb4; border-radius: 0; }
.k-checkers .bd-sq.l { background: #94584a; } .k-checkers .bd-sq.d { background: #2b2422; }
.k-checkers .bd-sq.last.d { background: #5a4a1f; box-shadow: inset 0 0 0 var(--bd-sel, 5px) #b99a35; }
.k-checkers .bd-sq.last.to.d { box-shadow: inset 0 0 0 var(--bd-sel, 5px) #ffe23d; }
.k-checkers .bd-sq.sel { background: #4a5a2a; box-shadow: inset 0 0 0 var(--bd-sel, 5px) #fff; }
.k-checkers .bd-sq .dot { background: rgba(255,230,120,.85); }
.k-checkers .bd-sq .ring { box-shadow: inset 0 0 0 var(--bd-ring, 5px) rgba(255,230,120,.9); }
.k-checkers .ck { box-shadow: 0 4px 0 rgba(0,0,0,.6), 0 0 0 2px #f4efe2; }
.k-checkers .ck::before { inset: 9%; border: 3px dashed rgba(255,255,255,.3); }
.k-checkers .ck::after { content: ''; position: absolute; left: 30%; top: 30%; right: 30%; bottom: 30%; border-radius: 50%; box-shadow: inset 0 2px 3px rgba(0,0,0,.4), 0 1px 0 rgba(255,255,255,.25); }
.k-checkers .ck svg { z-index: 1; }
.k-checkers .ck.king { box-shadow: 0 4px 0 rgba(0,0,0,.6), 0 0 0 4px #ffd22e; }
.k-checkers .ck.king::before, .k-checkers .ck.king::after { display: none; }
.k-checkers .ck.king svg { width: 76%; height: 76%; }
.k-checkers .ck:not(.r):not(.b)::after { display: none; }
`;

// Chess pieces drawn for Game Night (45x45 viewBox).
const BASE = '<path d="M11 39.5h23v3H11z"/><path d="M13 35h19l1.5 4.5h-22z"/>';
const SHAPES = {
  p: '<circle cx="22.5" cy="13" r="5.5"/><path d="M18 20.5h9l-1 2.5h-7z"/><path d="M15.5 35c0-6 3-8.5 4.5-12h5c1.5 3.5 4.5 6 4.5 12z"/>' + BASE,
  r: '<path d="M12 11h4.5v3.5h3V11h6v3.5h3V11H33v8H12z"/><path d="M13.5 19h18l-1 3h-16z"/><path d="M15 22h15l1.5 13h-18z"/>' + BASE,
  n: '<path d="M14.5 35c0-7 1.5-10 5.5-13.5-3 .8-5.8.4-6.8-1.6-1-2 .8-3.8 2.8-5.8 2.2-2.6 4.2-5.6 6.2-6.1l.8-3.2 2.4 3.2c5.2 1.2 9.6 6.5 9.6 14.5V35z"/><circle cx="19.5" cy="15.5" r="1.4" class="eye"/>' + BASE,
  b: '<circle cx="22.5" cy="8" r="2.6"/><path d="M22.5 10.5c-6 4-8 10-7 15 1 3.8 13 3.8 14 0 1-5-1-11-7-15z"/><path d="M19.5 17.5l6.5 4.5" class="cut" fill="none" stroke-width="1.8"/><path d="M16 29h13l-1 3H17z"/><path d="M17 32h11l3 3H14z"/>' + BASE,
  q: '<circle cx="9" cy="13" r="2.4"/><circle cx="15.5" cy="9.5" r="2.4"/><circle cx="22.5" cy="8" r="2.4"/><circle cx="29.5" cy="9.5" r="2.4"/><circle cx="36" cy="13" r="2.4"/><path d="M11 30l-2-14.5 6.3 9 .7-13 6.5 12.5 6.5-12.5.7 13 6.3-9L34 30z"/><path d="M12 30h21l-1.5 5h-18z"/>' + BASE,
  k: '<path d="M21 4h3v4h3.5v3H24v4h-3v-4h-3.5V8H21z"/><path d="M12.5 30c-4.5-6.5-.5-13 6-12 2 .3 3 1.2 4 3 1-1.8 2-2.7 4-3 6.5-1 10.5 5.5 6 12z"/><path d="M13 30h19l-1.5 5h-16z"/>' + BASE,
};
export function chessPiece(p, cls = '') {
  const white = p === p.toUpperCase();
  const fill = white ? '#fbf5e6' : '#2b2118', stroke = white ? '#2b2118' : '#0f0a06', eye = white ? '#2b2118' : '#fbf5e6';
  return el('span', { class: `pc ${cls}`, html: `<svg viewBox="0 0 45 45" width="100%" height="100%" aria-hidden="true"><g fill="${fill}" stroke="${stroke}" stroke-width="1.4" stroke-linejoin="round">${SHAPES[p.toLowerCase()].replace('class="eye"', `fill="${eye}" stroke="none"`).replace('class="cut"', `stroke="${white ? '#2b2118' : '#fbf5e6'}"`)}</g></svg>` });
}
const CROWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l2-10 5 5 2-7 2 7 5-5 2 10z" fill="#f2c75c" stroke="#8a5f1d" stroke-width="1.2" stroke-linejoin="round"/></svg>';
export function checker(p, cls = '') {
  const king = p === p.toUpperCase();
  return el('span', { class: `ck ${p.toLowerCase()}${king ? ' king' : ''} ${cls}`, html: king ? CROWN : '' });
}

const FILES = 'abcdefgh';
// opts: kind, board[64], flip, sel, targets Set, caps Set, last Set, check, onSquare(i), navPrefix, coords,
// slide {from, to, seq}: the move to animate
export function boardNode(o) {
  const sqs = [];
  for (let k = 0; k < 64; k++) {
    const i = o.flip ? 63 - k : k;
    const r = Math.floor(i / 8), c = i % 8;
    const light = (r + c) % 2 === 0;
    const cls = ['bd-sq', light ? 'l' : 'd'];
    if (o.last?.has(i)) cls.push('last');
    if (o.sel === i) cls.push('sel');
    if (o.slide?.to === i) cls.push('to');
    if (o.check === i) cls.push('chk');
    const clickable = !!o.onSquare && (o.clickable ? o.clickable(i) : true);
    const n = el(clickable ? 'button' : 'div', {
      class: cls.join(' '), 'data-sq': String(i),
      'data-nav': clickable && o.navPrefix ? `${o.navPrefix}:${i}` : null,
      'aria-label': clickable ? `${FILES[c]}${8 - r}` : null,
      onclick: clickable ? () => o.onSquare(i) : null,
    });
    const p = o.board[i];
    if (p) {
      const piece = o.kind === 'chess' ? chessPiece(p) : checker(p);
      if (o.slide?.to === i) slideIn(piece, o.slide, o.flip, o.kind === 'chess' ? .86 : .78);
      n.append(piece);
    }
    if (o.targets?.has(i)) n.append(el('span', { class: p || o.caps?.has(i) ? 'ring' : 'dot' }));
    if (o.coords) {
      const bottomRow = o.flip ? r === 0 : r === 7, leftCol = o.flip ? c === 7 : c === 0;
      if (bottomRow) n.append(el('span', { class: 'co f' }, FILES[c]));
      if (leftCol) n.append(el('span', { class: 'co r' }, String(8 - r)));
    }
    sqs.push(n);
  }
  return el('div', { class: 'bd-frame' }, el('div', { class: 'bd' }, sqs));
}

function slideIn(piece, { from, to, seq }, flip, size) {
  const d = (a, b) => `${((a - b) * (flip ? -1 : 1) / size * 100).toFixed(1)}%`;
  piece.classList.add('slide');
  piece.setAttribute('data-k', `mv${seq}`);
  piece.style.setProperty('--dx', d(from % 8, to % 8));
  piece.style.setProperty('--dy', d(Math.floor(from / 8), Math.floor(to / 8)));
}

// The last move as {from, to, seq} for either game.
export function moveEnds(kind, lm) {
  if (!lm) return null;
  return kind === 'chess' ? { from: lm.from, to: lm.to, seq: lm.seq } : { from: lm.path[0], to: lm.path[lm.path.length - 1], seq: lm.seq };
}

// Selection helper shared by TV + phone. moves: chess [{from,to,promo}] | checkers [{path}]
export function targetsFor(kind, moves, sel) {
  const t = new Set();
  if (sel == null) return t;
  for (const m of moves) {
    if (kind === 'chess' ? m.from === sel : m.path[0] === sel) t.add(kind === 'chess' ? m.to : m.path[m.path.length - 1]);
  }
  return t;
}
export function movable(kind, moves) {
  return new Set(moves.map(m => kind === 'chess' ? m.from : m.path[0]));
}
export const PIECE_NAME = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' };
