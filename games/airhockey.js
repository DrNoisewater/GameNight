// Air Hockey: 2 players in real time (or 1 against the computer). The TV runs the puck simulation at 60 fps; each
// phone is a touch pad that streams its mallet position (<= 20 per second). The server keeps the score: the TV
// reports goals with a key that only the TV view carries, and each point number is counted once.
'use strict';
const crypto = require('crypto');
const { makeBots } = require('../lib/util');

const SIDES = ['L', 'R'];
const clamp01 = (n) => { n = Number(n); return Number.isFinite(n) ? Math.round(Math.max(0, Math.min(1, n)) * 1000) / 1000 : 0.5; };

module.exports = {
  id: 'airhockey',
  name: 'Air Hockey',
  category: 'action',
  blurb: 'Fast two-player table hockey. Your phone is the mallet; the TV is the table.',
  help: [
    'Slide your finger on your phone to move your mallet around your half of the table.',
    'Knock the puck into the other goal. You can\'t cross the centre line.',
    'First to the target score wins (7 unless the game master picked another).',
  ],
  minPlayers: 1, maxPlayers: 2,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [
      { id: 'to', label: 'Play to', default: 7, choices: [{ value: 5, label: '5 goals' }, { value: 7, label: '7 goals' }, { value: 10, label: '10 goals' }] },
      { id: 'cpu', label: 'Computer strength', default: 'normal', showIf: { maxSeats: 1 }, choices: [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }] },
    ],
    notes: { solo: 'One player takes on the computer (it plays on the TV).', multi: 'Hold your phone upright; the top of the screen is the centre line.' },
  },

  create(seats, opts = {}) {
    if (seats.length < 1 || seats.length > 2) throw new Error('Air Hockey is for 1 or 2 players.');
    const bots = seats.length === 1 ? makeBots(1, 'Computer') : [];
    const order = [...seats, ...bots.map(b => b.id)];
    return {
      sides: { L: order[0], R: order[1] }, order, bots, level: opts.cpu || 'normal', to: [5, 7, 10].includes(Number(opts.to)) ? Number(opts.to) : 7,
      score: { L: 0, R: 0 }, pads: { L: [0.5, 0.2], R: [0.5, 0.2] }, simKey: crypto.randomBytes(8).toString('hex'),
      point: 0, serve: crypto.randomInt(2) ? 'L' : 'R', resumeAt: Date.now() + 3000, last: null, finished: false, winner: null, seq: 0, wakeAt: null,
    };
  },
  tick(st) { return { ...st, wakeAt: null }; },
  action(prev, pid, a) {
    if (prev.finished) throw new Error('The game is over.');
    if (a.type === 'pad') {
      const side = SIDES.find(s => prev.sides[s] === pid);
      if (!side) throw new Error("You're watching this game.");
      return { ...prev, pads: { ...prev.pads, [side]: [clamp01(a.u), clamp01(a.v)] } };
    }
    if (a.type === 'goal') {
      // Only the TV knows simKey (it is in the TV view, never in a phone view). Stale or repeated reports are ignored.
      if (a.key !== prev.simKey || Number(a.point) !== prev.point || !SIDES.includes(a.scorer)) return prev;
      const score = { ...prev.score, [a.scorer]: prev.score[a.scorer] + 1 };
      const st = { ...prev, score, point: prev.point + 1, seq: prev.seq + 1, serve: a.scorer === 'L' ? 'R' : 'L', resumeAt: Date.now() + 2200, last: { scorer: a.scorer, seq: prev.seq + 1 } };
      if (score[a.scorer] >= prev.to) { st.finished = true; st.winner = prev.sides[a.scorer]; }
      return st;
    }
    throw new Error('Unknown action.');
  },
  publicView(st) {
    const v = {
      game: 'airhockey', sides: st.sides, order: st.order, bots: st.bots, level: st.level, to: st.to, score: st.score, pads: st.pads,
      simKey: st.simKey, point: st.point, serve: st.serve, resumeAt: st.resumeAt, last: st.last, finished: st.finished, winner: st.winner, seq: st.seq, current: null,
    };
    if (st.finished) {
      const s = (id) => st.sides.L === id ? 'L' : 'R';
      v.resultNote = `${st.score.L} – ${st.score.R}`;
      v.results = st.order.map(id => ({ id, win: id === st.winner, score: st.score[s(id)], label: `${st.score[s(id)]} goals` })).sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    delete v.simKey; delete v.pads; // phones never get the TV's key; nor do they need the 20-per-second pad stream
    return { ...v, you: pid, mySide: st.sides.L === pid ? 'L' : st.sides.R === pid ? 'R' : null };
  },
};
