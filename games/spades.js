// Spades — four players in two teams, bid your tricks (or go nil), spades are trump, bags sting.
'use strict';
const MERCY = -200;
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');
const { deck } = require('../lib/cards');
const { rv, mod4, sortHand, trickWinner, seatFour } = require('../lib/tricks');

const NEXT_MS = 25000, TRICK_MS = 1700;
const team = (st, pid) => st.order.indexOf(pid) % 2;
const members = (st, t) => [st.order[t], st.order[t + 2]];
const mateOf = (st, pid) => st.order[mod4(st.order.indexOf(pid) + 2)];
const teamBid = (st, t) => members(st, t).reduce((a, id) => a + (st.bids[id] > 0 ? st.bids[id] : 0), 0);
const teamTricks = (st, t) => members(st, t).reduce((a, id) => a + st.tricks[id], 0);
const beats = (c, w) => (c.s === w.s ? rv(c) > rv(w) : c.s === 's');

function event(st, e) { st.seq += 1; st.lastEvent = { ...e, seq: st.seq }; st.log.unshift(st.lastEvent); st.log = st.log.slice(0, 8); }

function deal(st) {
  const d = deck();
  for (const id of st.order) st.hands[id] = d.splice(0, 13);
  st.phase = 'bid'; st.turn = mod4(st.dealer + 1);
  st.bids = Object.fromEntries(st.order.map(id => [id, null]));
  st.tricks = Object.fromEntries(st.order.map(id => [id, 0]));
  st.seen = []; st.broken = false; st.trick = []; st.lastTrick = null; st.trickNo = 0;
  st.result = null; st.ready = {}; st.nextAt = null;
}
function schedule(st) {
  if (st.finished) { st.wakeAt = null; return; }
  if (st.phase === 'scored') { st.wakeAt = st.nextAt; return; }
  if (st.phase === 'trickEnd') { st.wakeAt = Date.now() + TRICK_MS; return; }
  st.wakeAt = isBot(st.order[st.turn]) ? Date.now() + 800 + rand(800) : null;
}
function legalCards(st, pid) {
  const hand = st.hands[pid];
  if (!st.trick.length) {
    if (!st.broken) { const n = hand.filter(c => c.s !== 's'); if (n.length) return n; }
    return hand;
  }
  const f = hand.filter(c => c.s === st.trick[0].card.s);
  return f.length ? f : hand;
}
function completeTrick(st) {
  const w = trickWinner(st.trick, 's');
  st.tricks[w.pid] += 1; st.trickNo += 1;
  st.lastTrick = { cards: st.trick, winner: w.pid };
  event(st, { kind: 'trick', winner: w.pid });
  st.phase = 'trickEnd'; st.turn = st.order.indexOf(w.pid);
}
function afterTrick(st) {
  if (st.trickNo >= 13) return scoreHand(st);
  st.phase = 'play'; st.trick = [];
}
function scoreHand(st) {
  const teams = [0, 1].map(t => {
    const bid = teamBid(st, t), tricks = teamTricks(st, t);
    let base = 0, bagsAdded = 0;
    if (bid > 0) { if (tricks >= bid) { base = bid * 10 + (tricks - bid); bagsAdded = tricks - bid; } else base = -bid * 10; }
    const nil = members(st, t).filter(id => st.bids[id] === 0).map(id => ({ pid: id, ok: st.tricks[id] === 0, tricks: st.tricks[id] }));
    const nilPts = nil.reduce((a, n) => a + (n.ok ? 100 : -100), 0);
    let bags = st.bags[t] + bagsAdded, penalty = 0;
    if (bags >= 10) { bags -= 10; penalty = -100; }
    const delta = base + nilPts + penalty;
    return { bid, tricks, base, nil, nilPts, bagsAdded, penalty, delta, bags };
  });
  teams.forEach((r, t) => { st.scores[t] += r.delta; st.bags[t] = r.bags; });
  st.result = { teams };
  st.phase = 'scored'; st.trick = [];
  event(st, { kind: 'score' });
  const [a, b] = st.scores;
  // Mercy rule: a team at -200 or below loses, so a run of missed bids can't drag on forever.
  const sunk = Math.min(a, b) <= MERCY && a !== b;
  if ((Math.max(a, b) >= st.target || sunk) && a !== b) { st.finished = true; st.winner = a > b ? 0 : 1; st.mercy = sunk && Math.max(a, b) < st.target; } else st.nextAt = Date.now() + NEXT_MS;
}
function nextHand(st) { st.dealer = mod4(st.dealer + 1); st.handNo += 1; deal(st); event(st, { kind: 'deal', hand: st.handNo }); }

