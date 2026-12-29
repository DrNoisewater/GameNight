// Beer Pong: shared bits for the TV and the phone (no three.js here).
// Table frame ("thrower frame"): x sideways (right = +), d metres along the table away from the thrower's edge, y up.
export const TEAM_COL = ['#d9573b', '#3b7dd9'];       // team 0 owns the red cups, team 1 the blue ones
export const TEAM_NAME = ['Red', 'Blue'];
export const X_HALF = 0.3, D_NEAR = 1.74, D_FAR = 2.32; // the range the slingshot can aim at (metres)
export const CUP_R = 0.045, CUP_H = 0.11, BALL_R = 0.02;
export const TABLE_L = 2.4, TABLE_HALF_W = 0.35;
const MAX_ANGLE = 25 * Math.PI / 180;

export const teamOf = (v, id) => v.teams[0].ids.includes(id) ? 0 : v.teams[1].ids.includes(id) ? 1 : -1;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const r3 = (n) => Math.round(n * 1000) / 1000;

// SLINGSHOT. The finger moved (dx, dy) CSS px from where it touched down; the ball flies the opposite way.
// dy > 0 (pulled toward you) is needed. Direction sets left/right (up to 25 degrees), pull length sets distance.
// Returns { x, d, pw (0..1) } in table metres, or null when the pull is too short / not backwards (= cancel).
export function pullToAim(dx, dy, maxPull, minPull = 18) {
  const len = Math.hypot(dx, dy);
  if (dy <= 0 || len < minPull) return null;
  const ang = clamp(Math.atan2(-dx, dy), -MAX_ANGLE, MAX_ANGLE);
  const pw = clamp((len - minPull) / Math.max(1, maxPull - minPull), 0, 1);
  return { x: r3(ang / MAX_ANGLE * X_HALF), d: r3(lerp(D_NEAR, D_FAR, pw)), pw: r3(pw) };
}
// The inverse, to draw the pulled-back ball for an aim that came over the live lane.
export function aimToPull(a, maxPull, minPull = 18) {
  const len = minPull + a.pw * (maxPull - minPull), ang = a.x / X_HALF * MAX_ANGLE;
  return [-Math.sin(ang) * len, Math.cos(ang) * len];
}

// A ball's flight from `from` to `to` (x, y, d), t 0..1, with an arc `apex` metres above the straight line.
export function arcAt(from, to, t, apex = 0.42) {
  return [lerp(from[0], to[0], t), lerp(from[1], to[1], t) + 4 * apex * t * (1 - t), lerp(from[2], to[2], t)];
}
export const PHONE_FROM = [0, 0.3, 0.55];

