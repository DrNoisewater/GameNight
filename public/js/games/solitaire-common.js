// Solitaire Race (Klondike and Spider) — shared bits: card look (big corner indices), id helpers, formatting.
import { el } from '../net.js';
import { suitSvg } from './cards-common.js';

const SUITS = ['s', 'h', 'd', 'c'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const rankOf = (id) => (id % 13) + 1;
export const suitOf = (id) => Math.floor(id / 13);
export const suitLetter = (id) => SUITS[suitOf(id)];
export const rankLabel = (id) => RANKS[id % 13];
export const redOf = (id) => suitOf(id) === 1 || suitOf(id) === 2;
export const INK_RED = '#d12f26', INK_BLACK = '#17201c';
export const inkOf = (id) => (redOf(id) ? INK_RED : INK_BLACK);

export function fmtTime(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export const ordinal = (n) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);

// Rules mirror of the server (used only to highlight where a card may go; the server decides).
export function fitsOn(me, card, col) {
  const c = me.tab[col];
  if (!c.up.length && !c.down) return rankOf(card) === 13;
  if (!c.up.length) return false;
  const t = c.up[c.up.length - 1];
  return rankOf(t) === rankOf(card) + 1 && redOf(t) !== redOf(card);
}

// Spider mirror of the server rules (used only for highlights; the server decides).
export function spPickable(me, col, idx) {
  const c = me.tab[col], k = idx - c.down;
  if (k < 0 || k >= c.up.length) return false;
  for (let i = k + 1; i < c.up.length; i++) if (suitOf(c.up[i]) !== suitOf(c.up[i - 1]) || rankOf(c.up[i - 1]) !== rankOf(c.up[i]) + 1) return false;
  return true;
}
export function spFitsOn(me, card, col) {
  const c = me.tab[col];
  if (!c.up.length) return true;
  return rankOf(c.up[c.up.length - 1]) === rankOf(card) + 1;
}
export const SPIDER_RUNS = 8;

export const CSS = `
.sc { --w: 50px; position: relative; width: var(--w); height: calc(var(--w) * 1.4); border-radius: calc(var(--w) * .13); background: linear-gradient(#fffdf7, #f2ead6); box-shadow: 0 1px 0 rgba(0,0,0,.25), 0 2px 5px rgba(0,0,0,.35); box-sizing: border-box; overflow: hidden; user-select: none; -webkit-user-select: none; touch-action: none; font-family: var(--sans); flex-shrink: 0; }
.sc .ix { position: absolute; top: calc(var(--w) * .05); left: calc(var(--w) * .07); display: flex; align-items: center; gap: calc(var(--w) * .02); line-height: 1; font-weight: 800; font-size: calc(var(--w) * .42); letter-spacing: -.05em; }
.sc .ix svg { width: calc(var(--w) * .3); height: calc(var(--w) * .3); display: block; }
.sc .big { position: absolute; right: calc(var(--w) * .1); bottom: calc(var(--w) * .1); display: flex; opacity: .92; }
.sc .big svg { width: calc(var(--w) * .46); height: calc(var(--w) * .46); display: block; }
.sc.nr .big { display: none; }
.sc.nr .ix { left: calc(var(--w) * .06); font-size: calc(var(--w) * .4); letter-spacing: -.06em; gap: 0; }
.sc.nr .ix svg { width: calc(var(--w) * .28); height: calc(var(--w) * .28); }
.sc.dn { background: #1d5a45; box-shadow: 0 1px 0 rgba(0,0,0,.35), 0 2px 5px rgba(0,0,0,.35), inset 0 0 0 calc(var(--w) * .05) #fbf8ef; }
.sc.dn::after { content: ''; position: absolute; inset: calc(var(--w) * .09); border-radius: calc(var(--w) * .08); background: repeating-linear-gradient(45deg, #2a7a5e 0 5px, #1d5a45 5px 10px); box-shadow: inset 0 0 0 1.5px #e6b85c; }
.sc.slot { background: rgba(255,255,255,.05); box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.18); }
.sc.slot .big { opacity: .22; right: auto; bottom: auto; left: 50%; top: 50%; margin: calc(var(--w) * -.23) 0 0 calc(var(--w) * -.23); }
`;

export function cardEl(id, w, extra = {}) {
  const sl = suitLetter(id), ink = inkOf(id);
  return el('div', { class: 'sc', style: { '--w': `${w}px`, color: ink }, 'aria-label': `${rankLabel(id)} of ${sl}`, ...extra },
    el('span', { class: 'ix' }, rankLabel(id), suitSvg(sl, ink)),
    el('span', { class: 'big' }, suitSvg(sl, ink)));
}
export const backEl = (w, extra = {}) => el('div', { class: 'sc dn', style: { '--w': `${w}px` }, ...extra });
export function slotEl(w, suit, extra = {}) {
  const n = el('div', { class: 'sc slot', style: { '--w': `${w}px` }, ...extra });
  if (suit != null) n.append(el('span', { class: 'big' }, suitSvg(SUITS[suit], 'rgba(255,255,255,.9)')));
  return n;
}