// ---- computer player ------------------------------------------------------
function estimate(hand) {
  const by = (s) => hand.filter(c => c.s === s);
  const sp = by('s').map(rv), n = sp.length;
  const has = (r) => sp.includes(r);
  let t = 0;
  if (has(14)) t += 1;
  if (has(13)) t += n >= 2 ? 0.9 : 0.5;
  if (has(12)) t += n >= 3 ? 0.8 : 0.3;
  if (has(11)) t += n >= 4 ? 0.5 : 0.1;
  if (has(10) && n >= 5) t += 0.4;
  if (n > 3) t += 0.6 * (n - 3);
  for (const s of ['h', 'c', 'd']) {
    const r = by(s).map(rv), len = r.length;
    if (r.includes(14)) t += len >= 5 ? 0.8 : 0.95;
    if (r.includes(13)) t += len >= 2 ? (len >= 5 ? 0.4 : 0.6) : 0.2;
    if (r.includes(12) && len >= 3 && len <= 4) t += 0.25;
    if (n >= 3 && len === 0) t += 0.8;
    else if (n >= 3 && len === 1 && !r.includes(14)) t += 0.4;
  }
  return t;
}
function botBid(st, pid) {
  const hand = st.hands[pid];
  const t = estimate(hand);
  const spR = hand.filter(c => c.s === 's').map(rv);
  const mate = mateOf(st, pid);
  if (t <= 1.5 && spR.length <= 3 && Math.max(0, ...spR) <= 8 && st.bids[mate] !== 0) return 0;
  return Math.max(1, Math.min(10, Math.round(t * 1.15)));
}
function botPlay(st, pid) {
  const hand = st.hands[pid], legal = legalCards(st, pid);
  if (legal.length === 1) return legal[0];
  const mate = mateOf(st, pid), t = team(st, pid);
  const asc = (l) => [...l].sort((a, b) => rv(a) - rv(b));
  const lowest = (l) => asc(l)[0], highest = (l) => asc(l)[l.length - 1];
  const cheapest = (l) => [...l].sort((a, b) => (a.s === 's' ? 100 : 0) + rv(a) - (b.s === 's' ? 100 : 0) - rv(b))[0];
  const nonSp = (l) => l.filter(c => c.s !== 's');
  const win = st.trick.length ? trickWinner(st.trick, 's') : null;
  const myNil = st.bids[pid] === 0 && st.tricks[pid] === 0;
  const mateNil = st.bids[mate] === 0 && st.tricks[mate] === 0;
  const need = Math.max(0, teamBid(st, t) - teamTricks(st, t));
  const gone = st.seen.concat(st.trick.map(x => x.card));
  // master: every higher card of the suit is already played or in my own hand
  const master = (c) => { for (let r = rv(c) + 1; r <= 14; r++) if (!hand.some(h => h.s === c.s && rv(h) === r) && !gone.some(h => h.s === c.s && rv(h) === r)) return false; return true; };

  if (!win) { // leading
    if (myNil) return lowest(nonSp(legal).length ? nonSp(legal) : legal);
    if (need > 0 || mateNil) {
      const m = nonSp(legal).filter(master);
      if (m.length) return highest(m);
      const ms = legal.filter(c => c.s === 's' && master(c));
      if (ms.length && st.broken) return highest(ms);
      const ns = nonSp(legal);
      return lowest(ns.length ? ns : legal);
    }
    const ns = nonSp(legal).filter(c => !master(c));
    return lowest(ns.length ? ns : legal);
  }
  const led = st.trick[0].card.s;
  const canFollow = legal.every(c => c.s === led);
  const winCards = legal.filter(c => beats(c, win.card));
  const mateWins = win.pid === mate;
  const last = st.trick.length === 3;
  if (myNil) {
    const losers = legal.filter(c => !beats(c, win.card));
    if (losers.length) { const ns = nonSp(losers); return canFollow ? highest(losers) : highest(ns.length ? ns : losers); }
    return cheapest(legal);
  }
  if (mateNil && mateWins && winCards.length) return cheapest(winCards); // cover our nil partner
  if (need === 0) { // avoid bags: slip under, or throw the highest dangerous card
    const losers = legal.filter(c => !beats(c, win.card));
    if (losers.length) { const ns = nonSp(losers); return canFollow ? highest(losers) : highest(ns.length ? ns : losers); }
    return cheapest(legal);
  }
  if (canFollow) {
    if (mateWins) {
      if (!last && win.card.s === led && rv(win.card) <= 9 && winCards.length) return cheapest(winCards);
      return lowest(legal);
    }
    return winCards.length ? cheapest(winCards) : lowest(legal);
  }
  // void in the led suit
  const ns = nonSp(legal);
  const discard = () => lowest(ns.length ? ns : legal);
  if (mateWins && (last || (win.card.s === 's' ? rv(win.card) >= 11 : rv(win.card) >= 13))) return discard();
  if (winCards.length) return cheapest(winCards); // trump in
  return discard();
}

