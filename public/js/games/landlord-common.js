// Landlords — shared bits for the TV and phone renderers: colours, token shapes, wording, deed cards.
import { el } from '../net.js';

export const GCOL = { brown: '#8a5a3b', sky: '#8fd3ee', rose: '#e66fae', orange: '#f29a3a', red: '#d9453b', gold: '#f1cf3d', green: '#3fa860', navy: '#3454b4' };
export const GNAME = { brown: 'Brown', sky: 'Sky blue', rose: 'Rose', orange: 'Orange', red: 'Red', gold: 'Gold', green: 'Green', navy: 'Navy' };
export const NEUTRAL = { tram: '#c7cfd1', util: '#c3b0e8' };
export const money = (n) => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
export const colorOf = (b) => (b.g ? GCOL[b.g] : NEUTRAL[b.t] || '#ddd');

// Original token shapes, one per seat (all drawn in a 28 x 28 box around 0,0).
export const SHAPES = [
  'M0 -13L11 0L0 13L-11 0Z',                                                  // kite
  'M0 -13L12 10L-12 10Z',                                                     // sail
  'M-6 -11L6 -11L12 0L6 11L-6 11L-12 0Z',                                     // nut
  'M-10 11V-3H-6V-11H-2V-3H2V-11H6V-3H10V11Z',                                // tower
  'M0 -13L3.5 -4L13 -4L5.5 2L8 12L0 6L-8 12L-5.5 2L-13 -4L-3.5 -4Z',           // star
  'M-12 4C-12 -8 12 -8 12 4L12 10H-12Z',                                      // bell
];
const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs = {}, ...kids) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) n.setAttribute(k, v);
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) n.append(k.nodeType ? k : document.createTextNode(String(k)));
  return n;
}
export function tokenIcon(i, color, px = 28, ring) {
  return svg('svg', { viewBox: '-16 -16 32 32', width: px, height: px, class: 'll-tok' },
    svg('path', { d: SHAPES[i % SHAPES.length], fill: color, stroke: ring || 'rgba(0,0,0,.65)', 'stroke-width': 2.4, 'stroke-linejoin': 'round' }));
}

// Where a square sits on the 960 x 960 board. Corners are 120, the rest 80 x 120.
export function sqPos(i) {
  let x, y, rot = 0;
  if (i === 0) { x = 900; y = 900; }
  else if (i < 10) { x = 840 - 40 - (i - 1) * 80; y = 900; }
  else if (i === 10) { x = 60; y = 900; }
  else if (i < 20) { x = 60; y = 800 - (i - 11) * 80; rot = 90; }
  else if (i === 20) { x = 60; y = 60; }
  else if (i < 30) { x = 160 + (i - 21) * 80; y = 60; rot = 180; }
  else if (i === 30) { x = 900; y = 60; }
  else { x = 900; y = 160 + (i - 31) * 80; rot = 270; }
  return { x, y, rot, corner: i % 10 === 0 };
}

// Plain-English line for one log event. name(id) gives a player's name.
export function eventText(e, name, board) {
  const sq = e.sq != null ? board[e.sq]?.n : '';
  switch (e.k) {
    case 'roll': return `${name(e.pid)} rolled ${e.d[0] + e.d[1]} (${e.d[0]} + ${e.d[1]})`;
    case 'salary': return `${name(e.pid)} passed Opening Day: +${money(e.amt)}`;
    case 'buy': return `${name(e.pid)} bought ${sq} for ${money(e.amt)}`;
    case 'auction': return `${sq} goes to auction`;
    case 'bid': return `${name(e.pid)} bids ${money(e.amt)}`;
    case 'won': return `${name(e.pid)} won ${sq} for ${money(e.amt)}`;
    case 'nobid': return `Nobody bid on ${sq}`;
    case 'rent': return `${name(e.pid)} paid ${money(e.amt)} rent to ${name(e.to)} (${sq})`;
    case 'tax': return `${name(e.pid)} paid ${sq}: ${money(e.amt)}`;
    case 'pot': return `${name(e.pid)} scooped the Market Day jackpot: ${money(e.amt)}`;
    case 'card': return `${name(e.pid)} drew ${e.deck === 'luck' ? 'Lucky Break' : 'City Hall'}`;
    case 'jail': return `${name(e.pid)} was sent to the Holding Cells`;
    case 'speeding': return `${name(e.pid)} rolled three doubles in a row`;
    case 'bail': return `${name(e.pid)} paid the $50 fine`;
    case 'freecard': return `${name(e.pid)} used a get-out card`;
    case 'escape': return `${name(e.pid)} rolled doubles and walked free`;
    case 'stuck': return `${name(e.pid)} stays in the Holding Cells`;
    case 'build': return `${name(e.pid)} built on ${sq} (${e.h === 5 ? 'hotel' : e.h + (e.h === 1 ? ' house' : ' houses')})`;
    case 'sell': return `${name(e.pid)} sold a building on ${sq}`;
    case 'mortgage': return `${name(e.pid)} mortgaged ${sq}`;
    case 'unmortgage': return `${name(e.pid)} lifted the mortgage on ${sq}`;
    case 'offer': return `${name(e.pid)} made ${name(e.to)} an offer`;
    case 'deal': return `${name(e.pid)} and ${name(e.to)} shook hands on a deal`;
    case 'decline': return `${name(e.pid)} turned down ${name(e.to)}'s offer`;
    case 'bankrupt': return `${name(e.pid)} went bankrupt${e.to ? ` to ${name(e.to)}` : ''}`;
    case 'win': return `${name(e.pid)} wins!`;
    default: return '';
  }
}

