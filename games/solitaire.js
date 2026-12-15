// Solitaire Race — Klondike or Spider on every phone, one shared shuffle. First to clear the deck wins.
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

// ---- Spider: 104 cards, 10 columns, runs of one suit built K..A come off the table (8 to win) ----
const SP_COLS = 10, SP_RUNS = 8;
const spSuits = (n) => (Number(n) === 4 ? 4 : Number(n) === 2 ? 2 : 1);
function spiderDeckFor(seed, suits) {
  const d = [];
  for (let k = 0; k < SP_RUNS; k++) for (let r = 0; r < 13; r++) d.push((k % suits) * 13 + r); // suit 0 s, 1 h, 2 d, 3 c
  const rnd = mulberry32(seed);
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
// One player's starting layout: columns 0-3 get 6 cards, 4-9 get 5, only the top face up; 50 cards stay in the stock.
function dealSpider(seed, suits = 1) {
  const d = spiderDeckFor(seed, spSuits(suits));
  const tab = []; let k = 0;
  for (let col = 0; col < SP_COLS; col++) {
    const n = col < 4 ? 6 : 5;
    tab.push(d.slice(k, k + n).map((c, i) => ({ c, up: i === n - 1 })));
    k += n;
  }
  return { tab, stock: d.slice(k), runs: 0, moves: 0, hist: [], done: null, at: null };
}
// Cards that sit on the next rank up of their own suit (progress that is not yet a finished run).
function ordered(ps) {
  let n = 0;
  for (const col of ps.tab) for (let i = 1; i < col.length; i++) {
    if (col[i].up && col[i - 1].up && suit(col[i].c) === suit(col[i - 1].c) && rank(col[i - 1].c) === rank(col[i].c) + 1) n++;
  }
  return n;
}
const spFits = (ps, card, col) => { const t = topOf(ps.tab[col]); return !t || rank(t.c) === rank(card) + 1; };
// The run a "from" points at: face up, one suit, strictly descending.
function spPick(ps, from) {
  if (!from || typeof from !== 'object') throw new Error('Pick a card first.');
  const col = Number(from.col), idx = Number(from.idx);
  if (!(col >= 0 && col < SP_COLS) || !Number.isInteger(idx) || idx < 0 || idx >= ps.tab[col].length) throw new Error('No such card.');
  const run = ps.tab[col].slice(idx);
  if (!run.every(x => x.up)) throw new Error('That card is face down.');
  for (let i = 1; i < run.length; i++) {
    if (suit(run[i].c) !== suit(run[i - 1].c) || rank(run[i - 1].c) !== rank(run[i].c) + 1) throw new Error('Only a run of one suit, in order, moves together.');
  }
  return run.map(x => x.c);
}
// Take a finished K..A run off the end of a column. Returns how many came off.
function spClear(ps, col) {
  let n = 0;
  for (;;) {
    const c = ps.tab[col];
    if (c.length < 13) return n;
    const run = c.slice(-13);
    if (!run.every((x, i) => x.up && rank(x.c) === 13 - i && suit(x.c) === suit(run[0].c))) return n;
    c.splice(-13, 13); ps.runs++; n++;
    const t = topOf(c); if (t) t.up = true;
  }
}
function spMove(ps, from, to) {
  const cards = spPick(ps, from);
  if (!to || typeof to !== 'object') throw new Error('Pick where to put it.');
  const col = Number(to.col);
  if (!(col >= 0 && col < SP_COLS)) throw new Error('No such column.');
  if (Number(from.col) === col) throw new Error('It is already there.');
  if (!spFits(ps, cards[0], col)) throw new Error('Cards go on the next rank up, any suit.');
  const src = ps.tab[Number(from.col)];
  src.splice(src.length - cards.length, cards.length);
  const t = topOf(src); if (t) t.up = true;
  for (const c of cards) ps.tab[col].push({ c, up: true });
  ps.moves++;
  return spClear(ps, col);
}
// Why a deal is not allowed right now (null when it is).
function spDealWhy(ps) {
  if (!ps.stock.length) return 'No deals left.';
  if (ps.tab.some(col => !col.length)) return 'Fill every empty column first.';
  return null;
}
function spDeal(ps) {
  const why = spDealWhy(ps);
  if (why) throw new Error(why);
  for (let i = 0; i < SP_COLS; i++) ps.tab[i].push({ c: ps.stock.pop(), up: true });
  ps.moves++;
  for (let i = 0; i < SP_COLS; i++) spClear(ps, i);
}
// Where a tapped run should go: onto the same suit if it can, else any next-rank card, else an empty column.
function spAuto(ps, from) {
  const cards = spPick(ps, from);
  const lead = cards[0], col0 = Number(from.col), idx = Number(from.idx);
  const prev = idx > 0 ? ps.tab[col0][idx - 1] : null;
  if (prev && prev.up && suit(prev.c) === suit(lead) && rank(prev.c) === rank(lead) + 1) return null; // already in order
  let any = null, empty = null;
  for (let col = 0; col < SP_COLS; col++) {
    if (col === col0 || !spFits(ps, lead, col)) continue;
    const t = topOf(ps.tab[col]);
    if (!t) { if (idx > 0 && empty === null) empty = col; continue; }
    if (suit(t.c) === suit(lead)) return { col };
    if (any === null) any = col;
  }
  const to = any !== null ? any : empty;
  return to === null ? null : { col: to };
}
function spLegalMoves(ps) {
  const out = [];
  ps.tab.forEach((col, ci) => col.forEach((x, idx) => {
    if (!x.up) return;
    try { spPick(ps, { col: ci, idx }); } catch (e) { return; }
    for (let to = 0; to < SP_COLS; to++) {
      if (to === ci || !spFits(ps, x.c, to)) continue;
      if (!ps.tab[to].length && idx === 0) continue;
      out.push({ from: { col: ci, idx }, to: { col: to } });
    }
  }));
  return out;
}
function undoLast(ps) {
  if (!ps.hist.length) throw new Error('Nothing to undo.');
  const moves = ps.moves; const back = ps.hist.pop(); const hist = ps.hist; Object.assign(ps, back); ps.hist = hist; ps.moves = moves + 1;
}

function elapsed(st, now) { return Math.max(0, now - st.startsAt); }
function key(st, id) { // lower sorts first
  const ps = st.p[id];
  if (st.mode === 'spider') return [ps.done === 'won' ? 0 : 1, ps.done === 'won' ? ps.at : 0, -ps.runs, -ordered(ps), ps.moves];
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
  if ((st.mode === 'spider' ? ps.runs === SP_RUNS : home(ps) === 52) && !ps.done) { ps.done = 'won'; ps.at = elapsed(st, now); ps.hist = []; }
}
const mmss = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

const viewTab = (ps) => ps.tab.map(col => ({ down: col.filter(x => !x.up).length, up: col.filter(x => x.up).map(x => x.c) }));
function spiderPublic(st) {
  const rk = ranking(st);
  const lead = rk[0], lp = st.p[lead];
  const v = {
    game: 'solitaire', mode: 'spider', suits: st.suits, order: st.order, current: null, startsAt: st.startsAt, endsAt: st.endsAt,
    players: st.order.map(id => { const ps = st.p[id]; return { id, runs: ps.runs, ordered: ordered(ps), moves: ps.moves, done: ps.done, at: ps.at }; }),
    finished: st.finished, leader: lead, order_rank: rk,
    layout: { id: lead, tab: viewTab(lp), deals: lp.stock.length / SP_COLS, runs: lp.runs },
  };
  if (st.finished) {
    const anyWon = rk.some(id => st.p[id].done === 'won');
    v.results = rk.map((id, i) => {
      const ps = st.p[id];
      const label = ps.done === 'won' ? `${mmss(ps.at)} · ${ps.moves} moves` : `${ps.runs}/${SP_RUNS} runs${ps.done === 'gaveup' ? ' · gave up' : ''}`;
      return { id, score: ps.runs, label, win: i === 0 && (anyWon || st.order.length > 1) && (ps.done === 'won' || ps.runs + ordered(ps) > 0) };
    });
    if (!anyWon) v.resultTitle = 'Nobody cleared the table';
    v.resultNote = anyWon ? 'Fastest clear wins.' : 'Most runs wins.';
  }
  return v;
}

module.exports = {
  id: 'solitaire',
  name: 'Solitaire Race',
  category: 'cards',
  blurb: 'Klondike or Spider on every phone, all from the very same shuffle. First to clear the table wins.',
  help: [
    'Everyone plays on their own phone, all from the same shuffle, so it is a fair race. Pick Klondike or Spider in the setup.',
    'Klondike: build the four suits up from Ace to King in the foundations. On the table, stack cards downward in alternating colours; only a King fills an empty column.',
    'Klondike: tap a card to send it to the best spot, or drag a card (or a run) where you want it. Tap the deck to draw. Clear all 52 to win.',
    'Spider: build runs down from King to Ace in one suit. A finished run leaves the table; clear 8 runs to win. Any card goes on the next rank up, any suit, but only a one-suit run moves together.',
    'Spider: tap a card to pick up its run, then tap a column. Tap the picked card again to send it to the best column. Deal 10 adds a card to every column, and needs no empty column.',
    'If nobody finishes before the time limit, the most progress wins. You can undo, or give up when stuck.',
  ],
  minPlayers: 1,
  maxPlayers: 6,
  setup: {
    seatKinds: ['phone'],
    options: [
      { id: 'game', label: 'Game', default: 'klondike', choices: [{ value: 'klondike', label: 'Klondike' }, { value: 'spider', label: 'Spider' }] },
      { id: 'suits', label: 'Spider suits (Spider only)', default: 1, choices: [{ value: 1, label: '1 suit (easy)' }, { value: 2, label: '2 suits' }, { value: 4, label: '4 suits' }] },
      { id: 'draw', label: 'Draw (Klondike only)', default: 1, choices: [{ value: 1, label: 'Draw 1 (easier)' }, { value: 3, label: 'Draw 3 (classic)' }] },
      { id: 'time', label: 'Time limit', default: 1800, choices: [{ value: 600, label: '10 min' }, { value: 1200, label: '20 min' }, { value: 1800, label: '30 min' }, { value: 0, label: 'No limit' }] },
    ],
    note: 'Klondike or Spider. Every player gets the same shuffle. Works solo too.',
  },
  deal, legalMoves, applyMove, autoTarget, home, deckFor,
  dealSpider, spiderDeckFor, spiderLegalMoves: spLegalMoves, spiderMove: spMove, spiderAuto: spAuto, spiderDealWhy: spDealWhy, spiderOrdered: ordered,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Solitaire needs at least one player.');
    const seed = Number.isInteger(opts.seed) ? opts.seed : rand(2147483646) + 1;
    const mode = opts.game === 'spider' ? 'spider' : 'klondike';
    const suits = spSuits(opts.suits);
    const draw = Number(opts.draw) === 3 ? 3 : 1;
    const limit = Number(opts.time) > 0 ? Number(opts.time) : 0;
    const now = Date.now();
    const st = { order: [...seats], seed, mode, suits, draw, startsAt: now + GET_READY, endsAt: limit ? now + GET_READY + limit * 1000 : null, p: {}, finished: false, wakeAt: null };
    for (const id of seats) st.p[id] = mode === 'spider' ? dealSpider(seed, suits) : deal(seed);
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
    if (st.mode === 'spider') {
      switch (a && a.type) {
        case 'deal': remember(ps); spDeal(ps); markWin(st, ps, now); break;
        case 'move': remember(ps); spMove(ps, a.from, a.to); markWin(st, ps, now); break;
        case 'auto': {
          const to = spAuto(ps, a.from);
          if (!to) throw new Error('Nowhere to put that.');
          remember(ps); spMove(ps, a.from, to); markWin(st, ps, now); break;
        }
        case 'undo': undoLast(ps); break;
        case 'giveup': ps.done = 'gaveup'; ps.at = elapsed(st, now); ps.hist = []; break;
        default: throw new Error('Unknown action.');
      }
      checkEnd(st, now);
      return st;
    }
    switch (a && a.type) {
      case 'draw': remember(ps); drawCards(ps, st.draw); break;
      case 'move': remember(ps); applyMove(ps, a.from, a.to); markWin(st, ps, now); break;
      case 'auto': {
        const to = autoTarget(ps, a.from);
        if (!to) throw new Error('Nowhere to put that.');
        remember(ps); applyMove(ps, a.from, to); markWin(st, ps, now); break;
      }
      case 'undo': undoLast(ps); break;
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
    if (st.mode === 'spider') return spiderPublic(st);
    const rk = ranking(st);
    const lead = rk[0];
    const lp = st.p[lead];
    const players = st.order.map(id => {
      const ps = st.p[id];
      return { id, home: home(ps), found: ps.found, moves: ps.moves, done: ps.done, at: ps.at };
    });
    const v = {
      game: 'solitaire', mode: 'klondike', order: st.order, current: null, startsAt: st.startsAt, endsAt: st.endsAt, draw: st.draw,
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
    if (ps && st.mode === 'spider') {
      v.you = pid;
      v.me = {
        tab: viewTab(ps), deals: ps.stock.length / SP_COLS, dealWhy: spDealWhy(ps), runs: ps.runs, ordered: ordered(ps),
        moves: ps.moves, canUndo: ps.hist.length > 0, done: ps.done, at: ps.at,
      };
    } else if (ps) {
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
