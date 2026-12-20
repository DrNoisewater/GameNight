// Pool Hall physics: a small, deterministic 2D ball simulation run on the SERVER, so every shot plays out the
// same for everyone and phones can't cheat. The TV only replays the recorded frames (30 per second) in 3D.
// Units are metres and seconds; the table's playing surface is centred on (0, 0), x along the length.
'use strict';

const L = 2.24, W = 1.12, R = 0.0286;          // playing surface and ball radius
const CORNER_MOUTH = 0.08, SIDE_MOUTH = 0.065;   // corner: rail ends this far from the corner; side: half-width
const JAW = 0.04;
const HX = L / 2, HY = W / 2;
const DT = 1 / 480, FRAME = 1 / 30, MAX_T = 16;
const ROLL_DECEL = 0.2, DRAG = 0.06;              // m/s² rolling resistance, 1/s air/felt drag
const E_BALL = 0.94, E_RAIL = 0.74, RAIL_FRICTION = 0.93;

// Pockets: centre and capture radius. Order: 0 top-left, 1 top-middle, 2 top-right, 3 bottom-right, 4 bottom-middle, 5 bottom-left
// ("top" = +y side as seen on the TV).
const POCKETS = [
  { x: -HX - 0.02, y: HY + 0.02, r: 0.06 }, { x: 0, y: HY + 0.035, r: 0.05 }, { x: HX + 0.02, y: HY + 0.02, r: 0.06 },
  { x: HX + 0.02, y: -HY - 0.02, r: 0.06 }, { x: 0, y: -HY - 0.035, r: 0.05 }, { x: -HX - 0.02, y: -HY - 0.02, r: 0.06 },
];

// Cushions as line segments (rails plus angled pocket jaws). Built for one quarter and mirrored.
function buildCushions() {
  const q = [
    // top rail, right half: from the side pocket jaw to the corner pocket jaw
    [[SIDE_MOUTH, HY], [HX - CORNER_MOUTH, HY]],
    [[SIDE_MOUTH, HY], [SIDE_MOUTH - 0.012, HY + JAW]],
    [[HX - CORNER_MOUTH, HY], [HX - CORNER_MOUTH + JAW, HY + JAW]],
    // right end rail, top half
    [[HX, 0], [HX, HY - CORNER_MOUTH]],
    [[HX, HY - CORNER_MOUTH], [HX + JAW, HY - CORNER_MOUTH + JAW]],
  ];
  const out = [];
  for (const sx of [1, -1]) for (const sy of [1, -1]) for (const [a, b] of q) out.push([a[0] * sx, a[1] * sy, b[0] * sx, b[1] * sy]);
  return out;
}
const CUSHIONS = buildCushions();
const TABLE = { L, W, R, pockets: POCKETS, cushions: CUSHIONS, headX: -L / 4, footX: L / 4, cornerMouth: CORNER_MOUTH, sideMouth: SIDE_MOUTH };

const round4 = (n) => Math.round(n * 10000) / 10000;

// balls: array of [x, y] or null (potted). shot: { angle, speed (m/s), side (-1..1), follow (-1..1) }.
function simulate(balls, shot) {
  const B = balls.map((p, id) => p ? { id, x: p[0], y: p[1], vx: 0, vy: 0, on: true, moving: false } : { id, on: false });
  const cue = B[0];
  cue.vx = Math.cos(shot.angle) * shot.speed; cue.vy = Math.sin(shot.angle) * shot.speed; cue.moving = true;
  let follow = Math.max(-1, Math.min(1, shot.follow || 0)), side = Math.max(-1, Math.min(1, shot.side || 0));
  const dir = [Math.cos(shot.angle), Math.sin(shot.angle)];
  const ev = { firstHit: null, potted: [], pockets: {}, railAfterHit: false, rails: 0, events: [] };
  const frames = [];
  const snap = () => frames.push(B.map(b => b.on ? [Math.round(b.x * 1000), Math.round(b.y * 1000)] : null));
  snap();
  let t = 0, nextFrame = FRAME, pendingFollow = 0;
  const live = B.filter(b => b.on);
  while (t < MAX_T) {
    t += DT;
    let any = false;
    for (const b of live) {
      if (!b.on) continue;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp < 0.004) { b.vx = b.vy = 0; b.moving = false; continue; }
      any = true;
      const ns = Math.max(0, sp - ROLL_DECEL * DT - sp * DRAG * DT);
      b.vx *= ns / sp; b.vy *= ns / sp;
      b.x += b.vx * DT; b.y += b.vy * DT;
    }
    // follow / draw: after the cue ball's first contact, its spin bites over ~0.2 s
    if (pendingFollow) {
      const k = Math.min(pendingFollow, 5 * DT);
      cue.vx += dir[0] * k * Math.sign(follow) * cue.fs; cue.vy += dir[1] * k * Math.sign(follow) * cue.fs;
      pendingFollow -= k; if (pendingFollow < 1e-6) pendingFollow = 0;
      any = true;
    }
    // ball-ball
    for (let i = 0; i < live.length; i++) {
      const a = live[i]; if (!a.on) continue;
      for (let j = i + 1; j < live.length; j++) {
        const b = live[j]; if (!b.on) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 >= 4 * R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        const push = (2 * R - d) / 2;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        if (rel <= 0) continue;
        const imp = rel * (1 + E_BALL) / 2;
        if (a.id === 0 || b.id === 0) {
          const other = a.id === 0 ? b.id : a.id;
          if (ev.firstHit === null) {
            ev.firstHit = other;
            if (follow) { cue.fs = Math.hypot(cue.vx, cue.vy) * 0.55 * Math.abs(follow); pendingFollow = 1; }
          }
        }
        a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
        ev.events.push({ t: round4(t), k: 'hit', a: a.id, b: b.id, v: round4(rel) });
      }
    }
    // cushions and pockets
    for (const b of live) {
      if (!b.on || (b.vx === 0 && b.vy === 0)) continue;
      for (const s of CUSHIONS) {
        const ax = s[0], ay = s[1], ex = s[2] - ax, ey = s[3] - ay;
        let u = ((b.x - ax) * ex + (b.y - ay) * ey) / (ex * ex + ey * ey); u = u < 0 ? 0 : u > 1 ? 1 : u;
        const cx = ax + ex * u, cy = ay + ey * u, dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
        if (d2 >= R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
        b.x = cx + nx * R; b.y = cy + ny * R;
        if (vn >= 0) continue;
        const tx = -ny, ty = nx; let vt = (b.vx * tx + b.vy * ty) * RAIL_FRICTION;
        if (b.id === 0 && side) { vt -= side * 0.3 * -vn; side *= 0.5; } // right english (clockwise from above) kicks along -t
        const nvn = -vn * E_RAIL;
        b.vx = nx * nvn + tx * vt; b.vy = ny * nvn + ty * vt;
        ev.rails++; if (ev.firstHit !== null) ev.railAfterHit = true;
        ev.events.push({ t: round4(t), k: 'rail', a: b.id, v: round4(-vn) });
      }
      let pocket = -1;
      for (let p = 0; p < POCKETS.length; p++) { const P = POCKETS[p]; if ((b.x - P.x) ** 2 + (b.y - P.y) ** 2 < P.r * P.r) { pocket = p; break; } }
      if (pocket < 0 && (Math.abs(b.x) > HX + R || Math.abs(b.y) > HY + R)) { // safety net: anything off the bed went in the nearest pocket
        let best = 1e9; POCKETS.forEach((P, p) => { const d = (b.x - P.x) ** 2 + (b.y - P.y) ** 2; if (d < best) { best = d; pocket = p; } });
      }
      if (pocket >= 0) {
        b.on = false; b.vx = b.vy = 0; ev.potted.push(b.id); ev.pockets[b.id] = pocket;
        ev.events.push({ t: round4(t), k: 'pot', a: b.id, p: pocket });
      }
    }
    if (t >= nextFrame) { snap(); nextFrame += FRAME; }
    if (!any && !pendingFollow) break;
  }
  snap();
  return { balls: B.map(b => b.on ? [round4(b.x), round4(b.y)] : null), frames, dur: round4(t), ...ev };
}