// ---- Perspective picture of the far end of the table, seen from behind the ball (phone) --------------------------
// Draws sky/room, table, cups (red party cups with ribs, white inside and a liquid surface) into g (w x h CSS px).
// cups: [{ x, d, id }]. o.lift: { [id]: 0..1 } a cup that is rising away after a make. Returns { proj, F, hy }.
export function drawScene(g, w, h, cups, color, o = {}) {
  const u = Math.min(w, h * 0.66), CY = 0.85, CZ = 0.5, F = u * 3.8, hy = h * 0.47 - F * CY / 2.55; // hy: the horizon (can be above the top)
  const proj = (x, y, d) => { const z = d + CZ; if (z < 0.08) return null; return [w / 2 + F * x / z, hy + F * (CY - y) / z, F / z]; };
  // back wall with a few warm party lights
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#272a64'); sky.addColorStop(0.5, '#171a44'); sky.addColorStop(1, '#0a0c24');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  for (const [x, c] of [[0.05, '255,60,80'], [0.95, '60,120,255']]) { const wg = g.createRadialGradient(w * x, h * 0.25, 4, w * x, h * 0.25, w * 0.7); wg.addColorStop(0, `rgba(${c},.4)`); wg.addColorStop(1, `rgba(${c},0)`); g.fillStyle = wg; g.fillRect(0, 0, w, h); }
  for (let i = 0; i < 7; i++) {
    const lx = w * (0.08 + i * 0.14), ly = h * (0.05 + 0.04 * ((i * 5) % 3)), r = 9 + (i % 3) * 4;
    const gl = g.createRadialGradient(lx, ly, 0, lx, ly, r * 2.4); gl.addColorStop(0, ['rgba(255,214,140,.85)', 'rgba(255,120,110,.7)', 'rgba(140,200,255,.7)'][i % 3]); gl.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(lx, ly, r * 2.4, 0, 7); g.fill();
  }
  if (hy > 0) { const floor = g.createLinearGradient(0, hy, 0, h); floor.addColorStop(0, '#2a1d1a'); floor.addColorStop(1, '#0e0a0a'); g.fillStyle = floor; g.fillRect(0, hy + 2, w, h); }
  // table top: painted deep green with white lines, wood edge
  const dN = 0.1, dF = TABLE_L, W = TABLE_HALF_W;
  const q = [proj(-W, 0, dN), proj(W, 0, dN), proj(W, 0, dF), proj(-W, 0, dF)];
  const top = g.createLinearGradient(0, q[2][1], 0, h); top.addColorStop(0, '#1b6b53'); top.addColorStop(1, '#0f3f31');
  g.fillStyle = top; g.beginPath(); q.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2;
  const edge = [proj(-W + 0.02, 0, dF - 0.02), proj(W - 0.02, 0, dF - 0.02)];
  g.beginPath(); g.moveTo(edge[0][0], edge[0][1]); g.lineTo(edge[1][0], edge[1][1]); g.stroke();
  for (const sx of [-1, 1]) { const a = proj(sx * (W - 0.02), 0, dN), b = proj(sx * (W - 0.02), 0, dF - 0.02); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1;
  for (let d = 0.6; d < dF; d += 0.3) { const a = proj(-W, 0, d), b = proj(W, 0, d); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  const wood = proj(-W, 0, dF), wood2 = proj(W, 0, dF);
  g.fillStyle = '#7a4c28'; g.fillRect(wood[0] - 3, wood[1] - 4, wood2[0] - wood[0] + 6, 5);
  // cups, far to near
  for (const c of cups.slice().sort((a, b) => b.d - a.d)) drawCup(g, proj, c, color, o.lift?.[c.id] || 0);
  return { proj, F, hy, u };
}

function ringPts(proj, x, y, d, r, n = 22, ph = 0) {
  const out = [];
  for (let i = 0; i < n; i++) { const a = ph + i / n * Math.PI * 2; out.push(proj(x + Math.cos(a) * r, y, d + Math.sin(a) * r)); }
  return out;
}
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
// One party cup in perspective: ribbed red body, white lip, white inside, liquid surface.
export function drawCup(g, proj, c, color, lift = 0, alpha = 1) {
  const y0 = lift * 0.35, N = 22, R0 = CUP_R * 0.72, R1 = CUP_R;
  if (!proj(c.x, y0, c.d)) return;
  g.save(); g.globalAlpha = alpha * (1 - lift * 0.8);
  if (!lift) { // contact shadow
    const s = proj(c.x + 0.012, 0, c.d - 0.004);
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(s[0], s[1], R1 * s[2] * 1.15, R1 * s[2] * 0.3, 0, 0, 7); g.fill();
  }
  const bot = ringPts(proj, c.x, y0, c.d, R0, N), top = ringPts(proj, c.x, y0 + CUP_H, c.d, R1, N);
  // side panels: only those facing the camera (outward normal towards -d)
  for (let i = 0; i < N; i++) {
    const a = (i + 0.5) / N * Math.PI * 2, ny = Math.sin(a);
    if (ny > 0.05) continue;
    const j = (i + 1) % N, k = 0.55 + 0.6 * Math.max(0, Math.cos(a - Math.PI * 1.25 + 0.8)) + (i % 2 ? 0 : -0.06);
    g.fillStyle = shade(color, k); g.beginPath();
    g.moveTo(bot[i][0], bot[i][1]); g.lineTo(bot[j][0], bot[j][1]); g.lineTo(top[j][0], top[j][1]); g.lineTo(top[i][0], top[i][1]); g.closePath(); g.fill();
  }
  // ribs
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1;
  for (const f of [0.34, 0.66]) { const r = lerp(R0, R1, f), pts = ringPts(proj, c.x, y0 + CUP_H * f, c.d, r, N); g.beginPath(); let on = false; pts.forEach((p, i) => { const ny = Math.sin(i / N * Math.PI * 2); if (ny > 0.05) { on = false; return; } if (!on) { g.moveTo(p[0], p[1]); on = true; } else g.lineTo(p[0], p[1]); }); g.stroke(); }
  // gloss streak
  const a0 = proj(c.x - R1 * 0.45, y0 + 0.012, c.d - R1 * 0.85), a1 = proj(c.x - R0 * 0.4, y0 + CUP_H * 0.9, c.d - R1 * 0.85);
  g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = Math.max(1.5, R1 * a0[2] * 0.14); g.lineCap = 'round'; g.beginPath(); g.moveTo(a0[0], a0[1]); g.lineTo(a1[0], a1[1]); g.stroke();
  // inside (white), then the liquid, then the rolled lip
  g.save(); g.beginPath(); top.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.clip();
  g.fillStyle = '#f2ece4'; g.fillRect(top[0][0] - 99, top[0][1] - 99, 198, 198);
  const liq = ringPts(proj, c.x, y0 + CUP_H * 0.62, c.d, lerp(R0, R1, 0.62) * 0.94, N);
  g.fillStyle = 'rgba(140,205,230,.95)'; g.beginPath(); liq.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
  g.restore();
  g.fillStyle = 'rgba(0,0,0,.14)'; g.beginPath(); top.forEach((p, i) => { if (Math.sin(i / N * Math.PI * 2) > 0.2) i === 0 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]); }); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, R1 * top[0][2] * 0.07); g.beginPath(); top.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.stroke();
  g.restore();
}

