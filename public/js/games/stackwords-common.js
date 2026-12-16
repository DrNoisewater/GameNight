// Stack Words — shared look: tiles that visibly stack, with a clear height number.
import { el } from '../net.js';

export const HCOL = ['', '#f4ecd6', '#f7e3a1', '#f6c978', '#f0a272', '#e9755f'];
const SIDE = ['', '#c9b893', '#cfae5a', '#d09645', '#c0693f', '#b04a38'];

export const CSS = `
.sw-board { display: grid; grid-template-columns: repeat(var(--n, 11), 1fr); gap: var(--sw-gap, 4px); background: #2a4a3d; padding: var(--sw-gap, 4px); border-radius: 12px; }
.sw-cell { position: relative; aspect-ratio: 1; background: #3a6353; border-radius: var(--sw-r, 6px); display: flex; align-items: center; justify-content: center; color: rgba(255,255,255,.55); padding: 0; border: none; }
.sw-cell.star { background: #5a7f6a; }
.sw-cell .star-i { width: 55%; height: 55%; color: var(--gold); opacity: .8; }
.sw-tile { position: absolute; left: 3%; right: 3%; top: 3%; bottom: 3%; border-radius: var(--sw-r, 6px); display: flex; align-items: center; justify-content: center; color: var(--ink); font-family: var(--sans); font-weight: 800; font-size: var(--sw-fs, 28px); line-height: 1; transform: translateY(var(--sw-lift, 0px)); }
.sw-tile .h { position: absolute; right: -5%; bottom: -5%; min-width: var(--sw-bs, 20px); height: var(--sw-bs, 20px); border-radius: 999px; background: var(--ink); color: #fff; font-size: var(--sw-bfs, 13px); font-weight: 800; display: flex; align-items: center; justify-content: center; padding: 0 3px; box-shadow: 0 0 0 2px #fff8; }
.sw-tile.h1 .h { background: #5d6b64; }
.sw-tile.h5 .h { background: #b0281c; }
.sw-tile.last { outline: 3px solid var(--gold); outline-offset: 1px; }
.sw-tile.fresh { animation: swpop .5s cubic-bezier(.3,1.5,.5,1) both; }
.sw-tile.draft { opacity: .92; outline: 3px dashed #fff; outline-offset: 1px; }
.sw-tile.draft.bad { outline-color: #ff7a5c; }
/* personality: purple lacquer tray, chunky layered slabs */
.sw-board { background: linear-gradient(#4a1d68, #2c0f3d); box-shadow: inset 0 0 0 2px #7b3fa8, inset 0 0 0 4px #1d0829; }
.sw-cell { background: #3b1656; box-shadow: inset 0 3px 4px rgba(0,0,0,.55), inset 0 -1px 0 rgba(255,255,255,.1); color: rgba(255,220,255,.5); }
.sw-cell.star { background: #5a2380; }
.sw-tile { font-family: 'Zilla Slab', var(--serif), serif; font-weight: 700; border: 1px solid rgba(60,20,0,.35); border-bottom-color: rgba(60,20,0,.55); }
.sw-tile .h { background: #2c0f3d; border: 2px solid #ffc45a; box-shadow: none; }
.sw-tile.h1 .h { background: #5b3a72; border-color: #c9a8e0; }
@keyframes swpop { from { transform: translateY(-26px) scale(.8); opacity: 0; } }
`;

export function stackTile(s, { cls = '', badge = true } = {}) {
  const h = s.length, letter = s[h - 1];
  const sh = [];
  for (let i = 1; i < h; i++) sh.push(`0 ${i * 3}px 0 ${SIDE[h - i > 0 ? h - i : 1]}`);
  sh.push(`0 ${h * 3 + 1}px 6px rgba(0,0,0,.4)`);
  return el('div', {
    class: `sw-tile h${h} ${cls}`, 'data-h': h,
    style: { background: `linear-gradient(${HCOL[h]}, ${HCOL[h]}dd)`, boxShadow: sh.join(','), '--sw-lift': `${-(h - 1) * 3}px` },
  }, letter === '?' ? '' : letter, badge ? el('span', { class: 'h' }, h) : null);
}

export function starSvg() {
  return el('span', { class: 'star-i', html: '<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.9 6.2 6.6.7-5 4.5 1.4 6.6L12 17.1l-5.9 3.4 1.4-6.6-5-4.5 6.6-.7z"/></svg>' });
}
export function cellNode(v, r, c, tag = 'div', attrs = {}) {
  const n = el(tag, { class: `sw-cell${r === v.center && c === v.center ? ' star' : ''}`, ...attrs });
  if (r === v.center && c === v.center && !v.board[r][c]) n.append(starSvg());
  return n;
}
