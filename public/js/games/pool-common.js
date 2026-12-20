// Pool Hall: bits shared by the TV and phone renderers (no three.js here): ball colours, replay frames, the aim
// guide (ghost ball, object ball path, cue ball tangent), ball-in-hand placement, aim smoothing, result captions.
export const BALL_COLORS = ['#f4f1e6', '#f2c230', '#2b59c3', '#d23a2c', '#6b3fa0', '#f07c1e', '#1f8a4c', '#8a2430', '#151515'];
export const ballColor = (i) => BALL_COLORS[i > 8 ? i - 8 : i];
export const isStripe = (i) => i > 8;
export const teamName = (v, P, side) => v.teams[side].map(id => P.get(id)?.name || '?').join(' & ');
export const groupLabel = (g) => g === 'solids' ? 'Solids 1–7' : g === 'stripes' ? 'Stripes 9–15' : 'Open table';
export const clampN = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
export const lerpN = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const FPS = 30, DROP_S = 0.3;

// ---- Replay -----------------------------------------------------------------------------------------------------
// The server sends shot.pk (see lib/pool-physics.js packFrames). unpackFrames rebuilds one [x, y] (metres) or null per ball.
export function unpackFrames(pk, n = 16) {
  const cur = Array(n).fill(null), out = [];
  for (const row of pk) {
    for (let k = 0; k < row.length; k += 3) cur[row[k]] = row[k + 1] === -9999 ? null : [row[k + 1] / 1000, row[k + 2] / 1000];
    out.push(cur.slice());
  }
  return out;
}
// A shot you can sample at any time t (seconds): at(t) -> 16 entries { x, y, drop } or null (not on the table).
// drop 0..1 is the fall into a pocket (the ball slides to the pocket mouth and sinks).
export function makeReplay(shot, table) {
  const F = unpackFrames(shot.pk), n = F.length, potFrame = Array(16).fill(-1);
  for (let i = 0; i < 16; i++) for (let j = 0; j < n; j++) if (!F[j][i]) { potFrame[i] = j; break; }
  const out = Array(16).fill(null);
  return {
    dur: shot.dur + DROP_S, shot, frames: F, potFrame, events: shot.events || [],
    at(t) {
      const f = clampN(t * FPS, 0, n - 1), i0 = Math.floor(f), k = f - i0;
      for (let i = 0; i < 16; i++) {
        const pj = potFrame[i];
        if (pj > 0 && f >= pj - 1) { // falling
          const a = F[pj - 1][i], P = table.pockets[shot.pockets?.[i] ?? 0], q = (t - (pj - 1) / FPS) / DROP_S;
          if (!a || q >= 1 || !P) { out[i] = null; continue; }
          const e = 1 - (1 - q) ** 2;
          out[i] = { x: lerpN(a[0], P.x * 0.96, e), y: lerpN(a[1], P.y * 0.96, e), drop: q };
          continue;
        }
        const a = F[i0][i], b = F[Math.min(i0 + 1, n - 1)][i];
        if (!a) { out[i] = null; continue; }
        out[i] = b ? { x: lerpN(a[0], b[0], k), y: lerpN(a[1], b[1], k), drop: 0 } : { x: a[0], y: a[1], drop: 0 };
      }
      return out;
    },
  };
}

