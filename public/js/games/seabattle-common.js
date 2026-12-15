import { el } from '../net.js';

export const COLS = 'ABCDEFGHIJ';
export const coord = (i) => `${COLS[i % 10]}${Math.floor(i / 10) + 1}`;

export const CSS = `
.sb-wrap { display: grid; grid-template-columns: auto 1fr; grid-template-rows: auto 1fr; gap: 4px; }
.sb-cols, .sb-rows { display: grid; color: var(--mint); font-weight: 700; font-size: var(--sb-lfs, 14px); text-align: center; align-items: center; }
.sb-cols { grid-column: 2; grid-template-columns: repeat(10, minmax(0, 1fr)); }
.sb-rows { grid-row: 2; grid-template-rows: repeat(10, minmax(0, 1fr)); padding-right: 4px; }
.sb-board { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: var(--sb-gap, 3px); background: #163a4a; padding: var(--sb-gap, 3px); border-radius: 12px; box-shadow: inset 0 0 0 2px #0f2c38; }
.sb-cell { position: relative; aspect-ratio: 1; background: #22566c; border-radius: 4px; border: 0; padding: 0; margin: 0; display: block; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); box-sizing: border-box; }
button.sb-cell { cursor: crosshair; }
button.sb-cell:hover { background: #2b6a84; }
.sb-cell.sel { background: #e6b85c !important; }
.sb-cell.sel::after { content: ''; position: absolute; inset: 0; border-radius: 4px; box-shadow: inset 0 0 0 3px #fff; pointer-events: none; }
.sb-cell.ship { background: #8b979c; }
.sb-cell.ship.sunk { background: #5c4a3f; }
.sb-cell.ship.e-l { border-radius: 40% 4px 4px 40%; } .sb-cell.ship.e-r { border-radius: 4px 40% 40% 4px; }
.sb-cell.ship.e-t { border-radius: 40% 40% 4px 4px; } .sb-cell.ship.e-b { border-radius: 4px 4px 40% 40%; }
.sb-cell.picked { background: #b3c0c5; }
.sb-cell.lift { opacity: .4; }
.sb-cell.ghost { background: #6fd39acc; }
.sb-cell.ghost.bad { background: #e2553acc; }
.sb-peg { position: absolute; inset: 28%; border-radius: 50%; }
.sb-peg.m { background: #e9eef0; opacity: .85; }
.sb-peg.h { background: #e2553a; box-shadow: 0 0 10px #f08a3a; }
.sb-cell.sunkx .sb-peg.h { background: #7a2a1c; box-shadow: none; }
.sb-cell.last .sb-peg { animation: sbping 1s ease-out; }
.sb-cell.last::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 3px var(--gold); pointer-events: none; animation: sblast 1.4s ease-in-out infinite; }
@keyframes sbping { 0% { transform: scale(2.2); opacity: 0 } 50% { opacity: 1 } 100% { transform: scale(1) } }
@keyframes sblast { 0%, 100% { opacity: 1 } 50% { opacity: .35 } }
.sb-fleet { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; }
.sb-ship { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: var(--sb-ffs, 14px); font-weight: 600; color: var(--cream); white-space: nowrap; min-width: 0; }
.sb-ship i { display: flex; gap: 2px; }
.sb-ship i b { width: var(--sb-pip, 12px); height: var(--sb-pip, 12px); border-radius: 3px; background: #8b979c; }
.sb-ship i b.h { background: #e2553a; }
.sb-ship > span { text-decoration: none; }
.sb-ship.sunk { color: #9fb3a7; }
.sb-ship.sunk > span { text-decoration: line-through; text-decoration-thickness: 2px; }
.sb-ship.sunk i b { background: #5c4a3f; }
`;

// Draw a 10x10 grid. opts: shots[], ships[{cells, sunk}], last, sel, ghost{cells,bad}, onCell(i), showShips
export function board(opts) {
  const { shots = [], ships = [], last = null, sel = null, ghost = null, onCell = null, navPrefix = null, picked = null } = opts;
  const shipAt = new Map();
  for (const s of ships) {
    const cs = [...s.cells].sort((a, b) => a - b);
    const horiz = cs.length > 1 && cs[1] - cs[0] === 1;
    cs.forEach((i, k) => {
      let end = '';
      if (cs.length > 1) { if (k === 0) end = horiz ? 'e-l' : 'e-t'; else if (k === cs.length - 1) end = horiz ? 'e-r' : 'e-b'; }
      shipAt.set(i, { sunk: s.sunk, end });
    });
  }
  const ghostSet = new Set(ghost?.cells || []);
  const cells = [];
  for (let i = 0; i < 100; i++) {
    const sh = shipAt.get(i);
    const cls = ['sb-cell'];
    if (sh) cls.push('ship', sh.end, sh.sunk ? 'sunk' : '');
    if (sh?.sunk) cls.push('sunkx');
    if (ghostSet.has(i)) cls.push('ghost', ghost.bad ? 'bad' : '');
    if (picked && sh && picked.includes(i)) cls.push('picked');
    if (shots[i] === 'h') cls.push('hit');
    if (i === sel) cls.push('sel');
    if (i === last) cls.push('last');
    const clickable = onCell && !shots[i];
    const n = el(clickable ? 'button' : 'div', { class: cls.join(' '), 'data-i': String(i), 'aria-label': clickable ? `Target ${coord(i)}` : null,
      'data-nav': clickable && navPrefix ? `${navPrefix}:${i}` : null, onclick: onCell ? () => onCell(i) : null });
    if (shots[i]) n.append(el('span', { class: `sb-peg ${shots[i]}` }));
    cells.push(n);
  }
  return el('div', { class: 'sb-wrap' },
    el('div', { class: 'sb-cols' }, COLS.split('').map(c => el('span', {}, c))),
    el('div', { class: 'sb-rows' }, Array.from({ length: 10 }, (_, r) => el('span', {}, r + 1))),
    el('div', { class: 'sb-board' }, cells));
}

export function fleetStatus(status) {
  return el('div', { class: 'sb-fleet' }, status.map(s => el('span', { class: `sb-ship${s.sunk ? ' sunk' : ''}` },
    el('i', {}, Array.from({ length: s.len }, (_, k) => el('b', { class: !s.sunk && k < s.hits ? 'h' : '' }))), el('span', {}, s.name))));
}