function apply(st, pid, a) {
  const me = st.order.indexOf(pid), hand = st.hands[pid];
  if (a.type === 'bid') {
    if (st.phase !== 'bid') throw new Error('Bidding is over.');
    const n = a.n;
    if (!Number.isInteger(n) || n < 0 || n > 13) throw new Error('Bid from 0 (nil) to 13.');
    st.bids[pid] = n;
    event(st, { kind: 'bid', by: pid, n });
    if (st.order.every(id => st.bids[id] !== null)) { st.phase = 'play'; st.turn = mod4(st.dealer + 1); st.trick = []; event(st, { kind: 'bidsIn' }); }
    else st.turn = mod4(me + 1);
    return;
  }
  if (a.type !== 'play') throw new Error('Unknown action.');
  if (st.phase !== 'play') throw new Error("It's not time to play a card.");
  const c = hand.find(x => x.id === a.card);
  if (!c) throw new Error('That card is not in your hand.');
  if (!legalCards(st, pid).some(x => x.id === c.id)) {
    throw new Error(st.trick.length ? 'You have to follow suit.' : "Spades haven't been broken yet. Lead something else.");
  }
  st.hands[pid] = hand.filter(x => x.id !== c.id);
  st.trick.push({ pid, card: c }); st.seen.push(c);
  if (c.s === 's') st.broken = true;
  event(st, { kind: 'play', by: pid, card: c });
  if (st.trick.length >= 4) completeTrick(st); else st.turn = mod4(me + 1);
}

