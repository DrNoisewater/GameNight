// Texas Hold'em — no-limit, with side pots, blinds and computer players. Hole cards stay on phones.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');
const { deck } = require('../lib/cards');
const H = require('../lib/pokerhand');

const NEXT_HAND_MS = 6500, RUNOUT_MS = 1400;

function seatsInHand(st) { return st.order.filter(id => st.hand.inHand[id]); }
function live(st) { return st.order.filter(id => st.hand.inHand[id] && !st.hand.folded[id]); }
function canAct(st, id) { return st.hand.inHand[id] && !st.hand.folded[id] && st.chips[id] > 0; }
function nextFrom(st, idx, pred) {
  for (let k = 1; k <= st.order.length; k++) { const i = (idx + k) % st.order.length; if (pred(st.order[i])) return i; }
  return -1;
}
function event(st, e) { st.seq += 1; st.lastEvent = { ...e, seq: st.seq }; st.log.unshift(st.lastEvent); st.log = st.log.slice(0, 10); }
function putIn(st, id, amount) {
  const a = Math.min(amount, st.chips[id]);
  st.chips[id] -= a; st.hand.bets[id] += a; st.hand.contrib[id] += a;
  if (st.chips[id] === 0) st.hand.allin[id] = true;
  return a;
}
const potTotal = (st) => Object.values(st.hand.contrib).reduce((a, b) => a + b, 0);

function startHand(st) {
  const alive = st.order.filter(id => st.chips[id] > 0);
  if (alive.length < 2 || (st.maxHands && st.handNo >= st.maxHands)) { finishGame(st); return; }
  st.handNo += 1;
  if (st.rising && st.handNo > 1 && (st.handNo - 1) % 8 === 0) { st.blinds = { sb: st.blinds.sb * 2, bb: st.blinds.bb * 2 }; event(st, { kind: 'blinds', ...st.blinds }); }
  const d = deck();
  const hand = { deck: d, board: [], holes: {}, bets: {}, contrib: {}, folded: {}, allin: {}, inHand: {}, acted: {}, capped: {}, stage: 'preflop', currentBet: 0, minRaise: st.blinds.bb, showdown: null, winners: null };
  for (const id of st.order) { hand.inHand[id] = st.chips[id] > 0; hand.bets[id] = 0; hand.contrib[id] = 0; }
  st.hand = hand;
  st.button = nextFrom(st, st.button, id => st.chips[id] > 0);
  const headsUp = alive.length === 2;
  const sbIdx = headsUp ? st.button : nextFrom(st, st.button, id => hand.inHand[id]);
  const bbIdx = nextFrom(st, sbIdx, id => hand.inHand[id]);
  for (const id of seatsInHand(st)) hand.holes[id] = [d.pop(), d.pop()];
  putIn(st, st.order[sbIdx], st.blinds.sb);
  putIn(st, st.order[bbIdx], st.blinds.bb);
  hand.currentBet = st.blinds.bb;
  hand.sb = st.order[sbIdx]; hand.bb = st.order[bbIdx];
  st.toAct = nextFrom(st, bbIdx, id => canAct(st, id));
  event(st, { kind: 'deal', hand: st.handNo });
  // Everyone already all-in from the blinds?
  if (st.toAct === -1 || roundDone(st)) advanceStreet(st);
  else schedule(st);
}

function roundDone(st) {
  const h = st.hand;
  const players = live(st);
  if (players.length <= 1) return true;
  const actors = players.filter(id => !h.allin[id]);
  if (actors.length === 0) return true;
  if (actors.length === 1 && h.bets[actors[0]] >= h.currentBet) return true;
  return actors.every(id => h.acted[id] && h.bets[id] === h.currentBet);
}

function advanceStreet(st) {
  const h = st.hand;
  if (live(st).length <= 1) return awardUncontested(st);
  for (const id of st.order) { h.bets[id] = 0; h.acted[id] = false; }
  h.capped = {};
  h.currentBet = 0; h.minRaise = st.blinds.bb;
  const deal = (n) => { h.deck.pop(); for (let i = 0; i < n; i++) h.board.push(h.deck.pop()); };
  if (h.stage === 'preflop') { h.stage = 'flop'; deal(3); }
  else if (h.stage === 'flop') { h.stage = 'turn'; deal(1); }
  else if (h.stage === 'turn') { h.stage = 'river'; deal(1); }
  else return showdown(st);
  event(st, { kind: 'street', stage: h.stage });
  const actors = live(st).filter(id => !h.allin[id]);
  if (actors.length <= 1) { st.toAct = -1; st.runout = true; st.wakeAt = Date.now() + RUNOUT_MS; return; }
  st.toAct = nextFrom(st, st.button, id => canAct(st, id));
  schedule(st);
}