// The standard triangle: apex on the foot spot, the 8 in the middle of row three, one solid and one stripe in the
// back corners. `shuffle` must be a fair shuffle (crypto in the game).
function rack(shuffle) {
  const pos = [];
  const dx = R * Math.sqrt(3) + 0.0004, dy = R + 0.0002;
  for (let row = 0; row < 5; row++) for (let k = 0; k <= row; k++) pos.push([round4(TABLE.footX + row * dx), round4((k - row / 2) * 2 * dy)]);
  // pos indices: 0 apex, 4 = row 3 middle, 10 and 14 = back corners
  const balls = Array(16).fill(null);
  balls[0] = [round4(TABLE.headX - 0.1), 0];
  balls[8] = pos[4];
  const solid = shuffle([1, 2, 3, 4, 5, 6, 7]), stripe = shuffle([9, 10, 11, 12, 13, 14, 15]);
  const cornerSolidFirst = shuffle([0, 1])[0] === 0;
  balls[cornerSolidFirst ? solid.pop() : stripe.pop()] = pos[10];
  balls[cornerSolidFirst ? stripe.pop() : solid.pop()] = pos[14];
  const rest = shuffle([...solid, ...stripe]);
  for (const i of [0, 1, 2, 3, 5, 6, 7, 8, 9, 11, 12, 13]) balls[rest.pop()] = pos[i];
  return balls;
}

function canPlace(balls, x, y, kitchen) {
  if (!(Math.abs(x) <= HX - R && Math.abs(y) <= HY - R)) return false;
  if (kitchen && x > TABLE.headX) return false;
  return balls.every((p, i) => i === 0 || !p || (p[0] - x) ** 2 + (p[1] - y) ** 2 >= (2 * R + 0.001) ** 2);
}

// Compact replay for the wire: frame 0 lists every ball as [id, x, y, ...] (millimetres, x = -9999 for a potted ball),
// later frames list only the balls that moved since the previous frame. Clients rebuild full frames (pool-common.js).
function packFrames(frames) {
  const out = []; let prev = null;
  for (const f of frames) {
    const row = [], cur = f.map(p => p ? [p[0], p[1]] : [-9999, 0]);
    cur.forEach((p, i) => { if (!prev || prev[i][0] !== p[0] || prev[i][1] !== p[1]) row.push(i, p[0], p[1]); });
    prev = cur; out.push(row);
  }
  return out;
}

// A free spot for the cue ball when it has to be put back after a scratch (as near the head spot as possible).
function freeSpot(balls, kitchen) {
  for (let r = 0; r < 0.9; r += 0.03) for (let a = 0; a < 12; a++) {
    const x = TABLE.headX + Math.cos(a * Math.PI / 6) * r, y = Math.sin(a * Math.PI / 6) * r;
    if (canPlace(balls, round4(x), round4(y), kitchen)) return [round4(x), round4(y)];
  }
  return [round4(TABLE.headX), 0];
}

module.exports = { TABLE, simulate, rack, canPlace, packFrames, freeSpot };
