// Sudoku Race — shared board geometry for the TV and phone renderers.
export const CSS = `
.sr-board { display: grid; grid-template-columns: repeat(9, 1fr); grid-template-rows: repeat(9, 1fr); border: 3px solid var(--cream); border-radius: 6px; background: var(--deep); overflow: hidden; user-select: none; -webkit-user-select: none; }
.sr-c { position: relative; display: flex; align-items: center; justify-content: center; border-right: 1px solid rgba(255,255,255,.16); border-bottom: 1px solid rgba(255,255,255,.16); box-sizing: border-box; min-width: 0; min-height: 0; }
.sr-c.cr { border-right: 3px solid var(--cream); }
.sr-c.cb { border-bottom: 3px solid var(--cream); }
.sr-c:nth-child(9n) { border-right: 0; }
.sr-c:nth-child(n+73) { border-bottom: 0; }
/* personality: newspaper puzzle page, crisp ink grid on paper */
.sr-board { border: 4px solid #1a1a1a; border-radius: 2px; background: #f7f3e6; background-image: linear-gradient(rgba(60,90,140,.06) 1px, transparent 1px); background-size: 100% 11.11%; }
.sr-c { border-right: 1px solid #8a8a80; border-bottom: 1px solid #8a8a80; }
.sr-c.cr { border-right: 3px solid #1a1a1a; }
.sr-c.cb { border-bottom: 3px solid #1a1a1a; }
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