module.exports = {
  id: 'spades', name: 'Spades', category: 'cards',
  blurb: 'Partners bid their tricks, spades are trump. Hit your number!',
  help: [
    'Four players, two teams: partners sit across. Bid how many tricks you will win. Bid 0 to go nil: win none and score 100.',
    'Spades beat every other suit, but you cannot lead one until a spade has been played. Follow suit if you can.',
    'Your team needs the total of its bids. Make it for 10 points per trick bid. Miss and you lose 10 points per trick bid.',
    'Extra tricks are bags worth 1 point each. Collect 10 bags and you lose 100. First team to the target wins. A team that sinks to -200 loses.',
  ],
  minPlayers: 1, maxPlayers: 4,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [{ id: 'target', label: 'Play to', default: 300, choices: [{ value: 200, label: '200' }, { value: 300, label: '300' }, { value: 500, label: '500 (long)' }] }],
    note: 'Computer players fill the empty seats. With two phones, you are partners.',
  },
  legalCards,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Spades needs at least one player.');
    if (seats.length > 4) throw new Error('Spades is for up to four players.');
    const bots = makeBots(4 - seats.length, null);
    const order = seatFour(seats, bots, shuffle, [0, 2, 1, 3]); // two humans are partners
    const target = [200, 300, 500].includes(Number(opts.target)) ? Number(opts.target) : 300;
    const st = { order, bots, hands: {}, scores: [0, 0], bags: [0, 0], target, dealer: rand(4), handNo: 1, seq: 0, lastEvent: null, log: [], finished: false, wakeAt: null };
    deal(st); event(st, { kind: 'deal', hand: 1 }); schedule(st);
    return st;
  },
  tick(prev) {
    if (prev.finished) return { ...prev, wakeAt: null };
    const st = clone(prev);
    if (st.phase === 'scored') { nextHand(st); schedule(st); return st; }
    if (st.phase === 'trickEnd') { afterTrick(st); schedule(st); return st; }
    const cur = st.order[st.turn];
    if (!isBot(cur)) { st.wakeAt = null; return st; }
    if (st.phase === 'bid') apply(st, cur, { type: 'bid', n: botBid(st, cur) });
    else apply(st, cur, { type: 'play', card: botPlay(st, cur).id });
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
    if (st.phase === 'trickEnd' || st.phase === 'scored') throw new Error('Wait a moment.');
    if (st.order[st.turn] !== pid) throw new Error("It's not your turn.");
    apply(st, pid, a);
    schedule(st);
    return st;
  },
  publicView(st) {
    const v = {
      game: 'spades', order: st.order, bots: st.bots, phase: st.phase, handNo: st.handNo, target: st.target,
      current: st.finished || !['bid', 'play'].includes(st.phase) ? null : st.order[st.turn],
      dealer: st.order[st.dealer], scores: st.scores, bags: st.bags, bids: st.bids, tricks: st.tricks, trickNo: st.trickNo,
      teamBids: [teamBid(st, 0), teamBid(st, 1)], teamTricks: [teamTricks(st, 0), teamTricks(st, 1)],
      broken: st.broken, trick: st.trick, lastTrick: st.phase === 'trickEnd' ? st.lastTrick : null,
      counts: Object.fromEntries(st.order.map(id => [id, st.hands[id].length])),
      lastEvent: st.lastEvent, log: st.log, seq: st.seq, finished: st.finished, ready: st.ready,
      teams: Object.fromEntries(st.order.map((id, i) => [id, i % 2])),
      leader: st.phase === 'play' && !st.trick.length ? st.order[st.turn] : null,
      nextAt: st.phase === 'scored' && !st.finished ? st.nextAt : null,
    };
    if (st.result) v.result = st.result;
    if (st.finished) {
      v.results = st.order.map((id, i) => ({ id, score: st.scores[i % 2], win: i % 2 === st.winner, label: `Team ${i % 2 + 1} · ${st.scores[i % 2]}` })).sort((a, b) => b.score - a.score);
      v.resultTitle = `Team ${st.winner + 1} wins!`;
      v.resultNote = `Final score ${st.scores[0]} to ${st.scores[1]}${st.mercy ? ' (a team sank to -200)' : ''}.`;
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    const hand = st.hands[pid];
    if (!hand) return v;
    v.you = pid; v.hand = sortHand(hand);
    if (st.phase === 'play' && st.order[st.turn] === pid) v.legal = legalCards(st, pid).map(c => c.id);
    return v;
  },
};
