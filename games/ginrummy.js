// Gin Rummy — two players, draw and discard, knock at 10 or less, gin bonus, undercut, layoffs, first to 100.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');
const { deck } = require('../lib/cards');
const G = require('../lib/ginutil');

const TARGET = 100, GIN_BONUS = 25, UNDERCUT_BONUS = 25, GAME_BONUS = 100, BOX_BONUS = 25, NEXT_MS = 45000;
const other = (st, pid) => st.order.find(id => id !== pid);
function event(st, e) { st.seq += 1; st.lastEvent = { ...e, seq: st.seq }; st.log.unshift(st.lastEvent); st.log = st.log.slice(0, 8); }

function deal(st) {
  const d = deck();
  for (const id of st.order) st.hands[id] = d.splice(0, 10);
  st.discard = [d.pop()];
  st.stock = d;
  const first = other(st, st.order[st.dealer]);
  st.turn = first; st.phase = 'upcard'; st.upPass = 0; st.stockOnly = false; st.takenId = null;
  st.knock = null; st.result = null; st.ready = {}; st.nextAt = null;
}

function schedule(st) {
  if (st.finished) { st.wakeAt = null; return; }
  if (st.phase === 'scored') { st.wakeAt = st.nextAt; return; }
  st.wakeAt = isBot(st.turn) ? Date.now() + (st.phase === 'layoff' ? 2200 : 1300) + rand(800) : null;
}

function startNextHand(st) {
  st.dealer = (st.dealer + 1) % 2; st.handNo += 1;
  deal(st);
  event(st, { kind: 'deal', hand: st.handNo });
}

function finishHand(st, kind, by) {
  const res = { kind, by, delta: Object.fromEntries(st.order.map(id => [id, 0])), dw: {} };
  if (kind !== 'draw') {
    const opp = other(st, by);
    const K = st.knock.dw, O = G.deadwood(st.hands[opp]);
    res.dw = { [by]: K, [opp]: O };
    const oppArr = G.arrange(st.hands[opp]);
    res.oppArr = { melds: oppArr.melds, dead: oppArr.dead };
    if (kind === 'gin') { res.delta[by] = GIN_BONUS + O; }
    else if (K < O) { res.delta[by] = O - K; res.kind = 'knock'; }
    else { res.kind = 'undercut'; res.by = opp; res.delta[opp] = UNDERCUT_BONUS + (K - O); res.knocker = by; }
    st.scores[res.by] += res.delta[res.by];
    st.wins[res.by] += 1;
  }
  st.result = res; st.phase = 'scored';
  event(st, { kind: 'score', result: { kind: res.kind, by: res.by, delta: res.delta } });
  const hit = st.order.find(id => st.scores[id] >= TARGET);
  if (hit) {
    st.finished = true; st.winner = hit;
    st.final = {};
    for (const id of st.order) st.final[id] = { line: st.scores[id], box: BOX_BONUS * st.wins[id], game: id === hit ? GAME_BONUS : 0 };
    for (const id of st.order) st.final[id].total = st.final[id].line + st.final[id].box + st.final[id].game;
  } else st.nextAt = Date.now() + NEXT_MS;
}

function doKnock(st, pid, cardId) {
  const hand = st.hands[pid];
  const card = hand.find(c => c.id === cardId);
  st.hands[pid] = hand.filter(c => c.id !== cardId);
  st.discard.push(card);
  const arr = G.arrange(st.hands[pid]);
  const gin = arr.dw === 0;
  st.knock = { by: pid, gin, melds: arr.melds, dead: arr.dead, dw: arr.dw, laid: [] };
  event(st, { kind: gin ? 'gin' : 'knock', by: pid, dw: arr.dw, card });
  if (gin) finishHand(st, 'gin', pid);
  else { st.phase = 'layoff'; st.turn = other(st, pid); }
}
function layoff(st, pid, cardId, mi) {
  const hand = st.hands[pid];
  const card = hand.find(c => c.id === cardId);
  const meld = st.knock.melds[mi];
  st.hands[pid] = hand.filter(c => c.id !== cardId);
  meld.cards = G.sortCards([...meld.cards, card]);
  st.knock.laid.push(cardId);
  event(st, { kind: 'layoff', by: pid, card, meld: mi });
}
function autoLayoff(st, pid) {
  for (;;) {
    let moved = false;
    const base = G.deadwood(st.hands[pid]);
    for (const c of st.hands[pid]) {
      const mi = st.knock.melds.findIndex(m => G.fits(c, m));
      if (mi < 0) continue;
      const after = G.deadwood(st.hands[pid].filter(x => x.id !== c.id));
      if (after < base) { layoff(st, pid, c.id, mi); moved = true; break; }
    }
    if (!moved) return;
  }
}

