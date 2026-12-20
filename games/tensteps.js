// Ten Steps — a phase rummy: complete ten laydowns in order, hit on laid groups, first to finish step ten wins.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');
const R = require('../lib/tenstepsrules');

const NEXT_MS = 45000;
const nextIdx = (st, i) => (i + 1) % st.order.length;
function event(st, e) { st.seq += 1; st.lastEvent = { ...e, seq: st.seq }; st.log.unshift(st.lastEvent); st.log = st.log.slice(0, 8); }

function deal(st) {
  st.deck = R.newDeck();
  for (const id of st.order) { st.hands[id] = st.deck.splice(0, 10); st.laid[id] = false; st.skipped[id] = false; }
  let top = st.deck.pop();
  while (R.isSkip(top)) { st.deck.unshift(top); top = st.deck.pop(); }
  st.discard = [top]; st.table = []; st.gid = 0;
  st.turn = nextIdx(st, st.dealer); st.step = 'draw'; st.phase = 'play'; st.result = null; st.ready = {}; st.nextAt = null;
}
function schedule(st) {
  if (st.finished) { st.wakeAt = null; return; }
  if (st.phase === 'scored') { st.wakeAt = st.nextAt; return; }
  st.wakeAt = isBot(st.order[st.turn]) ? Date.now() + 1000 + rand(700) : null;
}
function advanceTurn(st) {
  st.turn = nextIdx(st, st.turn);
  for (let k = 0; k < st.order.length && st.skipped[st.order[st.turn]]; k++) { st.skipped[st.order[st.turn]] = false; event(st, { kind: 'skipped', who: st.order[st.turn] }); st.turn = nextIdx(st, st.turn); }
  st.step = 'draw';
}
function finishHand(st, out) {
  const res = { out, pts: {}, advanced: {}, hands: {} };
  for (const id of st.order) {
    res.hands[id] = st.hands[id];
    res.pts[id] = id === out ? 0 : st.hands[id].reduce((a, c) => a + R.pts(c), 0);
    st.scores[id] += res.pts[id];
    res.advanced[id] = st.laid[id];
    if (st.laid[id]) st.step10[id] += 1;
  }
  st.result = res; st.phase = 'scored';
  event(st, { kind: 'out', by: out });
  const done = st.order.filter(id => st.step10[id] > 10);
  if (done.length) {
    const low = Math.min(...done.map(id => st.scores[id]));
    st.winners = done.filter(id => st.scores[id] === low);
    st.finished = true;
  } else st.nextAt = Date.now() + NEXT_MS;
}
function drawCard(st, pid) {
  if (!st.deck.length) { const keep = st.discard.pop(); st.deck = shuffle(st.discard); st.discard = [keep]; }
  const c = st.deck.pop(); if (c) st.hands[pid].push(c); return c;
}
const phaseOf = (st, pid) => R.PHASES[Math.min(9, st.step10[pid] - 1)];

// ---- computer player ------------------------------------------------------
function useful(card, hand, phase) {
  if (R.isWild(card)) return 10; if (R.isSkip(card)) return 0;
  let s = 0;
  const colorPhase = phase.some(g => g.t === 'color');
  for (const o of hand) {
    if (o.id === card.id || R.isWild(o) || R.isSkip(o)) continue;
    if (o.v === card.v) s += 2;
    else if (Math.abs(o.v - card.v) <= 2) s += 1;
    if (colorPhase && o.c === card.c) s += 1;
  }
  return s;
}
function botStep(st, pid) {
  const hand = st.hands[pid], phase = phaseOf(st, pid);
  if (st.step === 'draw') {
    const top = st.discard[st.discard.length - 1];
    return top && !R.isSkip(top) && useful(top, hand, phase) >= 3 ? { type: 'draw', from: 'discard' } : { type: 'draw', from: 'deck' };
  }
  if (!st.laid[pid]) { const f = R.findLaydown(hand, phase); if (f) return { type: 'laydown', groups: f }; }
  else {
    for (const c of hand) {
      if (hand.length === 1) break;
      for (const g of st.table) { const e = R.hitEnds(c, g); if (e.length) return { type: 'hit', card: c.id, group: g.gid, end: e[0] }; }
    }
    if (hand.length === 1) { // try to go out by a hit
      const c = hand[0];
      for (const g of st.table) { const e = R.hitEnds(c, g); if (e.length) return { type: 'hit', card: c.id, group: g.gid, end: e[0] }; }
    }
  }
  const skip = hand.find(R.isSkip);
  if (skip) {
    const foes = st.order.filter(i => i !== pid && !st.skipped[i]);
    foes.sort((a, b) => (st.laid[b] - st.laid[a]) || st.step10[b] - st.step10[a]);
    return { type: 'discard', card: skip.id, target: foes[0] };
  }
  const sorted = [...hand].sort((a, b) => useful(a, hand, phase) - useful(b, hand, phase) || R.pts(b) - R.pts(a));
  return { type: 'discard', card: sorted[0].id };
}

