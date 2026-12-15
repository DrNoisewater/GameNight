// Spoons: the real-time grab game. Everyone holds 4 cards and passes one to the left at the same time. Get four of a
// kind and snatch a spoon; once one is gone, everybody grabs. Whoever is left without a spoon earns a letter of S-P-O-O-N-S.
// Timing is server-side: bots, the dealer's draw and the round pauses are all driven by state.wakeAt / tick.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');
const { deck } = require('../lib/cards');

const WORD = ['S', 'P', 'O', 'O', 'N', 'S'];
const READY_MS = 4000, REVEAL_MS = 4800, REVEAL_OUT_MS = 7000, FINAL_MS = 7000;
const QUEUE_MAX = 3, IDLE_PASS_MS = 10000, EARLY_LOCK_MS = 1500;
const PACE = {          // [min, max] ms for each bot behaviour
  easy:   { pass: [1500, 3000], set: [800, 1600], react: [900, 2500] },
  normal: { pass: [900, 1900], set: [500, 1100], react: [500, 2000] },
  hard:   { pass: [700, 1400], set: [350, 800], react: [500, 1300] },
};
const between = ([a, b]) => a + rand(b - a + 1);

function setRank(hand) {
  const n = {};
  for (const c of hand) { n[c.r] = (n[c.r] || 0) + 1; if (n[c.r] >= 4) return c.r; }
  return null;
}
const hasSet = (hand) => setRank(hand) != null;
const lettersOf = (st, n) => WORD.slice(0, n).join('');
const activeIds = (st) => st.order.filter(id => !st.out[id]);

function ev(st, e) { st.seq += 1; st.lastEvent = { ...e, seq: st.seq }; }
const sched = (st, pid) => (st.sched[pid] || (st.sched[pid] = { pass: null, grab: null }));

// Bot's choice: keep the rank it holds most of, pass something else (the rarest first).
function choosePass(st, pid) {
  const hand = st.hands[pid], cnt = {};
  for (const c of hand) cnt[c.r] = (cnt[c.r] || 0) + 1;
  const max = Math.max(...Object.values(cnt));
  const tops = Object.keys(cnt).filter(r => cnt[r] === max);
  let keep = tops.includes(st.target[pid]) ? st.target[pid] : tops[rand(tops.length)];
  st.target[pid] = keep;
  const rest = hand.filter(c => c.r !== keep);
  if (!rest.length) return hand[hand.length - 1];
  const low = Math.min(...rest.map(c => cnt[c.r]));
  const cand = rest.filter(c => cnt[c.r] === low);
  return cand[rand(cand.length)];
}

// After anything changes a hand: draw from the incoming queue if there's room, then plan what a bot or idle human does next.
function settle(st, pid, now) {
  const hand = st.hands[pid], q = st.queue[pid];
  while (hand.length < 5 && q.length) { hand.push(q.shift()); st.fresh[pid] = hand[hand.length - 1].id; }
  const s = sched(st, pid);
  const bot = isBot(pid), set = hasSet(hand);
  if (st.grabbed.includes(pid)) { s.grab = null; s.pass = null; return; }
  if (hand.length === 5 && !set) { if (s.pass == null) s.pass = now + (bot ? between(PACE[st.skill].pass) : IDLE_PASS_MS); }
  else s.pass = null;                       // nothing to pass yet, or holding four: keep it
  if (bot && set && s.grab == null) s.grab = now + between(PACE[st.skill].set);
}

