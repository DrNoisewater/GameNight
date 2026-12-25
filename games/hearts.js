// Hearts — four players, pass three cards, avoid hearts and the queen of spades, or shoot the moon.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');
const { deck } = require('../lib/cards');
const { rv, mod4, sortHand, trickWinner, seatFour } = require('../lib/tricks');

const NEXT_MS = 25000, TRICK_MS = 1700;
const DIRS = ['left', 'right', 'across', 'none'];
const DIR_STEP = { left: 1, right: 3, across: 2 };
const isQS = (c) => c.s === 's' && c.r === 'Q';
const is2C = (c) => c.s === 'c' && c.r === '2';
const cardPts = (c) => (c.s === 'h' ? 1 : isQS(c) ? 13 : 0);
const target = (st) => st.target;

function event(st, e) { st.seq += 1; st.lastEvent = { ...e, seq: st.seq }; st.log.unshift(st.lastEvent); st.log = st.log.slice(0, 8); }

function deal(st) {
  const d = deck();
  for (const id of st.order) st.hands[id] = d.splice(0, 13);
  st.passDir = DIRS[(st.handNo - 1) % 4];
  st.passed = {}; st.received = {};
  st.pts = Object.fromEntries(st.order.map(id => [id, 0]));
  st.seen = []; st.broken = false; st.trick = []; st.lastTrick = null; st.trickNo = 0;
  st.result = null; st.ready = {}; st.nextAt = null;
  if (st.passDir === 'none') startPlay(st); else { st.phase = 'pass'; st.turn = -1; }
}
function startPlay(st) {
  st.phase = 'play';
  st.turn = st.order.findIndex(id => st.hands[id].some(is2C));
  st.trick = [];
}
function schedule(st) {
  if (st.finished) { st.wakeAt = null; return; }
  if (st.phase === 'scored') { st.wakeAt = st.nextAt; return; }
  if (st.phase === 'trickEnd') { st.wakeAt = Date.now() + TRICK_MS; return; }
  if (st.phase === 'pass') { st.wakeAt = st.order.some(id => isBot(id) && !st.passed[id]) ? Date.now() + 900 + rand(700) : null; return; }
  st.wakeAt = isBot(st.order[st.turn]) ? Date.now() + 800 + rand(800) : null;
}
function legalCards(st, pid) {
  const hand = st.hands[pid];
  if (!st.trick.length) {
    if (st.trickNo === 0) return hand.filter(is2C);
    if (!st.broken) { const n = hand.filter(c => c.s !== 'h'); if (n.length) return n; }
    return hand;
  }
  const led = st.trick[0].card.s;
  const f = hand.filter(c => c.s === led);
  if (f.length) return f;
  if (st.trickNo === 0) { const safe = hand.filter(c => c.s !== 'h' && !isQS(c)); if (safe.length) return safe; }
  return hand;
}
function doPass(st) {
  const dir = DIR_STEP[st.passDir];
  const out = {};
  for (const id of st.order) out[id] = st.hands[id].filter(c => st.passed[id].includes(c.id));
  for (const id of st.order) st.hands[id] = st.hands[id].filter(c => !st.passed[id].includes(c.id));
  st.order.forEach((id, i) => {
    const to = st.order[mod4(i + dir)];
    st.hands[to].push(...out[id]);
    st.received[to] = out[id].map(c => c.id);
  });
  event(st, { kind: 'swap', dir: st.passDir });
  startPlay(st);
}
function completeTrick(st) {
  const w = trickWinner(st.trick, null);
  const pts = st.trick.reduce((a, t) => a + cardPts(t.card), 0);
  st.pts[w.pid] += pts; st.trickNo += 1;
  st.lastTrick = { cards: st.trick, winner: w.pid, pts };
  event(st, { kind: 'trick', winner: w.pid, pts });
  st.phase = 'trickEnd'; st.turn = st.order.indexOf(w.pid);
}
function afterTrick(st) {
  if (st.trickNo >= 13) return scoreHand(st);
  st.phase = 'play'; st.trick = [];
}
function scoreHand(st) {
  const moon = st.order.find(id => st.pts[id] === 26) || null;
  const delta = {};
  for (const id of st.order) delta[id] = moon ? (id === moon ? 0 : 26) : st.pts[id];
  for (const id of st.order) st.scores[id] += delta[id];
  st.result = { pts: { ...st.pts }, moon, delta };
  st.phase = 'scored'; st.trick = [];
  event(st, { kind: 'score', moon });
  const vals = st.order.map(id => st.scores[id]);
  const min = Math.min(...vals);
  if (Math.max(...vals) >= target(st) && vals.filter(v => v === min).length === 1) st.finished = true;
  else st.nextAt = Date.now() + NEXT_MS;
}
function nextHand(st) { st.dealer = mod4(st.dealer + 1); st.handNo += 1; deal(st); event(st, { kind: 'deal', hand: st.handNo }); }

