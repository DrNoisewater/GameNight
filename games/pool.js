// Pool Hall: 8-ball for 2 players or two teams. Shots are simulated on the server (lib/pool-physics.js) so the
// result is the same for everyone; the TV replays the recorded frames in 3D. Phones aim, set power and spin.
'use strict';
const { rand, shuffle, makeBots, isBot } = require('../lib/util');
const { TABLE, simulate, rack, canPlace, packFrames, freeSpot } = require('../lib/pool-physics');

const SOLIDS = [1, 2, 3, 4, 5, 6, 7], STRIPES = [9, 10, 11, 12, 13, 14, 15];
const GROUP_BALLS = { solids: SOLIDS, stripes: STRIPES };
const MIN_SPEED = 0.4, MAX_SPEED = 6.5;
// Pacing: the TV and phones play a short cue stroke, then the recorded frames at real speed, then settle.
const STROKE_MS = 700, SETTLE_MS = 700, BOT_THINK_MS = 2600, BOT_AIM_MS = 2400;
const groupOf = (id) => id >= 1 && id <= 7 ? 'solids' : id >= 9 ? 'stripes' : null;
const other = (g) => g === 'solids' ? 'stripes' : 'solids';
const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

// ---- Computer player ----------------------------------------------------------------------------------
const gauss = () => { const u = (rand(1e6) + 0.5) / 1e6, v = (rand(1e6) + 0.5) / 1e6; return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const AIM_ERR = { easy: 0.09, normal: 0.03, hard: 0.006 };
function targetsFor(st) {
  const g = st.groups && st.groups[st.side];
  if (!g) return [...SOLIDS, ...STRIPES].filter(i => st.balls[i]);
  const left = GROUP_BALLS[g].filter(i => st.balls[i]);
  return left.length ? left : [8];
}
function pathClear(balls, ax, ay, bx, by, skip) {
  const ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey || 1e-9, R2 = (2 * TABLE.R) ** 2;
  return balls.every((p, i) => {
    if (!p || skip.includes(i)) return true;
    const u = Math.max(0, Math.min(1, ((p[0] - ax) * ex + (p[1] - ay) * ey) / l2));
    return (ax + ex * u - p[0]) ** 2 + (ay + ey * u - p[1]) ** 2 >= R2;
  });
}
// Candidate pots for the cue ball at `c`: ghost-ball aiming, scored by cut angle and distance.
function candidates(st, balls, c) {
  const out = [], R = TABLE.R;
  for (const i of targetsFor({ ...st, balls })) {
    const b = balls[i];
    TABLE.pockets.forEach((P, pi) => {
      const px = P.x - Math.sign(P.x) * 0.02 * (pi % 3 !== 1), py = P.y - Math.sign(P.y) * 0.03;
      let ux = px - b[0], uy = py - b[1]; const d2 = Math.hypot(ux, uy); ux /= d2; uy /= d2;
      const gx = b[0] - ux * 2 * R, gy = b[1] - uy * 2 * R;
      let cx = gx - c[0], cy = gy - c[1]; const d1 = Math.hypot(cx, cy); if (d1 < 1e-4) return; cx /= d1; cy /= d1;
      const cos = cx * ux + cy * uy;
      if (cos < 0.3) return;
      if (!pathClear(balls, c[0], c[1], gx, gy, [0, i]) || !pathClear(balls, b[0], b[1], px, py, [0, i])) return;
      out.push({ angle: Math.atan2(cy, cx), score: cos * cos / (0.4 + d1 + d2), power: Math.min(1, 0.32 + (d1 + d2 / Math.max(cos, 0.4)) * 0.22), target: i });
    });
  }
  return out.sort((a, b) => b.score - a.score);
}
function botPlan(st) {
  let balls = st.balls, place = null;
  if (st.isBreak) {
    place = [TABLE.headX - 0.12, (rand(21) - 10) / 100];
    return { place, angle: Math.atan2(-place[1], TABLE.footX - place[0]), power: 0.95, sx: 0, sy: 0 };
  }
  if (st.ballInHand === 'anywhere' || !balls[0]) { // ball in hand: try spots lined up behind each makeable pot
    let best = null;
    for (let k = 0; k < 60; k++) {
      const p = [(rand(2000) / 1000 - 1) * (TABLE.L / 2 - 0.1), (rand(2000) / 1000 - 1) * (TABLE.W / 2 - 0.1)];
      if (!canPlace(balls, p[0], p[1], false)) continue;
      const b2 = balls.slice(); b2[0] = p;
      const c = candidates(st, b2, p)[0];
      if (c && (!best || c.score > best.c.score)) best = { p, c };
    }
    place = best ? best.p : null;
    if (!place) for (let k = 0; k < 200 && !place; k++) { const p = [(rand(2000) / 1000 - 1) * 1, (rand(1000) / 1000 - 0.5)]; if (canPlace(balls, p[0], p[1], false)) place = p; }
    balls = balls.slice(); balls[0] = place;
  }
  const c = balls[0], err = AIM_ERR[st.level] || AIM_ERR.normal;
  let cands = candidates(st, balls, c);
  if (st.level !== 'easy' && cands.length > 1) { // try the best few for real and keep one that pots without a foul
    const tried = cands.slice(0, st.level === 'hard' ? 4 : 2).map(k => {
      const r = simulate(balls, { angle: k.angle, speed: MIN_SPEED + (MAX_SPEED - MIN_SPEED) * k.power ** 1.3 });
      const g = st.groups && st.groups[st.side];
      const ok = !r.potted.includes(0) && !(r.potted.includes(8) && k.target !== 8) && r.potted.some(i => i !== 8 && (!g || groupOf(i) === g) || i === k.target);
      return { k, ok };
    });
    const good = tried.find(t => t.ok); if (good) cands = [good.k];
  }
  let shot = cands[0];
  if (!shot) { // nothing makeable: just hit the nearest legal ball firmly
    let bi = null, bd = 1e9; for (const i of targetsFor({ ...st, balls })) { const d = (balls[i][0] - c[0]) ** 2 + (balls[i][1] - c[1]) ** 2; if (d < bd) { bd = d; bi = i; } }
    shot = { angle: bi === null ? 0 : Math.atan2(balls[bi][1] - c[1], balls[bi][0] - c[0]), power: 0.55 };
  }
  return { place, angle: Math.round((shot.angle + gauss() * err) * 10000) / 10000, power: Math.min(1, shot.power * (1 + gauss() * err * 3)), sx: 0, sy: 0 };
}

function current(st) { const t = st.teams[st.side]; return t[st.turnIdx[st.side] % t.length]; }
function remaining(st, side) {
  const g = st.groups && st.groups[side];
  return g ? GROUP_BALLS[g].filter(i => st.balls[i]).length : null;
}
function respot8(balls) {
  let x = TABLE.footX;
  while (!canPlace(balls, x, 0, false) && x < TABLE.L / 2 - TABLE.R) x += 0.005;
  balls[8] = [Math.round(x * 10000) / 10000, 0];
}

// Applies the 8-ball rules to one simulated shot. Exported for tests.
function judge(st, res, pid) {
  const side = st.side, mine = st.groups ? st.groups[side] : null;
  const ownBefore = mine ? GROUP_BALLS[mine].filter(i => st.balls[i]).length : null;
  const potted = res.potted.filter(i => i !== 0);
  const scratch = res.potted.includes(0);
  let foul = null;
  if (scratch) foul = 'Scratch: the cue ball went in';
  else if (res.firstHit === null) foul = 'No ball was hit';
  else if (!mine && res.firstHit === 8 && !st.isBreak) foul = 'The 8-ball was hit first';
  else if (mine && ownBefore > 0 && groupOf(res.firstHit) !== mine) foul = `Hit the wrong ball first (you're on ${mine})`;
  else if (mine && ownBefore === 0 && res.firstHit !== 8) foul = 'You must hit the 8-ball first now';
  else if (!potted.length && !res.railAfterHit && !st.isBreak) foul = 'No ball reached a cushion after contact';

  const out = { ...st, balls: res.balls.slice(), seq: st.seq + 1 };
  const msg = [];
  let win = null;
  if (potted.includes(8)) {
    if (st.isBreak) { respot8(out.balls); msg.push('The 8 went in on the break and is spotted again'); }
    else if (!foul && mine && ownBefore === 0) { win = side; msg.push('Sinks the 8!'); }
    else { win = 1 - side; msg.push(foul ? `8-ball with a foul (${foul.toLowerCase()})` : 'The 8-ball went in too early'); }
  }
  // Groups are decided by the first legal pot after the break.
  if (!out.groups && !foul && !st.isBreak && win === null) {
    const first = potted.find(i => i !== 8);
    if (first) { const g = groupOf(first); out.groups = side === 0 ? [g, other(g)] : [other(g), g]; msg.push(`Takes ${g}`); }
  }
  const nowMine = out.groups ? out.groups[side] : null;
  const scored = potted.filter(i => i !== 8 && (!nowMine || groupOf(i) === nowMine));
  out.isBreak = false;
  out.ballInHand = null;
  if (win !== null) {
    out.finished = true; out.winner = win;
  } else if (foul) {
    msg.unshift(`Foul: ${foul}`);
    // The cue ball is picked up: after a scratch it waits on the head spot, otherwise where it stopped. The next
    // shooter may drag it anywhere (a 'place' move) or just shoot from there.
    if (scratch || !out.balls[0]) out.balls[0] = freeSpot(out.balls, false);
    out.side = 1 - side; out.ballInHand = 'anywhere';
    out.turnIdx = st.turnIdx.slice(); out.turnIdx[side]++;
  } else if (scored.length) {
    msg.push(`Pots ${scored.length === 1 ? 'the ' + scored[0] : scored.length + ' balls'} and shoots again`);
  } else {
    if (!msg.length) msg.push(potted.length ? 'No ball of your own went in' : 'Nothing went in');
    out.side = 1 - side;
    out.turnIdx = st.turnIdx.slice(); out.turnIdx[side]++;
  }
  out.last = { text: msg.join(' · '), foul: !!foul, by: pid, potted, first: res.firstHit, scratch, seq: out.seq };
  return out;
}

module.exports = {
  id: 'pool',
  name: 'Pool',
  category: 'action',
  blurb: '8-ball on a 3D table. Aim on your phone, pull back for power, add spin.',
  help: [
    'Break, then the first ball you pot legally decides your group: solids (1-7) or stripes (9-15).',
    'Aim on your phone: drag anywhere to turn your aim (grab behind the cue ball to swing the cue), or tap a ball to aim straight at it. The magnifier shows the contact point. Pull the power bar down and let go to shoot. Tap the cue ball picture for spin.',
    'Pot one of yours to shoot again. Clear your group, then sink the 8 to win.',
    'Fouls (scratch, hitting the wrong ball first, nothing reaching a cushion) give the other side ball in hand: place the cue ball anywhere.',
    'Sinking the 8 early, or with a foul, loses the game.',
  ],
  minPlayers: 1, maxPlayers: 4,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [
      { id: 'cpu', label: 'Computer strength', default: 'normal', showIf: { maxSeats: 1 }, choices: [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }] },
      { id: 'break', label: 'Who breaks', default: 'random', choices: [{ value: 'random', label: 'Random' }, { value: 'first', label: 'First player' }] }],
    notes: { solo: 'One player takes on the computer.', multi: 'Two players, or two teams that take turns at the table (seats alternate between teams).' },
  },
  TABLE, judge,

  create(seats, opts = {}) {
    if (seats.length < 1 || seats.length > 4) throw new Error('Pool is for 1 to 4 players.');
    const bots = seats.length === 1 ? makeBots(1, 'Computer') : [];
    seats = [...seats, ...bots.map(b => b.id)];
    const teams = [seats.filter((_, i) => i % 2 === 0), seats.filter((_, i) => i % 2 === 1)];
    const side = opts.break === 'first' ? 0 : rand(2);
    const st = {
      bots, level: ['easy', 'normal', 'hard'].includes(opts.cpu) ? opts.cpu : 'normal', plan: null,
      teams, order: seats.slice(), side, turnIdx: [0, 0], balls: rack(shuffle), groups: null, isBreak: true, ballInHand: 'kitchen',
      aim: { angle: 0, power: 0.6, sx: 0, sy: 0, pull: false, n: 0 }, shot: null, busyUntil: 0, last: null, finished: false, winner: null, seq: 0, wakeAt: null,
    };
    st.wakeAt = isBot(current(st)) ? Date.now() + BOT_THINK_MS : null;
    return st;
  },
  // Computer turn in two steps: line up (visible on the TV), then shoot.
  tick(st, now = Date.now()) {
    if (st.finished || !isBot(current(st))) return { ...st, wakeAt: null };
    if (now < st.busyUntil) return { ...st, wakeAt: st.busyUntil + BOT_THINK_MS };
    const pid = current(st);
    if (!st.plan) {
      const plan = botPlan(st);
      let s = st;
      if (plan.place) s = module.exports.action(s, pid, { type: 'place', x: plan.place[0], y: plan.place[1] });
      return { ...s, plan, aim: { ...s.aim, angle: plan.angle, power: plan.power, pull: true, n: s.aim.n + 1 }, wakeAt: now + BOT_AIM_MS };
    }
    const s = module.exports.action({ ...st, plan: null }, pid, { type: 'shoot', angle: st.plan.angle, power: st.plan.power, sx: st.plan.sx, sy: st.plan.sy });
    return s;
  },
  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (current(prev) !== pid) throw new Error("It's not your turn.");
    const busy = Date.now() < prev.busyUntil;
    if (a.type === 'aim') {
      if (busy) return prev; // balls still rolling on the TV: ignore quietly
      const aim = { angle: num(a.angle, -10, 10), power: num(a.power, 0, 1, prev.aim.power), pull: !!a.pull, sx: num(a.sx, -1, 1), sy: num(a.sy, -1, 1), n: prev.aim.n + 1 };
      return { ...prev, aim, shot: prev.shot && prev.shot.frames ? { ...prev.shot, frames: null, pk: null, events: null } : prev.shot };
    }
    if (busy) throw new Error('Wait for the balls to stop.');
    if (a.type === 'place') {
      if (!prev.ballInHand) throw new Error("You don't have ball in hand.");
      const x = num(a.x, -2, 2, NaN), y = num(a.y, -2, 2, NaN);
      const kitchen = prev.ballInHand === 'kitchen';
      if (!canPlace(prev.balls, x, y, kitchen)) throw new Error(kitchen ? 'On the break, place the cue ball behind the line, clear of other balls.' : "The cue ball can't go there.");
      const balls = prev.balls.slice(); balls[0] = [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000];
      return { ...prev, balls, seq: prev.seq + 1, shot: prev.shot && { ...prev.shot, frames: null, pk: null, events: null } };
    }
    if (a.type === 'shoot') {
      if (!prev.balls[0]) throw new Error('Place the cue ball first.');
      const angle = num(a.angle, -10, 10), power = num(a.power, 0, 1);
      if (power < 0.03) throw new Error('Pull the cue back further.');
      const speed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * power * power ** 0.3;
      const res = simulate(prev.balls, { angle, speed, side: num(a.sx, -1, 1), follow: num(a.sy, -1, 1) });
      const st = judge(prev, res, pid);
      st.shot = { seq: st.seq, by: pid, angle, power, sx: num(a.sx, -1, 1), sy: num(a.sy, -1, 1), dur: res.dur, frames: res.frames, pk: packFrames(res.frames), events: res.events, pockets: res.pockets, start: prev.balls };
      st.busyUntil = Date.now() + Math.round(res.dur * 1000) + STROKE_MS + SETTLE_MS;
      st.aim = { ...prev.aim, angle, power, pull: false, n: prev.aim.n + 1 };
      st.plan = null;
      st.wakeAt = !st.finished && isBot(current(st)) ? st.busyUntil + BOT_THINK_MS : null;
      if (st.balls[0] && !st.finished) { // point the next shooter at the nearest ball of theirs
        const g = st.groups && st.groups[st.side];
        const targets = (g ? (remaining(st, st.side) ? GROUP_BALLS[g] : [8]) : [...SOLIDS, ...STRIPES]).filter(i => st.balls[i]);
        let best = null, bd = 1e9; const c = st.balls[0];
        for (const i of targets) { const d = (st.balls[i][0] - c[0]) ** 2 + (st.balls[i][1] - c[1]) ** 2; if (d < bd) { bd = d; best = i; } }
        if (best !== null) st.aim.angle = Math.round(Math.atan2(st.balls[best][1] - c[1], st.balls[best][0] - c[0]) * 10000) / 10000;
      }
      return st;
    }
    throw new Error('Unknown action.');
  },
  publicView(st, room) {
    const v = {
      game: 'pool', bots: st.bots, level: st.level, thinking: !st.finished && isBot(current(st)), table: { L: TABLE.L, W: TABLE.W, R: TABLE.R, pockets: TABLE.pockets, headX: TABLE.headX, cornerMouth: TABLE.cornerMouth, sideMouth: TABLE.sideMouth },
      order: st.order, teams: st.teams, side: st.side, current: st.finished ? null : current(st), balls: st.balls, groups: st.groups,
      remaining: [remaining(st, 0), remaining(st, 1)], isBreak: st.isBreak, ballInHand: st.ballInHand, aim: st.aim,
      shot: st.shot && { seq: st.shot.seq, by: st.shot.by, angle: st.shot.angle, power: st.shot.power, sx: st.shot.sx, sy: st.shot.sy, dur: st.shot.dur, pk: st.shot.pk, events: st.shot.events, pockets: st.shot.pockets },
      busyUntil: st.busyUntil, strokeMs: STROKE_MS, last: st.last, finished: st.finished, winner: st.winner, seq: st.seq,
    };
    if (st.finished) {
      const names = (ids) => ids.map(id => room?.players?.find(p => p.id === id)?.name || '?').join(' & ');
      v.resultNote = st.last && st.last.text;
      v.results = st.order.map(id => { const w = st.teams[st.winner].includes(id); return { id, win: w, score: w ? 1 : 0, label: w ? 'Winner' : '—' }; }).sort((a, b) => b.score - a.score);
      v.resultTitle = `${names(st.teams[st.winner])} win${st.teams[st.winner].length > 1 ? '' : 's'}!`;
    }
    return v;
  },
  // The TV and the phones all replay the shot, so everyone gets the same compact frames (see packFrames).
  privateView(st, pid, room) {
    return { ...module.exports.publicView(st, room), you: pid };
  },
};
