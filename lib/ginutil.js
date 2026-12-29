// Gin Rummy helpers: deadwood values, melds, best arrangement, layoffs.
'use strict';
const { RANKS } = require('./cards');

const rIdx = (c) => RANKS.indexOf(c.r) === 12 ? 0 : RANKS.indexOf(c.r) + 1; // A low = 1, 2..10, J=11 Q=12 K=13
const pts = (c) => c.r === 'A' ? 1 : ['J', 'Q', 'K', '10'].includes(c.r) ? 10 : Number(c.r);
const sortCards = (cs) => [...cs].sort((a, b) => a.s.localeCompare(b.s) || rIdx(a) - rIdx(b));
const deadSum = (cs) => cs.reduce((a, c) => a + pts(c), 0);

// every candidate meld (as arrays of hand indexes)
function candidates(hand) {
  const out = [];
  const byRank = {};
  hand.forEach((c, i) => { (byRank[c.r] = byRank[c.r] || []).push(i); });
  for (const idxs of Object.values(byRank)) {
    if (idxs.length >= 3) {
      for (let skip = -1; skip < idxs.length; skip++) {
        if (skip >= 0 && idxs.length < 4) continue;
        const m = idxs.filter((_, k) => k !== skip);
        if (m.length >= 3) out.push({ type: 'set', idx: m });
        if (idxs.length === 3) break;
      }
    }
  }
  const bySuit = {};
  hand.forEach((c, i) => { (bySuit[c.s] = bySuit[c.s] || []).push(i); });
  for (const idxs of Object.values(bySuit)) {
    const s = idxs.slice().sort((a, b) => rIdx(hand[a]) - rIdx(hand[b]));
    for (let a = 0; a < s.length; a++) {
      for (let b = a + 2; b < s.length; b++) {
        let ok = true;
        for (let k = a + 1; k <= b; k++) if (rIdx(hand[s[k]]) !== rIdx(hand[s[k - 1]]) + 1) { ok = false; break; }
        if (!ok) break;
        out.push({ type: 'run', idx: s.slice(a, b + 1) });
      }
    }
  }
  return out;
}

// Best set of disjoint melds (least deadwood). Returns { melds:[{type,cards}], dead:[cards], dw }
function arrange(hand) {
  const cands = candidates(hand).map(m => ({ ...m, mask: m.idx.reduce((a, i) => a | (1 << i), 0) }));
  const val = hand.map(pts);
  let best = { dw: Infinity, pick: [] };
  const total = val.reduce((a, b) => a + b, 0);
  (function go(start, used, melded, pick) {
    const dw = total - melded;
    if (dw < best.dw) best = { dw, pick: pick.slice() };
    for (let k = start; k < cands.length; k++) {
      const m = cands[k];
      if (m.mask & used) continue;
      pick.push(m);
      go(k + 1, used | m.mask, melded + m.idx.reduce((a, i) => a + val[i], 0), pick);
      pick.pop();
    }
  })(0, 0, 0, []);
  const usedMask = best.pick.reduce((a, m) => a | m.mask, 0);
  return {
    melds: best.pick.map(m => ({ type: m.type, cards: sortCards(m.idx.map(i => hand[i])) })),
    dead: sortCards(hand.filter((_, i) => !(usedMask & (1 << i)))),
    dw: best.dw,
  };
}
const deadwood = (hand) => arrange(hand).dw;

function fits(card, meld) {
  if (meld.type === 'set') return meld.cards.length < 4 && meld.cards[0].r === card.r;
  if (meld.cards[0].s !== card.s) return false;
  const lo = Math.min(...meld.cards.map(rIdx)), hi = Math.max(...meld.cards.map(rIdx));
  return rIdx(card) === lo - 1 || rIdx(card) === hi + 1;
}
// Best minimum-deadwood discard from an 11-card hand. Returns {card, dw}
function bestDiscard(hand, banId = null) {
  let best = null;
  for (const c of hand) {
    if (c.id === banId) continue;
    const dw = deadwood(hand.filter(x => x.id !== c.id));
    if (!best || dw < best.dw || (dw === best.dw && pts(c) > pts(best.card))) best = { card: c, dw };
  }
  return best;
}
module.exports = { rIdx, pts, sortCards, deadSum, arrange, deadwood, fits, bestDiscard };