function awardUncontested(st) {
  const h = st.hand, [w] = live(st);
  const pot = potTotal(st);
  st.chips[w] += pot;
  h.stage = 'done'; h.winners = [{ ids: [w], amount: pot, hand: null }];
  st.toAct = -1;
  event(st, { kind: 'win', ids: [w], amount: pot, uncontested: true });
  endHand(st);
}

function showdown(st) {
  const h = st.hand;
  h.stage = 'showdown';
  const contenders = live(st);
  const evals = {};
  for (const id of contenders) evals[id] = H.best([...h.holes[id], ...h.board]);
  // Build side pots from contribution levels
  const levels = [...new Set(st.order.map(id => h.contrib[id]).filter(x => x > 0))].sort((a, b) => a - b);
  let prev = 0; const pots = [];
  for (const lv of levels) {
    let amount = 0;
    for (const id of st.order) amount += Math.max(0, Math.min(h.contrib[id], lv) - prev);
    const eligible = contenders.filter(id => h.contrib[id] >= lv);
    if (amount > 0) {
      if (eligible.length) pots.push({ amount, eligible });
      else if (pots.length) pots[pots.length - 1].amount += amount;
    }
    prev = lv;
  }
  const winners = [];
  for (const pot of pots) {
    let best = null, ids = [];
    for (const id of pot.eligible) {
      const c = best ? H.cmp(evals[id].score, best) : 1;
      if (c > 0) { best = evals[id].score; ids = [id]; } else if (c === 0) ids.push(id);
    }
    const share = Math.floor(pot.amount / ids.length);
    let odd = pot.amount - share * ids.length;
    // odd chips go to the first winner left of the button
    const ordered = [...ids].sort((a, b) => ((st.order.indexOf(a) - st.button - 1 + st.order.length) % st.order.length) - ((st.order.indexOf(b) - st.button - 1 + st.order.length) % st.order.length));
    for (const id of ordered) { st.chips[id] += share + (odd > 0 ? 1 : 0); odd -= 1; }
    winners.push({ ids, amount: pot.amount, hand: evals[ids[0]].name });
  }
  // merge identical winner sets for display
  h.winners = winners;
  h.showdown = Object.fromEntries(contenders.map(id => [id, { cards: h.holes[id], name: evals[id].name, best: evals[id].cards }]));
  st.toAct = -1;
  event(st, { kind: 'win', ids: [...new Set(winners.flatMap(w => w.ids))], amount: winners.reduce((a, w) => a + w.amount, 0), hand: winners[0]?.hand });
  endHand(st);
}

function endHand(st) {
  st.runout = false;
  const out = st.order.filter(id => st.hand.inHand[id] && st.chips[id] === 0);
  for (const id of out) if (!st.busted.includes(id)) st.busted.push(id);
  st.betweenHands = true;
  st.wakeAt = Date.now() + NEXT_HAND_MS;
}
function finishGame(st) {
  st.finished = true; st.wakeAt = null; st.toAct = -1;
}

function schedule(st) {
  if (st.finished) { st.wakeAt = null; return; }
  const cur = st.toAct >= 0 ? st.order[st.toAct] : null;
  st.wakeAt = cur && isBot(cur) ? Date.now() + 1100 + rand(900) : null;
}

function legal(st, id) {
  const h = st.hand;
  const toCall = Math.max(0, h.currentBet - h.bets[id]);
  const stack = st.chips[id];
  const minTo = h.currentBet === 0 ? Math.min(stack + h.bets[id], Math.max(st.blinds.bb, 1)) : h.currentBet + h.minRaise;
  return {
    toCall: Math.min(toCall, stack), canCheck: toCall === 0,
    minRaiseTo: Math.min(minTo, stack + h.bets[id]), maxRaiseTo: stack + h.bets[id],
    canRaise: stack + h.bets[id] > h.currentBet && !(h.capped && h.capped[id]),
  };
}

