// Cheese Chase: mice run round a track collecting cheese. Landing on a build space adds a part to the chain-reaction
// contraption (crank, boot, bucket, ball, slide, cage). Once it is complete, landing on a trap space lets you set
// it off: the whole chain runs on the TV and the victim mouse is caged. Last free mouse wins; at the round limit
// the mouse with the most cheese wins.
'use strict';
const { rand } = require('../lib/util');
const S = require('../lib/suspense');

const N = 24, WHEEL = 12, MAX_ROUNDS = 22, CHAIN_MS = 11500;
// How long the TV (and every phone) takes to show a move, so people can follow it: the die tumbles, the mouse hops
// tile by tile, then the landing (cheese, a new part, the trap) gets its moment. The next turn waits for all of it.
const TIMING = { roll: 1750, hop: 400, land: 1500 };
const moveMs = (d) => TIMING.roll + d * TIMING.hop + TIMING.land;
const PARTS = ['crank', 'boot', 'bucket', 'ball', 'slide', 'cage'];
const TYPES = Array(N).fill('plain');
for (const i of [1, 4, 8, 13, 17, 21]) TYPES[i] = 'cheese';
for (const i of [2, 6, 10, 15, 19, 23]) TYPES[i] = 'build';
for (const i of [9, 20]) TYPES[i] = 'trap';
TYPES[WHEEL] = 'wheel';

const freeIds = (st) => st.order.filter(id => !st.caged[id]);
const targetsFor = (st, pid) => {
  const others = freeIds(st).filter(id => id !== pid), onWheel = others.filter(id => st.pos[id] === WHEEL);
  return onWheel.length ? onWheel : others;
};
const bot = (st) => st.phase === 'roll' ? { type: 'roll' } : { type: 'trigger', target: targetsFor(st, st.order[st.turn])[0] };

const game = {
  id: 'mousetrap', name: 'Cheese Chase', category: 'action',
  blurb: 'Race mice round the track, build a wild contraption, then spring the trap on a rival!',
  help: [
    'Tap ROLL on your phone: the die tumbles on the TV and your mouse hops round the track. Cheese spaces give you a piece of cheese.',
    'Build spaces add the next part to the contraption on the TV: crank, boot, bucket, ball, slide, cage.',
    'When all six parts are built, landing on a trap space lets you set it off on a rival (mice on the cheese wheel first). The whole chain runs and the victim is caged.',
    'Last free mouse wins; after 22 rounds the mouse with the most cheese wins.',
  ],
  minPlayers: 1, maxPlayers: 4,
  setup: S.setup('One player races a computer.', 'Take turns rolling and running.'),
  N, WHEEL, PARTS, TYPES, targetsFor, TIMING, moveMs, CHAIN_MS,

  create(seats, opts = {}) {
    const { order, bots } = S.roster(seats, opts);
    const z = (v) => Object.fromEntries(order.map(id => [id, v]));
    const st = { order, bots, turn: 0, round: 1, pos: z(0), cheese: z(0), caged: {}, parts: [], builders: [], phase: 'roll', roll: null, event: null, chain: null, finished: false, winner: null, seq: 0, busyUntil: 0, wakeAt: null };
    return S.pace(st, 600);
  },
  tick: S.makeTick(() => game, bot),
  action(prev, pid, a) {
    S.checkTurn(prev, pid);
    const st = { ...prev, pos: { ...prev.pos }, cheese: { ...prev.cheese }, caged: { ...prev.caged }, parts: prev.parts.slice(), builders: prev.builders.slice(), seq: prev.seq + 1 };
    const end = (busy) => {
      const free = freeIds(st);
      const t = free.length ? S.nextActive(st, prev.turn, id => !st.caged[id]) : prev.turn, wraps = t <= prev.turn;
      if (free.length <= 1 || (st.round >= MAX_ROUNDS && wraps)) return finish(st, free, busy);
      st.turn = t;
      if (wraps) st.round++;
      st.phase = 'roll'; st.roll = null;
      return S.pace(st, busy);
    };
    if (a.type === 'roll') {
      if (prev.phase !== 'roll') throw new Error('Choose what to do with the trap.');
      const d = 1 + rand(6), to = (prev.pos[pid] + d) % N;
      st.pos[pid] = to; st.roll = d;
      const type = TYPES[to];
      let note = null;
      if (type === 'cheese') { st.cheese[pid]++; note = 'Cheese!'; }
      else if (type === 'build' && st.parts.length < PARTS.length) { st.parts.push(PARTS[st.parts.length]); st.builders.push(pid); note = `Built the ${PARTS[st.parts.length - 1]}`; }
      st.event = { type: 'move', by: pid, roll: d, from: prev.pos[pid], to, space: type, note, seq: st.seq };
      if (type === 'trap' && st.parts.length === PARTS.length && targetsFor(st, pid).length) {
        st.phase = 'trap'; st.roll = d;
        return S.pace(st, moveMs(d), 300);
      }
      return end(moveMs(d));
    }
    if (a.type === 'trigger' || a.type === 'pass') {
      if (prev.phase !== 'trap') throw new Error('There is no trap to set off.');
      if (a.type === 'pass') return end(600);
      const t = a.target;
      if (!targetsFor(prev, pid).includes(t)) throw new Error('Pick a mouse that can be trapped.');
      st.caged[t] = true; st.pos[t] = WHEEL;
      st.chain = { by: pid, target: t, parts: PARTS.slice(), seq: st.seq };
      st.event = { type: 'trap', by: pid, target: t, seq: st.seq };
      st.parts = []; st.builders = [];
      return end(CHAIN_MS);
    }
    throw new Error('Unknown action.');
  },
  publicView(st) {
    const v = { game: 'mousetrap', order: st.order, bots: st.bots, n: N, wheel: WHEEL, types: TYPES, partNames: PARTS, pos: st.pos, cheese: st.cheese, caged: st.caged, parts: st.parts, builders: st.builders, phase: st.phase, roll: st.roll, event: st.event, chain: st.chain, current: st.finished ? null : st.order[st.turn], round: st.round, maxRounds: MAX_ROUNDS, finished: st.finished, winner: st.winner, seq: st.seq, busyUntil: st.busyUntil, timing: TIMING, canTrap: st.phase === 'trap' ? targetsFor(st, st.order[st.turn]) : [] };
    if (st.finished) {
      v.resultNote = st.byRounds ? 'Most cheese after the last round' : 'Last mouse free';
      v.results = st.order.map(id => ({ id, win: id === st.winner, score: (id === st.winner ? 1000 : st.caged[id] ? 0 : 100) + st.cheese[id], label: `${st.cheese[id]} cheese${st.caged[id] ? ' · caged' : ''}` })).sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) { return { ...game.publicView(st), you: pid }; },
};
function finish(st, free, busy = 2000) {
  const pool = free.length ? free : st.order;
  const w = pool.reduce((b, id) => st.cheese[id] > st.cheese[b] ? id : b, pool[0]);
  st.finished = true; st.winner = w; st.byRounds = free.length > 1; st.wakeAt = null; st.busyUntil = Date.now() + busy;
  return st;
}
module.exports = game;
