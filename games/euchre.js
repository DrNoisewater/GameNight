// Euchre — four players in two teams, 24 cards, bowers, order up / call trump, going alone, first team to 10.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');
const { deck } = require('../lib/cards');

const SUITS = ['s', 'h', 'd', 'c'];
const SUIT_NAME = { s: 'Spades', h: 'Hearts', d: 'Diamonds', c: 'Clubs' };
const TARGET = 10, NEXT_MS = 40000, TRICK_MS = 1700;
const MATE = { s: 'c', c: 's', h: 'd', d: 'h' };
const PLAIN = { A: 6, K: 5, Q: 4, J: 3, '10': 2, '9': 1 };
const team = (st, pid) => st.order.indexOf(pid) % 2;
const mod4 = (n) => (n + 4) % 4;
const isLeft = (c, t) => c.r === 'J' && c.s === MATE[t];
const effSuit = (c, t) => (t && isLeft(c, t) ? t : c.s);
// strength within the trick: trump (with bowers) > led suit
function power(c, t, led) {
  if (c.r === 'J' && c.s === t) return 100;
  if (isLeft(c, t)) return 99;
  if (c.s === t) return 50 + PLAIN[c.r];
  if (c.s === led) return PLAIN[c.r];
  return 0;
}
function event(st, e) { st.seq += 1; st.lastEvent = { ...e, seq: st.seq }; st.log.unshift(st.lastEvent); st.log = st.log.slice(0, 8); }
const seatAfter = (st, i) => { let j = mod4(i + 1); if (st.sitOut != null && j === st.sitOut) j = mod4(j + 1); return j; };

function deal(st) {
  const d = deck().filter(c => ['9', '10', 'J', 'Q', 'K', 'A'].includes(c.r));
  shuffle(d);
  for (const id of st.order) st.hands[id] = d.splice(0, 5);
  st.upcard = d.shift(); st.kitty = d;
  st.trump = null; st.maker = null; st.alone = false; st.sitOut = null;
  st.phase = 'bid1'; st.turn = mod4(st.dealer + 1); st.passes = 0; st.turnedDown = null;
  st.trick = []; st.lastTrick = null; st.tricks = Object.fromEntries(st.order.map(id => [id, 0])); st.trickNo = 0;
  st.result = null; st.ready = {}; st.nextAt = null;
}
function schedule(st) {
  if (st.finished) { st.wakeAt = null; return; }
  if (st.phase === 'scored') { st.wakeAt = st.nextAt; return; }
  if (st.phase === 'trickEnd') { st.wakeAt = Date.now() + TRICK_MS; return; }
  st.wakeAt = isBot(st.order[st.turn]) ? Date.now() + 1100 + rand(700) : null;
}
function legalCards(st, pid) {
  const hand = st.hands[pid];
  if (!st.trick.length) return hand;
  const led = effSuit(st.trick[0].card, st.trump);
  const follow = hand.filter(c => effSuit(c, st.trump) === led);
  return follow.length ? follow : hand;
}
function startPlay(st) {
  st.phase = 'play';
  st.turn = seatAfter(st, st.dealer);
  st.trick = [];
}
function setTrump(st, pid, suit, alone) {
  st.trump = suit; st.maker = pid; st.alone = !!alone;
  if (alone) { st.sitOut = mod4(st.order.indexOf(pid) + 2); }
  event(st, { kind: 'trump', by: pid, suit, alone: !!alone });
}
function completeTrick(st) {
  let best = null;
  const led = effSuit(st.trick[0].card, st.trump);
  for (const t of st.trick) { const p = power(t.card, st.trump, led); if (!best || p > best.p) best = { p, pid: t.pid }; }
  st.tricks[best.pid] += 1; st.trickNo += 1;
  st.lastTrick = { cards: st.trick, winner: best.pid };
  event(st, { kind: 'trick', winner: best.pid });
  st.phase = 'trickEnd'; st.turn = st.order.indexOf(best.pid);
}
function afterTrick(st) {
  if (st.trickNo >= 5) return scoreHand(st);
  st.phase = 'play'; st.trick = [];
}
function scoreHand(st) {
  const mt = team(st, st.maker);
  const won = st.order.reduce((a, id) => a + (team(st, id) === mt ? st.tricks[id] : 0), 0);
  let by = mt, pts, kind;
  if (won >= 5) { pts = st.alone ? 4 : 2; kind = st.alone ? 'alone' : 'march'; }
  else if (won >= 3) { pts = 1; kind = 'made'; }
  else { by = 1 - mt; pts = 2; kind = 'euchre'; }
  st.scores[by] += pts;
  st.result = { kind, by, pts, won, maker: st.maker, trump: st.trump, alone: st.alone };
  st.phase = 'scored'; st.trick = [];
  event(st, { kind: 'score', result: st.result });
  if (st.scores[by] >= TARGET) { st.finished = true; st.winner = by; } else st.nextAt = Date.now() + NEXT_MS;
}
function nextHand(st) { st.dealer = mod4(st.dealer + 1); st.handNo += 1; deal(st); event(st, { kind: 'deal', hand: st.handNo }); }

