// Ten Steps rules: deck, the ten phases, group validation, hits and a laydown finder.
'use strict';
const { shuffle } = require('./util');

const COLORS = ['r', 't', 'v', 'a']; // ruby, teal, violet, amber
const COLOR_NAME = { r: 'Ruby', t: 'Teal', v: 'Violet', a: 'Amber' };
const PHASES = [
  [{ t: 'set', n: 3 }, { t: 'set', n: 3 }],
  [{ t: 'set', n: 3 }, { t: 'run', n: 4 }],
  [{ t: 'color', n: 4 }, { t: 'run', n: 4 }],
  [{ t: 'set', n: 4 }, { t: 'run', n: 4 }],
  [{ t: 'run', n: 7 }],
  [{ t: 'color', n: 7 }],
  [{ t: 'set', n: 4 }, { t: 'set', n: 4 }],
  [{ t: 'run', n: 8 }],
  [{ t: 'color', n: 5 }, { t: 'set', n: 3 }],
  [{ t: 'set', n: 5 }, { t: 'run', n: 4 }],
];
const NUMW = { 3: 'three', 4: 'four', 5: 'five', 7: 'seven', 8: 'eight' };
const specText = (g) => g.t === 'set' ? `a set of ${g.n}` : g.t === 'run' ? `a run of ${g.n}` : `${g.n} of one colour`;
const phaseText = (i) => PHASES[i].map(specText).join(' + ').replace(/^a/, 'A');
const PHASE_TEXT = PHASES.map((_, i) => phaseText(i));
void NUMW;

function newDeck() {
  const d = []; let id = 1;
  for (let k = 0; k < 2; k++) for (const c of COLORS) for (let v = 1; v <= 12; v++) d.push({ id: id++, c, v });
  for (let k = 0; k < 8; k++) d.push({ id: id++, c: 'w', v: 0 });
  for (let k = 0; k < 4; k++) d.push({ id: id++, c: 's', v: 0 });
  return shuffle(d);
}
const isWild = (c) => c.c === 'w';
const isSkip = (c) => c.c === 's';
const pts = (c) => isWild(c) ? 25 : isSkip(c) ? 15 : c.v >= 10 ? 10 : 5;
const sortHand = (h) => [...h].sort((a, b) => (isSkip(a) - isSkip(b)) || (isWild(a) - isWild(b)) || a.v - b.v || a.c.localeCompare(b.c));

// Build a group from exactly spec.n cards. Returns { t, cards (ordered), num | col | lo } or null.
function buildGroup(cards, spec) {
  if (cards.length !== spec.n || cards.some(isSkip)) return null;
  const nat = cards.filter(c => !isWild(c)), wild = cards.filter(isWild);
  if (!nat.length) return null;
  if (spec.t === 'set') return nat.every(c => c.v === nat[0].v) ? { t: 'set', num: nat[0].v, cards: [...nat, ...wild] } : null;
  if (spec.t === 'color') return nat.every(c => c.c === nat[0].c) ? { t: 'color', col: nat[0].c, cards: [...nat, ...wild] } : null;
  const vs = nat.map(c => c.v);
  if (new Set(vs).size !== vs.length) return null;
  const mn = Math.min(...vs), mx = Math.max(...vs), n = spec.n;
  const low = Math.max(1, mx - n + 1), high = Math.min(mn, 13 - n);
  if (low > high) return null;
  const lo = high; // spare wildcards extend upward first
  const out = []; const ws = [...wild];
  for (let i = 0; i < n; i++) { const c = nat.find(x => x.v === lo + i); out.push(c || ws.pop()); }
  return { t: 'run', lo, cards: out };
}
const runHi = (g) => g.lo + g.cards.length - 1;
// where can this card be added? ['x'] for sets/colours, ['lo'|'hi'] for runs, [] if it can't.
function hitEnds(card, g) {
  if (isSkip(card)) return [];
  if (g.t === 'set') return isWild(card) || card.v === g.num ? ['x'] : [];
  if (g.t === 'color') return isWild(card) || card.c === g.col ? ['x'] : [];
  const ends = [];
  if (isWild(card)) { if (g.lo > 1) ends.push('lo'); if (runHi(g) < 12) ends.push('hi'); return ends; }
  if (card.v === g.lo - 1) ends.push('lo');
  if (card.v === runHi(g) + 1) ends.push('hi');
  return ends;
}
function addCard(g, card, end) {
  const ng = { ...g, cards: [...g.cards] };
  if (g.t === 'run' && end === 'lo') { ng.cards.unshift(card); ng.lo = g.lo - 1; } else ng.cards.push(card);
  return ng;
}

// Find cards in `hand` that complete `phase` (array of specs). Returns arrays of ids in spec order, or null.
function findLaydown(hand, phase) {
  const cards = hand.filter(c => !isSkip(c));
  const N = cards.length;
  const per = phase.map(spec => {
    const found = [];
    (function pick(start, chosen) {
      if (chosen.length === spec.n) { const g = buildGroup(chosen.map(i => cards[i]), spec); if (g) found.push({ idx: chosen.slice(), mask: chosen.reduce((a, i) => a | (1 << i), 0) }); return; }
      for (let i = start; i < N; i++) { chosen.push(i); pick(i + 1, chosen); chosen.pop(); }
    })(0, []);
    return found;
  });
  const cost = (sel) => sel.reduce((a, f) => a + f.idx.reduce((b, i) => b + (isWild(cards[i]) ? 100 : 0) - pts(cards[i]), 0), 0);
  let best = null, bestCost = Infinity;
  (function go(k, used, sel) {
    if (k === per.length) { const c = cost(sel); if (c < bestCost) { bestCost = c; best = sel.slice(); } return; }
    for (const f of per[k]) { if (f.mask & used) continue; sel.push(f); go(k + 1, used | f.mask, sel); sel.pop(); }
  })(0, 0, []);
  return best ? best.map(f => f.idx.map(i => cards[i].id)) : null;
}
module.exports = { COLORS, COLOR_NAME, PHASES, PHASE_TEXT, specText, newDeck, isWild, isSkip, pts, sortHand, buildGroup, hitEnds, addCard, runHi, findLaydown };
