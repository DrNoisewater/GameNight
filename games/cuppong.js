// Beer Pong: two teams, ten cups each in a triangle at the far end of a long table. Slingshot throw: on the phone you
// pull the ball back; the pull sets where it is aimed (x sideways, d distance along the table). The SERVER works out
// where the ball lands (aim + a little crypto wobble, shown on the phone as a circle) and whether it sinks.
// Two balls a turn; if both sink the team gets the balls back. Cups re-rack at 6, 3 and 1. Sink the last cup and the
// other team gets a redemption turn (keeps throwing until a miss; clear every cup and it goes to 3-cup overtime).
// 1 player = vs computer.
'use strict';
const crypto = require('crypto');
const { rand, makeBots, isBot } = require('../lib/util');

const FIRST_D = 1.95;        // metres from the thrower's edge to the front row of the target triangle
const ROW_GAP = 0.078, CUP_GAP = 0.092;
const SINK = 0.034, RIM = 0.058;   // ball lands within SINK of a cup centre = in; between SINK and RIM = rim bounce
const RIM_CHANCE = 0.4;
const SIGMA = 0.011;               // crypto wobble, metres
const BUSY_MS = 3400;              // the TV plays each throw (flight, splash, camera) at a readable pace
const LEVEL_SIGMA = { easy: 0.05, normal: 0.032, hard: 0.02 };
const ROWS = { 10: [4, 3, 2, 1], 6: [3, 2, 1], 3: [2, 1], 1: [1] };