function doAction(st, id, a) {
  const h = st.hand;
  const L = legal(st, id);
  let name = a.type;
  // Can't raise past the current bet with what's left? Then it's an all-in call.
  if ((name === 'raise' || name === 'allin') && L.maxRaiseTo <= h.currentBet) name = 'call';
  if ((name === 'raise' || name === 'allin') && !L.canRaise) throw new Error('Betting was not re-opened. Call or fold.');
  if (name === 'fold') { h.folded[id] = true; event(st, { kind: 'fold', id }); }
  else if (name === 'check') { if (!L.canCheck) throw new Error('You need to call or fold.'); event(st, { kind: 'check', id }); }
  else if (name === 'call') {
    if (L.canCheck) { event(st, { kind: 'check', id }); }
    else { const amt = putIn(st, id, L.toCall); event(st, { kind: 'call', id, amount: amt, allin: !!h.allin[id] }); }
  } else if (name === 'raise' || name === 'allin') {
    let to = name === 'allin' ? L.maxRaiseTo : Math.floor(Number(a.to));
    if (!(to > h.currentBet)) throw new Error('Raise to more than the current bet.');
    to = Math.min(to, L.maxRaiseTo);
    if (to < L.minRaiseTo && to < L.maxRaiseTo) throw new Error(`The minimum raise is to ${L.minRaiseTo}.`);
    const raiseBy = to - h.currentBet;
    putIn(st, id, to - h.bets[id]);
    if (raiseBy >= h.minRaise) { h.minRaise = raiseBy; h.capped = {}; for (const o of st.order) if (o !== id) h.acted[o] = false; }
    else { for (const o of st.order) if (o !== id && h.bets[o] < to) { if (h.acted[o]) h.capped[o] = true; h.acted[o] = false; } } // short all-in: must call, but players who already acted may not raise
    const wasBet = h.currentBet === 0;
    h.currentBet = Math.max(h.currentBet, h.bets[id]);
    event(st, { kind: wasBet ? 'bet' : 'raise', id, to: h.bets[id], allin: !!h.allin[id] });
  } else throw new Error('Unknown action.');
  h.acted[id] = true;
  if (live(st).length <= 1) return awardUncontested(st);
  if (roundDone(st)) return advanceStreet(st);
  st.toAct = nextFrom(st, st.toAct, o => canAct(st, o));
  schedule(st);
}

// ---- Computer players ------------------------------------------------------------
function equity(st, id, sims = 220) {
  const h = st.hand;
  const known = new Set([...h.holes[id], ...h.board].map(c => c.r + c.s));
  const pool = deck().filter(c => !known.has(c.r + c.s));
  const opps = live(st).filter(o => o !== id).length;
  let score = 0;
  for (let s = 0; s < sims; s++) {
    const p = shuffle(pool.slice());
    const board = [...h.board]; while (board.length < 5) board.push(p.pop());
    const mine = H.best([...h.holes[id], ...board]).score;
    let res = 1;
    for (let o = 0; o < opps; o++) { const c = H.cmp(H.best([p.pop(), p.pop(), ...board]).score, mine); if (c > 0) { res = 0; break; } if (c === 0) res = Math.min(res, 0.5); }
    score += res;
  }
  return score / sims;
}
function botDecide(st, id) {
  const h = st.hand, L = legal(st, id);
  const eq = equity(st, id, h.stage === 'preflop' ? 160 : 260);
  const pot = potTotal(st);
  const odds = L.toCall / (pot + L.toCall || 1);
  const bluff = rand(100) < 7;
  const strength = eq * (1 + (live(st).length - 2) * 0.12); // equity already accounts for opponents; small boost
  if (L.toCall === 0) {
    if ((strength > 0.68 || bluff) && L.canRaise) {
      const size = Math.round((pot * (0.5 + Math.random() * 0.5)) / st.blinds.bb) * st.blinds.bb;
      return { type: 'raise', to: Math.min(Math.max(L.minRaiseTo, h.currentBet + size), L.maxRaiseTo) };
    }
    return { type: 'check' };
  }
  if (strength > 0.82 && rand(3) && L.canRaise) return { type: 'raise', to: Math.min(Math.max(L.minRaiseTo, h.currentBet * 2 + pot * 0.3 | 0), L.maxRaiseTo) };
  if (eq > odds + 0.06 || (L.toCall <= st.blinds.bb && eq > 0.25) || bluff) return { type: 'call' };
  return { type: 'fold' };
}

