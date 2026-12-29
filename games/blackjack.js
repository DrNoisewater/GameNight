// Blackjack — 1-7 players against the dealer on the TV. Six-deck shoe, dealer stands on all 17s.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');
const { deck } = require('../lib/cards');

const DECKS = 6, MIN_BET = 10, MAX_BET = 500, BET_MS = 30000, TURN_MS = 45000, STEP_MS = 1000, PAYOUT_MS = 7000, MAX_HANDS = 4;

function newShoe() { let s = []; for (let i = 0; i < DECKS; i++) s = s.concat(deck().map(c => ({ r: c.r, s: c.s }))); return shuffle(s); }
const cardVal = (r) => (r === 'A' ? 11 : ['J', 'Q', 'K', '10'].includes(r) ? 10 : Number(r));
function score(cards) {
  let t = 0, aces = 0;
  for (const c of cards) { t += cardVal(c.r); if (c.r === 'A') aces++; }
  while (t > 21 && aces) { t -= 10; aces--; }
  return { total: t, soft: aces > 0 };
}
const isBJ = (cards) => cards.length === 2 && score(cards).total === 21;
const maxBetFor = (chips) => Math.min(MAX_BET, Math.floor(chips / 10) * 10);

function ev(st, e) { st.seq += 1; st.lastEvent = { ...e, seq: st.seq }; }
function draw(st) { if (!st.shoe.length) st.shoe = newShoe(); return st.shoe.pop(); }
function wake(st, ms) { st.wakeAt = Date.now() + ms; }

// ---- computer player -------------------------------------------------------
function botBet(st, id) {
  const c = st.chips[id];
  const pct = [0.04, 0.06, 0.1][rand(3)];
  return Math.max(MIN_BET, Math.min(200, maxBetFor(c), Math.floor(c * pct / 10) * 10));
}
function botChoice(st, pid, h) {
  const hand = st.hands[pid][h], cards = hand.cards, up = cardVal(st.dealer.cards[0].r);
  const { total, soft } = score(cards);
  const canDouble = cards.length === 2 && st.chips[pid] >= hand.bet;
  const canSplit = cards.length === 2 && cards[0].r === cards[1].r && st.chips[pid] >= hand.bet && st.hands[pid].length < MAX_HANDS;
  if (canSplit) {
    const v = cardVal(cards[0].r);
    if (v === 11 || v === 8) return 'split';
    if ([2, 3, 7].includes(v) && up <= 7) return 'split';
    if (v === 6 && up <= 6) return 'split';
    if (v === 9 && ![7, 10, 11].includes(up)) return 'split';
  }
  if (soft) {
    if (canDouble && total >= 15 && total <= 18 && up >= 4 && up <= 6) return 'double';
    if (total <= 17 || (total === 18 && up >= 9)) return 'hit';
    return 'stand';
  }
  if (canDouble && (total === 11 || (total === 10 && up <= 9) || (total === 9 && up >= 3 && up <= 6))) return 'double';
  if (total >= 17) return 'stand';
  if (total >= 13) return up <= 6 ? 'stand' : 'hit';
  if (total === 12) return up >= 4 && up <= 6 ? 'stand' : 'hit';
  return 'hit';
}

// ---- round flow ------------------------------------------------------------
function placeBet(st, id, amt) { st.chips[id] -= amt; st.bets[id] = amt; st.lastBet[id] = amt; }

function startRound(st) {
  st.round += 1;
  if (st.shoe.length < 78) { st.shoe = newShoe(); st.reshuffled = st.round; }
  st.seated = st.order.filter(id => st.chips[id] >= MIN_BET);
  st.hands = {}; st.bets = {}; st.net = {}; st.dealer = { cards: [], hidden: true };
  st.turn = null; st.phase = 'bet'; st.ends = Date.now() + BET_MS;
  for (const id of st.seated) st.bets[id] = null;
  for (const id of st.seated) if (isBot(id)) placeBet(st, id, botBet(st, id));
  ev(st, { kind: 'round' });
  if (st.seated.every(id => st.bets[id] != null)) deal(st);
  else st.wakeAt = st.ends;
}

function deal(st) {
  const ids = st.seated;
  for (const id of ids) st.hands[id] = [{ cards: [], bet: st.bets[id], state: 'play', doubled: false, split: false, result: null, pay: 0 }];
  for (const id of ids) st.hands[id][0].cards.push(draw(st));
  st.dealer.cards.push(draw(st));
  for (const id of ids) st.hands[id][0].cards.push(draw(st));
  st.dealer.cards.push(draw(st));
  st.phase = 'play'; st.ends = null;
  ev(st, { kind: 'deal' });
  if (isBJ(st.dealer.cards)) { st.dealer.hidden = false; settle(st); return; }
  for (const id of ids) { const h = st.hands[id][0]; if (isBJ(h.cards)) h.state = 'bj'; }
  nextTurn(st);
}

