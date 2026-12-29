// Mini Golf — 3D courses on the TV, phones are the putters. 1-4 players take turns shot by shot.
// The server works out each whole shot at once (public/js/golf/physics.js); the TV just plays the path back.
'use strict';
const fs = require('fs');
const path = require('path');
const P = require('../public/js/golf/physics');
const golf = require('../lib/golf');

const MAX_STROKES = 8;      // pick the ball up after this many
const INTRO_MS = 6500, CARD_MS = 9000, SETTLE_MS = 700, LEAD_MS = 90;

const canPlay = (n) => golf.COURSES.every(c => c.holes.length >= n);
// Built 3D files for a hole, with a version so screens can keep them until they change.
const WORLD_DIR = path.join(__dirname, '../public/golf');
function world(courseId, i) {
  const h = golf.byId[courseId]?.holes[i]; if (!h) return null;
  let v = 0; try { const a = fs.statSync(path.join(WORLD_DIR, courseId, `${h.id}.bin`)); v = `${a.size.toString(36)}${Math.round(a.mtimeMs).toString(36)}`; } catch (_) { return null; }
  return { dir: `/golf/${courseId}/`, id: h.id, i, v };
}
// Until a course has all its holes, offer what is there.
const lengths = [
  ...(canPlay(9) ? [{ value: 'front', label: 'Front 9' }] : [{ value: 'preview', label: 'Preview hole' }]),
  ...(canPlay(18) ? [{ value: 'back', label: 'Back 9' }, { value: 'all', label: 'All 18' }] : []),
];

function pickHoles(courseId, length) {
  const n = golf.byId[courseId].holes.length, all = Array.from({ length: n }, (_, i) => i);
  return length === 'front' ? all.slice(0, 9) : length === 'back' ? all.slice(9, 18) : all;
}

function startHole(s, now) {
  const H = golf.hole(s.course, s.holes[s.at]);
  s.balls = Object.fromEntries(s.order.map(id => [id, { x: H.tee[0], y: H.teeY, z: H.tee[1], strokes: 0, done: false, started: false }]));
  s.epoch = now;                       // obstacles count time from here
  s.first = s.at % s.order.length;     // a different player tees off each hole
  s.current = s.order[s.first];
  s.phase = 'intro'; s.ready = false; s.shot = null; s.last = null;
  s.wakeAt = now + INTRO_MS;
  return s;
}

function nextPlayer(s) {
  const n = s.order.length, i = s.order.indexOf(s.current);
  for (let k = 1; k <= n; k++) { const id = s.order[(i + k) % n]; if (!s.balls[id].done) return id; }
  return null;
}

// The shot has finished rolling: apply it and move on.
function settle(s, now) {
  const { by, result, end, strokes } = s.shot, b = s.balls[by];
  s.phase = 'aim'; s.wakeAt = null; s.turnAt = now;
  Object.assign(b, end, { strokes, done: result === 'cup' || strokes >= MAX_STROKES, holed: result === 'cup' });
  if (b.done) s.scores[by][s.at] = strokes;
  const nx = nextPlayer(s);
  if (nx) { s.current = nx; return s; }
  s.phase = 'card'; s.current = null;
  s.wakeAt = now + CARD_MS;
  return s;
}
function afterCard(s, now) {
  if (s.at + 1 < s.holes.length) { s.at++; return startHole(s, now); }
  s.phase = 'done'; s.finished = true; s.wakeAt = null; s.current = null;
  return s;
}

const copy = (s) => ({ ...s, balls: Object.fromEntries(Object.entries(s.balls || {}).map(([k, b]) => [k, { ...b }])), scores: Object.fromEntries(Object.entries(s.scores).map(([k, a]) => [k, a.slice()])) });
const total = (a) => a.reduce((x, y) => x + (y || 0), 0);
const parSoFar = (s, id) => s.holes.reduce((t, h, i) => t + (s.scores[id][i] ? golf.byId[s.course].holes[h].par : 0), 0);
const vsPar = (n) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `${n}`);

function base(s) {
  const c = golf.byId[s.course], h = c.holes[s.holes[s.at]];
  const v = {
    game: 'minigolf', order: s.order, current: s.current, phase: s.phase, finished: !!s.finished,
    course: { id: c.id, name: c.name, area: c.areas[h.area] },
    hole: { id: h.id, name: h.name, par: h.par, hint: h.hint, n: s.holes[s.at] + 1, at: s.at, of: s.holes.length },
    pars: s.holes.map(i => c.holes[i].par), nums: s.holes.map(i => i + 1),
    scores: s.scores, totals: Object.fromEntries(s.order.map(id => [id, { strokes: total(s.scores[id]), vsPar: vsPar(total(s.scores[id]) - parSoFar(s, id)) }])),
    balls: s.balls, epoch: s.epoch, wakeAt: s.wakeAt, maxStrokes: MAX_STROKES,
  };
  if (s.finished) {
    const low = Math.min(...s.order.map(id => total(s.scores[id])));
    v.results = s.order.map(id => ({ id, score: total(s.scores[id]), label: `${total(s.scores[id])} (${vsPar(total(s.scores[id]) - parSoFar(s, id))})`, win: total(s.scores[id]) === low })).sort((a, b) => a.score - b.score);
    v.resultNote = `${c.name} · ${s.holes.length === 1 ? 'preview hole' : `${s.holes.length} holes`} · lowest score wins`;
  }
  return v;
}
function aimFor(s) { const b = s.current && s.balls[s.current]; return b ? P.guideAngle(golf.hole(s.course, s.holes[s.at]), b.x, b.z) : 0; }

