// Pool Hall: bits shared by the TV and phone renderers (no three.js here).
export const BALL_COLORS = ['#f4f1e6', '#f2c230', '#2b59c3', '#d23a2c', '#6b3fa0', '#f07c1e', '#1f8a4c', '#8a2430', '#151515'];
export const ballColor = (i) => BALL_COLORS[i > 8 ? i - 8 : i];
export const isStripe = (i) => i > 8;
export const teamName = (v, P, side) => v.teams[side].map(id => P.get(id)?.name || '?').join(' & ');
export const groupLabel = (g) => g === 'solids' ? 'Solids 1–7' : g === 'stripes' ? 'Stripes 9–15' : 'Open table';

// First thing the cue ball would touch going from (x, y) at `angle`: { kind: 'ball'|'rail', id, x, y (cue
// centre at contact), ox, oy (object ball direction) }. Used for the aim guide on both screens.
export function aimGuide(v, angle) {
  const { L, W, R } = v.table, c = v.balls[0];
  if (!c) return null;
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let best = Infinity, hit = null;
  v.balls.forEach((b, i) => {
    if (!i || !b) return;
    const fx = b[0] - c[0], fy = b[1] - c[1], t = fx * dx + fy * dy;
    if (t <= 0) return;
    const d2 = fx * fx + fy * fy - t * t, rr = 4 * R * R;
    if (d2 > rr) return;
    const s = t - Math.sqrt(rr - d2);
    if (s < best) { best = s; hit = i; }
  });
  const hx = L / 2 - R, hy = W / 2 - R;
  const tw = Math.min(dx > 0 ? (hx - c[0]) / dx : dx < 0 ? (-hx - c[0]) / dx : Infinity, dy > 0 ? (hy - c[1]) / dy : dy < 0 ? (-hy - c[1]) / dy : Infinity);
  if (hit === null || tw < best) return { kind: 'rail', x: c[0] + dx * tw, y: c[1] + dy * tw };
  const x = c[0] + dx * best, y = c[1] + dy * best, b = v.balls[hit];
  const ox = b[0] - x, oy = b[1] - y, n = Math.hypot(ox, oy) || 1;
  return { kind: 'ball', id: hit, x, y, ox: ox / n, oy: oy / n };
}
