// Twist & Tap: a reflex-gadget game. The TV calls out a command ("Tap it!", "Swipe it!", "Twist it!", "Shake it!") and
// everybody must do it on their phone before the clock runs out. The wrong move or a late one puts you out. The calls
// get quicker every round. Last one standing wins; on your own it is a high-score run. 1-8 players.
'use strict';
const { rand } = require('../lib/util');

const CMDS = ['tap', 'swipe', 'twist', 'shake'];
const TEXT = { tap: 'Tap it!', swipe: 'Swipe it!', twist: 'Twist it!', shake: 'Shake it!' };
const GRACE = 350;            // network allowance after the deadline
const READY_MS = 3800;

// How long (ms) players get for a call in round n (1-based): 3600 shrinking to 1400, a little longer for the hard moves.
function windowMs(round, cmd) {
  const base = Math.max(1400, 3600 - (round - 1) * 110);
  return base + (cmd === 'shake' ? 500 : cmd === 'twist' ? 300 : 0);
}
// Pause between the end of one call and the next.
function gapMs(round) { return Math.max(800, 1500 - round * 30); }

const alive = (st) => st.order.filter(id => st.alive[id]);

function issue(st, now) {
  const round = st.round + 1, cmd = CMDS[rand(CMDS.length)], w = windowMs(round, cmd);
  return { ...st, phase: 'call', round, cmd, seq: st.seq + 1, startAt: now, windowMs: w, deadline: now + w, done: {}, wakeAt: now + w + GRACE, outNow: [] };
}

function finish(st, now) {
  const left = alive(st);
  let winners;
  if (st.solo) winners = st.order.slice();
  else if (left.length) winners = left;
  else { const last = Math.max(...st.order.map(id => st.outRound[id] || 0)); winners = st.order.filter(id => (st.outRound[id] || 0) === last); }
  return { ...st, phase: 'over', finished: true, winners, wakeAt: null, over: now };
}

// Ends a call: anyone alive who didn't finish is out; then either the game ends or the next call is scheduled.
function resolve(st, now) {
  const alive2 = { ...st.alive }, outRound = { ...st.outRound }, outNow = (st.outNow || []).slice();
  for (const id of st.order) if (alive2[id] && !(id in st.done)) { alive2[id] = false; outRound[id] = st.round; outNow.push({ id, why: 'slow' }); }
  const nx = { ...st, alive: alive2, outRound, outNow };
  const left = alive(nx);
  if (st.solo ? left.length === 0 : left.length <= 1) return finish(nx, now);
  const gap = gapMs(st.round);
  return { ...nx, phase: 'gap', startAt: now + gap, wakeAt: now + gap };
}

module.exports = {
  id: 'reflex',
  name: 'Twist & Tap',
  category: 'action',
  blurb: 'The TV barks a command, your phone does it: tap, swipe, twist or shake. Faster every round.',
  help: [
    'Listen to the TV (or read it): "Tap it!", "Swipe it!", "Twist it!" or "Shake it!". Do that move on your phone before the bar runs out.',
    'Tap: touch the pad once. Swipe: slide a finger across it. Twist: draw a circle on the pad with one finger, turn two fingers like a dial, or tilt your phone sharply. Shake: shake the phone (or tap the pad four times quickly if shaking is off).',
    'The wrong move, or being too slow, puts you out. The calls come quicker every round.',
    'Last player standing wins. On your own, try to beat your best score.',
  ],
  minPlayers: 1, maxPlayers: 8,
  setup: { seatKinds: ['phone'], notes: { solo: 'Solo run: see how many calls you can nail in a row.', multi: 'Last one standing wins. Don\'t move until a command is called!' } },
  CMDS, TEXT, windowMs, gapMs, GRACE,

  create(seats) {
    if (seats.length < 1 || seats.length > 8) throw new Error('Twist & Tap is for 1 to 8 players.');
    const now = Date.now();
    return {
      order: seats.slice(), solo: seats.length === 1, alive: Object.fromEntries(seats.map(id => [id, true])), scores: Object.fromEntries(seats.map(id => [id, 0])),
      outRound: {}, phase: 'ready', round: 0, cmd: null, seq: 0, startAt: now + READY_MS, windowMs: 0, deadline: 0, done: {}, outNow: [], finished: false, winners: [], wakeAt: now + READY_MS,
    };
  },
  tick(prev, now = Date.now()) {
    if (prev.finished) return { ...prev, wakeAt: null };
    if (prev.phase === 'ready' || prev.phase === 'gap') {
      if (now < prev.startAt) return { ...prev, wakeAt: prev.startAt };
      return issue(prev, now);
    }
    if (prev.phase === 'call') {
      if (now < prev.deadline + GRACE) return { ...prev, wakeAt: prev.deadline + GRACE };
      return resolve(prev, now);
    }
    return { ...prev, wakeAt: null };
  },
  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (a.type !== 'do') throw new Error('Unknown action.');
    if (prev.finished || prev.phase !== 'call') return prev;           // nothing called: moves don't count
    if (!prev.alive[pid] || pid in prev.done) return prev;
    if (!CMDS.includes(a.gesture) || Number(a.seq) !== prev.seq) return prev; // stale or nonsense: ignore
    const now = Date.now();
    if (now > prev.deadline + GRACE) return prev;                       // the tick will put them out
    let st;
    if (a.gesture === prev.cmd) {
      st = { ...prev, done: { ...prev.done, [pid]: now - prev.startAt }, scores: { ...prev.scores, [pid]: prev.scores[pid] + 1 } };
    } else {
      st = { ...prev, alive: { ...prev.alive, [pid]: false }, outRound: { ...prev.outRound, [pid]: prev.round }, outNow: [...(prev.outNow || []), { id: pid, why: 'wrong', did: a.gesture }] };
    }
    const left = alive(st);
    if (!st.solo && left.length <= 1) return finish(st, now);
    if (st.solo && !left.length) return finish(st, now);
    if (left.every(id => id in st.done)) return resolve(st, now);
    return st;
  },
  publicView(st) {
    const v = {
      game: 'reflex', order: st.order, solo: st.solo, phase: st.phase, round: st.round, cmd: st.cmd, text: st.cmd ? TEXT[st.cmd] : null, seq: st.seq, startAt: st.startAt,
      windowMs: st.windowMs, deadline: st.deadline, done: st.done, alive: st.alive, scores: st.scores, outNow: st.outNow, finished: st.finished, current: null,
    };
    if (st.finished) {
      const rank = (id) => (st.winners.includes(id) ? 1e9 : 0) + (st.outRound[id] || 0) * 1000 + st.scores[id];
      v.resultNote = st.solo ? `${st.scores[st.order[0]]} calls in a row` : st.winners.length > 1 ? 'Everyone slipped up together' : null;
      if (st.solo) v.resultTitle = st.scores[st.order[0]] >= 20 ? 'Lightning reflexes!' : st.scores[st.order[0]] >= 10 ? 'Nicely done' : 'Good try';
      v.results = st.order.map(id => ({ id, win: st.winners.includes(id), score: st.scores[id], label: `${st.scores[id]} calls`, rank: rank(id) }))
        .sort((a, b) => b.rank - a.rank);
    }
    return v;
  },
  privateView(st, pid) { return { ...module.exports.publicView(st), you: pid }; },
};