const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const gauss = () => { const u = (rand(1e6) + 0.5) / 1e6, v = (rand(1e6) + 0.5) / 1e6; return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const r3 = (n) => Math.round(n * 1000) / 1000;

// Positions for n cups (10, 6, 3 or 1) in a tight triangle, front row first.
function formation(n) {
  const out = [];
  (ROWS[n] || ROWS[10]).forEach((m, k) => { for (let i = 0; i < m; i++) out.push({ x: r3((i - (m - 1) / 2) * CUP_GAP), d: r3(FIRST_D + k * ROW_GAP) }); });
  return out;
}
// Where a throw lands: exactly where the pull aimed, plus the random wobble. aim {x,d}, noise [nx, nd] ~ N(0,1).
// (The phone draws a circle of radius WOBBLE_R around the aim: about 95% of throws land inside it.)
const WOBBLE_R = Math.round(SIGMA * 2.45 * 1000) / 1000;
function landing(aim, noise = [0, 0]) {
  return { x: aim.x + noise[0] * SIGMA, d: aim.d + noise[1] * SIGMA };
}
// What a ball landing at (x,d) does to a set of cups: { result: 'sunk'|'rim'|'miss', cup: id|null }. roll is 0..1.
function judge(cups, x, d, roll) {
  let best = null, bd = 9;
  for (const c of cups) { const k = Math.hypot(c.x - x, c.d - d); if (k < bd) { bd = k; best = c; } }
  if (best && bd <= SINK) return { result: 'sunk', cup: best.id };
  if (best && bd <= RIM) return roll < RIM_CHANCE ? { result: 'sunk', cup: best.id, rim: true } : { result: 'rim', cup: null };
  return { result: 'miss', cup: null };
}

const thrower = (st) => st.teams[st.turn.team].ids[st.ptr[st.turn.team] % st.teams[st.turn.team].ids.length];
const other = (t) => 1 - t;

function rerack(team) {
  const n = team.cups.length;
  if (!(n === 6 || n === 3 || n === 1) || team.reracked[n]) return false;
  const f = formation(n);
  team.cups = team.cups.map((c, i) => ({ id: c.id, x: f[i].x, d: f[i].d }));
  team.reracked = { ...team.reracked, [n]: true };
  return true;
}

function wake(st) {
  const cur = st.finished ? null : thrower(st);
  st.wakeAt = cur && isBot(cur) ? Math.max(Date.now() + 300, st.busyUntil) : null;
  return st;
}

// Applies one landed ball to the state (already cloned by the caller).
function applyBall(st, pid, x, d, roll, aim) {
  const t = st.turn.team, foe = other(t);
  st.seq += 1;
  const j = judge(st.teams[foe].cups, x, d, roll);
  const last = { seq: st.seq, by: pid, team: t, pw: st.pw ?? 0.5, x: r3(x), d: r3(d), ax: aim.x, ad: aim.d, result: j.result, cup: j.cup, rim: !!j.rim, ball: st.turn.ball };
  if (j.result === 'sunk') {
    st.teams[foe] = { ...st.teams[foe], cups: st.teams[foe].cups.filter(c => c.id !== j.cup) };
    st.hits = { ...st.hits, [pid]: (st.hits[pid] || 0) + 1 };
    st.turn = { ...st.turn, hits: st.turn.hits + 1 };
  }
  st.last = last;
  st.busyUntil = Date.now() + BUSY_MS;
  if (st.redeem) {
    // Redemption: team t (the one that lost) keeps throwing until a miss.
    if (j.result !== 'sunk') { st.finished = true; st.winnerTeam = foe; last.note = 'Redemption missed'; return wake(st); }
    st.ptr = st.ptr.slice(); st.ptr[t] += 1;
    if (!st.teams[foe].cups.length) { // cleared every cup: 3-cup overtime, the team that was winning throws first
      const f = formation(3);
      st.teams = st.teams.map(tm => ({ ids: tm.ids, cups: f.map((c, i) => ({ id: i, ...c })), reracked: { 3: true } }));
      st.turn = { team: foe, ball: 1, hits: 0, back: false }; st.redeem = null; st.overtime = true;
      last.note = 'Overtime!'; return wake(st);
    }
    last.note = 'Keep going!'; return wake(st);
  }
  if (!st.teams[foe].cups.length) {
    st.redeem = { winner: t }; st.ptr = st.ptr.slice(); st.ptr[t] += 1;
    st.turn = { team: foe, ball: 1, hits: 0, back: false }; last.note = 'Last cup! Redemption'; return wake(st);
  }
  if (st.turn.ball < 2) { st.turn = { ...st.turn, ball: st.turn.ball + 1 }; return wake(st); }
  // turn over
  const both = st.turn.hits === 2;
  st.ptr = st.ptr.slice(); st.ptr[t] += 1;
  const tm = { ...st.teams[foe], reracked: { ...st.teams[foe].reracked } };
  st.teams[foe] = tm;
  last.rerack = rerack(tm);
  if (both) { st.turn = { team: t, ball: 1, hits: 0, back: true }; last.note = 'Balls back!'; }
  else st.turn = { team: foe, ball: 1, hits: 0, back: false };
  return wake(st);
}

function copy(prev) {
  return { ...prev, teams: prev.teams.map(t => ({ ...t, cups: t.cups.slice() })), hits: { ...prev.hits } };
}

module.exports = {
  id: 'cuppong',
  name: 'Beer Pong',
  category: 'action',
  blurb: 'Flick a ball across the table into the other team\'s cups. 1 player vs the computer, or teams of friends.',
  help: [
    'Slingshot: put your thumb on the ball and pull it back. The ball flies the opposite way, so pull to the right to throw left. A longer pull throws farther. Let go to throw. The picture shows the arc and where it lands; the circle is the random wobble.',
    'Each turn is two balls. Sink both and you get the balls back for another turn.',
    'When a team is down to 6, 3 or 1 cups, they are pushed back together into a tight triangle.',
    'Sink the other team\'s last cup and they get a redemption turn: they keep throwing until they miss. Clear every cup and it goes to a 3-cup overtime.',
    'Everyone takes turns throwing for their team.',
  ],
  minPlayers: 1, maxPlayers: 6,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [{ id: 'cpu', label: 'Computer strength', default: 'normal', showIf: { maxSeats: 1 }, choices: [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }] }],
    notes: { solo: 'One player takes on the computer.', multi: 'Players are split into two teams (1st, 3rd, 5th vs 2nd, 4th, 6th seat).' },
  },
  formation, landing, judge, SINK, RIM, ROWS, WOBBLE_R, SIGMA,

  create(seats, opts = {}) {
    if (seats.length < 1 || seats.length > 6) throw new Error('Beer Pong is for 1 to 6 players.');
    const bots = seats.length === 1 ? makeBots(1, 'Computer') : [];
    const all = [...seats, ...bots.map(b => b.id)];
    const ids = [all.filter((_, i) => i % 2 === 0), all.filter((_, i) => i % 2 === 1)];
    const f = formation(10);
    const teams = ids.map(list => ({ ids: list, cups: f.map((c, i) => ({ id: i, ...c })), reracked: {} }));
    const st = {
      order: all, bots, level: ['easy', 'normal', 'hard'].includes(opts.cpu) ? opts.cpu : 'normal', teams, ptr: [0, 0],
      turn: { team: crypto.randomInt(2), ball: 1, hits: 0, back: false }, redeem: null, overtime: false, last: null, hits: {}, busyUntil: Date.now() + 1500,
      finished: false, winnerTeam: null, seq: 0, wakeAt: null,
    };
    return wake(st);
  },
  tick(prev) {
    if (prev.finished) return { ...prev, wakeAt: null };
    const pid = thrower(prev);
    if (!isBot(pid)) return { ...prev, wakeAt: null };
    if (Date.now() < prev.busyUntil) return { ...prev, wakeAt: prev.busyUntil };
    const st = copy(prev), foe = other(st.turn.team), cups = st.teams[foe].cups;
    const target = cups[rand(cups.length)], sig = LEVEL_SIGMA[prev.level] || LEVEL_SIGMA.normal;
    const aim = { x: r3(target.x), d: r3(target.d) };
    return applyBall(st, pid, target.x + gauss() * sig, target.d + gauss() * sig, rand(1000) / 1000, aim);
  },
  action(prev, pid, a, rng) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (thrower(prev) !== pid) throw new Error("It's not your turn.");
    if (a.type === 'aim') return prev; // aiming now travels on the live lane, not through game state
    if (a.type !== 'throw') throw new Error('Unknown action.');
    if (Date.now() < prev.busyUntil) throw new Error('Hold on: the ball is still flying.');
    const aim = { x: r3(num(a.x, -0.3, 0.3)), d: r3(num(a.d, 1.7, 2.35, 2.03)) };
    const [nx, nd, roll] = rng ? rng() : [gauss(), gauss(), rand(1000) / 1000];
    const p = landing(aim, [nx, nd]);
    const st = copy(prev);
    st.pw = r3(num(a.pw, 0, 1, 0.5));
    return applyBall(st, pid, p.x, p.d, roll, aim);
  },
  publicView(st) {
    const cur = st.finished ? null : thrower(st);
    const v = {
      game: 'cuppong', order: st.order, bots: st.bots, level: st.level, current: cur, turn: st.turn, ptr: st.ptr,
      teams: st.teams.map(t => ({ ids: t.ids, cups: t.cups })), redeem: st.redeem, overtime: st.overtime, wobble: WOBBLE_R, last: st.last, hits: st.hits, busyUntil: st.busyUntil,
      finished: st.finished, winnerTeam: st.winnerTeam, seq: st.seq,
    };
    if (st.finished) {
      const w = st.winnerTeam;
      v.resultNote = `${w === 0 ? 'Red' : 'Blue'} cups win`;
      v.results = st.order.map(id => ({ id, win: st.teams[w].ids.includes(id), score: st.hits[id] || 0, label: `${st.hits[id] || 0} sunk` }))
        .sort((a, b) => (b.win - a.win) || (b.score - a.score));
    }
    return v;
  },
  privateView(st, pid) { return { ...module.exports.publicView(st), you: pid }; },
};