module.exports = {
  id: 'poker',
  name: "Texas Hold'em",
  blurb: 'No-limit poker. Your cards stay on your phone; the table plays on the TV.',
  help: ['Everyone gets two secret cards. Five shared cards come out: 3 (the flop), then 1, then 1.', 'Each round: check, call, raise or fold. Make the best five-card hand, or make everyone else fold.', 'Lose all your chips and you’re out. Last one with chips wins (or most chips after the set number of hands).'],
  minPlayers: 1, maxPlayers: 8,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [
      { id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 4' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }, { value: 4, label: '4' }] },
      { id: 'chips', label: 'Starting chips', default: 1000, choices: [{ value: 500, label: '500' }, { value: 1000, label: '1,000' }, { value: 2500, label: '2,500' }] },
      { id: 'length', label: 'Game length', default: 'out', choices: [{ value: 'out', label: 'Last one standing' }, { value: 15, label: '15 hands' }, { value: 30, label: '30 hands' }] },
      { id: 'blinds', label: 'Blinds', default: 'rising', choices: [{ value: 'rising', label: 'Double every 8 hands' }, { value: 'fixed', label: 'Stay the same' }] },
    ],
    note: 'Blinds start at 10 / 20. Cards stay secret, so everyone plays from a phone.',
  },
  legal,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error("Texas Hold'em needs at least one player.");
    let nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 4 - seats.length) : Number(opts.bots);
    nb = Math.min(nb, 8 - seats.length);
    if (seats.length + nb < 2) throw new Error("Texas Hold'em needs at least 2 players — add a computer player.");
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const start = Number(opts.chips) || 1000;
    const st = {
      order, bots, chips: Object.fromEntries(order.map(id => [id, start])), startChips: start,
      blinds: { sb: 10, bb: 20 }, rising: opts.blinds !== 'fixed', maxHands: opts.length === 'out' || !opts.length ? 0 : Number(opts.length),
      button: rand(order.length) - 1, handNo: 0, hand: null, toAct: -1, busted: [], seq: 0, lastEvent: null, log: [], finished: false, betweenHands: false, runout: false,
    };
    if (st.button < 0) st.button = order.length - 1;
    startHand(st);
    return st;
  },

  tick(prev) {
    if (prev.finished) return { ...prev, wakeAt: null };
    const st = clone(prev);
    if (st.betweenHands) { st.betweenHands = false; startHand(st); return st; }
    if (st.runout) { advanceStreet(st); return st; }
    const cur = st.toAct >= 0 ? st.order[st.toAct] : null;
    if (cur && isBot(cur)) { doAction(st, cur, botDecide(st, cur)); return st; }
    st.wakeAt = null; return st;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (prev.betweenHands || prev.runout || prev.toAct < 0) throw new Error('Wait for the next deal.');
    if (prev.order[prev.toAct] !== pid) throw new Error("It's not your turn.");
    const st = clone(prev);
    doAction(st, pid, a);
    return st;
  },

  publicView(st) {
    const h = st.hand;
    const v = {
      game: 'poker', order: st.order, bots: st.bots, chips: st.chips, blinds: st.blinds, handNo: st.handNo, maxHands: st.maxHands,
      button: st.order[st.button], current: st.toAct >= 0 && !st.finished ? st.order[st.toAct] : null,
      board: h ? h.board : [], stage: h ? h.stage : null, pot: h ? potTotal(st) : 0,
      bets: h ? h.bets : {}, folded: h ? h.folded : {}, allin: h ? h.allin : {}, inHand: h ? h.inHand : {},
      sb: h?.sb, bb: h?.bb, currentBet: h ? h.currentBet : 0,
      showdown: h?.showdown || null, winners: h?.winners || null, busted: st.busted,
      lastEvent: st.lastEvent, log: st.log, seq: st.seq, betweenHands: st.betweenHands, nextAt: st.betweenHands ? st.wakeAt : null,
      finished: st.finished,
    };
    if (st.finished) {
      const best = Math.max(...st.order.map(id => st.chips[id]));
      v.results = st.order.map(id => ({ id, score: st.chips[id], win: st.chips[id] === best, label: `${st.chips[id].toLocaleString()} chips` })).sort((a, b) => b.score - a.score);
      v.resultNote = st.maxHands ? `After ${st.handNo} hands` : 'Last one standing';
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.order.includes(pid)) {
      v.you = pid;
      v.hole = st.hand?.holes[pid] || null;
      if (v.current === pid) v.legal = legal(st, pid);
      if (v.hole && st.hand.board.length >= 3) v.myHand = H.best([...v.hole, ...st.hand.board]).name;
    }
    return v;
  },
};