// ---- computer player ------------------------------------------------------
function passRisk(c, hand) {
  const n = hand.filter(x => x.s === c.s).length;
  const lowSp = hand.filter(x => x.s === 's' && rv(x) < 12).length;
  let r = rv(c);
  if (isQS(c)) return lowSp >= 4 ? 8 : 100;
  if (c.s === 's' && rv(c) > 12) return lowSp >= 4 ? 5 : 80 + rv(c) - 13;
  if (c.s === 'h') r += rv(c) >= 10 ? 40 : 6;
  if (n <= 3 && c.s !== 'h' && c.s !== 's') r += 10 - n * 2; // shorten a suit to make a void
  return r;
}
function botPass(st, pid) {
  const hand = st.hands[pid];
  return [...hand].sort((a, b) => passRisk(b, hand) - passRisk(a, hand)).slice(0, 3).map(c => c.id);
}
function botPlay(st, pid) {
  const legal = legalCards(st, pid), hand = st.hands[pid];
  const qsGone = st.seen.some(isQS) || st.trick.some(t => isQS(t.card));
  const byRank = (a, b) => rv(a) - rv(b);
  if (legal.length === 1) return legal[0];
  if (!st.trick.length) {
    const holdsQS = hand.some(isQS);
    const spCount = hand.filter(c => c.s === 's').length;
    const risk = (c) => {
      let r = rv(c);
      if (c.s === 'h') r += 4;
      if (c.s === 's' && !qsGone) { if (holdsQS || rv(c) >= 12) r += 30; else if (rv(c) < 12 && spCount >= 3) r -= 4; }
      return r;
    };
    return [...legal].sort((a, b) => risk(a) - risk(b))[0];
  }
  const led = st.trick[0].card.s;
  const follow = legal.filter(c => c.s === led);
  const inTrick = st.trick.map(t => t.card);
  if (follow.length) {
    const top = Math.max(...inTrick.filter(c => c.s === led).map(rv));
    const trickPts = inTrick.reduce((a, c) => a + cardPts(c), 0);
    const last = st.trick.length === 3;
    const qs = follow.find(isQS);
    if (qs && led === 's' && top > 12) return qs; // dump it on the king or ace
    const under = follow.filter(c => rv(c) < top && !isQS(c)).sort(byRank);
    if (under.length) return under[under.length - 1];
    const safe = follow.filter(c => !isQS(c)).sort(byRank);
    if (last && trickPts === 0 && safe.length) return safe[safe.length - 1]; // win it for free
    if (safe.length) return safe[0];
    return follow[0];
  }
  // void: get rid of the danger
  const qs = legal.find(isQS);
  if (qs) return qs;
  if (!qsGone) { const hi = legal.filter(c => c.s === 's' && rv(c) > 12).sort(byRank); if (hi.length) return hi[hi.length - 1]; }
  const hearts = legal.filter(c => c.s === 'h').sort(byRank);
  if (hearts.length) return hearts[hearts.length - 1];
  const cnt = (s) => hand.filter(c => c.s === s).length;
  return [...legal].sort((a, b) => (rv(b) - cnt(b.s) * 1.5) - (rv(a) - cnt(a.s) * 1.5))[0];
}

function apply(st, pid, a) {
  const me = st.order.indexOf(pid), hand = st.hands[pid];
  if (a.type === 'pass') {
    if (st.phase !== 'pass') throw new Error('No passing right now.');
    if (st.passed[pid]) throw new Error('You already passed your cards.');
    const ids = a.cards;
    if (!Array.isArray(ids) || ids.length !== 3 || new Set(ids).size !== 3) throw new Error('Pick exactly three cards to pass.');
    if (!ids.every(id => hand.some(c => c.id === id))) throw new Error('One of those cards is not in your hand.');
    st.passed[pid] = ids;
    if (st.order.every(id => st.passed[id])) doPass(st);
    return;
  }
  if (a.type !== 'play') throw new Error('Unknown action.');
  if (st.phase !== 'play') throw new Error("It's not time to play a card.");
  const c = hand.find(x => x.id === a.card);
  if (!c) throw new Error('That card is not in your hand.');
  const legal = legalCards(st, pid);
  if (!legal.some(x => x.id === c.id)) {
    if (!st.trick.length) throw new Error(st.trickNo === 0 ? 'The 2 of clubs starts the hand.' : "Hearts haven't been broken yet. Lead something else.");
    if (!hand.some(x => x.s === st.trick[0].card.s)) throw new Error('No hearts or queen of spades on the first trick, if you can help it.');
    throw new Error('You have to follow suit.');
  }
  st.hands[pid] = hand.filter(x => x.id !== c.id);
  st.trick.push({ pid, card: c }); st.seen.push(c);
  if (c.s === 'h') st.broken = true;
  event(st, { kind: 'play', by: pid, card: c });
  if (st.trick.length >= 4) completeTrick(st); else st.turn = mod4(me + 1);
}

