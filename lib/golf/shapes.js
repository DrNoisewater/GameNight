// Small helpers for writing holes. Everything is plan view [x, z]; -z is away from the tee.
'use strict';
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
// Points along an arc. Angles in degrees: 0 = +x, 90 = +z (towards the tee).
function arc(cx, cz, r, a0, a1, step = 12) {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / step)), out = [];
  for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; out.push([+(cx + r * Math.cos(a)).toFixed(4), +(cz + r * Math.sin(a)).toFixed(4)]); }
  return out;
}
const circle = (cx, cz, r, step = 12) => arc(cx, cz, r, 0, 360, step).slice(0, -1);
const deg = (d) => d * Math.PI / 180;
// A lane of one width along a line of corner points. Outer corners are cut at 45 degrees (`cut` = how much), so they work as bank shots.
function lane(pts, w = 2.6, cut = 0.9) {
  const h = w / 2, side = (sg) => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], a = pts[i - 1], b = pts[i + 1];
      const dir = (u, v) => { const L = Math.hypot(v[0] - u[0], v[1] - u[1]); return [(v[0] - u[0]) / L, (v[1] - u[1]) / L]; };
      const d1 = a && dir(a, p), d2 = b && dir(p, b), n = (d) => [-d[1] * h * sg, d[0] * h * sg];
      if (!d1 || !d2) { const q = n(d1 || d2); out.push([p[0] + q[0], p[1] + q[1]]); continue; }
      const turn = (d1[0] * d2[1] - d1[1] * d2[0]) * sg, n1 = n(d1), dot = d1[0] * d2[0] + d1[1] * d2[1], t = h * Math.sqrt((1 - dot) / (1 + dot)); // t: how far the corner sticks out past the joint
      if (turn > 0) out.push([p[0] + n1[0] - d1[0] * t, p[1] + n1[1] - d1[1] * t]); // inside of the bend
      else { const c = Math.min(cut, t * 2), m = [p[0] + n1[0] + d1[0] * t, p[1] + n1[1] + d1[1] * t]; out.push([m[0] - d1[0] * c, m[1] - d1[1] * c], [m[0] + d2[0] * c, m[1] + d2[1] * c]); }
    }
    return out;
  };
  return [...side(1), ...side(-1).reverse()].map(p => p.map(v => +v.toFixed(3)));
}
// Smooth curve through points (for tunnels and pipes).
function curve(pts, per = 6) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = [pts[i - 1] || pts[i], pts[i], pts[i + 1], pts[i + 2] || pts[i + 1]];
    for (let j = 0; j < per; j++) {
      const t = j / per, a = t * t, b = a * t;
      out.push([0, 1, 2].map(k => +(0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * a + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * b)).toFixed(3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
module.exports = { rect, arc, circle, deg, curve, lane };
