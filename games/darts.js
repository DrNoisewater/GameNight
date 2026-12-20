// Darts: drag the reticle on the close-up board to aim, flick up to throw. The AIM decides where the dart goes: the
// flick only starts the throw (its strength is sent as `pw` and only changes how the throw looks). The server adds a
// small random wobble (WOBBLE_SIGMA mm, from crypto; the phone draws a circle of WOBBLE_R) and scores the landing spot.
// 501/301 double-out or Around the Clock, 1-6 players.
'use strict';
const { rand } = require('../lib/util');

// Board geometry in millimetres (regulation sizes), y up, 20 at the top, numbers clockwise.
const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const RING = { bull: 6.35, outer: 15.9, tripleIn: 99, tripleOut: 107, doubleIn: 162, doubleOut: 170, board: 225 };
const WOBBLE_SIGMA = 6;   // mm of random wobble in each direction
const WOBBLE_R = 15;      // mm: about 95% of darts land inside this circle around the aim
const MAX_ROUNDS = 20;

function scoreAt(x, y) {
  const r = Math.hypot(x, y);
  if (r <= RING.bull) return { n: 25, mult: 2, pts: 50, label: 'Bull', double: true };
  if (r <= RING.outer) return { n: 25, mult: 1, pts: 25, label: '25', double: false };
  if (r > RING.doubleOut) return { n: 0, mult: 0, pts: 0, label: 'Miss', double: false };
  const deg = ((90 - Math.atan2(y, x) * 180 / Math.PI) % 360 + 360) % 360;
  const n = ORDER[Math.floor((deg + 9) / 18) % 20];
  const mult = r >= RING.doubleIn ? 2 : r >= RING.tripleIn && r <= RING.tripleOut ? 3 : 1;
  return { n, mult, pts: n * mult, label: (mult === 3 ? 'T' : mult === 2 ? 'D' : '') + n, double: mult === 2 };
}
// Centre of a target (for tests and the computer): segment n, ring 'S'|'D'|'T'|'bull'|'outer'.
function spotFor(n, ring = 'S') {
  if (n === 25) return [0, ring === 'bull' ? 0 : 11];
  const a = (90 - ORDER.indexOf(n) * 18) * Math.PI / 180;
  const r = ring === 'D' ? 166 : ring === 'T' ? 103 : 135;
  return [Math.cos(a) * r, Math.sin(a) * r];
}
const gauss = () => { const u = (rand(1e6) + 0.5) / 1e6, v = (rand(1e6) + 0.5) / 1e6; return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

// Where a throw lands: the aim point plus the wobble (mm). The flick velocity does not move it.
function landing(ax, ay, vx, vy, noise = [0, 0]) {
  return [ax + noise[0], ay + noise[1]];
}

// A way to check out from `left` with at most `darts` darts, finishing on a double or the bull: 'T20 T20 D20', or null.
const SHOTS = (() => {
  const o = [];
  for (let n = 1; n <= 20; n++) { o.push({ l: String(n), p: n }, { l: 'D' + n, p: 2 * n, d: true }, { l: 'T' + n, p: 3 * n }); }
  o.push({ l: '25', p: 25 }, { l: 'Bull', p: 50, d: true });
  return o.sort((a, b) => b.p - a.p);
})();
const FINISH = SHOTS.filter(x => x.d);
function checkout(left, darts = 3) {
  if (left < 2 || left > 170 || darts < 1) return null;
  const go = (rest, k) => {
    for (const f of FINISH) if (f.p === rest) return [f.l];
    if (k <= 1) return null;
    for (const s of SHOTS) { if (s.p >= rest - 1) continue; const r = go(rest - s.p, k - 1); if (r) return [s.l, ...r]; }
    return null;
  };
  const r = go(left, darts);
  return r ? r.join(' ') : null;
}

function advance(st) {
  const st2 = { ...st, dart: 0, turnDarts: [], turnStart: null };
  st2.turn = (st.turn + 1) % st.order.length;
  if (st2.turn === 0) st2.round = st.round + 1;
  st2.busyUntil = Date.now() + 1400;
  if (st2.round > MAX_ROUNDS) return finish(st2, null);
  return st2;
}
function finish(st, winner) {
  const best = winner || (st.mode === 'clock'
    ? st.order.reduce((b, id) => st.scores[id] > st.scores[b] ? id : b, st.order[0])
    : st.order.reduce((b, id) => st.scores[id] < st.scores[b] ? id : b, st.order[0]));
  return { ...st, finished: true, winner: best, byRounds: !winner };
}

module.exports = {
  id: 'darts',
  name: 'Darts',
  category: 'action',
  blurb: 'Flick your phone to throw. 501 double-out or Around the Clock, for 1 to 6 players.',
  help: [
    'Drag the reticle on your phone\'s board to where you want the dart to land, then flick up to throw. Where you aim is where it goes; the circle shows the random wobble. The flick only throws it.',
    '501 / 301: count down to exactly zero. Your last dart must be a double (the outer ring) or the bull. Going below zero, or to 1, is a bust: the turn\'s score is undone.',
    'Around the Clock: hit 1, 2, 3 ... 20 in order (any ring counts), then the bull.',
    'Three darts per turn. After 20 rounds the closest player wins.',
  ],
  minPlayers: 1, maxPlayers: 6,
  setup: {
    seatKinds: ['phone'],
    options: [{ id: 'mode', label: 'Game', default: '501', choices: [{ value: '501', label: '501 double-out' }, { value: '301', label: '301 double-out' }, { value: 'clock', label: 'Around the Clock' }] }],
    notes: { solo: 'Practice on your own, or add players to compete.', multi: 'Players take turns: three darts each.' },
  },
  scoreAt, spotFor, landing, checkout, RING, ORDER, WOBBLE_R, WOBBLE_SIGMA,

  create(seats, opts = {}) {
    if (seats.length < 1 || seats.length > 6) throw new Error('Darts is for 1 to 6 players.');
    const mode = ['501', '301', 'clock'].includes(String(opts.mode)) ? String(opts.mode) : '501';
    const start = mode === 'clock' ? 1 : Number(mode);
    return {
      order: seats.slice(), mode, scores: Object.fromEntries(seats.map(id => [id, start])), turn: 0, dart: 0, round: 1, turnStart: null,
      turnDarts: [], lastTurn: null, aim: [0, 0], last: null, busyUntil: 0, finished: false, winner: null, seq: 0, wakeAt: null,
    };
  },
  tick(st) { return { ...st, wakeAt: null }; },
  action(prev, pid, a, rng) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (prev.order[prev.turn] !== pid) throw new Error("It's not your turn.");
    if (a.type === 'aim') return { ...prev, aim: [Math.round(num(a.x, -230, 230)), Math.round(num(a.y, -230, 230))] };
    if (a.type !== 'throw') throw new Error('Unknown action.');
    if (Date.now() < prev.busyUntil) throw new Error('Hold on: next player coming up.');
    const vx = num(a.vx, -20, 20), vy = num(a.vy, -20, 20);
    if (-vy < 0.5) throw new Error('Flick upward to throw.');
    const ax = num(a.x, -230, 230), ay = num(a.y, -230, 230);
    const noise = rng ? rng() : [gauss() * WOBBLE_SIGMA, gauss() * WOBBLE_SIGMA];
    const [x, y] = landing(ax, ay, vx, vy, noise);
    const hit = scoreAt(x, y);
    let st = { ...prev, seq: prev.seq + 1, scores: { ...prev.scores }, aim: [Math.round(ax), Math.round(ay)] };
    if (st.turnStart === null) st.turnStart = prev.scores[pid];
    const dart = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, ax: Math.round(ax), ay: Math.round(ay), pw: Math.round(num(-vy / 4, 0.1, 1) * 100) / 100, label: hit.label, pts: hit.pts, by: pid, seq: st.seq };
    st.turnDarts = [...prev.turnDarts, dart];
    st.dart = prev.dart + 1;
    let note = null, won = false, bust = false;
    if (st.mode === 'clock') {
      const target = prev.scores[pid];
      if (hit.n === target || (target === 21 && hit.n === 25)) {
        if (target === 21) { won = true; note = 'Round the clock!'; } else { st.scores[pid] = target + 1; note = target === 20 ? 'Now the bull' : `Next: ${target + 1}`; }
      }
    } else {
      const left = prev.scores[pid] - hit.pts;
      if (left < 0 || left === 1 || (left === 0 && !hit.double)) { bust = true; st.scores[pid] = st.turnStart; note = 'Bust!'; }
      else if (left === 0) { won = true; st.scores[pid] = 0; note = 'Checkout!'; }
      else st.scores[pid] = left;
    }
    dart.note = note; dart.bust = bust;
    st.last = dart;
    if (won) { st.lastTurn = { by: pid, darts: st.turnDarts }; return finish(st, pid); }
    if (bust || st.dart >= 3) {
      st.lastTurn = { by: pid, darts: st.turnDarts, bust, total: bust ? 0 : st.turnStart - st.scores[pid] };
      st = advance(st);
    }
    return st;
  },
  publicView(st) {
    const v = {
      game: 'darts', mode: st.mode, order: st.order, scores: st.scores, current: st.finished ? null : st.order[st.turn], dart: st.dart, round: st.round, maxRounds: MAX_ROUNDS,
      turnDarts: st.turnDarts, lastTurn: st.lastTurn, aim: st.aim, last: st.last, busyUntil: st.busyUntil, finished: st.finished, winner: st.winner, seq: st.seq,
      ring: RING, numbers: ORDER, wobble: WOBBLE_R,
    };
    if (st.mode !== 'clock') v.hints = Object.fromEntries(st.order.map(id => [id, checkout(st.scores[id], id === st.order[st.turn] && !st.finished ? 3 - st.dart : 3)]));
    if (st.finished) {
      const clock = st.mode === 'clock';
      v.resultNote = st.byRounds ? `After ${MAX_ROUNDS} rounds` : clock ? 'Round the clock and the bull' : 'Checked out on a double';
      v.results = st.order.map(id => ({ id, win: id === st.winner, score: clock ? st.scores[id] - 1 : -st.scores[id], label: clock ? (st.scores[id] > 20 ? (id === st.winner ? 'Finished' : 'On the bull') : `On ${st.scores[id]}`) : `${st.scores[id]} left` }))
        .sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) { return { ...module.exports.publicView(st), you: pid }; },
};