function apply(st, pid, a) {
  const hand = st.hands[pid];
  const take = (id) => { const c = hand.find(x => x.id === id); if (!c) throw new Error('That card is not in your hand.'); return c; };
  switch (a.type) {
    case 'draw': {
      if (st.step !== 'draw') throw new Error('You already drew.');
      if (a.from === 'discard') {
        const top = st.discard[st.discard.length - 1];
        if (!top) throw new Error('The discard pile is empty.');
        if (R.isSkip(top)) throw new Error("You can't pick up a skip.");
        st.discard.pop(); hand.push(top); event(st, { kind: 'draw', by: pid, from: 'discard', card: top });
      } else { drawCard(st, pid); event(st, { kind: 'draw', by: pid, from: 'deck' }); }
      st.step = 'play';
      return;
    }
    case 'laydown': {
      if (st.step !== 'play') throw new Error('Draw first.');
      if (st.laid[pid]) throw new Error('You already laid down this hand.');
      const phase = phaseOf(st, pid);
      if (!Array.isArray(a.groups) || a.groups.length !== phase.length) throw new Error('Pick cards for every part of your step.');
      const used = new Set(), groups = [];
      phase.forEach((spec, i) => {
        const ids = a.groups[i];
        if (!Array.isArray(ids)) throw new Error('Pick cards for every part of your step.');
        const cards = ids.map(id => { if (used.has(id)) throw new Error('A card is used twice.'); used.add(id); return take(id); });
        const g = R.buildGroup(cards, spec);
        if (!g) throw new Error(`Those cards don't make ${R.specText(spec)}.`);
        groups.push(g);
      });
      st.hands[pid] = hand.filter(c => !used.has(c.id)); st.laid[pid] = true;
      for (const g of groups) st.table.push({ ...g, gid: ++st.gid, owner: pid });
      event(st, { kind: 'laydown', by: pid, groups: groups.map(g => g.cards) });
      if (!st.hands[pid].length) finishHand(st, pid);
      return;
    }
    case 'hit': {
      if (st.step !== 'play') throw new Error('Draw first.');
      if (!st.laid[pid]) throw new Error('Lay down your step before hitting.');
      const card = take(a.card), gi = st.table.findIndex(g => g.gid === a.group);
      if (gi < 0) throw new Error('No such group.');
      const ends = R.hitEnds(card, st.table[gi]);
      if (!ends.length) throw new Error("That card doesn't fit there.");
      const end = ends.includes(a.end) ? a.end : ends[0];
      st.table[gi] = R.addCard(st.table[gi], card, end);
      st.hands[pid] = hand.filter(c => c.id !== card.id);
      event(st, { kind: 'hit', by: pid, card, group: a.group });
      if (!st.hands[pid].length) finishHand(st, pid);
      return;
    }
    case 'discard': {
      if (st.step !== 'play') throw new Error('Draw first.');
      const card = take(a.card);
      let target = null;
      if (R.isSkip(card)) {
        const foes = st.order.filter(i => i !== pid && !st.skipped[i]);
        if (foes.length) { target = foes.includes(a.target) ? a.target : null; if (!target) throw new Error('Pick who to skip.'); }
      }
      st.hands[pid] = hand.filter(c => c.id !== card.id); st.discard.push(card);
      if (target) st.skipped[target] = true;
      event(st, { kind: 'discard', by: pid, card, target });
      if (!st.hands[pid].length) finishHand(st, pid); else advanceTurn(st);
      return;
    }
    default: throw new Error('Unknown action.');
  }
}
function startNextHand(st) { st.dealer = nextIdx(st, st.dealer); st.handNo += 1; deal(st); event(st, { kind: 'deal', hand: st.handNo }); }

