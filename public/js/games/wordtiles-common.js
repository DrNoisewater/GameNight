// Shared drawing helpers for Word Tiles (TV + phone).
import { el } from '../net.js';

export const PREMIUM_LABEL = { T: '3W', D: '2W', t: '3L', d: '2L' };
export const PREMIUM_NAME = { T: 'Triple word', D: 'Double word', t: 'Triple letter', d: 'Double letter', '*': 'Start' };

export const CSS = `
.wt-board { display: grid; grid-template-columns: repeat(15, 1fr); gap: var(--wt-gap, 3px); background: #b79f6f; padding: var(--wt-gap, 3px); border-radius: 10px; }
.wt-cell { position: relative; aspect-ratio: 1; background: #efe3c4; border-radius: var(--wt-r, 5px); display: flex; align-items: center; justify-content: center; font-weight: 800; color: rgba(255,255,255,.95); font-size: var(--wt-pfs, 12px); letter-spacing: .5px; user-select: none; padding: 0; border: none; }
.wt-cell.p-T { background: #c4573a; }
.wt-cell.p-D { background: #e39c86; }
.wt-cell.p-t { background: #3e6ea8; }
.wt-cell.p-d { background: #9cc2e0; color: #24476e; }
.wt-cell.p-D { color: #6e2a19; }
.wt-cell.p-star { background: #e39c86; }
.wt-cell .star { width: 60%; height: 60%; color: #6e2a19; }
.wt-tile { position: absolute; inset: 0; background: linear-gradient(#fbf6ea, #f1e6cc); border-radius: var(--wt-r, 5px); box-shadow: 0 2px 0 #c9b893, 0 3px 6px rgba(0,0,0,.25); display: flex; align-items: center; justify-content: center; color: var(--ink); font-family: var(--sans); font-weight: 800; font-size: var(--wt-fs, 26px); line-height: 1; }
.wt-tile .v { position: absolute; right: 12%; bottom: 8%; font-size: var(--wt-vfs, 10px); font-weight: 700; }
.wt-tile.blank { color: var(--gold-deep); }
.wt-tile.last { box-shadow: 0 0 0 3px var(--gold), 0 3px 8px rgba(0,0,0,.3); }
.wt-tile.fresh { animation: wtpop .45s cubic-bezier(.3,1.4,.5,1) both; }
.wt-tile.draft { opacity: .92; box-shadow: 0 0 0 2px #fff7, 0 0 0 4px var(--gold); }
.wt-tile.draft.bad { box-shadow: 0 0 0 2px #fff7, 0 0 0 4px #d2563c; }
/* personality: wooden Scrabble-style tiles on a cream board */
.wt-board { background: #7a5a33; box-shadow: inset 0 0 0 2px #4a3019, inset 0 0 0 4px #a8844f; }
.wt-cell { background: #f1e4c0; box-shadow: inset 0 -1px 0 rgba(120,90,40,.25); font-family: 'Zilla Slab', var(--serif), serif; }
.wt-cell.p-T { background: #c2402b; } .wt-cell.p-D { background: #f0a89a; } .wt-cell.p-t { background: #2f6fb0; } .wt-cell.p-d { background: #a9d3ec; }
.wt-tile { background: linear-gradient(135deg, #f3d9a0 0%, #e6c07a 55%, #dcb066 100%); box-shadow: inset 0 1px 0 rgba(255,255,255,.55), inset 0 -3px 0 #b88a44, 0 2px 0 #8a6330, 0 4px 6px rgba(0,0,0,.35); color: #2b1a08; font-family: 'Zilla Slab', var(--serif), serif; font-weight: 700; }
.wt-tile .v { font-weight: 700; }
.wt-tile.blank { color: #9c3a22; }
@keyframes wtpop { from { transform: scale(.3) rotate(-12deg); opacity: 0; } }
`;

export function starSvg() {
  return el('span', { class: 'star', html: '<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.9 6.2 6.6.7-5 4.5 1.4 6.6L12 17.1l-5.9 3.4 1.4-6.6-5-4.5 6.6-.7z"/></svg>' });
}

export function tileNode(letter, { blank = false, value = 0, cls = '' } = {}) {
  return el('div', { class: `wt-tile${blank ? ' blank' : ''} ${cls}` }, letter === '?' ? '' : letter, !blank && letter !== '?' ? el('span', { class: 'v' }, value) : null);
}

export function cellBase(premium, r, c, tag = 'div', attrs = {}) {
  const p = premium[r][c];
  const cls = p === '*' ? 'p-star' : p !== '.' ? `p-${p}` : '';
  const n = el(tag, { class: `wt-cell ${cls}`, ...attrs });
  if (p === '*') n.append(starSvg());
  else if (p !== '.') n.append(PREMIUM_LABEL[p]);
  return n;
}