// ---- computer player ------------------------------------------------------
function suitScore(hand, t) {
  let s = 0;
  for (const c of hand) {
    if (c.r === 'J' && c.s === t) s += 3.2;
    else if (isLeft(c, t)) s += 2.6;
    else if (c.s === t) s += { A: 2, K: 1.5, Q: 1.1, '10': .8, '9': .6 }[c.r] || 0;
    else if (c.r === 'A') s += 1;
  }
  const n = hand.filter(c => effSuit(c, t) === t).length;
  return s + (n >= 3 ? 0.5 : 0);
}
const lowVal = (c, t) => power(c, t, null) + (c.s === t || isLeft(c, t) ? 0 : PLAIN[c.r] / 10);
function botStep(st, pid) {
  const hand = st.hands[pid], me = st.order.indexOf(pid);
  if (st.phase === 'bid1') {
    const need = me === st.dealer ? 5.6 : 6.4;
    const mateDealer = mod4(st.dealer + 2) === me;
    const sc = suitScore(me === st.dealer ? [...hand, st.upcard] : hand, st.upcard.s) - (mateDealer ? 0 : 0);
    if (sc >= need) return { type: 'order', alone: sc >= 10 };
    return { type: 'pass' };
  }
  if (st.phase === 'bid2') {
    let best = null;
    for (const s of SUITS) { if (s === st.turnedDown) continue; const sc = suitScore(hand, s); if (!best || sc > best.sc) best = { s, sc }; }
    if (best.sc >= 6.2 || me === st.dealer) return { type: 'call', suit: best.s, alone: best.sc >= 10 };
    return { type: 'pass' };
  }
  if (st.phase === 'discard') { const c = [...hand].sort((a, b) => lowVal(a, st.trump) - lowVal(b, st.trump))[0]; return { type: 'discard', card: c.id }; }
  // play
  const legal = legalCards(st, pid);
  const t = st.trump;
  if (!st.trick.length) {
    const trumps = legal.filter(c => effSuit(c, t) === t).sort((a, b) => power(b, t, null) - power(a, t, null));
    if (team(st, pid) === team(st, st.maker) && trumps.length && power(trumps[0], t, null) >= 99) return { type: 'play', card: trumps[0].id };
    const aces = legal.filter(c => c.r === 'A' && c.s !== t);
    if (aces.length) return { type: 'play', card: aces[0].id };
    if (trumps.length && team(st, pid) === team(st, st.maker) && trumps.length >= 2) return { type: 'play', card: trumps[0].id };
    return { type: 'play', card: [...legal].sort((a, b) => lowVal(a, t) - lowVal(b, t))[0].id };
  }
  const led = effSuit(st.trick[0].card, t);
  let win = null;
  for (const x of st.trick) { const p = power(x.card, t, led); if (!win || p > win.p) win = { p, pid: x.pid }; }
  const mateWinning = team(st, win.pid) === team(st, pid);
  const beaters = legal.filter(c => power(c, t, led) > win.p).sort((a, b) => power(a, t, led) - power(b, t, led));
  if (!mateWinning && beaters.length) return { type: 'play', card: beaters[0].id };
  return { type: 'play', card: [...legal].sort((a, b) => lowVal(a, t) - lowVal(b, t))[0].id };
}

function apply(st, pid, a) {
  const me = st.order.indexOf(pid);
  const hand = st.hands[pid];
  switch (a.type) {
    case 'pass': {
      if (st.phase === 'bid1') {
        event(st, { kind: 'pass', by: pid });
        st.passes += 1;
        if (st.passes >= 4) { st.turnedDown = st.upcard.s; st.phase = 'bid2'; st.passes = 0; st.turn = mod4(st.dealer + 1); event(st, { kind: 'turned' }); }
        else st.turn = mod4(st.turn + 1);
      } else if (st.phase === 'bid2') {
        if (me === st.dealer) throw new Error('The dealer has to name a suit.');
        event(st, { kind: 'pass', by: pid });
        st.turn = mod4(st.turn + 1);
      } else throw new Error("You can't pass now.");
      return;
    }
    case 'order': {
      if (st.phase !== 'bid1') throw new Error('Nothing to order up.');
      setTrump(st, pid, st.upcard.s, a.alone);
      if (st.sitOut === st.dealer) { startPlay(st); return; }
      st.hands[st.order[st.dealer]].push(st.upcard);
      st.phase = 'discard'; st.turn = st.dealer;
      return;
    }
    case 'call': {
      if (st.phase !== 'bid2') throw new Error('Not the naming round.');
      if (!SUITS.includes(a.suit) || a.suit === st.turnedDown) throw new Error('Pick a different suit from the turned-down card.');
      setTrump(st, pid, a.suit, a.alone);
      startPlay(st);
      return;
    }
    case 'discard': {
      if (st.phase !== 'discard') throw new Error('Nothing to discard.');
      const c = hand.find(x => x.id === a.card);
      if (!c) throw new Error('That card is not in your hand.');
      st.hands[pid] = hand.filter(x => x.id !== c.id);
      event(st, { kind: 'pickup', by: pid });
      startPlay(st);
      return;
    }
    case 'play': {
      if (st.phase !== 'play') throw new Error("It's not time to play a card.");
      const c = hand.find(x => x.id === a.card);
      if (!c) throw new Error('That card is not in your hand.');
      if (!legalCards(st, pid).some(x => x.id === c.id)) throw new Error('You have to follow suit.');
      st.hands[pid] = hand.filter(x => x.id !== c.id);
      st.trick.push({ pid, card: c });
      event(st, { kind: 'play', by: pid, card: c });
      const need = st.sitOut != null ? 3 : 4;
      if (st.trick.length >= need) completeTrick(st); else st.turn = seatAfter(st, me);
      return;
    }
    default: throw new Error('Unknown action.');
  }
}

