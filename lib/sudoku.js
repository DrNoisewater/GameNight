// Sudoku generator and solver. Grids are arrays of 81 digits (0 = empty), row-major.
'use strict';
const { rand } = require('./util');

const BOX = Array.from({ length: 81 }, (_, i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3));
const bit = (d) => 1 << d;
const ALL = 0x3fe; // bits 1..9

// Bitmask solver: counts solutions up to `limit`. `order` (optional) shuffles digit choice for random fills.
function solve(grid, limit = 2, randomise = false) {
  const g = grid.slice();
  const rows = new Array(9).fill(0), cols = new Array(9).fill(0), boxes = new Array(9).fill(0);
  for (let i = 0; i < 81; i++) if (g[i]) { const b = bit(g[i]); const r = (i / 9) | 0, c = i % 9; if ((rows[r] | cols[c] | boxes[BOX[i]]) & b) return { count: 0, solution: null }; rows[r] |= b; cols[c] |= b; boxes[BOX[i]] |= b; }
  let count = 0, solution = null;
  function go() {
    let best = -1, bestMask = 0, bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const m = ALL & ~(rows[(i / 9) | 0] | cols[i % 9] | boxes[BOX[i]]);
      let n = 0; for (let x = m; x; x &= x - 1) n++;
      if (n < bestN) { best = i; bestMask = m; bestN = n; if (n <= 1) break; }
    }
    if (best < 0) { count++; if (!solution) solution = g.slice(); return count >= limit; }
    if (bestN === 0) return false;
    const ds = [];
    for (let d = 1; d <= 9; d++) if (bestMask & bit(d)) ds.push(d);
    if (randomise) for (let k = ds.length - 1; k > 0; k--) { const j = rand(k + 1); [ds[k], ds[j]] = [ds[j], ds[k]]; }
    const r = (best / 9) | 0, c = best % 9, b = BOX[best];
    for (const d of ds) {
      const m = bit(d);
      g[best] = d; rows[r] |= m; cols[c] |= m; boxes[b] |= m;
      const stop = go();
      g[best] = 0; rows[r] &= ~m; cols[c] &= ~m; boxes[b] &= ~m;
      if (stop) return true;
    }
    return false;
  }
  go();
  return { count, solution };
}

function fullGrid() { return solve(new Array(81).fill(0), 1, true).solution; }

const CLUES = { easy: 40, medium: 32, hard: 26 };

// Make a puzzle with exactly one solution. Returns { puzzle, solution }. Stops digging when the clue target or a time budget is hit.
function generate(difficulty = 'medium', budgetMs = 150) {
  const target = CLUES[difficulty] || CLUES.medium;
  const solution = fullGrid();
  const puzzle = solution.slice();
  const t0 = Date.now();
  const cells = Array.from({ length: 81 }, (_, i) => i);
  for (let k = 80; k > 0; k--) { const j = rand(k + 1); [cells[k], cells[j]] = [cells[j], cells[k]]; }
  let clues = 81;
  for (const i of cells) {
    if (clues <= target || Date.now() - t0 > budgetMs) break;
    const keep = puzzle[i];
    puzzle[i] = 0;
    if (solve(puzzle, 2).count !== 1) puzzle[i] = keep; else clues--;
  }
  return { puzzle, solution };
}

module.exports = { solve, generate, fullGrid, BOX, CLUES };