module.exports = {
  id: 'hearts', name: 'Hearts', category: 'cards',
  blurb: 'Dodge the hearts and the Queen of Spades. Lowest score wins.',
  help: [
    'Everyone gets 13 cards and passes three: left, right, across, then keep.',
    'The 2 of clubs leads. Follow suit if you can. No hearts lead until a heart has been played.',
    'Each heart you win is 1 point and the Queen of Spades is 13. Points are bad!',
    'Win all the hearts and the queen (shoot the moon): you get 0, everyone else 26.',
    'When someone reaches the target score, the lowest score wins.',
  ],
  minPlayers: 1, maxPlayers: 4,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [{ id: 'target', label: 'Play to', default: 100, choices: [{ value: 50, label: '50 (short)' }, { value: 100, label: '100' }] }],
    note: 'Computer players fill the empty seats. Your cards are secret, so play from a phone.',
  },
  legalCards, DIRS,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Hearts needs at least one player.');
    if (seats.length > 4) throw new Error('Hearts is for up to four players.');
    const bots = makeBots(4 - seats.length, null);
    const order = seatFour(seats, bots, shuffle);
    const st = { order, bots, hands: {}, scores: Object.fromEntries(order.map(id => [id, 0])), target: Number(opts.target) === 50 ? 50 : 100,
      dealer: rand(4), handNo: 1, seq: 0, lastEvent: null, log: [], finished: false, wakeAt: null };
    deal(st); event(st, { kind: 'deal', hand: 1 }); schedule(st);
    return st;
  },
  tick(prev) {
    if (prev.finished) return { ...prev, wakeAt: null };
    const st = clone(prev);
    if (st.phase === 'scored') { nextHand(st); schedule(st); return st; }
    if (st.phase === 'trickEnd') { afterTrick(st); schedule(st); return st; }
    if (st.phase === 'pass') {
      const b = st.order.find(id => isBot(id) && !st.passed[id]);
      if (b) apply(st, b, { type: 'pass', cards: botPass(st, b) });
      schedule(st); return st;
    }
    const cur = st.order[st.turn];
    if (!isBot(cur)) { st.wakeAt = null; return st; }
    apply(st, cur, { type: 'play', card: botPlay(st, cur).id });
    schedule(st);
    return st;
  },
  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    const st = clone(prev);
    if (a.type === 'next') {
      if (st.phase !== 'scored') throw new Error('The hand is still going.');
      st.ready[pid] = true;
      if (st.order.every(id => isBot(id) || st.ready[id])) nextHand(st);
      schedule(st); return st;
    }
    if (a.type === 'pass') { apply(st, pid, a); schedule(st); return st; }
    if (st.phase === 'trickEnd' || st.phase === 'scored') throw new Error('Wait a moment.');
    if (st.phase === 'pass') throw new Error('Pass your three cards first.');
    if (st.order[st.turn] !== pid) throw new Error("It's not your turn.");
    apply(st, pid, a);
    schedule(st);
    return st;
  },
  publicView(st) {
    const v = {
      game: 'hearts', order: st.order, bots: st.bots, phase: st.phase, handNo: st.handNo, target: st.target,
      current: st.finished || st.phase !== 'play' ? null : st.order[st.turn],
      dealer: st.order[st.dealer], scores: st.scores, passDir: st.passDir,
      passed: Object.fromEntries(st.order.map(id => [id, !!st.passed[id]])),
      broken: st.broken, trick: st.trick, lastTrick: st.phase === 'trickEnd' ? st.lastTrick : null, trickNo: st.trickNo,
      pts: st.pts, counts: Object.fromEntries(st.order.map(id => [id, st.hands[id].length])),
      lastEvent: st.lastEvent, log: st.log, seq: st.seq, finished: st.finished, ready: st.ready,
      leader: st.phase === 'play' && !st.trick.length ? st.order[st.turn] : null,
      nextAt: st.phase === 'scored' && !st.finished ? st.nextAt : null,
    };
    if (st.result) v.result = st.result;
    if (st.finished) {
      v.results = st.order.map(id => ({ id, score: st.scores[id], label: `${st.scores[id]} points` })).sort((a, b) => a.score - b.score);
      const min = v.results[0].score;
      v.results.forEach(r => { r.win = r.score === min; });
      v.resultTitle = 'Lowest score wins';
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    const hand = st.hands[pid];
    if (!hand) return v;
    v.you = pid; v.hand = sortHand(hand);
    if (st.received[pid] && st.trickNo === 0) v.received = st.received[pid];
    if (st.phase === 'play' && st.order[st.turn] === pid) v.legal = legalCards(st, pid).map(c => c.id);
    return v;
  },
};
