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
module.exports = { rect, arc, circle, deg, curve };
