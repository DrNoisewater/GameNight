// Solitaire Race — Klondike on every phone, one shared shuffle. First to clear the deck wins.
'use strict';
const { rand, clone } = require('../lib/util');

const rank = (id) => (id % 13) + 1;       // 1 = Ace ... 13 = King
const suit = (id) => Math.floor(id / 13);  // 0 s, 1 h, 2 d, 3 c
const isRed = (id) => suit(id) === 1 || suit(id) === 2;
const HIST_MAX = 40;
const GET_READY = 3000;

// Small seeded generator so one seed always gives one shuffle (every phone gets the same deal).
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function deckFor(seed) {
  const d = Array.from({ length: 52 }, (_, i) => i);
  const r = mulberry32(seed);
  for (let i = 51; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
// One player's starting layout. Tableau cards are {c, up}; the top of a pile is its last entry.
function deal(seed) {
  const d = deckFor(seed);
  const tab = []; let k = 0;
  for (let col = 0; col < 7; col++) {
    tab.push(d.slice(k, k + col + 1).map((c, i) => ({ c, up: i === col })));
    k += col + 1;
  }
  return { tab, stock: d.slice(k), waste: [], found: [0, 0, 0, 0], moves: 0, hist: [], done: null, at: null };
}

const home = (ps) => ps.found.reduce((a, b) => a + b, 0);
const topOf = (col) => (col.length ? col[col.length - 1] : null);
const allUp = (ps) => ps.tab.every(col => col.every(x => x.up));

function fits(ps, card, col) {
  const t = topOf(ps.tab[col]);
  if (!t) return rank(card) === 13;
  return t.up && rank(t.c) === rank(card) + 1 && isRed(t.c) !== isRed(card);
}
const canHome = (ps, card) => ps.found[suit(card)] === rank(card) - 1;

function snapshot(ps) { const { hist, ...rest } = ps; return clone(rest); }
function remember(ps) { ps.hist.push(snapshot(ps)); if (ps.hist.length > HIST_MAX) ps.hist.shift(); }

// The cards a "from" points at (validated), without removing them.
function pick(ps, from) {
  if (!from || typeof from !== 'object') throw new Error('Pick a card first.');
  if (from.pile === 'waste') {
    if (!ps.waste.length) throw new Error('The waste pile is empty.');
    return [ps.waste[ps.waste.length - 1]];
  }
  if (from.pile === 'found') {
    const s = Number(from.suit);
    if (!(s >= 0 && s < 4) || !ps.found[s]) throw new Error('That pile is empty.');
    return [s * 13 + ps.found[s] - 1];
  }
  if (from.pile === 'tab') {
    const col = Number(from.col), idx = Number(from.idx);
    if (!(col >= 0 && col < 7) || !Number.isInteger(idx) || idx < 0 || idx >= ps.tab[col].length) throw new Error('No such card.');
    const run = ps.tab[col].slice(idx);
    if (!run.every(x => x.up)) throw new Error('That card is face down.');
    return run.map(x => x.c);
  }
  throw new Error('Unknown pile.');
}
function removeFrom(ps, from, n) {
  if (from.pile === 'waste') ps.waste.pop();
  else if (from.pile === 'found') ps.found[Number(from.suit)]--;
  else { const col = ps.tab[Number(from.col)]; col.splice(col.length - n, n); const t = topOf(col); if (t) t.up = true; }
}
// Validate and perform one move on `ps` (mutates). Returns true if a card reached a foundation.
function applyMove(ps, from, to) {
  const cards = pick(ps, from);
  if (!to || typeof to !== 'object') throw new Error('Pick where to put it.');
  if (to.pile === 'found') {
    if (cards.length !== 1) throw new Error('Only one card goes home at a time.');
    if (from.pile === 'found') throw new Error('It is already home.');
    if (!canHome(ps, cards[0])) throw new Error('That card is not next for its suit.');
    removeFrom(ps, from, 1); ps.found[suit(cards[0])]++; ps.moves++;
    return true;
  }
  if (to.pile === 'tab') {
    const col = Number(to.col);
    if (!(col >= 0 && col < 7)) throw new Error('No such column.');
    if (from.pile === 'tab' && Number(from.col) === col) throw new Error('It is already there.');
    if (!fits(ps, cards[0], col)) throw new Error(topOf(ps.tab[col]) ? 'Cards go on the next rank up, in the opposite colour.' : 'Only a King fits on an empty column.');
    removeFrom(ps, from, cards.length);
    for (const c of cards) ps.tab[col].push({ c, up: true });
    ps.moves++;
    return false;
  }
  throw new Error('Unknown destination.');
}
// Where a tapped card should go: home if possible, else the best column.
function autoTarget(ps, from) {
  const cards = pick(ps, from);
  const lead = cards[0];
  if (cards.length === 1 && from.pile !== 'found' && canHome(ps, lead)) return { pile: 'found' };
  let empty = null;
  for (let col = 0; col < 7; col++) {
    if (from.pile === 'tab' && Number(from.col) === col) continue;
    if (!fits(ps, lead, col)) continue;
    if (!ps.tab[col].length) {
      if (from.pile === 'tab' && Number(from.idx) === 0) continue; // a King already at the bottom gains nothing
      if (empty === null) empty = col;
      continue;
    }
    return { pile: 'tab', col };
  }
  return empty === null ? null : { pile: 'tab', col: empty };
}
function drawCards(ps, n) {
  if (ps.stock.length) {
    for (let i = 0; i < n && ps.stock.length; i++) ps.waste.push(ps.stock.pop());
  } else if (ps.waste.length) {
    ps.stock = ps.waste.reverse(); ps.waste = [];
  } else throw new Error('Nothing to draw.');
  ps.moves++;
}
// Every legal move (used by tests and hints).
function legalMoves(ps) {
  const out = [];
  const sources = [];
  if (ps.waste.length) sources.push({ pile: 'waste' });
  for (let s = 0; s < 4; s++) if (ps.found[s]) sources.push({ pile: 'found', suit: s });
  ps.tab.forEach((col, ci) => col.forEach((x, idx) => { if (x.up) sources.push({ pile: 'tab', col: ci, idx }); }));
  for (const from of sources) {
    const cards = pick(ps, from);
    if (cards.length === 1 && from.pile !== 'found' && canHome(ps, cards[0])) out.push({ from, to: { pile: 'found' } });
    for (let col = 0; col < 7; col++) {
      if (from.pile === 'tab' && Number(from.col) === col) continue;
      if (!fits(ps, cards[0], col)) continue;
      if (!ps.tab[col].length && from.pile === 'tab' && from.idx === 0) continue;
      out.push({ from, to: { pile: 'tab', col } });
    }
  }
  return out;
}

function autoFinish(ps, drawN) {
  let stuck = 0, guard = 0, progressed = false;
  while (guard++ < 600 && home(ps) < 52) {
    let moved = false;
    const tops = [{ pile: 'waste' }, ...ps.tab.map((col, ci) => ({ pile: 'tab', col: ci, idx: col.length - 1 }))];
    for (const from of tops) {
      if (from.pile === 'waste' ? !ps.waste.length : from.idx < 0) continue;
      const c = pick(ps, from)[0];
      if (canHome(ps, c)) { applyMove(ps, from, { pile: 'found' }); moved = true; progressed = true; stuck = 0; break; }
    }
    if (moved) continue;
    if (!ps.stock.length && !ps.waste.length) break;
    if (++stuck > 60) break;
    drawCards(ps, drawN);
  }
  if (!progressed) throw new Error("Can't finish automatically yet.");
}

function elapsed(st, now) { return Math.max(0, now - st.startsAt); }
function key(st, id) { // lower sorts first
  const ps = st.p[id];
  return [ps.done === 'won' ? 0 : 1, ps.done === 'won' ? ps.at : 0, -home(ps), ps.moves];
}
const cmp = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
function ranking(st) { return [...st.order].sort((a, b) => cmp(key(st, a), key(st, b))); }

function checkEnd(st, now) {
  if (st.finished) return;
  if (st.order.every(id => st.p[id].done)) endGame(st, now);
}
function endGame(st, now) {
  for (const id of st.order) {
    const ps = st.p[id];
    if (!ps.done) { ps.done = 'timeout'; ps.at = elapsed(st, now); }
  }
  st.finished = true; st.wakeAt = null;
}
function markWin(st, ps, now) {
  if (home(ps) === 52 && !ps.done) { ps.done = 'won'; ps.at = elapsed(st, now); ps.hist = []; }
}
const mmss = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

module.exports = {
  id: 'solitaire',
  name: 'Solitaire Race',
  category: 'cards',
  blurb: 'Klondike on every phone with the very same shuffle. First to clear the deck wins.',
  help: [
    'Everyone plays Klondike on their own phone, all from the same shuffle, so it is a fair race.',
    'Build the four suits up from Ace to King in the foundations at the top right.',
    'On the table, stack cards downward in alternating colours. Only a King can fill an empty column.',
    'Tap a card to send it to the best spot, or drag a card (or a whole run) where you want it. Tap the deck to draw.',
    'First to clear all 52 wins. If nobody can, the most cards home wins. You can undo, or give up when stuck.',
  ],
  minPlayers: 1,
  maxPlayers: 6,
  setup: {
    seatKinds: ['phone'],
    options: [
      { id: 'draw', label: 'Draw', default: 1, choices: [{ value: 1, label: 'Draw 1 (easier)' }, { value: 3, label: 'Draw 3 (classic)' }] },
      { id: 'time', label: 'Time limit', default: 1800, choices: [{ value: 600, label: '10 min' }, { value: 1200, label: '20 min' }, { value: 1800, label: '30 min' }, { value: 0, label: 'No limit' }] },
    ],
    note: 'Every player gets the same shuffle. Works solo too.',
  },
  deal, legalMoves, applyMove, autoTarget, home, deckFor,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Solitaire needs at least one player.');
    const seed = Number.isInteger(opts.seed) ? opts.seed : rand(2147483646) + 1;
    const draw = Number(opts.draw) === 3 ? 3 : 1;
    const limit = Number(opts.time) > 0 ? Number(opts.time) : 0;
    const now = Date.now();
    const st = { order: [...seats], seed, draw, startsAt: now + GET_READY, endsAt: limit ? now + GET_READY + limit * 1000 : null, p: {}, finished: false, wakeAt: null };
    for (const id of seats) st.p[id] = deal(seed);
    st.wakeAt = st.endsAt;
    return st;
  },

  tick(prev, now) {
    if (prev.finished) return { ...prev, wakeAt: null };
    if (prev.endsAt && now >= prev.endsAt - 50) { const st = clone(prev); endGame(st, now); return st; }
    return prev;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this round.");
    if (prev.finished) throw new Error('This round is over.');
    const now = Date.now();
    if (now < prev.startsAt) throw new Error('Get ready…');
    if (prev.endsAt && now > prev.endsAt) throw new Error('Time is up!');
    if (prev.p[pid].done) throw new Error("You're finished — wait for the others.");
    const st = clone(prev);
    const ps = st.p[pid];
    switch (a && a.type) {
      case 'draw': remember(ps); drawCards(ps, st.draw); break;
      case 'move': remember(ps); applyMove(ps, a.from, a.to); markWin(st, ps, now); break;
      case 'auto': {
        const to = autoTarget(ps, a.from);
        if (!to) throw new Error('Nowhere to put that.');
        remember(ps); applyMove(ps, a.from, to); markWin(st, ps, now); break;
      }
      case 'undo':
        if (!ps.hist.length) throw new Error('Nothing to undo.');
        { const moves = ps.moves; const back = ps.hist.pop(); const hist = ps.hist; Object.assign(ps, back); ps.hist = hist; ps.moves = moves + 1; }
        break;
      case 'autofinish':
        if (!allUp(ps)) throw new Error('Turn every column face up first.');
        remember(ps); autoFinish(ps, st.draw); markWin(st, ps, now); break;
      case 'giveup': ps.done = 'gaveup'; ps.at = elapsed(st, now); ps.hist = []; break;
      default: throw new Error('Unknown action.');
    }
    checkEnd(st, now);
    return st;
  },

  publicView(st) {
    const rk = ranking(st);
    const lead = rk[0];
    const lp = st.p[lead];
    const players = st.order.map(id => {
      const ps = st.p[id];
      return { id, home: home(ps), found: ps.found, moves: ps.moves, done: ps.done, at: ps.at };
    });
    const v = {
      game: 'solitaire', order: st.order, current: null, startsAt: st.startsAt, endsAt: st.endsAt, draw: st.draw,
      players, finished: st.finished, leader: lead,
      layout: {
        id: lead,
        tab: lp.tab.map(col => ({ down: col.filter(x => !x.up).length, up: col.filter(x => x.up).map(x => x.c) })),
        found: lp.found, stock: lp.stock.length, waste: lp.waste.slice(-1),
      },
    };
    // Finish order (winners by time, then everyone else by cards home).
    v.order_rank = rk;
    if (st.finished) {
      const anyWon = rk.some(id => st.p[id].done === 'won');
      v.results = rk.map((id, i) => {
        const ps = st.p[id];
        const label = ps.done === 'won' ? `${mmss(ps.at)} · ${ps.moves} moves` : `${home(ps)}/52${ps.done === 'gaveup' ? ' · gave up' : ''}`;
        return { id, score: home(ps), label, win: i === 0 && (anyWon || st.order.length > 1) && (ps.done === 'won' || home(ps) > 0) };
      });
      if (!anyWon) v.resultTitle = 'Nobody cleared the deck';
      v.resultNote = anyWon ? 'Fastest clear wins.' : 'Most cards home wins.';
    }
    return v;
  },

  privateView(st, pid) {
    const v = module.exports.publicView(st);
    const ps = st.p[pid];
    if (ps) {
      v.you = pid;
      v.me = {
        tab: ps.tab.map(col => ({ down: col.filter(x => !x.up).length, up: col.filter(x => x.up).map(x => x.c) })),
        stock: ps.stock.length, waste: ps.waste.slice(-3), wasteN: ps.waste.length,
        found: ps.found, moves: ps.moves, home: home(ps), canUndo: ps.hist.length > 0,
        canAuto: allUp(ps) && !ps.done, done: ps.done, at: ps.at,
      };
    }
    return v;
  },
};