function startRound(st, now) {
  const act = activeIds(st);
  st.round += 1;
  const di = st.dealerIdx = ((st.dealerIdx == null ? -1 : st.dealerIdx) + 1) % act.length;
  st.ring = act.slice(di).concat(act.slice(0, di));          // ring[0] is the dealer; each passes to the next, the last to the discards
  let d, ok;
  do {
    d = shuffle(deck().map(c => ({ id: c.id, r: c.r, s: c.s })));
    ok = true;
    for (let i = 0; i < act.length; i++) if (hasSet(d.slice(i * 4, i * 4 + 4))) ok = false;
  } while (!ok);
  st.hands = {}; st.queue = {}; st.fresh = {}; st.target = {}; st.sched = {};
  act.forEach((id, i) => { st.hands[id] = d.slice(i * 4, i * 4 + 4); st.queue[id] = []; });
  st.pile = d.slice(act.length * 4); st.waste = [];
  st.spoons = act.length - 1; st.spoonsTotal = act.length - 1;
  st.grabbed = []; st.early = {}; st.lock = {}; st.roundResult = null;
  st.phase = 'play'; st.openedAt = null;
  st.feedAt = now + 900;
  ev(st, { kind: 'round', round: st.round });
  computeWake(st);
}

function feed(st, now) {
  const dealer = st.ring[0];
  if (st.queue[dealer].length >= 2) { st.feedAt = now + 500; return; }
  if (!st.pile.length) { st.pile = shuffle(st.waste.splice(0)); }
  if (!st.pile.length) { st.feedAt = now + 800; return; }
  st.queue[dealer].push(st.pile.shift());
  st.feedAt = now + 800 + rand(500);
  settle(st, dealer, now);
}

function passCard(st, pid, cardId, now) {
  const hand = st.hands[pid];
  const i = hand.findIndex(c => c.id === cardId);
  if (hand.length < 5 || i < 0) throw new Error('Wait for a card to come in first.');
  const at = st.ring.indexOf(pid), to = st.ring[at + 1];
  if (to && st.queue[to].length >= QUEUE_MAX) throw new Error("The next player's queue is full. Wait a moment.");
  const [card] = hand.splice(i, 1);
  if (to) { st.queue[to].push(card); } else st.waste.push(card);
  st.sched[pid].pass = null;
  st.passes = (st.passes || 0) + 1;
  settle(st, pid, now);
  if (to) settle(st, to, now);
  // Sound cue for the TV: a card moved from pid towards `to`.
  ev(st, { kind: 'pass', pid, to: to || null });
}

function openSpoons(st, now) {       // the first spoon is gone: every bot starts reacting
  st.openedAt = now;
  for (const id of st.ring) {
    if (!isBot(id) || st.grabbed.includes(id)) continue;
    const s = sched(st, id), t = now + between(PACE[st.skill].react);
    if (s.grab == null || s.grab > t) s.grab = t;
    s.pass = null;
  }
}

function grab(st, pid, now) {
  if (st.grabbed.includes(pid)) throw new Error('You already have a spoon!');
  if (st.spoons <= 0) throw new Error('Too late, the spoons are gone.');
  const open = st.grabbed.length > 0, ok = hasSet(st.hands[pid]);
  if (!open && !ok) {
    if (now < (st.lock[pid] || 0)) throw new Error('Too eager! Wait for four of a kind.');
    st.letters[pid] += 1; st.early[pid] = (st.early[pid] || 0) + 1; st.lock[pid] = now + EARLY_LOCK_MS;
    ev(st, { kind: 'early', pid, letters: st.letters[pid] });
    return;
  }
  st.grabbed.push(pid); st.spoons -= 1;
  const s = sched(st, pid); s.grab = null; s.pass = null;
  ev(st, { kind: 'grab', pid, left: st.spoons, first: !open, set: ok });
  if (st.spoons <= 0) endRound(st, now);
  else if (!open) openSpoons(st, now);
}