// ---- Aim guide --------------------------------------------------------------------------------------------------
// From the cue ball at `angle`: what it hits first and where everything goes after. Returns
//   { kind: 'ball'|'rail', x, y (cue centre at contact), id, ox, oy (object ball direction), objLen,
//     cueDx, cueDy, cueLen (cue ball deflection after contact, 0 for a straight-on shot),
//     bx, by (kind rail: the bounce direction), endX, endY (end of the first leg) }
// Lengths are metres and only meant for drawing (they scale with how full the hit is).
export function aimGuide(v, angle) {
  const { L, W, R } = v.table, c = v.balls[0];
  if (!c) return null;
  const dx = Math.cos(angle), dy = Math.sin(angle), hx = L / 2 - R, hy = W / 2 - R;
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
  const rayWall = (px, py, ex, ey) => Math.min(ex > 1e-9 ? (hx - px) / ex : ex < -1e-9 ? (-hx - px) / ex : Infinity, ey > 1e-9 ? (hy - py) / ey : ey < -1e-9 ? (-hy - py) / ey : Infinity);
  const tw = rayWall(c[0], c[1], dx, dy);
  if (hit === null || tw < best) {
    const x = c[0] + dx * tw, y = c[1] + dy * tw;
    const side = Math.abs(Math.abs(x) - hx) < Math.abs(Math.abs(y) - hy) ? 'x' : 'y';
    const bx = side === 'x' ? -dx : dx, by = side === 'y' ? -dy : dy;
    return { kind: 'rail', x, y, bx, by, endX: x, endY: y, bounceLen: Math.min(0.9, rayWall(x, y, bx, by)) };
  }
  const x = c[0] + dx * best, y = c[1] + dy * best, b = v.balls[hit];
  const ox = b[0] - x, oy = b[1] - y, n = Math.hypot(ox, oy) || 1, ux = ox / n, uy = oy / n;
  const cosCut = clampN(dx * ux + dy * uy, 0, 1), sinCut = Math.sqrt(1 - cosCut * cosCut);
  let tx = dx - cosCut * ux, ty = dy - cosCut * uy; const tn = Math.hypot(tx, ty);
  if (tn > 1e-6) { tx /= tn; ty /= tn; }
  const objLen = Math.min(rayWall(b[0], b[1], ux, uy), 0.25 + 0.75 * cosCut);
  const cueLen = tn > 1e-6 ? Math.min(rayWall(x, y, tx, ty), 0.08 + 0.7 * sinCut) : 0;
  return { kind: 'ball', id: hit, x, y, ox: ux, oy: uy, objLen, cueDx: tx, cueDy: ty, cueLen, endX: x, endY: y };
}

// ---- Ball in hand -----------------------------------------------------------------------------------------------
// The nearest legal cue ball spot to (x, y): inside the cushions (behind the head string on the break) and
// clear of the other balls (same rule as the server's canPlace). Returns null if there is no room.
export function placeSpot(balls, table, x, y, kitchen) {
  const { L, W, R, headX } = table, minD = 2 * R + 0.0012;
  const fix = (px, py) => [clampN(px, -L / 2 + R, kitchen ? headX : L / 2 - R), clampN(py, -W / 2 + R, W / 2 - R)];
  let p = fix(x, y);
  for (let it = 0; it < 6; it++) {
    let moved = false;
    for (let i = 1; i < balls.length; i++) {
      const b = balls[i]; if (!b) continue;
      let dx = p[0] - b[0], dy = p[1] - b[1], d = Math.hypot(dx, dy);
      if (d >= minD) continue;
      if (d < 1e-6) { dx = 1; dy = 0; d = 1; }
      p = fix(b[0] + dx / d * minD, b[1] + dy / d * minD); moved = true;
    }
    if (!moved) break;
  }
  const ok = balls.every((b, i) => i === 0 || !b || Math.hypot(p[0] - b[0], p[1] - b[1]) >= minD - 1e-5);
  return ok ? [Math.round(p[0] * 10000) / 10000, Math.round(p[1] * 10000) / 10000] : null;
}

// ---- Live aim smoothing -----------------------------------------------------------------------------------------
// Aim messages arrive ~30 times a second; this eases the angle (the short way round), power and spin so the cue on
// the TV and on other phones glides instead of stepping. push({a, p, sx, sy}); step(dt) -> the shown values or null.
export function makeAimSmoother() {
  let tgt = null, cur = null;
  return {
    push(d) {
      tgt = { a: +d.a || 0, p: +d.p || 0, sx: +d.sx || 0, sy: +d.sy || 0 };
      if (!cur) cur = { ...tgt };
    },
    reset() { tgt = cur = null; },
    get has() { return !!tgt; },
    snap() { if (tgt) cur = { ...tgt }; },
    step(dt) {
      if (!tgt) return null;
      cur.a += wrapAngle(tgt.a - cur.a) * (1 - Math.exp(-dt * 18));
      const kp = 1 - Math.exp(-dt * 14); cur.p += (tgt.p - cur.p) * kp; cur.sx += (tgt.sx - cur.sx) * kp; cur.sy += (tgt.sy - cur.sy) * kp;
      return cur;
    },
  };
}