function nextTurn(st) {
  for (const pid of st.seated) {
    const hands = st.hands[pid];
    for (let h = 0; h < hands.length; h++) {
      if (hands[h].state !== 'play') continue;
      if (score(hands[h].cards).total >= 21) { hands[h].state = 'stand'; continue; }
      st.turn = { pid, h };
      st.ends = Date.now() + TURN_MS;
      wake(st, isBot(pid) ? 1100 + rand(500) : TURN_MS);
      return;
    }
  }
  startDealer(st);
}

function startDealer(st) {
  st.phase = 'dealer'; st.turn = null; st.ends = null;
  wake(st, STEP_MS + 200);
}
function dealerStep(st) {
  if (st.dealer.hidden) { st.dealer.hidden = false; ev(st, { kind: 'reveal' }); wake(st, STEP_MS); return; }
  const live = st.seated.some(id => st.hands[id].some(h => h.state === 'stand'));
  if (live && score(st.dealer.cards).total < 17) { st.dealer.cards.push(draw(st)); ev(st, { kind: 'dealerhit' }); wake(st, STEP_MS); return; }
  settle(st);
}

function settle(st) {
  const d = score(st.dealer.cards).total, dBJ = isBJ(st.dealer.cards);
  for (const id of st.seated) {
    let net = 0;
    for (const h of st.hands[id]) {
      const t = score(h.cards).total;
      let pay = 0, res;
      if (h.state === 'bj') { if (dBJ) { res = 'push'; pay = h.bet; } else { res = 'blackjack'; pay = h.bet * 2.5; } }
      else if (h.state === 'bust' || t > 21) { res = 'lose'; }
      else if (dBJ) { res = 'lose'; }
      else if (d > 21 || t > d) { res = 'win'; pay = h.bet * 2; }
      else if (t === d) { res = 'push'; pay = h.bet; }
      else res = 'lose';
      h.result = res; h.pay = pay; st.chips[id] += pay; net += pay - h.bet;
    }
    st.net[id] = net;
  }
  st.phase = 'payout'; st.turn = null; st.ends = Date.now() + PAYOUT_MS; st.wakeAt = st.ends;
  ev(st, { kind: 'settle' });
}

function afterPayout(st) {
  const humans = st.order.filter(id => !isBot(id) && st.chips[id] >= MIN_BET);
  if (st.round >= st.rounds || !humans.length) { st.phase = 'over'; st.finished = true; st.wakeAt = null; st.ends = null; ev(st, { kind: 'over' }); return; }
  startRound(st);
}

function play(st, pid, type) {
  const hands = st.hands[pid], h = st.turn.h, hand = hands[h];
  if (type === 'hit') {
    hand.cards.push(draw(st));
    const t = score(hand.cards).total;
    if (t > 21) hand.state = 'bust'; else if (t === 21) hand.state = 'stand';
    ev(st, { kind: t > 21 ? 'bust' : 'hit', pid });
  } else if (type === 'stand') {
    hand.state = 'stand'; ev(st, { kind: 'stand', pid });
  } else if (type === 'double') {
    if (hand.cards.length !== 2) throw new Error('You can only double on your first two cards.');
    if (st.chips[pid] < hand.bet) throw new Error("You don't have enough chips to double.");
    st.chips[pid] -= hand.bet; hand.bet *= 2; hand.doubled = true;
    hand.cards.push(draw(st));
    hand.state = score(hand.cards).total > 21 ? 'bust' : 'stand';
    ev(st, { kind: 'double', pid });
  } else if (type === 'split') {
    const [a, b] = hand.cards;
    if (hand.cards.length !== 2 || a.r !== b.r) throw new Error('You can only split a pair.');
    if (hands.length >= MAX_HANDS) throw new Error('You can split up to four hands.');
    if (st.chips[pid] < hand.bet) throw new Error("You don't have enough chips to split.");
    st.chips[pid] -= hand.bet;
    const second = { cards: [b], bet: hand.bet, state: 'play', doubled: false, split: true, result: null, pay: 0 };
    hand.cards = [a]; hand.split = true;
    hand.cards.push(draw(st)); second.cards.push(draw(st));
    if (a.r === 'A') { hand.state = 'stand'; second.state = 'stand'; }
    hands.splice(h + 1, 0, second);
    ev(st, { kind: 'split', pid });
  } else throw new Error('Unknown action.');
  nextTurn(st);
}