function endRound(st, now) {
  const act = st.ring.slice();
  const loser = act.find(id => !st.grabbed.includes(id));
  st.letters[loser] += 1;
  const outNow = act.filter(id => st.letters[id] >= st.limit);
  for (const id of outNow) { st.out[id] = st.round; st.outOrder.push(id); }
  const left = activeIds(st);
  st.roundResult = { loser, letters: st.letters[loser], outNow, grabbed: st.grabbed.slice() };
  ev(st, { kind: 'loser', pid: loser, letters: st.letters[loser], out: outNow.includes(loser) });
  for (const id of act) { st.sched[id] = { pass: null, grab: null }; }
  if (left.length <= 1) {
    let winners = left;
    if (!left.length) { const m = Math.min(...outNow.map(id => st.letters[id])); winners = outNow.filter(id => st.letters[id] === m); }
    st.winners = winners; st.phase = 'over'; st.finished = true; st.wakeAt = null;
    ev(st, { kind: 'over' });
    return;
  }
  st.phase = 'reveal'; st.revealEnds = now + (outNow.length ? REVEAL_OUT_MS : REVEAL_MS);
  computeWake(st);
}

function computeWake(st) {
  if (st.finished) { st.wakeAt = null; return; }
  if (st.phase === 'ready') { st.wakeAt = st.startsAt; return; }
  if (st.phase === 'reveal') { st.wakeAt = st.revealEnds; return; }
  const ts = [st.feedAt];
  for (const id of st.ring) { const s = st.sched[id]; if (s) { if (s.pass != null) ts.push(s.pass); if (s.grab != null) ts.push(s.grab); } }
  st.wakeAt = Math.min(...ts.filter(t => t != null));
}

