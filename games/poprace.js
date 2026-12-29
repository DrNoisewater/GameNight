// Pop Race — a bump-and-race game for 2-4 players. Roll the pop-dome die, bring your four pawns
// round the ring and up your finish lane. Server-authoritative; every function returns a NEW state.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');

const RING = 40, LANE_END = 43, PAWNS = 4;
const slotOf = (st, pid) => { const i = st.order.indexOf(pid); return st.order.length === 2 ? i * 2 : i; };
const absCell = (slot, p) => (slot * 10 + p) % RING;

function legalMoves(st, pid, roll) {
  const mine = st.pawns[pid], out = [];
  const slot = slotOf(st, pid);
  mine.forEach((p, i) => {
    let to;
    if (p === -1) { if (roll === 6 || st.exit === 'any') to = 0; else return; }
    else { to = p + roll; if (to > LANE_END) return; }
    if (mine.some((q, j) => j !== i && q === to)) return;
    let bump = null;
    if (to <= RING - 1) {
      const cell = absCell(slot, to);
      for (const o of st.order) {
        if (o === pid) continue;
        const os = slotOf(st, o);
        const j = st.pawns[o].findIndex(q => q >= 0 && q <= RING - 1 && absCell(os, q) === cell);
        if (j >= 0) { bump = { pid: o, pawn: j, from: st.pawns[o][j] }; break; }
      }
    }
    out.push({ pawn: i, from: p, to, bump, home: p === -1, finish: to >= RING && p < RING });
  });
  return out;
}
const done = (st, pid) => st.pawns[pid].every(p => p >= RING);
const stuckHome = (st, pid) => st.pawns[pid].every(p => p === -1 || p >= RING);
const score = (st, pid) => st.pawns[pid].reduce((a, p) => a + (p >= RING ? 100 : 0) + Math.max(0, p), 0);

function wake(st, delay) {
  const cur = st.order[st.turn];
  st.wakeAt = !st.finished && isBot(cur) ? Date.now() + delay : null;
}
function nextTurn(st) { st.turn = (st.turn + 1) % st.order.length; st.phase = 'roll'; st.roll = null; st.legal = []; st.tries = 0; }

function doMove(st, pid, m, roll) {
  st.pawns[pid][m.pawn] = m.to;
  if (m.bump) st.pawns[m.bump.pid][m.bump.pawn] = -1;
  st.seq++;
  st.last = { seq: st.seq, by: pid, roll, move: { pawn: m.pawn, from: m.from, to: m.to }, bump: m.bump, finish: m.finish, home: m.home };
  if (done(st, pid)) { st.finished = true; st.winner = pid; st.phase = 'done'; st.legal = []; wake(st, 0); return; }
  if (roll === 6) { st.phase = 'roll'; st.roll = null; st.legal = []; st.tries = 0; }
  else nextTurn(st);
  wake(st, 3000);
}

function botPick(st, pid, legal) {
  let best = legal[0], bs = -1e9;
  for (const m of legal) {
    const s = (m.bump ? 60 + m.bump.from : 0) + (m.finish ? 40 : 0) + (m.home ? 30 : 0) + m.to * 0.6 + rand(8);
    if (s > bs) { bs = s; best = m; }
  }
  return best;
}

module.exports = {
  id: 'poprace',
  name: 'Pop Race',
  blurb: 'Pop the dome, bump your rivals home and race four pawns around the ring.',
  help: [
    'Tap POP! to roll. You need a 6 to bring a pawn out (if stuck at home you get 3 tries).',
    'Move one pawn the number shown. Land on a rival to send it home!',
    'Your own pawns cannot share a space. A 6 gives you another go.',
    'First to get all four pawns into the finish lane wins. No rolling past its end.',
  ],
  minPlayers: 1, maxPlayers: 4,
  setup: {
    seatKinds: ['phone', 'keyboard', 'gamepad'], cpu: true,
    options: [
      { id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 3' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }] },
      { id: 'exit', label: 'Leaving home', default: 'six', choices: [{ value: 'six', label: 'Roll a 6' }, { value: 'any', label: 'Any roll (quick game)' }] },
    ],
    note: 'Roll a 6 to bring a pawn out. A 6 also gives you another roll.',
  },
  legalMoves, RING, LANE_END,

  create(seats, opts = {}) {
    if (seats.length > 4) throw new Error('Pop Race is for up to 4 players.');
    let nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 3 - seats.length) : Number(opts.bots);
    nb = Math.min(nb, 4 - seats.length);
    if (seats.length + nb < 2) throw new Error('Pop Race needs at least 2 players — add a computer player.');
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const st = { order, bots, exit: opts.exit === 'any' ? 'any' : 'six', pawns: {}, turn: 0, phase: 'roll', roll: null, legal: [], tries: 0, last: null, seq: 0, finished: false, winner: null, wakeAt: null };
    for (const id of order) st.pawns[id] = Array(PAWNS).fill(-1);
    wake(st, 1200);
    return st;
  },

  tick(prev) {
    const cur = prev.order[prev.turn];
    if (prev.finished || !isBot(cur)) return { ...prev, wakeAt: null };
    if (prev.phase === 'roll') return module.exports.action(prev, cur, { type: 'roll' });
    const m = botPick(prev, cur, prev.legal);
    return module.exports.action(prev, cur, { type: 'move', pawn: m.pawn });
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (prev.order[prev.turn] !== pid) throw new Error("It's not your turn.");
    const st = clone(prev);
    if (a.type === 'roll') {
      if (st.phase !== 'roll') throw new Error('Pick a pawn to move.');
      const roll = rand(6) + 1;
      const legal = legalMoves(st, pid, roll);
      st.roll = roll;
      if (legal.length === 0) {
        st.seq++; st.last = { seq: st.seq, by: pid, roll, none: true };
        st.legal = [];
        if (roll === 6) { st.tries = 0; st.phase = 'roll'; }
        else if (stuckHome(st, pid) && st.tries < 2) { st.tries++; st.phase = 'roll'; }
        else nextTurn(st);
        wake(st, 2000);
        return st;
      }
      if (legal.length === 1) { doMove(st, pid, legal[0], roll); return st; }
      st.legal = legal; st.phase = 'move';
      st.seq++; st.last = { seq: st.seq, by: pid, roll, choosing: true };
      wake(st, 1800);
      return st;
    }
    if (a.type === 'move') {
      if (st.phase !== 'move') throw new Error('Roll the dome first.');
      const m = st.legal.find(x => x.pawn === Number(a.pawn));
      if (!m) throw new Error("That pawn can't move.");
      doMove(st, pid, m, st.roll);
      return st;
    }
    throw new Error('Unknown action.');
  },

  publicView(st) {
    const v = {
      game: 'poprace', order: st.order, bots: st.bots, pawns: st.pawns, exit: st.exit,
      slots: Object.fromEntries(st.order.map(id => [id, slotOf(st, id)])),
      current: st.finished ? null : st.order[st.turn], phase: st.phase, roll: st.roll, legal: st.legal, tries: st.tries,
      last: st.last, seq: st.seq, finished: st.finished, winner: st.winner,
      thinking: !st.finished && isBot(st.order[st.turn]),
    };
    if (st.finished) {
      v.resultNote = 'All four pawns made it home!';
      v.results = st.order.map(id => ({ id, win: id === st.winner, score: score(st, id), label: `${st.pawns[id].filter(p => p >= RING).length}/4 home` })).sort((a, b) => (b.win - a.win) || (b.score - a.score));
    }
    return v;
  },
  privateView(st, pid) { return { ...module.exports.publicView(st), you: pid }; },
};
