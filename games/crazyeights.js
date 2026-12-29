// Crazy Eights — match the top card by suit or rank. Eights are wild and let you name the suit.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');
const { RANKS, SUITS, deck } = require('../lib/cards');

const SUIT_NAME = { s: 'Spades', h: 'Hearts', d: 'Diamonds', c: 'Clubs' };
const ROUND_BREAK_MS = 9000;
const points = (c) => c.r === '8' ? 50 : ['J', 'Q', 'K'].includes(c.r) ? 10 : c.r === 'A' ? 1 : Number(c.r);
const top = (st) => st.discard[st.discard.length - 1];
const canPlay = (st, c) => c.r === '8' || c.s === st.suit || c.r === top(st).r;
const handPts = (h) => h.reduce((a, c) => a + points(c), 0);

function newDeck(n) {
  let d = deck();
  if (n > 1) d = d.concat(deck().map(c => ({ ...c, id: c.id + 52 })));
  return shuffle(d);
}
function sortHand(h) {
  const so = { s: 0, h: 1, c: 2, d: 3 };
  return [...h].sort((a, b) => so[a.s] - so[b.s] || RANKS.indexOf(a.r) - RANKS.indexOf(b.r));
}
function event(st, e) { st.seq += 1; st.lastEvent = { ...e, seq: st.seq }; }
function drawOne(st, pid) {
  if (!st.deck.length) {
    if (st.discard.length < 2) return null;
    const keep = st.discard.pop();
    st.deck = shuffle(st.discard); st.discard = [keep];
  }
  const c = st.deck.pop(); st.hands[pid].push(c); return c;
}
function advance(st) { st.turn = (st.turn + 1) % st.order.length; st.drawn = false; st.botAt = null; }

function startRound(st) {
  st.deck = newDeck(st.decks); st.discard = []; st.hands = {};
  const n = st.order.length <= 2 ? 7 : 5;
  for (const id of st.order) { st.hands[id] = []; for (let i = 0; i < n; i++) drawOne(st, id); }
  let first = st.deck.pop();
  while (first.r === '8') { st.deck.unshift(first); first = st.deck.pop(); }
  st.discard.push(first); st.suit = first.s;
  st.turn = (st.round - 1) % st.order.length; st.drawn = false; st.stuck = 0; st.phase = 'play'; st.roundResult = null; st.botAt = null; st.nextAt = null;
  event(st, { kind: 'deal', round: st.round });
}
function endRound(st, winner, stalled) {
  const hands = {}; let pts = 0;
  for (const id of st.order) { hands[id] = sortHand(st.hands[id]); if (id !== winner) pts += handPts(st.hands[id]); }
  st.scores[winner] += pts; st.lastWinner = winner;
  st.roundResult = { winner, points: pts, hands, stalled: !!stalled, round: st.round };
  event(st, { kind: 'roundend', pid: winner, points: pts, stalled: !!stalled });
  if (!st.target || st.scores[winner] >= st.target) { st.finished = true; st.phase = 'done'; st.nextAt = null; }
  else { st.phase = 'roundend'; st.nextAt = Date.now() + ROUND_BREAK_MS; }
}
function playCard(st, pid, card, suit) {
  st.hands[pid] = st.hands[pid].filter(c => c.id !== card.id);
  st.discard.push(card);
  st.suit = card.r === '8' ? suit : card.s;
  st.stuck = 0;
  event(st, { kind: 'play', pid, card, suit: st.suit, left: st.hands[pid].length });
  if (!st.hands[pid].length) { endRound(st, pid); return; }
  advance(st);
}
function passTurn(st, pid) {
  st.stuck += 1;
  event(st, { kind: 'pass', pid });
  if (st.stuck >= st.order.length) {
    // nobody can move: the lightest hand wins the round
    let best = st.order[0];
    for (const id of st.order) if (handPts(st.hands[id]) < handPts(st.hands[best])) best = id;
    endRound(st, best, true); return;
  }
  advance(st);
}
function doDraw(st, pid) {
  let n = 0, got = null;
  if (st.draw === 'one') { got = drawOne(st, pid); if (got) n = 1; }
  else { while (!st.hands[pid].some(c => canPlay(st, c))) { got = drawOne(st, pid); if (!got) break; n++; } }
  event(st, { kind: 'draw', pid, n });
  if (st.hands[pid].some(c => canPlay(st, c))) st.drawn = st.draw === 'one'; // one-card mode: play it or pass
  else passTurn(st, pid);
}

// ---- Computer players ------------------------------------------------------------
function bestSuit(hand, avoid) {
  const n = { s: 0, h: 0, d: 0, c: 0 };
  for (const c of hand) if (c.r !== '8') n[c.s] += 1 + points(c) / 100;
  const ranked = Object.entries(n).sort((a, b) => b[1] - a[1]);
  if (ranked[0][1] === 0) { const opts = SUITS.filter(s => s !== avoid); return opts[rand(opts.length)]; }
  return ranked[0][0];
}
function botChoose(st, pid) {
  const hand = st.hands[pid];
  const playable = hand.filter(c => canPlay(st, c));
  if (!playable.length) return null;
  const plain = playable.filter(c => c.r !== '8');
  if (plain.length) {
    const score = (c) => hand.filter(h => h.s === c.s).length * 2 + points(c) / 5 + hand.filter(h => h.r === c.r && h.id !== c.id).length + Math.random();
    return plain.sort((a, b) => score(b) - score(a))[0];
  }
  return playable[0]; // only eights: play one now that we're stuck
}
function schedule(st) {
  if (st.finished) { st.wakeAt = null; return; }
  if (st.phase === 'roundend') { st.wakeAt = st.nextAt; return; }
  if (isBot(st.order[st.turn])) { if (!st.botAt) st.botAt = Date.now() + 800 + rand(800); st.wakeAt = st.botAt; }
  else { st.botAt = null; st.wakeAt = null; }
}