module.exports = {
  id: 'spoons',
  name: 'Spoons',
  category: 'cards',
  blurb: 'Pass cards fast, grab a spoon when you have four of a kind. Don\'t be the one left out!',
  help: [
    'Everyone holds 4 cards. When a card comes in, tap one of your cards to pass it to the player on your left. Everybody passes at the same time!',
    'Collect four of a kind (four 7s, four Kings...) and grab a spoon from the middle. There is one fewer spoon than players.',
    'Once the first spoon is gone, everyone can grab one. But grabbing before anyone has four of a kind costs you a letter!',
    'Whoever is left with no spoon gets a letter of S-P-O-O-N-S. Spell the whole word and you are out. Last player standing wins.',
  ],
  minPlayers: 1, maxPlayers: 8,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [
      { id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 4' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }, { value: 4, label: '4' }, { value: 5, label: '5' }] },
      { id: 'skill', label: 'Computer skill', default: 'normal', choices: [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }] },
      { id: 'short', label: 'Game length', default: 'long', choices: [{ value: 'long', label: 'Full (S-P-O-O-N-S)' }, { value: 'short', label: 'Short (S-P-O)' }] },
    ],
    note: 'Fast and hands-on: you need a phone to play. Three to eight players; computers fill empty seats.',
  },
  WORD, PACE, hasSet, choosePass,

  create(seats, opts = {}) {
    if (seats.length < 1 || seats.length > 8) throw new Error('Spoons is for 3 to 8 players.');
    let nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 4 - seats.length) : Number(opts.bots);
    nb = Math.max(nb, 3 - seats.length);
    nb = Math.min(nb, 8 - seats.length);
    if (seats.length + nb < 3) throw new Error('Spoons needs at least 3 players.');
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const now = Date.now();
    const st = {
      order, bots, skill: PACE[opts.skill] ? opts.skill : 'normal', short: opts.short === 'short', limit: opts.short === 'short' ? 3 : 6,
      letters: Object.fromEntries(order.map(id => [id, 0])), out: {}, outOrder: [], round: 0, dealerIdx: null,
      hands: {}, queue: {}, fresh: {}, target: {}, sched: {}, ring: order.slice(), pile: [], waste: [], spoons: 0, spoonsTotal: 0,
      grabbed: [], early: {}, lock: {}, roundResult: null, phase: 'ready', startsAt: now + READY_MS, revealEnds: null, openedAt: null,
      seq: 0, lastEvent: null, finished: false, winners: [], feedAt: 0, wakeAt: now + READY_MS, passes: 0,
    };
    startRound(st, now + READY_MS);          // deal now so hands exist, but hold play until startsAt
    st.phase = 'ready'; st.startsAt = now + READY_MS; st.wakeAt = st.startsAt; st.lastEvent = null; st.seq = 0;
    return st;
  },

  tick(prev, now = Date.now()) {
    if (prev.finished) return { ...prev, wakeAt: null };
    const st = clone(prev);
    if (st.phase === 'ready') {
      if (now < st.startsAt) { st.wakeAt = st.startsAt; return st; }
      st.phase = 'play'; st.feedAt = now + 600;
      for (const id of st.ring) settle(st, id, now);
      computeWake(st); return st;
    }
    if (st.phase === 'reveal') {
      if (now < st.revealEnds) { st.wakeAt = st.revealEnds; return st; }
      startRound(st, now); return st;
    }
    if (st.phase !== 'play') { st.wakeAt = null; return st; }
    if (now >= st.feedAt) feed(st, now);
    for (const id of st.ring.slice()) {
      if (st.phase !== 'play') break;
      const s = st.sched[id];
      if (!s) continue;
      if (s.grab != null && s.grab <= now) {
        s.grab = null;
        try { grab(st, id, now); } catch (e) { /* too late: ignore */ }
      } else if (s.pass != null && s.pass <= now) {
        s.pass = null;
        if (st.hands[id].length === 5 && !st.grabbed.includes(id) && !hasSet(st.hands[id])) {
          try { passCard(st, id, choosePass(st, id).id, now); } catch (e) { s.pass = now + 600; }
        }
      }
    }
    if (st.phase === 'play') computeWake(st);
    return st;
  },

  action(prev, pid, a, now = Date.now()) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (prev.out[pid]) throw new Error("You're out of this game, but you can watch.");
    if (prev.phase !== 'play') throw new Error(prev.phase === 'ready' ? 'Wait for the game to begin.' : 'Wait for the next round.');
    const st = clone(prev);
    if (a.type === 'pass') {
      if (st.grabbed.includes(pid)) throw new Error('You already have your spoon.');
      passCard(st, pid, Number(a.card), now);
    } else if (a.type === 'grab') grab(st, pid, now);
    else throw new Error('Unknown action.');
    if (st.phase === 'play') computeWake(st);
    return st;
  },

  publicView(st) {
    const v = {
      game: 'spoons', order: st.order, bots: st.bots, ring: st.ring, dealer: st.ring[0], phase: st.phase, round: st.round, current: null,
      letters: st.letters, out: st.out, limit: st.limit, short: st.short, word: WORD.slice(0, st.limit).join(''),
      counts: Object.fromEntries(st.ring.map(id => [id, st.hands[id].length])), queued: Object.fromEntries(st.ring.map(id => [id, st.queue[id].length])),
      spoons: st.spoons, spoonsTotal: st.spoonsTotal, grabbed: st.grabbed, open: st.grabbed.length > 0, early: st.early,
      roundResult: st.roundResult, startsAt: st.startsAt, revealEnds: st.phase === 'reveal' ? st.revealEnds : null,
      seq: st.seq, lastEvent: st.lastEvent, finished: st.finished, winners: st.finished ? st.winners : [],
    };
    if (st.finished) {
      const place = (id) => (st.winners.includes(id) ? 1e6 : 0) + (st.out[id] ? st.outOrder.indexOf(id) * 10 - st.letters[id] : 0);
      v.resultTitle = st.winners.length === 1 ? 'Last one standing!' : 'It is a tie!';
      v.results = st.order.map(id => ({
        id, win: st.winners.includes(id), score: Math.round(place(id)),
        label: st.winners.includes(id) ? 'Still in' : `Out in round ${st.out[id]}`,
      })).sort((a, b) => b.score - a.score);
    }
    return v;
  },

  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.hands[pid]) {
      v.you = pid; v.hand = st.hands[pid]; v.incoming = st.queue[pid].length; v.fresh = st.fresh[pid] || null;
      v.set = setRank(st.hands[pid]);
      v.queueMax = QUEUE_MAX;
      const nx = st.ring[st.ring.indexOf(pid) + 1];
      v.passTo = nx || null; v.lockUntil = st.lock[pid] || 0;
    }
    return v;
  },
};