module.exports = {
  id: 'tensteps', name: 'Ten Steps', category: 'cards',
  blurb: 'A phase rummy: climb ten steps of sets, runs and colours before anyone else.',
  help: [
    'Each hand you chase one step, such as two sets of 3 or a run of 7. Complete step 10 to win.',
    'Every turn: draw from the deck or the discard pile, lay down your step if you can, then discard one card.',
    'Once you have laid down you can hit: add cards to any laid group on the table, yours or anyone else\'s.',
    'Wilds stand in for any number. A skip, when discarded, makes a player of your choice miss a turn.',
    'First to go out ends the hand. Everyone else scores their leftover cards (low is good) and only advances if they laid down.',
  ],
  minPlayers: 1, maxPlayers: 6,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [{ id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 3' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }] }],
    note: 'Hands stay secret, so everyone plays from a phone (or /play on a PC).',
  },

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Ten Steps needs at least one player.');
    let nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 3 - seats.length) : Number(opts.bots);
    nb = Math.min(nb, 6 - seats.length);
    if (seats.length + nb < 2) throw new Error('Ten Steps needs at least 2 players — add a computer player.');
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const st = { order, bots, hands: {}, laid: {}, skipped: {}, scores: {}, step10: {}, dealer: 0, handNo: 1, seq: 0, lastEvent: null, log: [], finished: false, wakeAt: null };
    for (const id of order) { st.scores[id] = 0; st.step10[id] = 1; }
    deal(st); event(st, { kind: 'deal', hand: 1 }); schedule(st);
    return st;
  },
  tick(prev) {
    if (prev.finished) return { ...prev, wakeAt: null };
    const st = clone(prev);
    if (st.phase === 'scored') { startNextHand(st); schedule(st); return st; }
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
      if (st.order.every(id => isBot(id) || st.ready[id])) startNextHand(st);
      schedule(st); return st;
    }
    if (st.phase !== 'play') throw new Error('The hand is over.');
    if (st.order[st.turn] !== pid) throw new Error("It's not your turn.");
    apply(st, pid, a);
    schedule(st);
    return st;
  },
  publicView(st) {
    const v = {
      game: 'tensteps', order: st.order, bots: st.bots, current: st.finished || st.phase === 'scored' ? null : st.order[st.turn], phase: st.phase, step: st.step,
      stepNo: st.step10, laid: st.laid, skipped: st.skipped, scores: st.scores, handNo: st.handNo, dealer: st.order[st.dealer],
      counts: Object.fromEntries(st.order.map(id => [id, st.hands[id].length])), deck: st.deck.length, discardTop: st.discard[st.discard.length - 1] || null,
      table: st.table, lastEvent: st.lastEvent, log: st.log, seq: st.seq, finished: st.finished, phaseText: R.PHASE_TEXT,
      nextAt: st.phase === 'scored' && !st.finished ? st.nextAt : null, ready: st.ready,
    };
    if (st.result) v.result = st.result;
    if (st.finished) {
      const rank = (id) => st.step10[id] * 100000 - st.scores[id];
      v.results = [...st.order].sort((a, b) => rank(b) - rank(a)).map(id => ({ id, score: rank(id), win: st.winners.includes(id), label: st.step10[id] > 10 ? `Finished · ${st.scores[id]} pts` : `Step ${st.step10[id]} · ${st.scores[id]} pts` }));
      v.resultNote = 'Lowest points breaks a tie between players who finish step 10.';
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    const hand = st.hands[pid];
    if (!hand) return v;
    v.you = pid; v.hand = R.sortHand(hand);
    const mine = st.order[st.turn] === pid && st.phase === 'play' && st.step === 'play';
    if (mine && !st.laid[pid]) v.hint = R.findLaydown(hand, phaseOf(st, pid));
    if (mine && st.laid[pid]) {
      v.hits = {};
      for (const c of hand) { const opts = st.table.map(g => ({ g: g.gid, e: R.hitEnds(c, g) })).filter(o => o.e.length); if (opts.length) v.hits[c.id] = opts; }
    }
    return v;
  },
};