function afterDiscard(st, pid) {
  if (st.stock.length <= 2) { finishHand(st, 'draw'); return; }
  st.turn = other(st, pid); st.phase = 'draw'; st.takenId = null;
}

// ---- computer player -------------------------------------------------------
function botWants(st, pid, card) {
  const hand = st.hands[pid];
  const h11 = [...hand, card];
  const arr = G.arrange(h11);
  const inMeld = arr.melds.some(m => m.cards.some(c => c.id === card.id));
  const bd = G.bestDiscard(h11, card.id);
  return inMeld && bd && bd.dw <= G.deadwood(hand);
}
function botStep(st, pid) {
  const top = st.discard[st.discard.length - 1];
  if (st.phase === 'upcard') return botWants(st, pid, top) ? { type: 'take' } : { type: 'pass' };
  if (st.phase === 'draw') return !st.stockOnly && botWants(st, pid, top) ? { type: 'drawDiscard' } : { type: 'drawStock' };
  if (st.phase === 'discard') {
    const bd = G.bestDiscard(st.hands[pid], st.takenId);
    if (bd.dw === 0 || bd.dw <= 7 || (bd.dw <= 10 && st.stock.length < 12)) return { type: 'knock', card: bd.card.id };
    return { type: 'discard', card: bd.card.id };
  }
  if (st.phase === 'layoff') return { type: 'layoffAll' };
  return null;
}
function apply(st, pid, a) {
  const top = st.discard[st.discard.length - 1];
  switch (a.type) {
    case 'take': case 'pass':
      if (st.phase !== 'upcard') throw new Error('Not the upcard stage.');
      if (a.type === 'take') {
        st.hands[pid].push(st.discard.pop()); st.takenId = top.id; st.phase = 'discard';
        event(st, { kind: 'draw', by: pid, from: 'discard', card: top });
      } else {
        event(st, { kind: 'pass', by: pid });
        st.upPass += 1;
        if (st.upPass >= 2) { st.turn = other(st, st.order[st.dealer]); st.phase = 'draw'; st.stockOnly = true; }
        else st.turn = other(st, pid);
      }
      return;
    case 'drawStock':
      if (st.phase !== 'draw') throw new Error('You already drew.');
      st.hands[pid].push(st.stock.pop()); st.phase = 'discard'; st.takenId = null; st.stockOnly = false;
      event(st, { kind: 'draw', by: pid, from: 'stock' });
      return;
    case 'drawDiscard':
      if (st.phase !== 'draw') throw new Error('You already drew.');
      if (st.stockOnly) throw new Error('After two passes the first draw has to come from the stock.');
      st.hands[pid].push(st.discard.pop()); st.phase = 'discard'; st.takenId = top.id;
      event(st, { kind: 'draw', by: pid, from: 'discard', card: top });
      return;
    case 'discard': case 'knock': {
      if (st.phase !== 'discard') throw new Error('Draw a card first.');
      const card = st.hands[pid].find(c => c.id === a.card);
      if (!card) throw new Error('Pick a card from your hand.');
      if (card.id === st.takenId) throw new Error("You can't throw back the card you just took.");
      if (a.type === 'knock') {
        if (G.deadwood(st.hands[pid].filter(c => c.id !== card.id)) > 10) throw new Error('You need 10 or less deadwood to knock.');
        doKnock(st, pid, card.id);
      } else {
        st.hands[pid] = st.hands[pid].filter(c => c.id !== card.id);
        st.discard.push(card);
        event(st, { kind: 'discard', by: pid, card });
        afterDiscard(st, pid);
      }
      return;
    }
    case 'layoff': {
      if (st.phase !== 'layoff') throw new Error('No layoffs right now.');
      const card = st.hands[pid].find(c => c.id === a.card);
      const meld = st.knock.melds[a.meld];
      if (!card || !meld || !G.fits(card, meld)) throw new Error("That card doesn't fit there.");
      layoff(st, pid, card.id, a.meld);
      return;
    }
    case 'layoffAll': case 'done':
      if (st.phase !== 'layoff') throw new Error('No layoffs right now.');
      if (a.type === 'layoffAll') autoLayoff(st, pid);
      if (a.type === 'done') finishHand(st, st.knock.gin ? 'gin' : 'knock', st.knock.by);
      return;
    default: throw new Error('Unknown action.');
  }
}