module.exports = {
  id: 'crazyeights',
  name: 'Crazy Eights',
  category: 'cards',
  blurb: 'Match the suit or number. Eights are wild. Be first out.',
  help: [
    'Play a card that matches the top card by suit or by number.',
    'An 8 is wild: play it any time and pick the new suit.',
    'Can’t play? Draw cards until you can.',
    'First to empty their hand wins the round and scores the cards left in other hands.',
    'Cards left score: 8 = 50, J Q K = 10, A = 1, others their number. Reach the target score to win.',
  ],
  minPlayers: 1,
  maxPlayers: 8,
  setup: {
    seatKinds: ['phone'],
    cpu: true,
    options: [
      { id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 3' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }, { value: 5, label: '5' }] },
      { id: 'target', label: 'Game length', default: 100, choices: [{ value: 0, label: 'Single round' }, { value: 100, label: 'First to 100' }, { value: 200, label: 'First to 200' }] },
      { id: 'draw', label: 'When you can’t play', default: 'until', choices: [{ value: 'until', label: 'Draw until you can' }, { value: 'one', label: 'Draw one, then pass' }] },
    ],
    note: 'Hands stay secret, so everyone plays from a phone. Two decks are used with more than 5 players.',
  },
  SUIT_NAME, canPlay, points,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Crazy Eights needs at least one player.');
    let nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 3 - seats.length) : Number(opts.bots);
    nb = Math.max(0, Math.min(nb, 8 - seats.length));
    if (seats.length + nb < 2) throw new Error('Crazy Eights needs at least 2 players — add a computer player.');
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const target = [0, 100, 200].includes(Number(opts.target)) && opts.target != null ? Number(opts.target) : 100;
    const st = {
      order, bots, decks: order.length > 5 ? 2 : 1, target, draw: opts.draw === 'one' ? 'one' : 'until',
      deck: [], discard: [], hands: {}, suit: null, turn: 0, drawn: false, stuck: 0, phase: 'play', round: 1,
      scores: Object.fromEntries(order.map(id => [id, 0])), lastWinner: null, roundResult: null,
      lastEvent: null, seq: 0, finished: false, botAt: null, nextAt: null, wakeAt: null,
    };
    startRound(st);
    schedule(st);
    return st;
  },

  tick(prev, now) {
    const st = clone(prev);
    if (st.finished) { st.wakeAt = null; return st; }
    if (st.phase === 'roundend') {
      if (st.nextAt && now >= st.nextAt - 20) { st.round += 1; startRound(st); }
    } else {
      const cur = st.order[st.turn];
      if (isBot(cur) && st.botAt && now >= st.botAt - 20) {
        st.botAt = null;
        const card = botChoose(st, cur);
        if (card) playCard(st, cur, card, card.r === '8' ? bestSuit(st.hands[cur].filter(c => c.id !== card.id), st.suit) : null);
        else if (st.drawn) passTurn(st, cur);
        else doDraw(st, cur);
      }
    }
    schedule(st);
    return st;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (prev.phase !== 'play') throw new Error('Next round is about to start.');
    if (prev.order[prev.turn] !== pid) throw new Error("It's not your turn.");
    const st = clone(prev);
    if (a.type === 'play') {
      const card = st.hands[pid].find(c => c.id === a.id);
      if (!card) throw new Error('That card is not in your hand.');
      if (!canPlay(st, card)) throw new Error(`That doesn’t match. Play a ${SUIT_NAME[st.suit].toLowerCase()} card, a ${top(st).r}, or an 8.`);
      if (card.r === '8' && !SUITS.includes(a.suit)) throw new Error('Pick a suit for your 8.');
      playCard(st, pid, card, a.suit);
    } else if (a.type === 'draw') {
      if (st.drawn) throw new Error('Play the card you drew, or pass.');
      if (st.hands[pid].some(c => canPlay(st, c))) throw new Error('You have a card you can play.');
      doDraw(st, pid);
    } else if (a.type === 'pass') {
      if (!st.drawn) throw new Error('Draw a card first.');
      passTurn(st, pid);
    } else throw new Error('Unknown action.');
    schedule(st);
    return st;
  },

  publicView(st) {
    const v = {
      game: 'crazyeights', order: st.order, bots: st.bots, current: st.finished || st.phase !== 'play' ? null : st.order[st.turn],
      top: top(st), suit: st.suit, deck: st.deck.length, counts: Object.fromEntries(st.order.map(id => [id, st.hands[id].length])),
      scores: st.scores, round: st.round, target: st.target, drawMode: st.draw, decks: st.decks, phase: st.phase,
      lastEvent: st.lastEvent, seq: st.seq, finished: st.finished, drawn: st.drawn,
      roundResult: st.roundResult, nextAt: st.phase === 'roundend' ? st.nextAt : null,
    };
    if (st.finished) {
      const best = Math.max(...st.order.map(id => st.scores[id]));
      v.results = st.order.map(id => ({ id, score: st.scores[id], win: st.target ? st.scores[id] === best : id === st.lastWinner, label: `${st.scores[id]} pts` }))
        .sort((a, b) => b.score - a.score);
      v.resultTitle = 'Crazy Eights';
    }
    return v;
  },

  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.hands[pid]) {
      v.you = pid;
      v.hand = sortHand(st.hands[pid]);
      const mine = !st.finished && st.phase === 'play' && st.order[st.turn] === pid;
      v.playable = mine ? st.hands[pid].filter(c => canPlay(st, c)).map(c => c.id) : [];
      v.canDraw = mine && !st.drawn && !v.playable.length;
      v.canPass = mine && st.drawn;
    }
    return v;
  },
};
