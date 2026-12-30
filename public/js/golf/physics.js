// Mini golf ball physics + obstacle motion. One file, used by all three sides so they can never disagree:
//   server  (require)  - works out the whole shot the moment it is played
//   TV      (import)   - poses moving obstacles, drapes the aim line
//   tools   (require)  - lints holes and gives Blender the heights it builds from
// Units: ball radius 0.1. x = right, y = up, -z = away from the tee. Angles: 0 = towards -z, + = clockwise from above.
(function (root) {
  'use strict';

  const K = {
    r: 0.1, cupR: 0.2, g: 12, dt: 1 / 240, maxSpeed: 13, minSpeed: 0.7,
    wallHalf: 0.09, wallH: 0.3, wallBounce: 0.7, floorBounce: 0.42, maxTime: 16,
  };
  // Rolling resistance: constant part + part that grows with speed.
  const MATS = {
    felt: { mu: 1.15, drag: 0.16 }, wood: { mu: 0.9, drag: 0.12 }, stone: { mu: 0.95, drag: 0.13 },
    sand: { mu: 5.0, drag: 0.9 }, ice: { mu: 0.3, drag: 0.04 }, mud: { mu: 3.6, drag: 0.7 },
  };

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (s) => s * s * (3 - 2 * s);

  // ---- Heights -------------------------------------------------------------
  function shapeY(s, x, z) {
    let y = s.y || 0;
    if (s.shape) for (const f of s.shape) {
      if (f.t === 'ramp') {
        const dx = f.to[0] - f.from[0], dz = f.to[1] - f.from[1];
        const k = clamp(((x - f.from[0]) * dx + (z - f.from[1]) * dz) / (dx * dx + dz * dz), 0, 1);
        y += f.rise * (f.ease === 'lin' ? k : smooth(k));
      } else if (f.t === 'hump') {           // h < 0 makes a bowl
        const d = Math.hypot(x - f.at[0], z - f.at[1]) / f.r;
        if (d < 1) y += f.h * (1 - smooth(d));
      } else if (f.t === 'ridge') {
        const d = segDist(x, z, f.from[0], f.from[1], f.to[0], f.to[1]).d / f.r;
        if (d < 1) y += f.h * (1 - smooth(d));
      }
    }
    return y;
  }
  function segDist(x, z, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
    const k = L ? clamp(((x - ax) * dx + (z - az) * dz) / L, 0, 1) : 0;
    const px = ax + dx * k, pz = az + dz * k;
    return { d: Math.hypot(x - px, z - pz), k, px, pz };
  }
  function inPoly(p, x, z) {
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const a = p[i], b = p[j];
      if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  const bbox = (p) => { const b = [1e9, 1e9, -1e9, -1e9]; for (const [x, z] of p) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z); } return b; };
  const inBox = (b, x, z) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3];

  // Highest surface at (x,z) that is not above `top`. Returns { y, s } or null.
  function groundAt(H, x, z, top = Infinity) {
    let best = null;
    for (const s of H.surfaces) {
      if (!inBox(s._b, x, z) || !inPoly(s.poly, x, z)) continue;
      const y = shapeY(s, x, z);
      if (y <= top && (!best || y > best.y)) best = { y, s };
    }
    return best;
  }

  // ---- Obstacle motion -------------------------------------------------------
  // pose = { p:[x,y,z], q:[x,y,z,w] } at time t (seconds since the hole began).
  const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  function axisQ(ax, a) { const s = Math.sin(a / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(a / 2)]; }
  function mulQ(a, b) {
    return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  }
  function rotQ(q, v) {
    const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
    return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
  }
  const invQ = (q) => [-q[0], -q[1], -q[2], q[3]];
  // 0..1..0 with rests at both ends: `hold` = share of the period spent waiting.
  function pingpong(u, hold = 0) {
    u -= Math.floor(u);
    const m = (1 - hold) / 2, h = hold / 2;
    if (u < m) return smooth(u / m);
    if (u < m + h) return 1;
    if (u < 2 * m + h) return 1 - smooth((u - m - h) / m);
    return 0;
  }
  function moverPose(m, t) {
    const p = [m.at[0], m.at[1], m.at[2]];
    let q = axisQ(AXES.y, m.rotY || 0);
    const k = m.motion;
    if (k) {
      const u = t / k.period + (k.phase || 0), ax = AXES[k.axis || 'y'];
      if (k.t === 'spin') q = mulQ(q, axisQ(ax, u * Math.PI * 2 * (k.dir || 1)));
      else if (k.t === 'swing') q = mulQ(q, axisQ(ax, (k.mid || 0) + k.angle * Math.sin(u * Math.PI * 2)));
      else if (k.t === 'gate') q = mulQ(q, axisQ(ax, k.angle * pingpong(u, k.hold)));
      else if (k.t === 'turn') { // a part-turn at a time, with a rest after each (period = one full turn)
        const n = k.steps || 4, v = u * n, h = k.hold ?? 0.6, f = v - Math.floor(v); q = mulQ(q, axisQ(ax, (Math.floor(v) + smooth(clamp((f - h) / (1 - h), 0, 1))) * Math.PI * 2 / n * (k.dir || 1)));
      } else if (k.t === 'slide' || k.t === 'roll') {
        const s = pingpong(u, k.hold); for (let i = 0; i < 3; i++) p[i] += k.by[i] * s;
        if (k.t === 'roll') { const L = Math.hypot(k.by[0], k.by[2]); q = mulQ(axisQ([k.by[2] / L, 0, -k.by[0] / L], L * s / k.r), q); } // a boulder turns as it travels
      }
      if (k.bob) p[1] += k.bob * Math.sin(u * Math.PI * 4);
    }
    return { p, q };
  }
  const moverPeriod = (m) => (m.motion ? m.motion.period : 0);

  // Closest point on a mover part to a local-space point. Returns { d, n } (n = outward unit normal, local).
  function partHit(part, c) {
    const a = part.at || [0, 0, 0];
    if (part.rotY) { // a part may be turned on its own, like the carriages of a train going round
      const s = Math.sin(part.rotY), k = Math.cos(part.rotY), dx = c[0] - a[0], dz = c[2] - a[2], { rotY, at, ...flat } = part;
      const h = partHit(flat, [dx * k - dz * s, c[1] - a[1], dx * s + dz * k]);
      return { d: h.d, n: [h.n[0] * k + h.n[2] * s, h.n[1], -h.n[0] * s + h.n[2] * k] };
    }
    let x = c[0] - a[0], y = c[1] - a[1], z = c[2] - a[2];
    if (part.box) {
      const h = part.box, qx = clamp(x, -h[0], h[0]), qy = clamp(y, -h[1], h[1]), qz = clamp(z, -h[2], h[2]);
      let nx = x - qx, ny = y - qy, nz = z - qz; const d = Math.hypot(nx, ny, nz);
      if (d > 1e-9) return { d, n: [nx / d, ny / d, nz / d] };
      const ex = h[0] - Math.abs(x), ez = h[2] - Math.abs(z); // inside: leave by the nearest side
      return ex < ez ? { d: -ex, n: [Math.sign(x) || 1, 0, 0] } : { d: -ez, n: [0, 0, Math.sign(z) || 1] };
    }
    if (part.cyl) {
      const [R, hh] = part.cyl, rd = Math.hypot(x, z) || 1e-9, dy = Math.max(0, Math.abs(y) - hh);
      if (dy > 0 && rd < R) return { d: dy, n: [0, Math.sign(y), 0] };
      if (dy > 0) { const e = rd - R, d = Math.hypot(e, dy); return { d, n: [x / rd * e / d, Math.sign(y) * dy / d, z / rd * e / d] }; }
      return { d: rd - R, n: [x / rd, 0, z / rd] };
    }
    const d = Math.hypot(x, y, z) || 1e-9;
    return { d: d - part.sph, n: [x / d, y / d, z / d] };
  }
  function moverHit(m, t, c) {
    const P = moverPose(m, t), iq = invQ(P.q), L = rotQ(iq, [c[0] - P.p[0], c[1] - P.p[1], c[2] - P.p[2]]);
    let best = null;
    for (const part of m.parts) { const h = partHit(part, L); if (h.d < K.r && (!best || h.d < best.d)) best = h; }
    if (!best) return null;
    let v = [0, 0, 0];
    if (m.motion) { // velocity of the touching point, from where it was a moment ago
      const e = 1 / 240, B = moverPose(m, t - e), s = best.d, loc = [L[0] - best.n[0] * s, L[1] - best.n[1] * s, L[2] - best.n[2] * s];
      const now = rotQ(P.q, loc), was = rotQ(B.q, loc);
      v = [0, 1, 2].map(i => (now[i] + P.p[i] - was[i] - B.p[i]) / e);
    }
    return { d: best.d, n: rotQ(P.q, best.n), v };
  }

  // ---- Hole preparation: derived data shared by every user of a hole -------------
  function prepare(hole) {
    const H = { ...hole, surfaces: hole.surfaces.map(s => ({ ...s, _b: bbox(s.poly) })) };
    H.hazards = (hole.hazards || []).map(h => ({ ...h, _b: h.poly ? bbox(h.poly) : null }));
    H.zones = (hole.zones || []).map(z => ({ ...z, _b: bbox(z.poly) }));
    H.movers = hole.movers || [];
    H.rails = hole.rails || [];
    H.killY = hole.killY ?? -1.5;
    H.segs = [];
    for (const w of autoWalls(H)) addWall(H, w, w.h ?? hole.wallH ?? K.wallH, w.kind);
    for (const w of hole.walls || []) { // free-standing walls inside a hole
      const pts = [], P = w.path, n = w.closed ? P.length : P.length - 1;
      for (let i = 0; i < n; i++) {
        const a = P[i], b = P[(i + 1) % P.length], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5));
        for (let j = 0; j < k; j++) pts.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
      }
      pts.push(w.closed ? pts[0] : P[P.length - 1]);
      addWall(H, { pts: pts.map(([x, z]) => [x, w.y ?? (groundAt(H, x, z)?.y || 0), z]), bounce: w.bounce, hide: w.hide }, w.h ?? K.wallH, 'inner');
    }
    const cup = groundAt(H, hole.cup[0], hole.cup[1]), tee = groundAt(H, hole.tee[0], hole.tee[1]);
    if (!cup || !tee) throw new Error(`${hole.id}: tee or cup is not on a surface`);
    H.cupY = cup.y; H.teeY = tee.y;
    return H;
  }
  function addWall(H, w, h, kind) {
    for (let i = 0; i + 1 < w.pts.length; i++) {
      const a = w.pts[i], b = w.pts[i + 1];
      H.segs.push({ ax: a[0], az: a[2], bx: b[0], bz: b[2], ya: a[1], yb: b[1], h, kind, of: w.of ?? -1, hide: w.hide, bounce: w.bounce ?? K.wallBounce,
        x0: Math.min(a[0], b[0]) - 0.2, x1: Math.max(a[0], b[0]) + 0.2, z0: Math.min(a[2], b[2]) - 0.2, z1: Math.max(a[2], b[2]) + 0.2 });
    }
  }
  // Walls build themselves: every outside edge of the joined-up surfaces gets one, except inside a `gaps` polygon.
  // Where a gap drops onto a lower surface, a low "riser" stops balls below from rolling in under the ledge
  // (not for a surface marked `over`: a beam or bridge high enough to roll under).
  function autoWalls(H) {
    const out = [], off = K.wallHalf, near = 0.1;
    const level = (x, z, y, skip) => H.surfaces.some(s => s !== skip && inBox(s._b, x, z) && inPoly(s.poly, x, z) && Math.abs(shapeY(s, x, z) - y) < near);
    for (const s of H.surfaces) {
      const P = s.poly; let area = 0;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) area += (P[j][0] - P[i][0]) * (P[j][1] + P[i][1]);
      const flip = area > 0 ? 1 : -1;
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue;
        const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, ox = dz * flip, oz = -dx * flip, n = Math.ceil(L / 0.05), st = L / n;
        let run = null;
        const flush = () => { if (run) out.push(run); run = null; };
        for (let k = 0; k < n; k++) {
          const mx = a[0] + dx * st * (k + 0.5), mz = a[1] + dz * st * (k + 0.5), y = shapeY(s, mx - ox * 0.02, mz - oz * 0.02);
          const cx = mx + ox * off, cz = mz + oz * off;
          let keep = !level(mx + ox * 0.02, mz + oz * 0.02, y, s);
          for (let q = 0; keep && q < 8; q++) if (level(cx + 0.085 * Math.cos(q * Math.PI / 4), cz + 0.085 * Math.sin(q * Math.PI / 4), y)) keep = false;
          let kind = 'edge', base = y, h;
          if (keep && (H.gaps || []).some(g => inPoly(g, mx, mz))) {
            const low = groundAt(H, mx + ox * 0.02, mz + oz * 0.02, y - near);
            if (low && !s.over) { kind = 'riser'; base = low.y; h = y - low.y - 0.03; } else keep = false;
          }
          if (!keep) { flush(); continue; }
          const sgn = kind === 'riser' ? -1 : 1, pt = (d) => [a[0] + dx * d + ox * off * sgn, kind === 'riser' ? base : shapeY(s, a[0] + dx * d - ox * 0.02, a[1] + dz * d - oz * 0.02), a[1] + dz * d + oz * off * sgn];
          if (run && run.kind !== kind) flush();
          if (!run) run = { kind, h, of: H.surfaces.indexOf(s), pts: [pt(st * k)] };
          const e = pt(st * (k + 1)), q = run.pts, l = q[q.length - 1], m = q[q.length - 2];
          // stretch the last piece while it stays straight in height too
          if (m && Math.abs((l[1] - m[1]) - (e[1] - l[1]) * Math.hypot(l[0] - m[0], l[2] - m[2]) / st) < 2e-4) q[q.length - 1] = e; else q.push(e);
        }
        flush();
      }
    }
    return out;
  }

  // Is there a wall between two spots?
  function wallBetween(H, x, z, tx, tz) {
    const rx = tx - x, rz = tz - z;
    return H.segs.some(w => {
      if (w.kind === 'riser') return false;
      const ex = w.bx - w.ax, ez = w.bz - w.az, den = rx * ez - rz * ex; if (Math.abs(den) < 1e-9) return false;
      const qx = w.ax - x, qz = w.az - z, d = (qx * ez - qz * ex) / den, k = (qx * rz - qz * rx) / den;
      return d > 0 && d < 1 && k >= 0 && k <= 1;
    });
  }
  // Where a spot lies on the hole's `guide` line: the nearest stretch of it that can be reached without a wall in between.
  function onRoute(H, x, z) {
    const G = [H.tee, ...(H.guide || []), H.cup]; let best = null;
    for (let i = 0; i + 1 < G.length; i++) {
      const s = segDist(x, z, G[i][0], G[i][1], G[i + 1][0], G[i + 1][1]), d = s.d + (s.d > 0.15 && wallBetween(H, x, z, s.px, s.pz) ? 100 : 0);
      if (!best || d < best.d - 1e-6) best = { ...s, d, i };
    }
    let left = Math.hypot(G[best.i + 1][0] - best.px, G[best.i + 1][1] - best.pz); // how far it still is along the line
    for (let m = best.i + 1; m + 1 < G.length; m++) left += Math.hypot(G[m + 1][0] - G[m][0], G[m + 1][1] - G[m][1]);
    return { G, i: best.i, left: left + best.d % 100 };
  }
  // Which way to face from a spot: along the hole's `guide` line, towards the next point not yet passed.
  function guideAngle(H, x, z) {
    const { G, i: bi } = onRoute(H, x, z);
    let to = G[bi + 1];
    if (Math.hypot(to[0] - x, to[1] - z) < 0.6 && bi + 2 < G.length) to = G[bi + 2];
    return Math.atan2(to[0] - x, -(to[1] - z));
  }
  const speedOf = (power) => K.minSpeed + (K.maxSpeed - K.minSpeed) * Math.pow(clamp(power, 0, 1), 1.35);

  // ---- One shot -------------------------------------------------------------------
  // from {x,y,z}; a = angle; power 0..1; t0 = seconds since the hole began (sets where obstacles are).
  // Returns { path:[ms,x,y,z,...] in thousandths, events:[[ms,type,strength]], end, result, dur (ms) }.
  function simulate(H, from, a, power, t0) {
    const dt = K.dt, r = K.r, sp = speedOf(power);
    let x = from.x, y = from.y, z = from.z, vx = Math.sin(a) * sp, vy = 0, vz = -Math.cos(a) * sp;
    let air = false, t = 0, result = null, lastHit = -1, lastSafe = { x, y, z };
    const keys = [[0, x, y, z]], events = [];
    const ev = (type, k = 1) => events.push([Math.round(t * 1000), type, Math.round(clamp(k, 0, 1) * 100) / 100]);
    const key = () => { const l = keys[keys.length - 1]; if (t > l[0]) keys.push([t, x, y, z]); };
    const steps = Math.round(K.maxTime / dt);
    let used = null, still = 0;

    for (let i = 1; i <= steps && !result; i++) {
      t = i * dt;
      const g0 = air ? null : groundAt(H, x, z, y + 0.05);
      if (!air && !g0) air = true;
      if (!air) {
        // slope from heights either side (stay on this surface's own shape)
        const e = 0.01, gx = (shapeY(g0.s, x + e, z) - shapeY(g0.s, x - e, z)) / (2 * e), gz = (shapeY(g0.s, x, z + e) - shapeY(g0.s, x, z - e)) / (2 * e);
        const den = 1 + gx * gx + gz * gz, m = MATS[g0.s.mat] || MATS.felt;
        let ax = -(5 / 7) * K.g * gx / den, az = -(5 / 7) * K.g * gz / den;
        for (const q of H.zones) if (q.push && inBox(q._b, x, z) && inPoly(q.poly, x, z)) { ax += q.push[0]; az += q.push[1]; }
        const s = Math.hypot(vx, vz), dec = (m.mu + m.drag * s) * (t > 9 ? 1 + (t - 9) * 0.6 : 1) * dt; // a ball that is still being knocked about after 9 s gets tired
        vx += ax * dt; vz += az * dt;
        const s2 = Math.hypot(vx, vz);
        if (s2 <= dec) { vx = vz = 0; } else { vx -= vx / s2 * dec; vz -= vz / s2 * dec; }
        const nx = x + vx * dt, nz = z + vz * dt, by = y + vy * dt - K.g * dt * dt / 2;
        const g1 = groundAt(H, nx, nz, y + 0.05);
        if (!g1 || g1.y < by - 5e-4) { air = true; y = by; vy -= K.g * dt; } else { const up = (g1.y - y) / dt; vy = g1.s === g0.s ? (up > 8 ? 0 : up) : Math.min(up, Math.max(0, vy)); y = g1.y; } // a tiny step between two surfaces must not fling the ball
        x = nx; z = nz;
      } else {
        vy -= K.g * dt; x += vx * dt; y += vy * dt; z += vz * dt;
        const g = groundAt(H, x, z, y - vy * dt + 0.06);
        if (g && y <= g.y) {
          const e = 0.01, gx = (shapeY(g.s, x + e, z) - shapeY(g.s, x - e, z)) / (2 * e), gz = (shapeY(g.s, x, z + e) - shapeY(g.s, x, z - e)) / (2 * e);
          const L = Math.hypot(gx, 1, gz), n = [-gx / L, 1 / L, -gz / L], vn = vx * n[0] + vy * n[1] + vz * n[2];
          y = g.y;
          if (vn < -0.9) {
            const soft = g.s.mat === 'sand' ? 0.05 : K.floorBounce; ev('bounce', -vn / 8); key();
            vx -= (1 + soft) * vn * n[0]; vy -= (1 + soft) * vn * n[1]; vz -= (1 + soft) * vn * n[2]; vx *= 0.86; vz *= 0.86;
            if (vy < 0.5) air = false;
          } else { vx -= vn * n[0]; vz -= vn * n[2]; vy = 0; air = false; }
        }
      }

      // Walls
      for (const w of H.segs) {
        if (x < w.x0 || x > w.x1 || z < w.z0 || z > w.z1) continue;
        const c = segDist(x, z, w.ax, w.az, w.bx, w.bz), lim = r + K.wallHalf;
        if (c.d >= lim) continue;
        const base = w.ya + (w.yb - w.ya) * c.k;
        if (y > base + w.h || y + 2 * r < base - 0.3) continue;
        const nx = c.d > 1e-6 ? (x - c.px) / c.d : 1, nz = c.d > 1e-6 ? (z - c.pz) / c.d : 0;
        x = c.px + nx * lim; z = c.pz + nz * lim;
        const vn = vx * nx + vz * nz;
        if (vn < 0) { if (vn < -0.35 && t - lastHit > 0.04) { ev('wall', -vn / 9); lastHit = t; } key(); vx -= (1 + w.bounce) * vn * nx; vz -= (1 + w.bounce) * vn * nz; }
      }

      // Obstacles
      for (const m of H.movers) {
        if (!m.parts) continue;
        const h = moverHit(m, t0 + t, [x, y + r, z]);
        if (!h) continue;
        const push = r - h.d; x += h.n[0] * push; z += h.n[2] * push;
        if (h.n[1] > 0.5) { y += h.n[1] * push; }
        const rel = (vx - h.v[0]) * h.n[0] + (vy - h.v[1]) * h.n[1] + (vz - h.v[2]) * h.n[2];
        if (rel < 0) {
          const b = 1 + (m.bounce ?? 0.55);
          if (rel < -0.35 && t - lastHit > 0.06) { ev(m.sound || 'knock', -rel / 9); lastHit = t; }
          key(); vx -= b * rel * h.n[0]; vz -= b * rel * h.n[2];
          if (h.n[1] > 0.3) { vy -= b * rel * h.n[1]; if (vy > 0.4) air = true; }
          const s = Math.hypot(vx, vz); if (s > K.maxSpeed) { vx *= K.maxSpeed / s; vz *= K.maxSpeed / s; }
        }
      }

      // Tunnels, cannons, pipes: the ball is carried along a set path, then let go.
      for (const q of H.rails) {
        if (used === q || !(q.open ? inPoly(q.open, x, z) : Math.hypot(x - q.entry[0], z - q.entry[2]) <= q.r) || Math.abs(y - q.entry[1]) > 0.35) { if (used === q && Math.hypot(x - q.entry[0], z - q.entry[2]) > q.r + 0.3) used = null; continue; }
        const came = Math.hypot(vx, vz);
        if (q.max && came > q.max) continue; // too fast to drop in: it skips across the hole
        used = q; key(); ev(`rail:${q.id}`);
        let tt = t; const add = (p) => { t = tt; [x, y, z] = p; keys.push([tt, x, y, z]); };
        const P = [[x, y, z], ...q.path], v = q.speed || 5;
        for (let j = 1; j < P.length; j++) { tt += Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1], P[j][2] - P[j - 1][2]) / v; add(P[j]); }
        if (q.hold) { tt += q.hold; add(P[P.length - 1]); }
        i = Math.round(t / dt); t = i * dt;
        ev(`exit:${q.id}`);
        const out = q.gain ? 1 + q.gain * came : 1; // `gain`: a harder putt comes out faster
        vx = q.exit[0] * out; vy = q.exit[1] * out; vz = q.exit[2] * out; air = true; still = 0;
        break;
      }

      // Cup: needs to be slow enough, and closer to the middle allows more speed.
      const cx = x - H.cup[0], cz = z - H.cup[1], cd = Math.hypot(cx, cz);
      if (cd < K.cupR && Math.abs(y - H.cupY) < 0.06) {
        const s = Math.hypot(vx, vz);
        if (s < 5.6 * (1 - 0.55 * cd / K.cupR)) {
          key(); ev('cup');
          for (let j = 1; j <= 8; j++) { t += 0.03; x += (H.cup[0] - x) * 0.4; z += (H.cup[1] - z) * 0.4; y = H.cupY - 0.22 * (j / 8) ** 2; key(); }
          result = 'cup'; break;
        }
        if (t - lastHit > 0.15) { ev('lip', s / 9); lastHit = t; }
        const side = (vx * cz - vz * cx) > 0 ? 1 : -1, k = 0.018 * side; // rattles past the rim
        const ox = vx; vx = (vx - vz * k) * 0.985; vz = (vz + ox * k) * 0.985;
      }

      // Hazards and leaving the course
      for (const h of H.hazards) if (y <= h.y && (!h.poly || (inBox(h._b, x, z) && inPoly(h.poly, x, z)))) { key(); ev(h.type || 'water'); result = h.type || 'water'; break; }
      if (!result && y < H.killY) { ev('out'); result = 'out'; }
      if (result) break;

      if (!air && vx === 0 && vz === 0) {
        if (!still) { key(); still = t < 7 ? nextTouch(H, x, y, z, t0 + t) : 0; if (!still) { result = 'rest'; break; } still += t; }
        else if (t > still + 0.1) still = 0;
      } else { still = 0; if (!air) lastSafe = { x, y, z }; }
      if (i % 4 === 0) key();
    }
    key();
    if (!result) { result = air ? 'out' : 'rest'; }
    return { path: pack(keys), events, end: { x, y, z }, result, dur: Math.round(t * 1000), lastSafe };
  }
  // Will any obstacle bump a ball resting here during its next cycle? Seconds from now, or 0.
  function nextTouch(H, x, y, z, t) {
    let best = 0;
    for (const m of H.movers) {
      const T = moverPeriod(m); if (!T || !m.parts) continue;
      for (let u = 0.03; u < Math.min(T, 4); u += 0.03) { if (best && u >= best) break; const h = moverHit(m, t + u, [x, y + K.r, z]); if (h && Math.hypot(h.v[0], h.v[2]) > 0.05) { best = u; break; } }
    }
    return best;
  }
  // Drop keyframes a straight line already explains, then store as whole thousandths.
  function pack(keys) {
    const out = [keys[0]]; let a = 0;
    for (let i = 1; i < keys.length; i++) {
      let ok = i + 1 < keys.length;
      if (ok) for (let j = a + 1; j <= i && ok; j++) {
        const A = keys[a], B = keys[i + 1], k = (keys[j][0] - A[0]) / (B[0] - A[0] || 1);
        if (Math.hypot(A[1] + (B[1] - A[1]) * k - keys[j][1], A[2] + (B[2] - A[2]) * k - keys[j][2], A[3] + (B[3] - A[3]) * k - keys[j][3]) > 0.004) ok = false;
      }
      if (!ok) { out.push(keys[i]); a = i; }
    }
    return out.flatMap(k => k.map(v => Math.round(v * 1000)));
  }

  const api = { K, MATS, prepare, simulate, groundAt, shapeY, inPoly, segDist, onRoute, guideAngle, moverPose, moverPeriod, speedOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') root.GolfPhysics = api; // both, because the old-TV bundle has a `module` too
})(globalThis);
