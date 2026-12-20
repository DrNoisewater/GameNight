// Shh! Grandpa's Napping: race along the hall to the fridge. Spin the colour spinner, move to the next space of that
// colour, then press the nightstand alarm as many times as the space says. A secret, random number of presses
// (kept on the server) wakes Grandpa: whoever pressed the last one is sent back to the start.
'use strict';
const { rand } = require('../lib/util');
const S = require('../lib/suspense');

const COLORS = ['red', 'blue', 'green', 'yellow'];
const FRIDGE = 24, MAX_ROUNDS = 40;
const colorAt = (i) => COLORS[(i + Math.floor(i / 4)) % 4];
const needAt = (i) => 1 + (i % 3);                          // presses a space asks for: 1 to 3
const PATH = Array.from({ length: FRIDGE }, (_, k) => ({ color: colorAt(k + 1), need: needAt(k + 1) })); // spaces 1..24 (index k = space k+1; 24 is the fridge)
// TV timing (ms): spinner + hops, one alarm press (finger down, a held breath, the result), a wake-up, the finish.
const T = { spin: 2800, hop: 420, press: 1700, wake: 4800, end: 5200 };
const newThreshold = () => 10 + rand(16);                   // wakes after 10..25 presses in total

function moveFor(pos, color) {
  for (let i = pos + 1; i < FRIDGE; i++) if (colorAt(i) === color) return i;
  return FRIDGE;
}
const bot = (st) => ({ type: st.phase === 'spin' ? 'spin' : 'press' });

const game = {
  id: 'sleepydad', name: "Shh! Grandpa's Napping", category: 'action',
  blurb: 'Sneak to the fridge past a dozing grandpa. Press the alarm too often and he wakes up!',
  help: [
    'Spin the colour spinner on your phone (flick it or press the button). Your mouse tiptoes to the next space of that colour.',
    'Each space shows how many times you must press the nightstand alarm button. Press that many times, one slow press at a time.',
    'Grandpa wakes after a secret number of presses by everyone (his eyelids twitch as it gets close). If he wakes on your press, you go back to the start.',
    'The first one to the fridge wins.',
  ],
  minPlayers: 1, maxPlayers: 4,
  setup: S.setup('One player sneaks against a computer.', 'Take turns spinning, sneaking and pressing.'),
  COLORS, PATH, FRIDGE, colorAt, needAt, moveFor, T,

  create(seats, opts = {}) {
    const { order, bots } = S.roster(seats, opts);
    const st = { order, bots, turn: 0, round: 1, pos: Object.fromEntries(order.map(id => [id, 0])), phase: 'spin', spin: null, need: 0, done: 0, noise: 0, threshold: newThreshold(), event: null, finished: false, ending: false, winner: null, seq: 0, busyUntil: 0, wakeAt: null };
    return S.pace(st, 600);
  },
  tick(prev, now) {
    if (prev.ending) return { ...prev, ending: false, finished: true, wakeAt: null, busyUntil: 0 };
    return S.makeTick(() => game, bot)(prev, now);
  },
  action(prev, pid, a) {
    S.checkTurn(prev, pid);
    const st = { ...prev, pos: { ...prev.pos }, seq: prev.seq + 1 };
    const endTurn = (busy, extra) => { st.turn = (prev.turn + 1) % prev.order.length; if (st.turn === 0) st.round++; st.phase = 'spin'; st.need = 0; st.done = 0; st.spin = null; return S.pace(st, busy, extra); };
    if (a.type === 'spin') {
      if (prev.phase !== 'spin') throw new Error('Press the alarm now.');
      const color = COLORS[rand(4)], to = moveFor(prev.pos[pid], color);
      st.pos[pid] = to; st.spin = color;
      st.event = { type: 'move', by: pid, color, from: prev.pos[pid], to, seq: st.seq };
      // reaching the fridge: the TV plays the walk and the cheer first ("ending"), then tick() shows the results card
      if (to >= FRIDGE) { st.ending = true; st.winner = pid; st.busyUntil = Date.now() + T.spin + (to - prev.pos[pid]) * T.hop + T.end; st.wakeAt = st.busyUntil; return st; }
      st.phase = 'press'; st.need = needAt(to); st.done = 0;
      return S.pace(st, T.spin + (to - prev.pos[pid]) * T.hop, 400);
    }
    if (a.type === 'press') {
      if (prev.phase !== 'press') throw new Error('Spin first.');
      st.noise = prev.noise + 1; st.done = prev.done + 1;
      if (st.noise >= prev.threshold) {
        st.event = { type: 'wake', by: pid, from: prev.pos[pid], seq: st.seq };
        st.pos[pid] = 0; st.noise = 0; st.threshold = newThreshold();
        if (st.round >= MAX_ROUNDS && st.turn === st.order.length - 1) return finishByRounds(endTurn(T.wake));
        return endTurn(T.wake, 1000);
      }
      st.event = { type: 'press', by: pid, n: st.done, need: st.need, seq: st.seq };
      if (st.done >= st.need) {
        if (st.round >= MAX_ROUNDS && prev.turn === prev.order.length - 1) return finishByRounds(endTurn(T.press));
        return endTurn(T.press, 500);
      }
      st.busyUntil = Date.now() + T.press; st.wakeAt = S.isBot(pid) ? Date.now() + T.press + 500 : null;
      return st;
    }
    throw new Error('Unknown action.');
  },
  publicView(st) {
    const v = { game: 'sleepydad', order: st.order, bots: st.bots, pos: st.pos, phase: st.phase, spin: st.spin, need: st.need, done: st.done, event: st.event, stir: Math.min(4, Math.floor(st.noise / st.threshold * 5)), ending: !!st.ending, current: st.finished || st.ending ? null : st.order[st.turn], round: st.round, maxRounds: MAX_ROUNDS, fridge: FRIDGE, path: PATH, finished: st.finished, winner: st.winner, seq: st.seq, busyUntil: st.busyUntil };
    if (st.finished) {
      v.resultNote = st.byRounds ? 'Grandpa slept all night: furthest mouse wins' : 'Made it to the fridge!';
      v.results = st.order.map(id => ({ id, win: id === st.winner, score: st.pos[id] + (id === st.winner ? 100 : 0), label: st.pos[id] >= FRIDGE ? 'At the fridge' : `Space ${st.pos[id]}` })).sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) { return { ...game.publicView(st), you: pid }; },
};
function finishByRounds(st) {
  const w = st.order.reduce((b, id) => st.pos[id] > st.pos[b] ? id : b, st.order[0]);
  return { ...st, finished: true, winner: w, byRounds: true, wakeAt: null };
}
module.exports = game;
