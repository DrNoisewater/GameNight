// War — split the deck, both flip at once, higher card takes both. Ties start a war!
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');
const { RANKS, deck } = require('../lib/cards');

const REVEAL_MS = 2600;
const QUICK_MS = 5 * 60 * 1000;
const rankVal = (c) => RANKS.indexOf(c.r);
const total = (st, id) => st.piles[id].length + (st.pot[id] || []).length;
function event(st, e) { st.seq += 1; st.lastEvent = { ...e, seq: st.seq }; }
const other = (st, id) => st.order.find(x => x !== id);

function startFlip(st) {
  st.phase = 'flip'; st.flipped = Object.fromEntries(st.order.map(id => [id, false])); st.reveal = null; st.revealAt = null;
  st.botFlipAt = null;
}
function finish(st, winner, why) {
  st.finished = true; st.phase = 'done'; st.winner = winner; st.why = why; st.wakeAt = null;
  event(st, { kind: 'end', winner, why });
}
// Both have flipped: lay down the cards.
function reveal(st) {
  const cards = {};
  for (const id of st.order) {
    const c = st.piles[id].shift();
    cards[id] = c; st.pot[id].push({ card: c, up: true });
  }
  const [a, b] = st.order;
  const d = rankVal(cards[a]) - rankVal(cards[b]);
  st.rev += 1;
  st.reveal = { cards, winner: d === 0 ? null : d > 0 ? a : b, war: st.wars };
  st.phase = 'reveal'; st.revealAt = Date.now() + REVEAL_MS;
  event(st, { kind: d === 0 ? 'tie' : 'flip', winner: st.reveal.winner, rev: st.rev });
}
// After the reveal pause: give the pot away, or start a war.
function resolve(st, now) {
  const r = st.reveal;
  const [a, b] = st.order;
  if (r.winner) {
    const n = st.pot[a].length + st.pot[b].length;
    const won = shuffle([...st.pot[a], ...st.pot[b]].map(x => x.card));
    st.piles[r.winner].push(...won);
    st.pot = { [a]: [], [b]: [] };
    const hadWar = st.wars;
    st.wars = 0;
    st.taken[r.winner] += 1;
    event(st, { kind: 'take', winner: r.winner, n, war: hadWar });
    for (const id of st.order) if (!st.piles[id].length) { finish(st, other(st, id), 'cards'); return; }
    if (st.endsAt && now >= st.endsAt) {
      const ca = st.piles[a].length, cb = st.piles[b].length;
      finish(st, ca === cb ? null : ca > cb ? a : b, 'time'); return;
    }
    startFlip(st); return;
  }
  // tie: each side puts three cards face down, then flips again
  st.wars += 1;
  for (const id of st.order) {
    if (st.piles[id].length <= 1) continue; // keep the last one to flip face up
    const n = Math.min(3, st.piles[id].length - 1);
    for (let i = 0; i < n; i++) st.pot[id].push({ card: st.piles[id].shift(), up: false });
  }
  event(st, { kind: 'war', depth: st.wars });
  const empty = st.order.filter(id => !st.piles[id].length);
  if (empty.length === 2) { finish(st, null, 'cards'); return; }
  if (empty.length) { finish(st, other(st, empty[0]), 'cards'); return; }
  startFlip(st);
}
function schedule(st) {
  if (st.finished) { st.wakeAt = null; return; }
  const times = [];
  if (st.phase === 'reveal') times.push(st.revealAt);
  else if (st.phase === 'flip') {
    const bot = st.order.find(isBot);
    if (bot && !st.flipped[bot]) { if (!st.botFlipAt) st.botFlipAt = Date.now() + 800 + rand(800); times.push(st.botFlipAt); }
  }
  st.wakeAt = times.length ? Math.min(...times) : null;
}
function doFlip(st, pid) {
  st.flipped[pid] = true;
  event(st, { kind: 'ready', pid });
  if (st.order.every(id => st.flipped[id])) reveal(st);
}

