// Poker hand evaluation: best 5 of up to 7 cards.
'use strict';
const RV = { '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, J: 11, Q: 12, K: 13, A: 14 };
const NAME1 = { 14: 'Ace', 13: 'King', 12: 'Queen', 11: 'Jack', 10: 'Ten', 9: 'Nine', 8: 'Eight', 7: 'Seven', 6: 'Six', 5: 'Five', 4: 'Four', 3: 'Three', 2: 'Two' };
const PLURAL = { 14: 'Aces', 13: 'Kings', 12: 'Queens', 11: 'Jacks', 10: 'Tens', 9: 'Nines', 8: 'Eights', 7: 'Sevens', 6: 'Sixes', 5: 'Fives', 4: 'Fours', 3: 'Threes', 2: 'Twos' };

function eval5(cards) {
  const v = cards.map(c => RV[c.r]).sort((a, b) => b - a);
  const flush = cards.every(c => c.s === cards[0].s);
  let straightHigh = 0;
  const u = [...new Set(v)];
  if (u.length === 5) {
    if (u[0] - u[4] === 4) straightHigh = u[0];
    else if (u[0] === 14 && u[1] === 5) straightHigh = 5; // wheel
  }
  const counts = {};
  for (const x of v) counts[x] = (counts[x] || 0) + 1;
  const groups = Object.entries(counts).map(([r, n]) => [n, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const kick = groups.map(g => g[1]);
  if (straightHigh && flush) return [8, straightHigh];
  if (groups[0][0] === 4) return [7, ...kick];
  if (groups[0][0] === 3 && groups[1][0] === 2) return [6, ...kick];
  if (flush) return [5, ...v];
  if (straightHigh) return [4, straightHigh];
  if (groups[0][0] === 3) return [3, ...kick];
  if (groups[0][0] === 2 && groups[1][0] === 2) return [2, ...kick];
  if (groups[0][0] === 2) return [1, ...kick];
  return [0, ...v];
}
function cmp(a, b) { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; }
function best(cards) {
  let bestScore = null, bestFive = null;
  const n = cards.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    const five = cards.filter((_, i) => i !== a && i !== b);
    if (n === 6) { /* handled below */ }
    if (five.length !== 5) continue;
    const s = eval5(five);
    if (!bestScore || cmp(s, bestScore) > 0) { bestScore = s; bestFive = five; }
  }
  if (n === 5) { bestScore = eval5(cards); bestFive = cards; }
  if (n === 6) for (let a = 0; a < 6; a++) { const five = cards.filter((_, i) => i !== a); const s = eval5(five); if (!bestScore || cmp(s, bestScore) > 0) { bestScore = s; bestFive = five; } }
  return { score: bestScore, cards: bestFive, name: describe(bestScore) };
}
function describe(s) {
  switch (s[0]) {
    case 8: return s[1] === 14 ? 'Royal flush' : `Straight flush, ${NAME1[s[1]]} high`;
    case 7: return `Four ${PLURAL[s[1]]}`;
    case 6: return `Full house, ${PLURAL[s[1]]} over ${PLURAL[s[2]]}`;
    case 5: return `Flush, ${NAME1[s[1]]} high`;
    case 4: return `Straight, ${NAME1[s[1]]} high`;
    case 3: return `Three ${PLURAL[s[1]]}`;
    case 2: return `Two pair, ${PLURAL[s[1]]} and ${PLURAL[s[2]]}`;
    case 1: return `Pair of ${PLURAL[s[1]]}`;
    default: return `${NAME1[s[1]]} high`;
  }
}
module.exports = { eval5, best, cmp, describe, RV };
