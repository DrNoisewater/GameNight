// Sudoku Race — shared board geometry for the TV and phone renderers.
export const CSS = `
.sr-board { display: grid; grid-template-columns: repeat(9, 1fr); grid-template-rows: repeat(9, 1fr); border: 3px solid var(--cream); border-radius: 6px; background: var(--felt-dark); overflow: hidden; user-select: none; -webkit-user-select: none; }
.sr-c { position: relative; display: flex; align-items: center; justify-content: center; border-right: 1px solid rgba(255,255,255,.16); border-bottom: 1px solid rgba(255,255,255,.16); box-sizing: border-box; min-width: 0; min-height: 0; }
.sr-c.cr { border-right: 3px solid var(--cream); }
.sr-c.cb { border-bottom: 3px solid var(--cream); }
.sr-c:nth-child(9n) { border-right: 0; }
.sr-c:nth-child(n+73) { border-bottom: 0; }
`;

// Which squares share a row, column or box with `i`.
export function peers(i) {
  const r = Math.floor(i / 9), c = i % 9, out = [];
  for (let k = 0; k < 81; k++) {
    const rr = Math.floor(k / 9), cc = k % 9;
    if (k !== i && (rr === r || cc === c || (Math.floor(rr / 3) === Math.floor(r / 3) && Math.floor(cc / 3) === Math.floor(c / 3)))) out.push(k);
  }
  return out;
}
export const PEERS = Array.from({ length: 81 }, (_, i) => peers(i));
export const cellClass = (i) => `sr-c${i % 9 === 2 || i % 9 === 5 ? ' cr' : ''}${Math.floor(i / 9) === 2 || Math.floor(i / 9) === 5 ? ' cb' : ''}`;