module.exports = {
  id: 'blackjack',
  name: 'Blackjack',
  category: 'cards',
  blurb: 'Beat the dealer to 21 with a stack of chips on the line.',
  help: [
    'Place a bet, then get two cards. Get closer to 21 than the dealer without going over.',
    'Hit to take a card, Stand to stop, Double to double your bet for exactly one more card, Split a pair into two hands.',
    'Aces count 1 or 11; face cards are 10. A first-two-cards 21 is Blackjack and pays 3 to 2.',
    'The dealer must draw to 16 and stands on every 17. No insurance.',
    'Most chips after the last round wins. Run out of chips and you sit out.',
  ],
  minPlayers: 1, maxPlayers: 7,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [
      { id: 'rounds', label: 'Rounds', default: 10, choices: [{ value: 5, label: '5' }, { value: 10, label: '10' }, { value: 15, label: '15' }, { value: 20, label: '20' }] },
      { id: 'bankroll', label: 'Starting chips', default: 1000, choices: [{ value: 500, label: '500' }, { value: 1000, label: '1,000' }, { value: 2500, label: '2,500' }] },
      { id: 'bots', label: 'Computer players', default: 0, choices: [{ value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }] },
    ],
    note: 'Your cards are on your phone and on the TV. Bets are 10 to 500 chips.',
  },

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Blackjack needs at least one player.');
    const nb = Math.max(0, Math.min(Number(opts.bots) || 0, 7 - seats.length));
    const bots = makeBots(nb, null);
    const order = [...seats, ...bots.map(b => b.id)];
    const bankroll = Number(opts.bankroll) || 1000;
    const st = {
      order, bots, shoe: newShoe(), chips: {}, lastBet: {}, rounds: Number(opts.rounds) || 10, round: 0, phase: 'bet',
      seated: [], bets: {}, hands: {}, net: {}, dealer: { cards: [], hidden: true }, turn: null, ends: null, seq: 0, lastEvent: null,
      reshuffled: 0, finished: false, wakeAt: null,
    };
    for (const id of order) { st.chips[id] = bankroll; st.lastBet[id] = 0; }
    startRound(st);
    return st;
  },

  tick(prev) {
    if (prev.finished) return { ...prev, wakeAt: null };
    const st = clone(prev);
    st.wakeAt = null;
    if (st.phase === 'bet') {
      for (const id of st.seated) if (st.bets[id] == null) placeBet(st, id, Math.max(MIN_BET, Math.min(st.lastBet[id] || MIN_BET, maxBetFor(st.chips[id]))));
      deal(st);
    } else if (st.phase === 'play' && st.turn) {
      const { pid, h } = st.turn;
      play(st, pid, isBot(pid) ? botChoice(st, pid, h) : 'stand');
    } else if (st.phase === 'dealer') dealerStep(st);
    else if (st.phase === 'payout') afterPayout(st);
    return st;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    const st = clone(prev);
    if (a.type === 'bet') {
      if (st.phase !== 'bet') throw new Error('Betting is closed.');
      if (!st.seated.includes(pid)) throw new Error("You're out of chips.");
      if (st.bets[pid] != null) throw new Error('Your bet is already in.');
      const amt = Number(a.amount);
      if (!Number.isInteger(amt) || amt % 10 || amt < MIN_BET) throw new Error(`Bets start at ${MIN_BET} chips, in tens.`);
      if (amt > maxBetFor(st.chips[pid])) throw new Error(amt > MAX_BET ? `The table limit is ${MAX_BET}.` : "You don't have that many chips.");
      placeBet(st, pid, amt);
      ev(st, { kind: 'bet', pid });
      if (st.seated.every(id => st.bets[id] != null)) deal(st);
      return st;
    }
    if (!['hit', 'stand', 'double', 'split'].includes(a.type)) throw new Error('Unknown action.');
    if (st.phase !== 'play' || !st.turn) throw new Error('Wait for the cards to be dealt.');
    if (st.turn.pid !== pid) throw new Error("It's not your turn.");
    play(st, pid, a.type);
    return st;
  },

  publicView(st) {
    const dv = score(st.dealer.cards.slice(0, st.dealer.hidden ? 1 : undefined));
    const v = {
      game: 'blackjack', order: st.order, bots: st.bots, phase: st.phase, round: st.round, rounds: st.rounds, seated: st.seated,
      chips: st.chips, bets: st.bets, net: st.net, shoe: st.shoe.length, reshuffled: st.reshuffled,
      dealer: { cards: st.dealer.hidden && st.dealer.cards.length > 1 ? [st.dealer.cards[0], null] : st.dealer.cards, hidden: st.dealer.hidden, total: st.dealer.cards.length ? dv.total : 0, soft: dv.soft, bj: !st.dealer.hidden && isBJ(st.dealer.cards) },
      hands: Object.fromEntries(Object.entries(st.hands).map(([id, hs]) => [id, hs.map(h => {
        const s = score(h.cards);
        return { cards: h.cards, bet: h.bet, state: h.state, result: h.result, pay: h.pay, doubled: h.doubled, total: s.total, soft: s.soft };
      })])),
      turn: st.turn, ends: st.ends, lastEvent: st.lastEvent, seq: st.seq, finished: st.finished,
      rules: { minBet: MIN_BET, maxBet: MAX_BET },
    };
    if (st.finished) {
      const best = Math.max(...st.order.map(id => st.chips[id]));
      v.results = st.order.map(id => ({ id, score: st.chips[id], win: st.chips[id] === best, label: `${st.chips[id]} chips` })).sort((a, b) => b.score - a.score);
      v.resultNote = st.round >= st.rounds ? `After ${st.rounds} rounds.` : 'Everyone ran out of chips.';
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.order.includes(pid)) v.you = pid;
    return v;
  },
  _score: score,
};
