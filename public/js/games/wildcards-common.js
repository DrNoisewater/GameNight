import { el } from '../net.js';

export const HEX = { r: '#d9573b', y: '#e3ad3f', g: '#4f9a6a', b: '#3b7dd9', w: '#2b2118' };
export const NAME = { r: 'Red', y: 'Yellow', g: 'Green', b: 'Blue' };

const CSS = `
.wc-card { --wc-w: 90px; position: relative; width: var(--wc-w); height: calc(var(--wc-w) * 1.5); border-radius: calc(var(--wc-w) * .12); background: #fffaf0; padding: calc(var(--wc-w) * .06); box-shadow: 0 3px 0 rgba(0,0,0,.18), 0 6px 14px rgba(0,0,0,.28); flex-shrink: 0; font-family: var(--sans); user-select: none; }
.wc-face { position: absolute; inset: calc(var(--wc-w) * .06); border-radius: calc(var(--wc-w) * .08); overflow: hidden; display: flex; align-items: center; justify-content: center; }
.wc-oval { position: absolute; width: 86%; height: 62%; border-radius: 50%; background: #fffaf0; transform: rotate(-24deg); }
.wc-sym { position: relative; font-weight: 900; font-size: calc(var(--wc-w) * .48); line-height: 1; letter-spacing: -.02em; display: flex; }
.wc-sym svg { width: calc(var(--wc-w) * .46); height: calc(var(--wc-w) * .46); }
.wc-corner { position: absolute; color: #fffaf0; font-weight: 900; font-size: calc(var(--wc-w) * .17); line-height: 1; display: flex; }
.wc-corner svg { width: calc(var(--wc-w) * .17); height: calc(var(--wc-w) * .17); }
.wc-corner.tl { top: calc(var(--wc-w) * .07); left: calc(var(--wc-w) * .08); }
.wc-corner.br { bottom: calc(var(--wc-w) * .07); right: calc(var(--wc-w) * .08); transform: rotate(180deg); }
.wc-wild { position: absolute; width: 86%; height: 62%; border-radius: 50%; transform: rotate(-24deg); overflow: hidden; display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; }
.wc-wild i:nth-child(1) { background: ${'#d9573b'}; } .wc-wild i:nth-child(2) { background: ${'#3b7dd9'}; } .wc-wild i:nth-child(3) { background: ${'#e3ad3f'}; } .wc-wild i:nth-child(4) { background: ${'#4f9a6a'}; }
.wc-card.wild .wc-sym { color: #fffaf0; text-shadow: 0 2px 0 rgba(0,0,0,.35); }
.wc-back { background: #fffaf0; }
.wc-back .wc-face { background: #2b2118; }
.wc-back .wc-face::before { content: ''; position: absolute; width: 80%; height: 56%; border-radius: 50%; transform: rotate(-24deg); background: #d9573b; }
.wc-back .wc-face::after { content: 'GN'; position: relative; color: #f6eedc; font-family: var(--serif); font-weight: 700; font-size: calc(var(--wc-w) * .3); transform: rotate(-24deg); }
`;

export function ensureWcCss() { if (!document.getElementById('wc-card-css')) document.head.append(el('style', { id: 'wc-card-css' }, CSS)); }

const SKIP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M6 18L18 6"/></svg>';
const REV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h13l-3.5-3.5M20 15H7l3.5 3.5"/></svg>';

export function label(card) {
  return { s: 'Skip', r: 'Reverse', d2: '+2', w: 'Wild', w4: 'Wild +4' }[card.v] || card.v;
}
function sym(v) {
  if (v === 's') return el('span', { html: SKIP, style: { display: 'flex' } });
  if (v === 'r') return el('span', { html: REV, style: { display: 'flex' } });
  if (v === 'd2') return '+2';
  if (v === 'w4') return '+4';
  if (v === 'w') return '';
  return v;
}
export function cardNode(card, { w = 90, cls = '', attrs = {} } = {}) {
  const { style: extra = {}, ...rest } = attrs;
  if (!card) return el('div', { class: `wc-card wc-back ${cls}`, style: { '--wc-w': `${w}px`, ...extra }, ...rest }, el('div', { class: 'wc-face' }));
  const wild = card.c === 'w';
  const color = HEX[card.c];
  const n = el('div', { class: `wc-card${wild ? ' wild' : ''} ${cls}`, style: { '--wc-w': `${w}px`, ...extra }, 'aria-label': `${wild ? '' : NAME[card.c] + ' '}${label(card)}`, ...rest },
    el('div', { class: 'wc-face', style: { background: color } },
      wild ? el('div', { class: 'wc-wild' }, el('i'), el('i'), el('i'), el('i')) : el('div', { class: 'wc-oval' }),
      el('span', { class: 'wc-sym', style: { color: wild ? null : color } }, sym(card.v)),
      el('span', { class: 'wc-corner tl' }, card.v === 'w' ? 'W' : sym(card.v)),
      el('span', { class: 'wc-corner br' }, card.v === 'w' ? 'W' : sym(card.v))));
  return n;
}
