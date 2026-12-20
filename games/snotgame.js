// Goo Grab: a silly giant with a huge nose holds coloured strands of goo. Pull one (slow drag on the phone).
// One strand is secretly the "pop" strand (picked on the server with crypto): whoever pulls it pops the giant's
// hat and is out. Last one in wins; if the strands run out, most strands wins.
'use strict';
const { rand } = require('../lib/util');
const S = require('../lib/suspense');

const STRANDS = 10;
const COLS = ['#7bd96b', '#ff7ab8', '#ffd23f', '#4fc3f7', '#ff9248', '#b388ff', '#5eead4', '#ff5d5d', '#a3e635', '#f0abfc'];
// TV timing (ms): a safe pull (stretch, hold the breath, plop) and a pop (the whole head blows), then the ending.
const T = { safe: 4200, pop: 7000, end: 7600 };
const pickSecret = (left) => left[rand(left.length)];

const bot = (st) => { const left = st.left; return { type: 'pull', i: left[rand(left.length)] }; };

const game = {
  id: 'snotgame', name: 'Goo Grab', category: 'action',
  blurb: 'Pull goo strands from a giant\'s nose. One of them pops his hat: don\'t be the one!',
  help: [
    'On your turn, press a strand of goo on your phone, drag down slowly, then let go to pull it out.',
    'One secret strand pops the giant\'s hat. If you pull it, you are out.',
    'After a pop the hat resets with a new secret strand. Last player in wins; if the goo runs out, most strands wins.',
  ],
  minPlayers: 1, maxPlayers: 4,
  setup: S.setup('One player takes on a computer.', 'Take turns pulling goo.'),
  STRANDS, COLS, T,

  create(seats, opts = {}) {
    const { order, bots } = S.roster(seats, opts);
    const left = Array.from({ length: STRANDS }, (_, i) => i);
    const st = { order, bots, turn: 0, left, secret: pickSecret(left), got: Object.fromEntries(order.map(id => [id, 0])), out: {}, last: null, finished: false, ending: false, winner: null, seq: 0, busyUntil: 0, wakeAt: null };
    return S.pace(st, 600);
  },
  tick(prev, now) {
    if (prev.ending) return { ...prev, ending: false, finished: true, wakeAt: null, busyUntil: 0 };
    return S.makeTick(() => game, bot)(prev, now);
  },
  action(prev, pid, a) {
    S.checkTurn(prev, pid);
    if (a.type !== 'pull') throw new Error('Unknown action.');
    const i = Number(a.i);
    if (!prev.left.includes(i)) throw new Error('That strand is already gone.');
    const st = { ...prev, left: prev.left.filter(x => x !== i), got: { ...prev.got }, out: { ...prev.out }, seq: prev.seq + 1 };
    const pop = i === prev.secret;
    if (pop) st.out[pid] = true; else st.got[pid]++;
    st.last = { i, by: pid, pop, seq: st.seq };
    if (pop) st.secret = st.left.length ? pickSecret(st.left) : -1;
    const active = st.order.filter(id => !st.out[id]);
    if (active.length <= 1 || !st.left.length) {
      // the TV plays the last pull first ("ending"), then tick() shows the results card
      st.ending = true; st.busyUntil = Date.now() + (pop ? T.pop : T.safe) + T.end; st.wakeAt = st.busyUntil;
      const pool = active.length ? active : st.order;
      st.winner = pool.reduce((b, id) => st.got[id] > st.got[b] ? id : b, pool[0]);
      return st;
    }
    st.turn = S.nextActive(st, prev.turn, id => !st.out[id]);
    return S.pace(st, pop ? T.pop : T.safe, 1800);
  },
  publicView(st) {
    const v = { game: 'snotgame', order: st.order, bots: st.bots, left: st.left, cols: COLS, total: STRANDS, got: st.got, out: st.out, current: st.finished || st.ending ? null : st.order[st.turn], last: st.last, finished: st.finished, ending: !!st.ending, winner: st.winner, seq: st.seq, busyUntil: st.busyUntil };
    if (st.finished) {
      v.resultNote = 'Last one in, or most goo';
      v.results = st.order.map(id => ({ id, win: id === st.winner, score: (id === st.winner ? 1000 : st.out[id] ? 0 : 100) + st.got[id], label: `${st.got[id]} strand${st.got[id] === 1 ? '' : 's'}${st.out[id] ? ' · popped' : ''}` })).sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) { return { ...game.publicView(st), you: pid }; },
};
module.exports = game;