module.exports = {
  id: 'minigolf', name: 'Mini Golf', blurb: '3D courses full of moving traps. Your phone is the putter.',
  minPlayers: 1, maxPlayers: 4,
  help: [
    'Lowest score wins. Everyone takes turns, one shot at a time, until all the balls are in.',
    'On your phone, slide left or right to aim. Pull down for power, then let go to putt. Slide back up to cancel.',
    'Watch the TV: obstacles keep moving while you aim, so timing matters.',
    'Land in the water or off the course and you add a stroke, then play again from the same spot.',
    `After ${MAX_STROKES} strokes you pick up and move on to the next hole.`,
  ],
  setup: {
    options: [
      { id: 'course', label: 'Course', default: golf.COURSES[0].id, choices: golf.COURSES.map(c => ({ value: c.id, label: c.name })) },
      { id: 'length', label: 'Holes', default: lengths[0].value, choices: lengths },
    ],
  },

  create(seats, options = {}) {
    if (!seats.length) throw new Error('Mini Golf needs at least one player.');
    if (seats.length > 4) throw new Error('Mini Golf is for up to 4 players.');
    const course = golf.byId[options.course] ? options.course : golf.COURSES[0].id;
    const holes = pickHoles(course, options.length);
    return startHole({ order: seats.slice(), course, holes, at: 0, seq: 0, scores: Object.fromEntries(seats.map(id => [id, holes.map(() => null)])) }, Date.now());
  },

  action(state, pid, a) {
    if (!state.order.includes(pid)) throw new Error('You are watching this round.');
    const now = Date.now(), s = copy(state);
    if (a.type === 'next') { // skip the fly-over or the scorecard
      if (s.phase === 'intro') { s.phase = 'aim'; s.wakeAt = null; s.turnAt = now; return s; }
      if (s.phase === 'card') return afterCard(s, now);
      return state;
    }
    if (a.type === 'skip') { // someone has wandered off: play on without waiting
      if (s.phase !== 'aim' || (pid !== s.current && now - (s.turnAt || now) < 6000)) throw new Error("Give them a moment, then try again.");
      const b = s.balls[s.current]; b.strokes++;
      if (b.strokes >= MAX_STROKES) { b.done = true; s.scores[s.current][s.at] = b.strokes; }
      const nx = nextPlayer(s);
      if (nx) { s.current = nx; s.turnAt = now; return s; }
      s.phase = 'card'; s.current = null; s.wakeAt = now + CARD_MS; return s;
    }
    if (a.type !== 'putt') throw new Error('Unknown move.');
    if (s.phase === 'intro' && pid === s.current) s.phase = 'aim';
    if (s.phase !== 'aim') throw new Error('Wait for the ball to stop.');
    if (pid !== s.current) throw new Error("It's not your turn yet.");
    const angle = Number(a.a), power = Number(a.p);
    if (!Number.isFinite(angle) || !Number.isFinite(power)) throw new Error('That putt did not register. Try again.');
    const H = golf.hole(s.course, s.holes[s.at]), b = s.balls[pid], t0 = now + LEAD_MS;
    const r = P.simulate(H, b, angle, Math.min(1, Math.max(0, power)), (t0 - s.epoch) / 1000);
    const lost = r.result === 'water' || r.result === 'out';
    const strokes = Math.min(MAX_STROKES, b.strokes + 1 + (lost ? 1 : 0));
    b.started = true;
    s.seq++;
    s.shot = { seq: s.seq, by: pid, t0, dur: r.dur, a: angle, p: power, path: r.path, events: r.events, result: r.result, strokes, end: lost ? { x: b.x, y: b.y, z: b.z } : r.end };
    s.phase = 'roll';
    s.wakeAt = t0 + r.dur + SETTLE_MS + (r.result === 'cup' ? 1300 : lost ? 900 : 0);
    s.lastEvent = null;
    return s;
  },

  tick(state, now) {
    const s = copy(state);
    if (s.phase === 'intro') { s.phase = 'aim'; s.wakeAt = null; s.turnAt = now; return s; }
    if (s.phase === 'roll') return settle(s, now);
    if (s.phase === 'card') return afterCard(s, now);
    s.wakeAt = null; return s;
  },

  // Aiming, sent many times a second to the TV only.
  live(s, pid, d) {
    if (pid !== s.current || (s.phase !== 'aim' && s.phase !== 'intro')) return null;
    const a = Number(d.a), p = Number(d.p);
    if (!Number.isFinite(a) || !Number.isFinite(p)) return null;
    return { a: Math.round(a * 1e4) / 1e4, p: Math.round(Math.min(1, Math.max(0, p)) * 1e3) / 1e3, top: !!d.top };
  },

  publicView(s) {
    return { ...base(s), shot: s.shot, aim: aimFor(s), world: world(s.course, s.holes[s.at]), nextWorld: s.at + 1 < s.holes.length ? world(s.course, s.holes[s.at + 1]) : null };
  },
  // GET /api/game/minigolf/<course>/<index>: the hole's own layout, so the TV can pose obstacles and drape the aim line.
  data([courseId, i]) { return golf.byId[courseId]?.holes[i] || null; },
  // Phones get no ball path, just a small flat map of the hole.
  privateView(s) {
    const H = golf.hole(s.course, s.holes[s.at]), r2 = (v) => Math.round(v * 100) / 100;
    return { ...base(s), aim: aimFor(s), shot: s.shot && { seq: s.shot.seq, by: s.shot.by, result: s.phase === 'roll' ? null : s.shot.result },
      map: { tee: H.tee, cup: H.cup, shortcuts: H.rails.map(q => [r2(q.entry[0]), r2(q.entry[2]), q.r]), areas: [...H.surfaces].reverse().map(x => ({ mat: x.mat, poly: x.poly.map(p => p.map(r2)) })) } };
  },
};