module.exports = {
  id: 'ginrummy', name: 'Gin Rummy', category: 'cards',
  blurb: 'Draw, discard and knock — a classic two-player rummy to 100.',
  help: [
    'Make melds: three or four of a kind, or three or more in a row of one suit. Unmatched cards are deadwood (Ace 1, face cards 10).',
    'Each turn draw from the stock or the discard pile, then discard one card.',
    'Knock when your deadwood is 10 or less. Your opponent may lay off cards onto your melds. Lower deadwood scores the difference.',
    'Go gin (no deadwood) for a 25 bonus. If your opponent ties or beats your knock, that is an undercut: they score 25 plus the difference.',
    'First to 100 wins, with a bonus for the game and for every hand won.',
  ],
  minPlayers: 1, maxPlayers: 2,
  setup: { seatKinds: ['phone'], cpu: true, note: 'Play a friend on two phones, or alone against the computer.' },
  TARGET,

  create(seats) {
    if (!seats.length) throw new Error('Gin Rummy needs at least one player.');
    if (seats.length > 2) throw new Error('Gin Rummy is for two players.');
    const bots = makeBots(2 - seats.length, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const st = { order, bots, hands: {}, scores: {}, wins: {}, handNo: 1, dealer: 0, seq: 0, lastEvent: null, log: [], finished: false, wakeAt: null };
    for (const id of order) { st.scores[id] = 0; st.wins[id] = 0; }
    deal(st);
    event(st, { kind: 'deal', hand: 1 });
    schedule(st);
    return st;
  },
  tick(prev) {
    if (prev.finished) return { ...prev, wakeAt: null };
    const st = clone(prev);
    if (st.phase === 'scored') { startNextHand(st); schedule(st); return st; }
    if (!isBot(st.turn)) { st.wakeAt = null; return st; }
    const a = botStep(st, st.turn);
    if (a) {
      const who = st.turn;
      apply(st, who, a);
      // a computer opponent finishes their layoffs in one go, then ends the hand
      if (a.type === 'layoffAll') apply(st, who, { type: 'done' });
    }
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
      if (st.order.every(id => isBot(id) || st.ready[id])) startNextHand(st);
      schedule(st);
      return st;
    }
    if (st.turn !== pid) throw new Error("It's not your turn.");
    apply(st, pid, a);
    schedule(st);
    return st;
  },
  publicView(st) {
    const v = {
      game: 'ginrummy', order: st.order, bots: st.bots, current: st.finished || st.phase === 'scored' ? null : st.turn, phase: st.phase,
      scores: st.scores, wins: st.wins, handNo: st.handNo, dealer: st.order[st.dealer], target: TARGET,
      stock: st.stock.length, discardTop: st.discard.slice(-3), discardCount: st.discard.length,
      counts: Object.fromEntries(st.order.map(id => [id, st.hands[id].length])),
      lastEvent: st.lastEvent, log: st.log, seq: st.seq, finished: st.finished, stockOnly: st.stockOnly, upPass: st.upPass,
      nextAt: st.phase === 'scored' && !st.finished ? st.nextAt : null, ready: st.ready,
    };
    if (st.knock) {
      const by = st.knock.by, opp = other(st, by);
      const oppArr = st.result?.oppArr || G.arrange(st.hands[opp]);
      v.reveal = {
        by, gin: st.knock.gin, laid: st.knock.laid,
        hands: { [by]: { melds: st.knock.melds, dead: st.knock.dead }, [opp]: { melds: oppArr.melds, dead: oppArr.dead } },
        dw: { [by]: st.knock.dw, [opp]: G.deadwood(st.hands[opp]) },
      };
    }
    if (st.result) v.result = st.result;
    if (st.finished) {
      v.final = st.final;
      v.results = st.order.map(id => ({ id, score: st.final[id].total, win: id === st.winner, label: `${st.final[id].total}` })).sort((a, b) => b.score - a.score);
      v.resultNote = `Game bonus ${GAME_BONUS} plus ${BOX_BONUS} for each hand won.`;
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    const hand = st.hands[pid];
    if (!hand) return v;
    v.you = pid;
    const arr = G.arrange(hand);
    v.hand = [...arr.melds.flatMap(m => m.cards), ...arr.dead];
    v.melds = arr.melds.map(m => m.cards.map(c => c.id));
    v.dw = arr.dw;
    if (st.phase === 'discard' && st.turn === pid) {
      v.takenId = st.takenId;
      v.after = {};
      for (const c of hand) v.after[c.id] = G.deadwood(hand.filter(x => x.id !== c.id));
      const bd = G.bestDiscard(hand, st.takenId);
      v.suggest = bd.card.id; v.dw = bd.dw;
    }
    if (st.phase === 'layoff' && st.turn === pid) {
      v.layoffs = hand.map(c => ({ id: c.id, melds: st.knock.melds.map((m, i) => G.fits(c, m) ? i : -1).filter(i => i >= 0) })).filter(x => x.melds.length);
    }
    return v;
  },
};