// A glossy ping-pong ball at a screen position.
export function drawBall(g, x, y, r, alpha = 1) {
  g.save(); g.globalAlpha = alpha;
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x + r * 0.2, y + r * 1.05, r * 0.9, r * 0.25, 0, 0, 7); g.fill();
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#f4eee0'); gr.addColorStop(1, '#bdb39b');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.42, r * 0.22, r * 0.12, -0.6, 0, 7); g.fill();
  g.restore();
}

// The landing circle (the honest wobble) and arc, projected onto the scene.
export function drawPrediction(g, V, aim, wobble, t = 0, alpha = 1) {
  const { proj } = V, yT = CUP_H;
  g.save(); g.globalAlpha = alpha;
  // arc: dots that thin out towards the target
  const from = PHONE_FROM, to = [aim.x, yT, aim.d], n = 26;
  for (let i = 0; i <= n; i++) {
    const tt = i / n, p = arcAt(from, to, tt), s = proj(p[0], p[1], p[2]); if (!s) continue;
    const r = Math.max(1.6, 4.2 * (1 - tt * 0.55));
    g.fillStyle = `rgba(244,185,66,${0.35 + 0.6 * tt})`; g.beginPath(); g.arc(s[0], s[1], r, 0, 7); g.fill();
  }
  const ring = ringPts(proj, aim.x, yT, aim.d, wobble, 30);
  g.fillStyle = 'rgba(244,185,66,.22)'; g.strokeStyle = '#f4b942'; g.lineWidth = 2.5;
  g.beginPath(); ring.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); g.stroke();
  const c = proj(aim.x, yT, aim.d);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(c[0], c[1], 2.2, 0, 7); g.fill();
  g.restore();
}
