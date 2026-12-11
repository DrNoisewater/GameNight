// Call Bluff — a bluffing shedding game. Play 1-4 cards face down, claiming the next rank; anyone may call "Bluff!".
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');
const { deck } = require('../lib/cards');

const CLAIM = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const PLURAL = { A: 'Aces', K: 'Kings', Q: 'Queens', J: 'Jacks', '10': 'Tens', '9': 'Nines', '8': 'Eights', '7': 'Sevens', '6': 'Sixes', '5': 'Fives', '4': 'Fours', '3': 'Threes', '2': 'Twos' };
const SUIT_ORDER = { s: 0, h: 1, d: 2, c: 3 };
const REVEAL_MS = 4800, TURN_MS = 75000;
const rankIdx = (r) => CLAIM.indexOf(r);
const sortHand = (h) => h.sort((a, b) => rankIdx(a.r) - rankIdx(b.r) || SUIT_ORDER[a.s] - SUIT_ORDER[b.s]);
function ev(st, e) { st.seq += 1; st.lastEvent = { ...e, seq: st.seq }; }

function beginTurn(st, idx) {
  st.turn = idx; st.phase = 'play'; st.last = null; st.botCall = null; st.reveal = null;
  const cur = st.order[idx];
  st.ends = Date.now() + TURN_MS;
  st.wakeAt = isBot(cur) ? Date.now() + 1500 + rand(1200) : st.ends;
}
function finish(st, winner) {
  st.finished = true; st.winner = winner; st.phase = 'over'; st.wakeAt = null; st.ends = null;
  ev(st, { kind: 'over', pid: winner });
}
function nextAfter(st, pid) {
  if (st.hands[pid].length === 0 && st.last == null) return finish(st, pid);
  beginTurn(st, (st.order.indexOf(pid) + 1) % st.order.length);
}

function botPlay(st, pid) {
  const req = CLAIM[st.rank], hand = st.hands[pid];
  const real = hand.filter(c => c.r === req);
  let pick;
  if (real.length) {
    pick = real.slice(0, 4);
    const rest = hand.filter(c => c.r !== req);
    if (rest.length && pick.length < 4 && rand(100) < 25) pick.push(rest[rand(rest.length)]);
  } else {
    const k = Math.min(hand.length, rand(6) === 0 ? 2 : 1);
    pick = shuffle([...hand]).slice(0, k);
  }
  return pick.map(c => c.id);
}
function planBotCalls(st) {
  const { pid: claimer, n, rank } = st.last;
  const empty = st.hands[claimer].length === 0, low = st.hands[claimer].length <= 2;
  let best = null;
  for (const b of st.order) {
    if (b === claimer || !isBot(b)) continue;
    const held = st.hands[b].filter(c => c.r === rank).length;
    let p = held + n > 4 ? 1 : 0.02 + 0.05 * n + (empty ? 0.7 : low ? 0.12 : 0);
    if (rand(1000) / 1000 < p) {
      const at = Date.now() + 1300 + rand(2400);
      if (!best || at < best.at) best = { pid: b, at };
    }
  }
  if (best) best.at = Math.min(best.at, st.ends - 400);
  st.botCall = best;
  st.wakeAt = best ? best.at : st.ends;
}
function doPlay(st, pid, ids) {
  const hand = st.hands[pid];
  const cards = ids.map(id => hand.find(c => c.id === id));
  st.hands[pid] = hand.filter(c => !ids.includes(c.id));
  st.pile.push(...cards);
  const rank = CLAIM[st.rank];
  st.rank = (st.rank + 1) % 13;
  st.last = { pid, n: cards.length, rank, cards };
  st.phase = 'window'; st.passed = [];
  const humanCallers = st.order.some(id => id !== pid && !isBot(id));
  st.ends = Date.now() + (humanCallers ? st.windowMs : 2800);
  ev(st, { kind: 'play', pid, n: cards.length, rank });
  planBotCalls(st);
}
function resolveCall(st, caller) {
  const { pid: claimer, rank, cards } = st.last;
  const honest = cards.every(c => c.r === rank);
  const loser = honest ? caller : claimer;
  const taken = st.pile.length;
  st.hands[loser].push(...st.pile); sortHand(st.hands[loser]);
  st.pile = [];
  st.reveal = { caller, claimer, rank, cards, honest, loser, taken };
  st.phase = 'reveal'; st.botCall = null; st.ends = Date.now() + REVEAL_MS; st.wakeAt = st.ends;
  ev(st, { kind: 'call', pid: caller, claimer });
}