// ---- Ball picture for 2D canvases ------------------------------------------------------------------------------
// A glossy ball seen from above with its number on a white disc (cached by number and size). r in device pixels.
const sprites = new Map();
export function ballSprite(i, r) {
  r = Math.max(4, Math.round(r * 2) / 2);
  const key = `${i}|${r}`;
  let c = sprites.get(key);
  if (c) return c;
  const s = Math.ceil(r * 2 + 4);
  c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d'), m = s / 2, col = ballColor(i), stripe = isStripe(i);
  g.save(); g.beginPath(); g.arc(m, m, r, 0, 7); g.clip();
  g.fillStyle = stripe || i === 0 ? '#f7f3e7' : col; g.fillRect(0, 0, s, s);
  if (stripe) { g.fillStyle = col; g.fillRect(0, m - r * 0.58, s, r * 1.16); }
  if (i > 0) {
    g.fillStyle = '#fbf9f1'; g.beginPath(); g.arc(m, m, r * 0.5, 0, 7); g.fill();
    g.fillStyle = '#111'; g.font = `800 ${Math.round(r * (i > 9 ? 0.62 : 0.78))}px -apple-system, "Segoe UI", Arial, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i), m, m + r * 0.04);
  } else { g.fillStyle = 'rgba(200,50,40,.8)'; g.beginPath(); g.arc(m, m - r * 0.45, r * 0.1, 0, 7); g.fill(); }
  const sh = g.createRadialGradient(m - r * 0.35, m - r * 0.4, r * 0.1, m, m, r * 1.05);
  sh.addColorStop(0, 'rgba(255,255,255,.35)'); sh.addColorStop(0.45, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.5)');
  g.fillStyle = sh; g.fillRect(0, 0, s, s);
  g.restore();
  g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(m - r * 0.36, m - r * 0.42, r * 0.2, r * 0.12, -0.7, 0, 7); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = Math.max(1, r * 0.06); g.beginPath(); g.arc(m, m, r - 0.5, 0, 7); g.stroke();
  sprites.set(key, c);
  return c;
}

// ---- What happened, in words (TV caption and phone status) ---------------------------------------------------------
const listBalls = (a) => a.length === 1 ? `the ${a[0]}` : `the ${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
export function shotText(v, P) {
  const L = v.last; if (!L) return '';
  const by = P.get(L.by)?.name || 'Player', cur = v.current ? (P.get(v.current)?.name || 'Player') : '';
  const pots = (L.potted || []).filter(i => i !== 0);
  const takes = /Takes (solids|stripes)/.exec(L.text || '');
  if (v.finished) return v.resultTitle || 'Game over';
  if (L.foul) return `Foul: ${(L.text || '').replace(/^Foul: /, '').split(' · ')[0].toLowerCase()} · ball in hand for ${cur}`;
  const head = pots.length ? `${by} sinks ${listBalls(pots)}` : `${by} misses`;
  const tail = v.current === L.by ? 'still shooting' : `${cur} to shoot`;
  return `${head}${takes ? ` · takes ${takes[1]}` : ''} · ${tail}`;
}

// ---- Cue stroke timing (TV and phones play the same one) -------------------------------------------------------------
// The shot arrives -> the cue draws back to the shot's power, pauses, strikes, hits at HIT_MS, then slides away.
export const HIT_MS = 570;
export const pullGap = (p) => 0.012 + p * 0.26; // metres between the cue tip and the ball's edge
export function strokePose(tms, p0, p1) {
  const ease = (t) => t * t * (3 - 2 * t);
  if (tms < 350) return { gap: lerpN(pullGap(p0), pullGap(p1), ease(tms / 350)), a: 1, hit: false };
  if (tms < 450) return { gap: pullGap(p1), a: 1, hit: false };
  if (tms < HIT_MS) return { gap: lerpN(pullGap(p1), 0.0015, ((tms - 450) / (HIT_MS - 450)) ** 2), a: 1, hit: false };
  const q = (tms - HIT_MS) / 600;
  return { gap: 0.0015 + q * 0.06, a: Math.max(0, 1 - q * 1.5), hit: true };
}