module.exports = {
  id: 'euchre', name: 'Euchre', category: 'cards',
  blurb: 'Partners, bowers and a bold trump call. First team to 10.',
  help: [
    'Four players in two teams (partners sit opposite). Each hand has five tricks; the highest trump wins, or else the highest card of the suit led.',
    'Trump order: the jack of trump (right bower), the other jack of the same colour (left bower), then A K Q 10 9.',
    'In the first round, order the turned-up card\'s suit as trump or pass. In the second round, name a different suit. The dealer must name one.',
    'The team that called trump needs 3 tricks for 1 point, all 5 for 2. If they fall short they are euchred and the others score 2.',
    'Go alone for a bigger score: your partner sits out, and taking all 5 tricks scores 4. First team to 10 wins.',
  ],
  minPlayers: 1, maxPlayers: 4,
  setup: { seatKinds: ['phone'], cpu: true, note: 'Computer players fill the empty seats. With two phones, you are partners.' },
  SUIT_NAME, TARGET, effSuit, power,

  create(seats) {
    if (!seats.length) throw new Error('Euchre needs at least one player.');
    if (seats.length > 4) throw new Error('Euchre is for up to four players.');
    const bots = makeBots(4 - seats.length, null);
    // humans take seats 0, 2, 1, 3 so two people are partners
    const slots = [0, 2, 1, 3], order = new Array(4);
    shuffle(seats.slice()).forEach((id, i) => { order[slots[i]] = id; });
    bots.forEach((b, i) => { order[slots[seats.length + i]] = b.id; });
    const st = { order, bots, hands: {}, scores: [0, 0], dealer: rand(4), handNo: 1, seq: 0, lastEvent: null, log: [], finished: false, wakeAt: null };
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
    apply(st, cur, botStep(st, cur));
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
      game: 'euchre', order: st.order, bots: st.bots, current: st.finished || st.phase === 'scored' || st.phase === 'trickEnd' ? null : st.order[st.turn], phase: st.phase,
      dealer: st.order[st.dealer], scores: st.scores, target: TARGET, handNo: st.handNo,
      trump: st.trump, maker: st.maker, alone: st.alone, sitOut: st.sitOut != null ? st.order[st.sitOut] : null,
      upcard: st.phase === 'bid1' || st.phase === 'discard' ? st.upcard : null, turnedDown: st.turnedDown,
      trick: st.trick, lastTrick: st.phase === 'trickEnd' ? st.lastTrick : null, tricks: st.tricks, trickNo: st.trickNo,
      counts: Object.fromEntries(st.order.map(id => [id, st.hands[id].length])), lastEvent: st.lastEvent, log: st.log, seq: st.seq,
      finished: st.finished, ready: st.ready, nextAt: st.phase === 'scored' && !st.finished ? st.nextAt : null, teams: Object.fromEntries(st.order.map((id, i) => [id, i % 2])),
    };
    if (st.result) v.result = st.result;
    if (st.finished) {
      v.results = st.order.map((id, i) => ({ id, score: st.scores[i % 2], win: i % 2 === st.winner, label: `Team ${i % 2 + 1} · ${st.scores[i % 2]}` })).sort((a, b) => b.score - a.score);
      v.resultTitle = `Team ${st.winner + 1} wins!`;
      v.resultNote = `Final score ${st.scores[0]} to ${st.scores[1]}.`;
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    const hand = st.hands[pid];
    if (!hand) return v;
    v.you = pid; v.hand = hand;
    if (st.phase === 'play' && st.order[st.turn] === pid) v.legal = legalCards(st, pid).map(c => c.id);
    return v;
  },
};