module.exports = {
  id: 'cheat',
  name: 'Call Bluff',
  category: 'cards',
  blurb: 'Sneak cards onto the pile, or call out the fibbers.',
  help: [
    'Cards go round the table in order: Aces, Twos, Threes … Kings, then Aces again. Everyone is dealt a hand.',
    'On your turn, pick 1 to 4 cards and play them face down. You are claiming they are all of the rank shown. You can fib!',
    'After each play there is a short window: anyone can hit Call Bluff! (Or tap Looks fine to hurry things along.)',
    'Caught fibbing? You pick up the whole pile. Called by mistake? The caller picks it up.',
    'First player to get rid of every card wins, once nobody calls their last play.',
  ],
  minPlayers: 1, maxPlayers: 6,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [
      { id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 4' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }] },
      { id: 'deal', label: 'Cards each', default: 6, choices: [{ value: 6, label: '6 (quick)' }, { value: 8, label: '8' }, { value: 12, label: '12' }, { value: 'all', label: 'Whole deck' }] },
      { id: 'window', label: 'Time to call a bluff', default: 8, choices: [{ value: 5, label: '5 s' }, { value: 8, label: '8 s' }, { value: 12, label: '12 s' }] },
    ],
    note: 'Your cards stay secret, so everyone plays from a phone (or /play on a PC).',
  },

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Call Bluff needs at least one player.');
    let nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 4 - seats.length) : Number(opts.bots);
    nb = Math.min(nb, 6 - seats.length);
    if (seats.length + nb < 2) throw new Error('Call Bluff needs at least 2 players — add a computer player.');
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const d = deck().map((c, i) => ({ ...c, id: i + 1 }));
    const st = {
      order, bots, hands: {}, pile: [], rank: 0, turn: 0, phase: 'play', last: null, botCall: null, reveal: null, ends: null,
      windowMs: (Number(opts.window) || 8) * 1000, seq: 0, lastEvent: null, finished: false, winner: null, wakeAt: null, plays: 0,
    };
    for (const id of order) st.hands[id] = [];
    const per = opts.deal === 'all' ? 99 : Number(opts.deal) || 6;
    d.slice(0, Math.min(52, per * order.length)).forEach((c, i) => st.hands[order[i % order.length]].push(c));
    for (const id of order) sortHand(st.hands[id]);
    st.passed = [];
    beginTurn(st, 0);
    return st;
  },

  tick(prev) {
    if (prev.finished) return { ...prev, wakeAt: null };
    const st = clone(prev);
    st.wakeAt = null;
    if (st.phase === 'play') {
      const pid = st.order[st.turn];
      const ids = isBot(pid) ? botPlay(st, pid) : [st.hands[pid][rand(st.hands[pid].length)].id];
      doPlay(st, pid, ids); st.plays += 1;
    } else if (st.phase === 'window') {
      if (st.botCall) resolveCall(st, st.botCall.pid);
      else { const c = st.last.pid; st.last = null; nextAfter(st, c); }
    } else if (st.phase === 'reveal') {
      const c = st.reveal.claimer; st.last = null; nextAfter(st, c);
    }
    return st;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    const st = clone(prev);
    if (a.type === 'call') {
      if (st.phase !== 'window') throw new Error('Nothing to call right now.');
      if (st.last.pid === pid) throw new Error("You can't call your own play.");
      resolveCall(st, pid);
      return st;
    }
    if (a.type === 'play') {
      if (st.phase !== 'play') throw new Error('Wait for your turn.');
      if (st.order[st.turn] !== pid) throw new Error("It's not your turn.");
      const ids = Array.isArray(a.cards) ? [...new Set(a.cards.map(Number))] : [];
      if (ids.length < 1 || ids.length > 4) throw new Error('Play between 1 and 4 cards.');
      if (!ids.every(id => st.hands[pid].some(c => c.id === id))) throw new Error("You don't hold those cards.");
      doPlay(st, pid, ids); st.plays += 1;
      return st;
    }
    if (a.type === 'pass') {
      if (st.phase !== 'window') throw new Error('Nothing to pass on.');
      if (st.last.pid === pid) throw new Error("It's your own play.");
      if (!st.passed.includes(pid)) st.passed.push(pid);
      const waiting = st.order.some(id => id !== st.last.pid && !isBot(id) && !st.passed.includes(id));
      if (!waiting && !st.botCall) { const c = st.last.pid; st.last = null; nextAfter(st, c); }
      return st;
    }
    throw new Error('Unknown action.');
  },

  publicView(st) {
    const v = {
      game: 'cheat', order: st.order, bots: st.bots, phase: st.phase, current: st.finished ? null : st.order[st.turn],
      counts: Object.fromEntries(st.order.map(id => [id, st.hands[id].length])), pile: st.pile.length,
      required: CLAIM[st.rank], last: st.last ? { pid: st.last.pid, n: st.last.n, rank: st.last.rank } : null,
      passed: st.phase === 'window' ? st.passed : [], reveal: st.phase === 'reveal' || st.finished ? st.reveal : null, ends: st.ends, seq: st.seq, lastEvent: st.lastEvent,
      finished: st.finished, winner: st.winner, rankName: PLURAL, claimOrder: CLAIM,
    };
    if (st.finished) {
      v.results = st.order.map(id => ({ id, score: 100 - st.hands[id].length, win: id === st.winner, label: st.hands[id].length ? `${st.hands[id].length} card${st.hands[id].length === 1 ? '' : 's'} left` : 'Out of cards' })).sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.hands[pid]) { v.you = pid; v.hand = st.hands[pid]; }
    return v;
  },
};