module.exports = {
  id: 'war',
  name: 'War',
  category: 'cards',
  blurb: 'Flip a card each. Higher card wins both. Tie? It’s war!',
  help: ['The deck is split in half. Both players tap Flip at the same time.', 'The higher card wins both cards. Aces are the highest.', 'Same card? That’s war! Each player puts down 3 cards face down, then flips again. Winner takes the whole pile.', 'Win every card, or have the most cards when time is up.'],
  minPlayers: 1,
  maxPlayers: 2,
  setup: {
    seatKinds: ['phone'],
    cpu: true,
    options: [{ id: 'length', label: 'Game length', default: 'quick', choices: [{ value: 'quick', label: 'Quick (5 minutes)' }, { value: 'full', label: 'Full game' }] }],
    note: 'Play alone against the computer, or with a friend on a second phone.',
  },
  rankVal,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('War needs at least one player.');
    if (seats.length > 2) throw new Error('War is for two players.');
    const bots = seats.length === 1 ? makeBots(1, 'Computer') : [];
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const cards = deck();
    const [a, b] = order;
    const st = {
      order, bots, piles: { [a]: cards.slice(0, 26), [b]: cards.slice(26) }, pot: { [a]: [], [b]: [] }, wars: 0, rev: 0,
      phase: 'flip', flipped: { [a]: false, [b]: false }, reveal: null, revealAt: null, botFlipAt: null,
      taken: { [a]: 0, [b]: 0 }, quick: opts.length !== 'full', endsAt: opts.length === 'full' ? null : Date.now() + QUICK_MS,
      lastEvent: null, seq: 0, finished: false, winner: null, why: null, wakeAt: null,
    };
    schedule(st);
    return st;
  },

  tick(prev, now) {
    const st = clone(prev);
    if (st.finished) { st.wakeAt = null; return st; }
    if (st.phase === 'reveal' && now >= st.revealAt - 20) resolve(st, now);
    else if (st.phase === 'flip') {
      const bot = st.order.find(isBot);
      if (bot && !st.flipped[bot] && st.botFlipAt && now >= st.botFlipAt - 20) doFlip(st, bot);
    }
    schedule(st);
    return st;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (a.type !== 'flip') throw new Error('Unknown action.');
    if (prev.phase !== 'flip') throw new Error('Wait for the cards to settle.');
    if (prev.flipped[pid]) throw new Error('You already flipped. Waiting for the other player.');
    const st = clone(prev);
    doFlip(st, pid);
    schedule(st);
    return st;
  },

  publicView(st) {
    const v = {
      game: 'war', order: st.order, bots: st.bots, phase: st.phase, quick: st.quick, endsAt: st.endsAt,
      counts: Object.fromEntries(st.order.map(id => [id, st.piles[id].length])),
      potCount: Object.fromEntries(st.order.map(id => [id, st.pot[id].length])),
      pot: Object.fromEntries(st.order.map(id => [id, { down: st.pot[id].filter(x => !x.up).length, up: st.pot[id].filter(x => x.up).map(x => x.card) }])),
      flipped: st.flipped, wars: st.wars, rev: st.rev, reveal: st.phase === 'reveal' ? st.reveal : null,
      lastEvent: st.lastEvent, seq: st.seq, finished: st.finished, winner: st.winner, why: st.why, taken: st.taken,
    };
    // while a reveal is on screen the pot's face-up cards are already public; a pending flip shows nothing new
    if (st.finished) {
      v.results = st.order.map(id => ({ id, score: st.piles[id].length, win: st.winner === id || st.winner == null, label: `${st.piles[id].length} cards` }))
        .sort((a, b) => b.score - a.score);
      v.resultTitle = st.winner ? undefined : 'It’s a tie!';
      v.resultNote = st.why === 'time' ? 'Time’s up! Most cards wins.' : 'Every card won!';
    }
    return v;
  },

  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.piles[pid]) {
      v.you = pid;
      v.canFlip = !st.finished && st.phase === 'flip' && !st.flipped[pid];
    }
    return v;
  },
};
