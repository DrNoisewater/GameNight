// Spoons: shared bits (card CSS, spoon drawing, letter tiles).
import { el } from '../net.js';
import { CSS as CARD_CSS, cardNode } from './cards-common.js';

export { cardNode };
export const SPOON_SVG = (fill = '#d3d8df') => `<svg viewBox="0 0 40 120" aria-hidden="true"><ellipse cx="20" cy="26" rx="15" ry="22" fill="${fill}" stroke="rgba(0,0,0,.35)" stroke-width="2"/><ellipse cx="15" cy="18" rx="5" ry="10" fill="rgba(255,255,255,.85)"/><ellipse cx="26" cy="30" rx="3" ry="9" fill="rgba(90,100,120,.25)"/><path d="M16 46 L24 46 L22.5 114 Q20 119 17.5 114 Z" fill="${fill}" stroke="rgba(0,0,0,.35)" stroke-width="2"/><path d="M19 50 L19.6 108" stroke="rgba(255,255,255,.9)" stroke-width="2" stroke-linecap="round"/></svg>`;
export const spoonNode = (cls = '', fill) => el('span', { class: `sp-spoon ${cls}`, html: SPOON_SVG(fill) });

export const CSS = CARD_CSS + `
@keyframes sp-in { from { opacity: 0; transform: translateY(-34px) scale(.85) rotate(-8deg); } to { opacity: 1; transform: none; } }
@keyframes sp-pop { 0% { transform: scale(.4); opacity: 0; } 70% { transform: scale(1.12); opacity: 1; } 100% { transform: scale(1); } }
@keyframes sp-pulse { 0%,100% { transform: scale(1); box-shadow: 0 10px 30px rgba(var(--gold-rgb), .45), 0 0 0 0 rgba(var(--gold-rgb), .6); } 50% { transform: scale(1.035); box-shadow: 0 10px 40px rgba(var(--gold-rgb), .75), 0 0 0 16px rgba(var(--gold-rgb), 0); } }
@keyframes sp-gone { 0% { transform: translateY(0) rotate(0); opacity: 1; } 100% { transform: translateY(-90px) rotate(40deg) scale(.5); opacity: 0; } }
@keyframes sp-shake { 0%,100% { transform: translateX(0); } 20% { transform: translateX(-10px); } 40% { transform: translateX(10px); } 60% { transform: translateX(-6px); } 80% { transform: translateX(6px); } }
.sp-spoon { display: inline-block; width: var(--sw, 40px); height: calc(var(--sw, 40px) * 3); }
.sp-spoon svg { width: 100%; height: 100%; display: block; filter: drop-shadow(0 4px 6px rgba(0,0,0,.4)); }
.sp-letters { display: inline-flex; gap: 4px; }
.sp-letters i { font-style: normal; width: var(--lw, 26px); height: calc(var(--lw, 26px) * 1.2); border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; font-family: var(--serif); font-weight: 800; font-size: calc(var(--lw, 26px) * .7); background: rgba(255,255,255,.07); color: rgba(241,239,232,.28); box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.1); }
.sp-letters i.on { background: #c8432f; color: #fff; box-shadow: none; }
.sp-letters i.new { animation: sp-pop .5s ease both; }
`;
export function letterTiles(word, n, size = 26, newest = false) {
  return el('span', { class: 'sp-letters', style: { '--lw': `${size}px` } },
    word.split('').map((ch, i) => el('i', { class: i < n ? `on${newest && i === n - 1 ? ' new' : ''}` : '' }, ch)));
}
export const rankOf = (hand) => { const n = {}; for (const c of hand) { n[c.r] = (n[c.r] || 0) + 1; } return n; };