export function ordinalRent(b) { return b.r ? b.r : null; }

// A property "title deed" card as HTML.
export function deed(b, v, sqIndex) {
  const head = el('div', { class: 'll-deed-h', style: { background: colorOf(b), color: b.g === 'navy' || b.g === 'brown' || b.g === 'red' || b.g === 'green' ? '#fff' : '#171f1b' } }, b.n);
  const rows = [];
  if (b.t === 'prop') {
    const lab = ['Rent', 'With 1 house', 'With 2 houses', 'With 3 houses', 'With 4 houses', 'With a hotel'];
    b.r.forEach((r, k) => rows.push(el('div', { class: 'll-deed-r' }, el('span', {}, lab[k]), el('b', {}, money(r)))));
    rows.push(el('div', { class: 'll-deed-n' }, `Whole colour doubles the bare rent · buildings cost ${money(v.house[b.g])} each`));
  } else if (b.t === 'tram') {
    [['One tram', 25], ['Two trams', 50], ['Three trams', 100], ['All four', 200]].forEach(([a, r]) => rows.push(el('div', { class: 'll-deed-r' }, el('span', {}, a), el('b', {}, money(r)))));
  } else {
    rows.push(el('div', { class: 'll-deed-n' }, 'One utility: 4 × the dice.'), el('div', { class: 'll-deed-n' }, 'Both utilities: 10 × the dice.'));
  }
  const own = sqIndex != null ? v.own[sqIndex] : null;
  return el('div', { class: 'll-deed' }, head, el('div', { class: 'll-deed-b' }, rows), el('div', { class: 'll-deed-p' }, own ? '' : `Price ${money(b.p)}`));
}

export const CSS = `
.ll-tok { display: block; flex-shrink: 0; overflow: visible; }
.ll-deed { background: #f7f2e4; color: #171f1b; border-radius: 6px; border: 4px double #2a2a2a; overflow: hidden; box-shadow: 0 8px 22px rgba(0,0,0,.4); }
.ll-deed-h { border-bottom: 3px solid #2a2a2a; text-transform: uppercase; }
.ll-deed::before { content: 'TITLE DEED'; display: block; text-align: center; font-size: 11px; letter-spacing: 4px; font-weight: 800; padding: 5px 0 3px; color: #5d6b64; background: #efe7cf; }
.ll-deed-h { font-family: var(--serif); font-weight: 800; text-align: center; padding: 8px 10px; font-size: 20px; letter-spacing: .2px; }
.ll-deed-b { padding: 8px 14px 4px; }
.ll-deed-r { display: flex; justify-content: space-between; font-size: 15px; padding: 2px 0; }
.ll-deed-r b { font-variant-numeric: tabular-nums; }
.ll-deed-n { font-size: 13px; color: #5d6b64; padding: 3px 0; }
.ll-deed-p { text-align: center; font-weight: 800; font-size: 18px; padding: 4px 0 10px; }
.ll-die { position: relative; width: 74px; height: 74px; border-radius: 16px; background: #fbfaf6; border: 3px solid #d9d2bd; box-shadow: 0 6px 0 #b9b196, 0 12px 20px rgba(0,0,0,.35); flex-shrink: 0; }
.ll-die .pip { position: absolute; width: 16.5%; height: 16.5%; transform: translate(-50%, -50%); border-radius: 50%; background: var(--ink); }
.ll-die.rolling { animation: llTumble .6s cubic-bezier(.3,.7,.4,1); }
@keyframes llTumble { 0% { transform: translateY(-60px) rotate(-200deg); opacity: .2; } 60% { transform: translateY(0) rotate(20deg); opacity: 1; } 80% { transform: rotate(-8deg); } 100% { transform: none; } }
`;
