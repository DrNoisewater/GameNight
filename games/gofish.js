// Go Fish — ask for ranks, collect books of four. Hands stay hidden on phones.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');
const { RANKS, deck, RANK_NAME } = require('../lib/cards');

const rankOrder = (r) => RANKS.indexOf(r);
function checkBooks(st, pid) {
  const made = [];
  for (const r of RANKS) {
    const cards = st.hands[pid].filter(c => c.r === r);
    if (cards.length === 4) { st.hands[pid] = st.hands[pid].filter(c => c.r !== r); st.books[pid].push(r); made.push(r); for (const id of st.order) st.memory[id] = st.memory[id].filter(m => m.rank !== r); }
  }
  return made;
}
function draw(st, pid) { const c = st.deck.pop(); if (c) st.hands[pid].push(c); return c || null; }
function totalBooks(st) { return st.order.reduce((a, id) => a + st.books[id].length, 0); }

// Find the next player who can act (has cards, or can draw one).
function advanceTo(st, idx) {
  for (let k = 0; k < st.order.length; k++) {
    const i = (idx + k) % st.order.length, pid = st.order[i];
    if (!st.hands[pid].length && st.deck.length) { draw(st, pid); checkBooks(st, pid); }
    if (st.hands[pid].length) { st.turn = i; return; }
  }
  st.finished = true;
}
function event(st, e) { st.seq += 1; st.lastEvent = { ...e, seq: st.seq }; st.log.unshift(st.lastEvent); st.log = st.log.slice(0, 8); }

// Anyone who runs out draws a fresh card while the pond lasts.
function refill(st) {
  for (const id of st.order) if (!st.hands[id].length && st.deck.length) { draw(st, id); checkBooks(st, id); }
}
function ask(st, pid, target, rank) {
  const theirs = st.hands[target].filter(c => c.r === rank);
  // everyone now knows `pid` holds this rank
  for (const id of st.order) if (id !== pid) { st.memory[id] = st.memory[id].filter(m => !(m.who === pid && m.rank === rank)); st.memory[id].push({ who: pid, rank }); }
  if (theirs.length) {
    st.hands[target] = st.hands[target].filter(c => c.r !== rank);
    st.hands[pid].push(...theirs);
    for (const id of st.order) st.memory[id] = st.memory[id].filter(m => !(m.who === target && m.rank === rank));
    const books = checkBooks(st, pid);
    event(st, { kind: 'ask', by: pid, target, rank, got: theirs.length, books });
    if (totalBooks(st) === 13) { st.finished = true; return; }
    if (!st.hands[pid].length) advanceTo(st, st.turn); // ran out: draw or move on
    if (!st.hands[target].length && st.deck.length) { /* they'll draw on their turn */ }
  } else {
    const c = draw(st, pid);
    const lucky = !!c && c.r === rank;
    const books = checkBooks(st, pid);
    event(st, { kind: 'ask', by: pid, target, rank, got: 0, fished: true, drew: !!c, lucky, books, drewRank: c ? c.r : null });
    if (totalBooks(st) === 13) { st.finished = true; return; }
    if (!lucky) advanceTo(st, (st.turn + 1) % st.order.length);
    else if (!st.hands[pid].length) advanceTo(st, st.turn);
  }
}

function botMove(st, pid) {
  const hand = st.hands[pid];
  const ranks = [...new Set(hand.map(c => c.r))];
  const others = st.order.filter(id => id !== pid && st.hands[id].length);
  // 1) someone is known to hold a rank we have
  const known = shuffle(st.memory[pid].filter(m => ranks.includes(m.rank) && others.includes(m.who)));
  if (known.length && rand(10) < 8) return { target: known[0].who, rank: known[0].rank };
  // 2) otherwise ask for the rank we hold most of
  const counts = ranks.map(r => [r, hand.filter(c => c.r === r).length + Math.random()]).sort((a, b) => b[1] - a[1]);
  return { target: others[rand(others.length)], rank: counts[0][0] };
}
function schedule(st) {
  const cur = st.order[st.turn];
  st.wakeAt = !st.finished && isBot(cur) ? Date.now() + 1700 + rand(600) : null;
}

module.exports = {
  id: 'gofish',
  name: 'Go Fish',
  blurb: 'Ask for the cards you need and collect books of four.',
  help: ['On your turn, pick a rank you hold and ask another player for it.', 'If they have any, they hand them all over and you go again.', 'If not — go fish! Draw a card. Catch the rank you asked for and you go again.', 'Four of a kind makes a book. Most books wins.'],
  minPlayers: 1, maxPlayers: 6,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [{ id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 3' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }] }],
    note: 'Hands stay secret, so everyone plays from a phone (or /play on a PC).',
  },
  RANK_NAME,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Go Fish needs at least one player.');
    let nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 3 - seats.length) : Number(opts.bots);
    nb = Math.min(nb, 6 - seats.length);
    if (seats.length + nb < 2) throw new Error('Go Fish needs at least 2 players — add a computer player.');
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const st = { order, bots, deck: deck(), hands: {}, books: {}, memory: {}, turn: 0, seq: 0, lastEvent: null, log: [], finished: false };
    const n = order.length <= 3 ? 7 : 5;
    for (const id of order) { st.hands[id] = []; st.books[id] = []; st.memory[id] = []; for (let i = 0; i < n; i++) draw(st, id); }
    for (const id of order) checkBooks(st, id);
    schedule(st);
    return st;
  },
  tick(prev) {
    const cur = prev.order[prev.turn];
    if (prev.finished || !isBot(cur)) return { ...prev, wakeAt: null };
    const st = clone(prev);
    const m = botMove(st, cur);
    ask(st, cur, m.target, m.rank);
    refill(st);
    if (!st.finished && !st.hands[st.order[st.turn]].length) advanceTo(st, st.turn);
    schedule(st);
    return st;
  },
  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (prev.order[prev.turn] !== pid) throw new Error("It's not your turn.");
    if (a.type !== 'ask') throw new Error('Unknown action.');
    if (!prev.order.includes(a.target) || a.target === pid) throw new Error('Pick another player to ask.');
    if (!prev.hands[a.target].length) throw new Error('They have no cards.');
    if (!prev.hands[pid].some(c => c.r === a.rank)) throw new Error('You can only ask for a rank you hold.');
    const st = clone(prev);
    ask(st, pid, a.target, a.rank);
    refill(st);
    if (!st.finished && !st.hands[st.order[st.turn]].length) advanceTo(st, st.turn);
    schedule(st);
    return st;
  },
  publicView(st) {
    const v = {
      game: 'gofish', order: st.order, bots: st.bots, current: st.finished ? null : st.order[st.turn],
      counts: Object.fromEntries(st.order.map(id => [id, st.hands[id].length])), books: st.books, deck: st.deck.length,
      lastEvent: st.lastEvent, log: st.log, finished: st.finished, seq: st.seq, rankName: RANK_NAME,
    };
    if (st.finished) {
      const best = Math.max(...st.order.map(id => st.books[id].length));
      v.results = st.order.map(id => ({ id, score: st.books[id].length, win: st.books[id].length === best, label: `${st.books[id].length} book${st.books[id].length === 1 ? '' : 's'}` })).sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.hands[pid]) { v.you = pid; v.hand = [...st.hands[pid]].sort((a, b) => rankOrder(a.r) - rankOrder(b.r) || a.s.localeCompare(b.s)); }
    return v;
  },
};
