import { el } from '../net.js';

// Discs take each player's lobby colour (see paintSides); these are the fallbacks.
export const HEX = { r: 'var(--c4-side-r, #d9573b)', y: 'var(--c4-side-y, #e6b85c)' };
export const NAME = { r: 'Red', y: 'Gold' };
export const CSS = `
.c4-wrap { position: relative; }
.c4-board { position: relative; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 0; background: linear-gradient(160deg, #2f7bff 0%, #1c5ae0 55%, #174cc4 100%); border-radius: var(--c4-r, 22px); padding: var(--c4-pad, 14px); box-shadow: 0 16px 0 #0d2f86, 0 26px 34px rgba(0,0,0,.45), inset 0 0 0 4px #5b9bff, inset 0 -8px 0 rgba(0,0,40,.25); }
.c4-board::before { content: ''; position: absolute; left: 4%; right: 4%; top: 2%; height: 14px; border-radius: 10px; background: linear-gradient(rgba(255,255,255,.35), rgba(255,255,255,0)); pointer-events: none; }
.c4-col { display: grid; grid-template-rows: repeat(6, minmax(0, 1fr)); border: none; background: transparent; padding: 0; border-radius: 12px; position: relative; }
button.c4-col { cursor: pointer; }
button.c4-col:hover, .c4-col.hot { background: rgba(255,255,255,.08); }
.c4-cell { aspect-ratio: 1; position: relative; display: flex; align-items: center; justify-content: center; }
.c4-hole { width: 84%; height: 84%; border-radius: 50%; background: var(--deep); box-shadow: inset 0 6px 10px rgba(0,0,0,.6), 0 0 0 3px #1648b5, 0 2px 0 3px rgba(255,255,255,.18); position: relative; overflow: visible; }
.c4-disc { position: absolute; inset: -2%; border-radius: 50%; box-shadow: inset 0 0 0 3px rgba(255,255,255,.7), inset 0 0 0 6px rgba(0,0,0,.18), inset 0 -8px 0 rgba(0,0,0,.2), inset 0 4px 0 rgba(255,255,255,.3); }
.c4-disc::after { content: ''; position: absolute; inset: 20%; border-radius: 50%; border: 4px solid rgba(0,0,0,.16); box-shadow: 0 2px 0 rgba(255,255,255,.28), inset 0 2px 0 rgba(255,255,255,.18); }
.c4-disc.r { background: var(--c4-side-r, #d9573b); } .c4-disc.y { background: var(--c4-side-y, #e6b85c); }
.c4-disc.drop { animation: c4drop var(--c4-t, .5s) cubic-bezier(.45,0,.75,1.15) both; }
@keyframes c4drop { from { transform: translateY(var(--c4-from)); } 80% { transform: translateY(0); } 90% { transform: translateY(-8%); } to { transform: translateY(0); } }
.c4-disc.win { animation: c4win .8s ease-in-out infinite alternate; }
@keyframes c4win { to { transform: scale(1.08); } }
.c4-disc.win { box-shadow: 0 0 0 5px #fff, inset 0 -6px 0 rgba(0,0,0,.2); }
.c4-dim .c4-disc:not(.win) { opacity: .45; }
.c4-arrows { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); padding: 0 var(--c4-pad, 14px); height: var(--c4-ah, 60px); }
.c4-arrows span { display: flex; align-items: center; justify-content: center; }
.c4-arrows .ghost { width: 70%; aspect-ratio: 1; border-radius: 50%; opacity: .9; animation: c4bob 1s ease-in-out infinite alternate; }
@keyframes c4bob { to { transform: translateY(6px); } }
`;

// opts: board, last, line, onCol(c), full[], hot (col index), navPrefix, color (for ghost arrow), fresh
export function boardNode(o) {
  const lineSet = new Set(o.line || []);
  const cols = [];
  for (let c = 0; c < 7; c++) {
    const clickable = o.onCol && !o.full[c];
    const cells = [];
    for (let r = 0; r < 6; r++) {
      const i = r * 7 + c, p = o.board[i];
      const disc = p ? el('div', { 'data-k': o.fresh && o.last?.i === i ? `d${o.last.seq}` : null, class: `c4-disc ${p}${o.fresh && o.last?.i === i ? ' drop' : ''}${lineSet.has(i) ? ' win' : ''}`, style: o.fresh && o.last?.i === i ? { '--c4-from': `-${(r + 1) * 112}%`, '--c4-t': `${0.25 + r * 0.06}s` } : null }) : null;
      cells.push(el('div', { class: 'c4-cell' }, el('div', { class: 'c4-hole' }, disc)));
    }
    cols.push(el(clickable ? 'button' : 'div', { class: `c4-col${o.hot === c ? ' hot' : ''}`, 'data-col': String(c), 'data-nav': clickable && o.navPrefix ? `${o.navPrefix}:${c}` : null, 'aria-label': clickable ? `Drop in column ${c + 1}` : null, onclick: clickable ? () => o.onCol(c) : null }, cells));
  }
  return el('div', { class: `c4-board${o.line ? ' c4-dim' : ''}` }, cols);
}
export function arrows(color, hot) {
  return el('div', { class: 'c4-arrows' }, Array.from({ length: 7 }, (_, c) => el('span', {}, c === hot && color ? el('span', { class: 'ghost', style: { background: HEX[color] } }) : null)));
}
