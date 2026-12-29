// Standard playing cards (Go Fish, Poker).
import { el } from '../net.js';

const SUIT_PATH = {
  s: 'M12 2C9 7 3 9.5 3 14a4.5 4.5 0 008 2.8c-.3 2.6-1.3 4.2-3 5.2h8c-1.7-1-2.7-2.6-3-5.2A4.5 4.5 0 0021 14c0-4.5-6-7-9-12z',
  h: 'M12 21.5C6 16.5 2.5 13 2.5 8.6A4.9 4.9 0 017.4 3.5c2 0 3.6 1.1 4.6 2.8 1-1.7 2.6-2.8 4.6-2.8a4.9 4.9 0 014.9 5.1c0 4.4-3.5 7.9-9.5 12.9z',
  d: 'M12 2l8 10-8 10-8-10z',
  c: 'M12 2.5a4.3 4.3 0 00-3.9 6.1A4.3 4.3 0 1010.9 16c-.3 2.6-1.4 4.4-3 5.5h8.2c-1.6-1.1-2.7-2.9-3-5.5a4.3 4.3 0 102.8-7.4A4.3 4.3 0 0012 2.5z',
};
export const RED = '#c4442a', BLACK = '#2b2118';
export const isRed = (s) => s === 'h' || s === 'd';
export const SUIT_NAME = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };

// A phone hand that always fits: up to two or three rows of overlapping cards, never wider than the screen.
export const HAND_CSS = `
.hf { display: flex; flex-direction: column; gap: 6px; flex-shrink: 0; min-width: 0; padding-top: 12px; }
.hf-row { display: flex; justify-content: center; min-width: 0; }
.hf-row > * { position: relative; flex: 0 1 calc(var(--hf-w) + 4px); min-width: 0; margin: 0; padding: 0; border: none; background: none; display: flex; justify-content: flex-start; text-align: left; transition: transform .12s; touch-action: manipulation; }
.hf-row > :last-child { flex: 0 0 var(--hf-w); }
`;
// Card width for a phone hand: a bit smaller on short screens, bigger on an iPad.
export const isWide = () => window.innerWidth >= 700 && window.innerHeight >= 700;
export const handW = (big = 60) => Math.round(big * (isWide() ? 1.4 : window.innerHeight < 620 ? .82 : 1));
// items = one element per card (each holding a card of width w). One row up to "one" cards, else rows of at most "max".
export function fitHand(items, { w = 60, one = 7, max = 13, cls = '' } = {}) {
  const n = items.length, rows = n <= one ? 1 : Math.max(2, Math.ceil(n / max)), per = Math.ceil(n / rows) || 1;
  return el('div', { class: `hf ${cls}`, style: { '--hf-w': `${w}px` } },
    Array.from({ length: rows }, (_, i) => el('div', { class: 'hf-row' }, items.slice(i * per, (i + 1) * per))));
}

export const CSS = HAND_CSS + `
.pc-card { --pc-w: 80px; position: relative; width: var(--pc-w); height: calc(var(--pc-w) * 1.4); border-radius: calc(var(--pc-w) * .1); background: linear-gradient(#fffdf6, #f4ead5); box-shadow: 0 2px 0 rgba(0,0,0,.15), 0 5px 12px rgba(0,0,0,.28); flex-shrink: 0; font-family: var(--sans); user-select: none; overflow: hidden; }
.pc-card .cr { position: absolute; top: calc(var(--pc-w) * .06); left: calc(var(--pc-w) * .08); display: flex; flex-direction: column; align-items: center; line-height: 1; font-weight: 800; font-size: calc(var(--pc-w) * .24); letter-spacing: -.04em; }
.pc-card .cr svg { width: calc(var(--pc-w) * .18); height: calc(var(--pc-w) * .18); margin-top: calc(var(--pc-w) * .02); }
.pc-card .cr.b { top: auto; left: auto; bottom: calc(var(--pc-w) * .06); right: calc(var(--pc-w) * .08); transform: rotate(180deg); }
.pc-card .mid { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
.pc-card .mid svg { width: 46%; height: 46%; }
.pc-card .face { font-family: var(--serif); font-weight: 700; font-size: calc(var(--pc-w) * .5); }
.pc-card.back { background: #fffaf0; padding: calc(var(--pc-w) * .06); }
.pc-card.back .bk { width: 100%; height: 100%; border-radius: calc(var(--pc-w) * .07); background: repeating-linear-gradient(45deg, #1f4d3a 0 6px, #24573f 6px 12px); box-shadow: inset 0 0 0 2px #e6b85c; display: flex; align-items: center; justify-content: center; color: #e6b85c; font-family: var(--serif); font-weight: 700; font-size: calc(var(--pc-w) * .26); }
.pc-card.small .cr.b, .pc-card.small .mid { display: none; }
.pc-card.small .cr { font-size: calc(var(--pc-w) * .36); }
.pc-card.small .cr svg { width: calc(var(--pc-w) * .3); height: calc(var(--pc-w) * .3); }
`;
export function suitSvg(s, color) {
  return el('span', { style: { display: 'flex' }, html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SUIT_PATH[s]}" fill="${color || (isRed(s) ? RED : BLACK)}"/></svg>` });
}
export function cardNode(card, { w = 80, small = false, cls = '', attrs = {} } = {}) {
  const { style: extra = {}, ...rest } = attrs;
  if (!card) return el('div', { class: `pc-card back ${cls}`, style: { '--pc-w': `${w}px`, ...extra }, ...rest }, el('div', { class: 'bk' }, 'GN'));
  const color = isRed(card.s) ? RED : BLACK;
  const face = ['J', 'Q', 'K'].includes(card.r);
  return el('div', { class: `pc-card${small ? ' small' : ''} ${cls}`, style: { '--pc-w': `${w}px`, color, ...extra }, 'aria-label': `${card.r} of ${SUIT_NAME[card.s]}`, ...rest },
    el('span', { class: 'cr' }, card.r, suitSvg(card.s)),
    el('span', { class: 'mid' }, face || card.r === 'A' ? (face ? el('span', { class: 'face' }, card.r) : suitSvg(card.s)) : suitSvg(card.s)),
    el('span', { class: 'cr b' }, card.r, suitSvg(card.s)));
}

// The other players as a small three-across strip: list = [{ name, color, n, on }]. Needs RIVALS_CSS.
export const rivals = (list, cls = '') => el('div', { class: `rv ${list.length > 6 && !cls ? 'many' : ''} ${cls}` }, list.map(p => el('div', { class: p.on ? 'on' : '' },
  el('span', { class: 'swatch', style: { background: p.color, width: '9px', height: '9px' } }), el('i', {}, p.name), el('b', {}, String(p.n)))));
export const RIVALS_CSS = `
.rv { flex-shrink: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 6px; }
.rv > div { min-width: 0; display: flex; gap: 5px; align-items: center; background: rgba(0,0,0,.3); border-radius: 8px; padding: 1px 7px; font-size: 13px; line-height: 20px; white-space: nowrap; }
.rv.many { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.rv i { font-style: normal; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
`;
