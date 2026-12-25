// Pool Hall: phone. A big top-down table (long side up) drawn on a canvas with every ball where it really is.
// Aiming is entirely local (no lag): drag anywhere, or use the fine-tune buttons. The aim is streamed to the TV and
// to the other phones with ctx.live; the shot itself is one ctx.act. Afterwards the server's recorded frames are
// replayed here at real speed, so the shooter never has to look at the TV. Other phones watch the same table.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen, powerBar, spinPicker, nudgeRow, miniCanvas, throttle } from './arcade3d-common.js';
import { ballColor, isStripe, teamName, groupLabel, aimGuide, makeReplay, makeAimSmoother, ballSprite, placeSpot, strokePose, pullGap, shotText, clampN, wrapAngle, HIT_MS } from './pool-common.js';

addCss('pool-play-css', `
.plp { display: flex; flex-direction: column; gap: 8px; }
.plp-st { text-align: center; height: 62px; overflow: hidden; flex-shrink: 0; } .plp-st b { display: block; font-family: var(--serif); font-size: 21px; line-height: 1.15; }
.plp-st span { display: block; font-size: 13px; color: var(--mint); margin-top: 2px; } .plp-st span.foul { color: #ff9b7a; }
.plp-main { display: flex; gap: 8px; align-items: stretch; flex: 1 1 0; min-height: 0; }
.plp-main .a3-hold { align-self: auto; }
.plp-foot { height: 78px; flex-shrink: 0; display: flex; flex-direction: column; justify-content: center; }
.plp-foot[hidden] { display: none; }
.plp-main .a3-mini { background: #140b07; border-radius: 12px; box-shadow: inset 0 0 0 2px #7a5420, 0 0 0 3px #2a140a, 0 10px 26px rgba(0,0,0,.55); }
.plp-st b { color: #f4d9a8; text-shadow: 0 2px 0 rgba(0,0,0,.55); }
.plp .a3-power, .plp-meter { background: linear-gradient(90deg, #3a1d0d, #6a3a1c 45%, #3a1d0d); box-shadow: inset 0 0 0 2px #7a5420, inset 0 0 14px rgba(0,0,0,.6); border-radius: 14px; }
.plp .a3-power .grip { background: linear-gradient(180deg, #e9cf8e, #b88a3a); border-radius: 6px; box-shadow: 0 3px 8px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.5); color: #2a140a; }
.plp .a3-power .lbl, .plp-meter b { color: #e9cf8e; }
.plp .a3-nudge button { border-radius: 10px; border: 2px solid #7a5420; background: linear-gradient(180deg, #5a2f16, #34190a); color: #f4d9a8; box-shadow: inset 0 1px 0 rgba(255,210,150,.2); }
.plp .a3-nudge button:active { background: linear-gradient(180deg, #7a4420, #4a2410); }
.plp .a3-spin { box-shadow: 0 0 0 3px #7a5420, 0 6px 14px rgba(0,0,0,.5); }
.plp .a3-power .lbl { font-size: 13px; letter-spacing: 0; text-transform: none; }
.plp .a3-power { width: 58px; }
.plp-meter { position: relative; width: 58px; flex-shrink: 0; border-radius: 20px; background: rgba(255,255,255,.06); box-shadow: inset 0 0 0 2px var(--line); overflow: hidden; }
.plp-meter i { position: absolute; left: 0; right: 0; top: 0; height: 0; background: linear-gradient(180deg, #5bb07a, #e6b85c 60%, #d9573b); opacity: .85; }
.plp-meter b { position: absolute; left: 0; right: 0; bottom: 8px; text-align: center; font-size: 13px; font-weight: 700; color: var(--mint); }
.plp-ctrl { display: flex; gap: 8px; align-items: center; }
.plp-ctrl[hidden], .plp-score[hidden], .plp-meter[hidden], .a3-power[hidden], .plp-end[hidden] { display: none; }
.plp-ctrl .a3-nudge { flex: 1; gap: 6px; }
.plp-ctrl .a3-nudge button { min-height: 50px; font-size: 15px; padding: 0 2px; letter-spacing: 0; }
.plp .a3-spin { width: 58px; height: 58px; }
.plp-spinwrap { display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 13px; color: var(--mint); text-transform: uppercase; letter-spacing: 1px; }
.plp-score { display: flex; gap: 8px; height: 100%; }
.plp-score > div { flex: 1; padding: 4px 8px; line-height: 1.3; overflow: hidden; border-radius: 12px; border: 2px solid #5a3a1a; background: linear-gradient(180deg, #4a2812, #2a1409); font-size: 13px; min-width: 0; }
.plp-score > div.on { border-color: var(--gold); background: linear-gradient(180deg, #6a3a1a, #3a1c0c); box-shadow: 0 0 16px rgba(var(--gold-rgb), .3); }
.plp-score b { display: block; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.plp-balls { display: flex; flex-wrap: wrap; gap: 2px; margin-top: 3px; }
.plp-balls i { width: 18px; height: 18px; border-radius: 50%; font-style: normal; font-size: 10px; font-weight: 800; display: flex; align-items: center; justify-content: center; color: #111; }
.plp-balls i.gone { opacity: .2; }
.plp-end { display: flex; flex-direction: column; gap: 8px; }
`);

const BED_M = 0.095, CUSH = 0.05, VIS = 1.14; // rail margin around the cloth (m), cushion width, balls are drawn a little big so numbers read
const buzz = (ms) => { try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); } catch {} };
const r4 = (n) => Math.round(n * 10000) / 10000;
const PLAIN = new Map(); // cached static table picture

// Table (x along the length, y across) -> canvas, long side up: rotated, never mirrored (left/right match the TV).
function geometry(w, h, t) {
  const k = Math.min(w / (t.W + 2 * BED_M), h / (t.L + 2 * BED_M));
  return { k, cx0: w / 2, cy0: h / 2, w, h, t, P: (x, y) => [w / 2 - y * k, h / 2 - x * k] };
}
const fromScreen = (G, px, py) => [(G.cy0 - py) / G.k, (G.cx0 - px) / G.k];
const dirOf = (a) => [-Math.sin(a), -Math.cos(a)];
const angleOf = (dx, dy) => Math.atan2(-dx, -dy);

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function rngFn(seed) { let s = seed; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// The static picture: wooden rails, felt, cushions, pockets, diamonds, head string. Drawn once per size.
function bed(G, d) {
  const key = `${G.w}x${G.h}x${d}`;
  let c = PLAIN.get('bed');
  if (c && c.key === key) return c;
  c = document.createElement('canvas'); c.key = key; c.width = Math.round(G.w * d); c.height = Math.round(G.h * d);
  const g = c.getContext('2d'); g.scale(d, d);
  const { k, P, t } = G, hx = t.L / 2, hy = t.W / 2, R = rngFn(9);
  // wood
  const [ax, ay] = P(hx + BED_M, hy + BED_M), fw = (t.W + 2 * BED_M) * k, fh = (t.L + 2 * BED_M) * k;
  rr(g, ax, ay, fw, fh, 0.06 * k);
  const wg = g.createLinearGradient(ax, 0, ax + fw, 0); wg.addColorStop(0, '#7a4423'); wg.addColorStop(0.5, '#5c3017'); wg.addColorStop(1, '#6b3a1d');
  g.fillStyle = wg; g.fill();
  g.save(); g.clip();
  for (let i = 0; i < 140; i++) { g.strokeStyle = `rgba(${R() < 0.5 ? '30,12,4' : '210,150,90'},${0.05 + R() * 0.12})`; g.lineWidth = 0.5 + R() * 1.6; const x = ax + R() * fw; g.beginPath(); g.moveTo(x, ay); g.bezierCurveTo(x + (R() - 0.5) * 8, ay + fh * 0.3, x + (R() - 0.5) * 8, ay + fh * 0.7, x + (R() - 0.5) * 6, ay + fh); g.stroke(); }
  g.restore();
  g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,225,180,.28)'; rr(g, ax + 1, ay + 1, fw - 2, fh - 2, 0.06 * k); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2; const [ix, iy] = P(hx + CUSH, hy + CUSH); rr(g, ix - 1, iy - 1, (t.W + 2 * CUSH) * k + 2, (t.L + 2 * CUSH) * k + 2, 0.012 * k); g.stroke();
  // felt
  const iw = (t.W + 2 * CUSH) * k, ih = (t.L + 2 * CUSH) * k;
  rr(g, ix, iy, iw, ih, 0.012 * k);
  const fg = g.createRadialGradient(G.cx0, G.cy0, 10, G.cx0, G.cy0, ih * 0.62); fg.addColorStop(0, '#23805f'); fg.addColorStop(0.6, '#17684a'); fg.addColorStop(1, '#0d4531');
  g.fillStyle = fg; g.fill();
  g.save(); g.clip();
  for (let i = 0; i < 2600; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; g.fillRect(ix + R() * iw, iy + R() * ih, 1.2, 1.2); }
  // cushions between the pockets
  const seg = (x0, y0, x1, y1, ox, oy) => { // nose from (x0,y0) to (x1,y1), body extends by (ox,oy) outwards
    const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy), mx = dx / n * CUSH * 0.9, my = dy / n * CUSH * 0.9;
    const pts = [[x0, y0], [x1, y1], [x1 - mx + ox * CUSH, y1 - my + oy * CUSH], [x0 + mx + ox * CUSH, y0 + my + oy * CUSH]];
    g.beginPath(); pts.forEach(([x, y], i) => { const [px, py] = P(x, y); i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.closePath();
    g.fillStyle = '#146545'; g.fill();
    const [na, nb] = [P(x0, y0), P(x1, y1)]; g.strokeStyle = 'rgba(120,230,170,.55)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(na[0], na[1]); g.lineTo(nb[0], nb[1]); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.beginPath(); const e0 = P(x0 + ox * CUSH, y0 + oy * CUSH), e1 = P(x1 + ox * CUSH, y1 + oy * CUSH); g.moveTo(e0[0], e0[1]); g.lineTo(e1[0], e1[1]); g.stroke();
  };
  const cm = t.cornerMouth, sm = t.sideMouth;
  for (const s of [1, -1]) {
    seg(sm, s * hy, hx - cm, s * hy, 0, s); seg(-sm, s * hy, -(hx - cm), s * hy, 0, s);
    seg(s * hx, -(hy - cm), s * hx, hy - cm, s, 0);
  }
  // markings
  g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1; const [h0x, h0y] = P(t.headX, hy), [h1x, h1y] = P(t.headX, -hy); g.beginPath(); g.moveTo(h0x, h0y); g.lineTo(h1x, h1y); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.4)'; for (const x of [t.headX, 0, t.L / 4]) { const [sx, sy] = P(x, 0); g.beginPath(); g.arc(sx, sy, Math.max(1.5, 0.006 * k), 0, 7); g.fill(); }
  g.restore();
  // diamonds on the wood
  g.fillStyle = '#f1e7c9'; g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 0.6;
  const dia = (x, y) => { const [px, py] = P(x, y), s = Math.max(2.2, 0.011 * k); g.beginPath(); g.moveTo(px, py - s); g.lineTo(px + s * 0.7, py); g.lineTo(px, py + s); g.lineTo(px - s * 0.7, py); g.closePath(); g.fill(); g.stroke(); };
  const off = CUSH + (BED_M - CUSH) / 2;
  for (let j = 1; j < 8; j++) if (j !== 4) for (const s of [1, -1]) dia(-hx + j * t.L / 8, s * (hy + off));
  for (let j = 1; j < 4; j++) for (const s of [1, -1]) dia(s * (hx + off), -hy + j * t.W / 4);
  // pockets
  for (const p of t.pockets) {
    const [px, py] = P(p.x, p.y), pr = p.r * k * 1.05;
    const ring = g.createRadialGradient(px, py, pr * 0.3, px, py, pr * 1.25); ring.addColorStop(0, '#000'); ring.addColorStop(0.75, '#050505'); ring.addColorStop(0.82, '#3a2415'); ring.addColorStop(1, '#241409');
    g.fillStyle = ring; g.beginPath(); g.arc(px, py, pr * 1.25, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,220,170,.22)'; g.lineWidth = 1; g.beginPath(); g.arc(px, py, pr * 1.25, 0, 7); g.stroke();
  }
  PLAIN.set('bed', c);
  return c;
}

function shotOver(K, now) { return !K.rp || now >= K.rp.t0 + K.rp.rp.dur * 1000; }

export function render(app, v, ctx) {
  const P = ctx.players, me = ctx.pid, mySide = v.teams.findIndex(t => t.includes(me));
  const g0 = mySide >= 0 ? v.groups?.[mySide] : null;
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Pool'), el('span', { class: 'muted', style: { fontSize: '13px' } }, mySide < 0 ? 'Watching' : groupLabel(g0)));
  const K = keepScreen(app, 'pool', bar, (box) => build(box, ctx));
  K.ctx = ctx;
  ctx.onLive('pool', K.onLive);
  K.update(v);
}

function build(box, ctx0) {
  const me = ctx0.pid;
  const K = { ctx: ctx0, v: null, mine: false, angle: 0, power: 0, sx: 0, sy: 0, hold: 0, rp: null, seenSeq: undefined, wasMine: false, geo: null,
    remote: makeAimSmoother(), remoteAt: 0, remoteBy: null, remoteCue: null, cueLocal: null, cueLocalSeq: -1, mode: null, last: 0, rpTimer: null, busyTimer: null };
  const live = (d) => K.ctx.live?.(d, { echo: true }); // the server shows it on the other phones too
  const send = throttle(() => { if (!K.mine) return; live({ k: 'aim', by: me, a: r4(K.angle), p: Math.round(K.power * 1000) / 1000, sx: Math.round(K.sx * 100) / 100, sy: Math.round(K.sy * 100) / 100 }); }, 33);
  K.send = send;
  K.onLive = (d) => {
    if (!d || d.by === me) return;
    if (d.k === 'aim') { K.remote.push(d); K.remoteAt = performance.now(); K.remoteBy = d.by; }
    else if (d.k === 'cue') { K.remoteCue = { x: d.x, y: d.y, seq: K.v?.seq, by: d.by }; }
  };

  const stEl = el('div', { class: 'plp-st' });
  const asp = (1.12 + 2 * BED_M) / (2.24 + 2 * BED_M), mini = miniCanvas({ aspect: asp, fit: true, draw: (g, w, h, now) => draw(K, g, w, h, now) });
  K.mini = mini;
  const cur = () => K.cueLocal || (K.remoteCue && K.remoteCue.seq === K.v.seq && !K.mine && K.remoteCue.by === K.v.current ? [K.remoteCue.x, K.remoteCue.y] : null) || K.v.balls[0];

  // ---- touch. Aiming is relative, so the finger never has to sit on the line or cover where the ball goes:
  //  - drag anywhere: the aim turns as your finger turns around the cue ball (far away = finer control);
  //  - grab behind the cue ball and you are swinging the cue itself (the finger stays behind the shot);
  //  - very close to the cue ball, sideways drags turn it slowly;
  //  - a quick tap on a ball aims straight at it, a tap on the cloth aims at that spot;
  //  - with ball in hand, drag the cue ball itself to move it.
  const cv = mini.canvas;
  const local = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const around = (px, py) => { const c = cur(); const [cx, cy] = K.geo.P(c[0], c[1]); return { a: angleOf(px - cx, py - cy), d: Math.hypot(px - cx, py - cy) }; };
  const aimTo = (px, py) => {
    const c = cur(); if (!c || !K.geo) return;
    const [cx, cy] = K.geo.P(c[0], c[1]), dx = px - cx, dy = py - cy;
    if (Math.hypot(dx, dy) < 12) return;
    K.angle = angleOf(dx, dy); send();
  };
  const dragAim = (px, py) => {
    const g = K.grabAim; if (!g || !cur()) return;
    if (Math.hypot(px - g.x0, py - g.y0) > 6) g.moved = true;
    if (g.near) K.angle = g.aim0 - (px - g.x0) * 0.006;
    else { const { a } = around(px, py); K.angle = g.aim0 + wrapAngle(a - g.f0); }
    K.finger = [px, py]; send();
  };
  const tapAim = (px, py) => { // aim at the ball under the tap if there is one, else at the spot
    const R = K.v.table.R * K.geo.k * VIS;
    for (let i = 1; i < 16; i++) { const b = K.v.balls[i]; if (!b) continue; const [bx, by] = K.geo.P(b[0], b[1]); if (Math.hypot(px - bx, py - by) < R * 1.6) return aimTo(bx, by); }
    aimTo(px, py);
  };
  const moveCue = (px, py) => {
    const [x, y] = fromScreen(K.geo, px - K.grab[0], py - K.grab[1]);
    const spot = placeSpot(K.v.balls, K.v.table, x, y, K.v.ballInHand === 'kitchen');
    if (!spot) return;
    K.cueLocal = spot; K.cueLocalSeq = K.v.seq;
    live({ k: 'cue', by: me, x: spot[0], y: spot[1] }); send();
  };
  cv.addEventListener('pointerdown', (e) => {
    if (!K.mine || !K.geo) return;
    const [px, py] = local(e), c = cur();
    try { cv.setPointerCapture(e.pointerId); } catch {}
    const [cx, cy] = c ? K.geo.P(c[0], c[1]) : [-99, -99];
    if (K.v.ballInHand && Math.hypot(px - cx, py - cy) < 38) { K.mode = 'place'; K.grab = [px - cx, py - cy]; moveCue(px, py); }
    else if (c) {
      const { a, d } = around(px, py), u = dirOf(K.angle), behind = (px - cx) * u[0] + (py - cy) * u[1] < 0;
      K.mode = 'aim'; K.finger = [px, py];
      K.grabAim = { x0: px, y0: py, t0: performance.now(), f0: a, aim0: K.angle, near: d < 34, moved: false, cue: behind && !(d < 34) };
    }
    e.preventDefault();
  });
  cv.addEventListener('pointermove', (e) => { if (!K.mode) return; const [px, py] = local(e); if (K.mode === 'place') moveCue(px, py); else dragAim(px, py); });
  const up = (e) => {
    if (!K.mode) return;
    const g = K.grabAim;
    if (K.mode === 'aim' && g && !g.moved && performance.now() - g.t0 < 350 && e && e.type === 'pointerup') tapAim(g.x0, g.y0);
    K.grabAim = null; K.finger = null;
    const was = K.mode; K.mode = null; send.flush();
    if (was === 'place' && K.cueLocal) { const [x, y] = K.cueLocal; K.placeP = K.ctx.act({ type: 'place', x, y }).catch(() => { K.cueLocal = null; }); }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  // ---- fine tune, power, spin
  const step = (s, n) => { if (!n) sfx.play('tap'); const deg = Math.abs(s) >= 1 ? 1 : n < 4 ? 0.1 : n < 12 ? 0.3 : 0.8; K.angle += Math.sign(s) * deg * Math.PI / 180; send(); };
  const nudge = nudgeRow([{ label: '◀ 1°', step: 1, aria: 'Aim left one degree' }, { label: '◀ .1°', step: 0.1, aria: 'Aim left a tenth of a degree' },
    { label: '.1° ▶', step: -0.1, aria: 'Aim right a tenth of a degree' }, { label: '1° ▶', step: -1, aria: 'Aim right one degree' }], step);
  const spin = spinPicker({ onChange: (sx, sy) => { K.sx = sx; K.sy = sy; send(); } });
  const power = powerBar({ label: 'Pull', enabled: () => K.mine && !K.hold,
    onChange: (p) => { K.power = p; send(); },
    onShoot: (p) => {
      send.cancel(); K.hold = p; K.power = 0; sfx.play('cue');
      const go = () => K.ctx.act({ type: 'shoot', angle: r4(K.angle), power: Math.round(p * 1000) / 1000, sx: K.sx, sy: K.sy });
      Promise.resolve(K.placeP).catch(() => {}).then(go).catch(() => { K.hold = 0; K.update(K.v); });
      K.sx = K.sy = 0; spin.set(0, 0);
    } });
  const meterFill = el('i'), meter = el('div', { class: 'plp-meter' }, meterFill, el('b', {}, 'POWER'));
  K.meterFill = meterFill; K.power$ = power; K.meter = meter;
  const ctrl = el('div', { class: 'plp-ctrl' }, nudge, el('div', { class: 'plp-spinwrap' }, spin, 'Spin'));
  const score = el('div', { class: 'plp-score' });
  const end = el('div', { class: 'plp-end' });
  const foot = el('div', { class: 'plp-foot' }, ctrl, score);
  box.append(el('div', { class: 'plp' }, stEl, el('div', { class: 'plp-main' }, mini.node, power, meter), foot, end));
  Object.assign(K, { stEl, ctrl, score, end, spin, foot });

  K.update = (v) => update(K, v, me);
  return K;
}

function update(K, v, me) {
  const ctx = K.ctx, P = ctx.players, now = performance.now();
  const prev = K.v; K.v = v;
  // a new shot: unpack its frames and start the replay after the cue stroke
  if (v.shot && v.shot.pk && v.shot.seq !== K.seenSeq) {
    const fresh = K.seenSeq === undefined && ctx.now() >= v.busyUntil;
    K.seenSeq = v.shot.seq;
    if (!fresh) {
      K.rp = { rp: makeReplay(v.shot, v.table), t0: now + HIT_MS, a0: now, p0: K.hold || (K.remote.has && K.remoteBy === v.shot.by ? K.remote.step(0)?.p || 0 : v.shot.power * 0.7), shot: v.shot, ev: 0, mine: v.shot.by === me };
      K.hold = 0; K.cueLocal = null; K.remoteCue = null; K.remote.reset();
      clearTimeout(K.rpTimer); K.rpTimer = setTimeout(() => K.update(K.v), HIT_MS + (v.shot.dur + 0.4) * 1000 + 60);
    }
  }
  if (K.seenSeq === undefined && v.shot) K.seenSeq = v.shot.seq;
  if (K.cueLocal && v.seq > K.cueLocalSeq) K.cueLocal = null;
  const rolling = ctx.now() < v.busyUntil || !shotOver(K, now);
  if (ctx.now() < v.busyUntil) { clearTimeout(K.busyTimer); K.busyTimer = setTimeout(() => K.update(K.v), v.busyUntil - ctx.now() + 80); }
  const mine = !v.finished && v.current === me && !rolling && !K.hold;
  K.mine = mine;
  if (mine && !K.wasMine) { K.angle = v.aim.angle; K.power = 0; K.send(); buzz(30); }
  if (v.current !== prev?.current || v.seq !== prev?.seq) { if (!mine) { K.remote.reset(); } }
  K.wasMine = mine;

  const shooter = P.get(v.current)?.name || '?';
  let line, sub = '', foul = false;
  if (v.finished) { const won = v.teams.findIndex(t => t.includes(me)) === v.winner; line = rolling ? 'Balls rolling…' : won ? 'You won!' : `${teamName(v, P, v.winner)} won`; sub = rolling ? '' : v.last?.text || ''; }
  else if (rolling) line = 'Balls rolling…';
  else if (mine) { line = v.ballInHand === 'kitchen' ? 'Your break · place the cue ball' : v.ballInHand ? 'Ball in hand' : v.isBreak ? 'Your break!' : 'Your shot'; sub = v.ballInHand ? 'Drag the cue ball to move it. Drag elsewhere to aim, then pull POWER.' : v.last?.foul ? v.last.text : 'Drag to aim or tap a ball, then pull POWER down and let go'; foul = !!v.last?.foul && !v.ballInHand; }
  else { line = v.thinking ? `${shooter} is lining up…` : v.ballInHand ? `${shooter} has ball in hand` : `${shooter} to ${v.isBreak ? 'break' : 'shoot'}`; sub = v.last ? shotText(v, P) : ''; foul = !!v.last?.foul; }
  put(K.stEl, el('b', {}, line), sub ? el('span', { class: foul ? 'foul' : '' }, sub) : null);

  K.ctrl.hidden = !mine || v.finished;
  K.score.hidden = !!mine && !v.finished;
  K.foot.hidden = v.finished && !rolling;
  K.power$.hidden = !mine; K.meter.hidden = mine;
  K.power$.setEnabled(mine);
  const ballsRow = (side) => { const g = v.groups?.[side]; const ids = g === 'solids' ? [1, 2, 3, 4, 5, 6, 7] : g === 'stripes' ? [9, 10, 11, 12, 13, 14, 15] : []; return ids.length ? el('div', { class: 'plp-balls' }, ids.map(i => el('i', { class: v.balls[i] ? '' : 'gone', style: { background: isStripe(i) ? `linear-gradient(180deg,#f4f1e6 26%,${ballColor(i)} 26% 74%,#f4f1e6 74%)` : ballColor(i), color: i === 8 || [2, 4, 7].includes(i) ? '#fff' : '#111' } }, String(i)))) : null; };
  put(K.score, [0, 1].map(s => el('div', { class: !v.finished && v.side === s ? 'on' : '' }, el('b', {}, teamName(v, P, s)), el('span', { class: 'muted' }, groupLabel(v.groups?.[s])), ballsRow(s))));
  // game over: host buttons
  K.end.hidden = !v.finished || rolling;
  if (v.finished && !rolling) put(K.end,
    el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'pool', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
    el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
  else if (!v.finished) put(K.end);
  K.mini.kick();
}

// ---- drawing -----------------------------------------------------------------------------------------------
function draw(K, g, w, h, now) {
  const v = K.v; if (!v) return;
  const t = v.table, G = K.geo = geometry(w, h, t), { k, P } = G, R = t.R, d = Math.min(3, window.devicePixelRatio || 1);
  g.drawImage(bed(G, d), 0, 0, w, h);
  const rp = K.rp, el_ = rp ? now - rp.t0 : -1e9, replaying = !!rp && el_ < rp.rp.dur * 1000;
  const sinceArrive = rp ? now - rp.a0 : 1e9;
  // where the balls are
  let balls;
  if (replaying) balls = rp.rp.at(Math.max(0, el_) / 1000);
  else balls = v.balls.map((b) => b && { x: b[0], y: b[1], drop: 0 });
  const strokeOn = !!rp && sinceArrive < HIT_MS + 700;
  const cueOverride = !replaying && K.cueLocal ? K.cueLocal : (!K.mine && K.remoteCue && K.remoteCue.seq === v.seq && K.remoteCue.by === v.current ? [K.remoteCue.x, K.remoteCue.y] : null);
  if (cueOverride && balls[0]) balls = balls.slice(), balls[0] = { x: cueOverride[0], y: cueOverride[1], drop: 0 };
  // aim source: me (local), the live stream from the shooter, or the state (bots)
  let aim = null;
  const active = !v.finished && v.current && !replaying;
  if (active) {
    if (K.hold) aim = { a: K.angle, p: K.hold, sx: 0, sy: 0 };
    else if (K.mine) aim = { a: K.angle, p: K.power || 0, sx: K.sx, sy: K.sy };
    else if (v.thinking) { aim = K.botAim || (K.botAim = { a: v.aim.angle, p: 0, sx: 0, sy: 0 }); const dt = Math.min(0.05, (now - (K.last || now)) / 1000); aim.a += wrapAngle(v.aim.angle - aim.a) * (1 - Math.exp(-dt * 6)); aim.p += ((v.aim.pull ? v.aim.power : 0) - aim.p) * (1 - Math.exp(-dt * 1.6)); }
    else { const dt = Math.min(0.05, (now - (K.last || now)) / 1000), r = K.remote.step(dt); K.botAim = null; aim = r ? { ...r } : { a: v.aim.angle, p: 0, sx: 0, sy: 0 }; }
  }
  K.last = now;
  if (K.mine && now - (K.sentAt || 0) > 1000) { K.sentAt = now; K.send(); } // keep-alive so a TV that just joined sees the aim
  const c = balls[0];
  // aim guide
  const toV = (b) => ({ ...v, balls: balls.map(x => x && [x.x, x.y]) });
  const rBall = R * k * VIS;
  const guide = aim && c && !(K.mode === 'place') ? aimGuide(toV(), aim.a) : null;
  const drawGuide = (gg, s) => {
    if (!guide || !c) return;
    const [cx, cy] = P(c.x, c.y), [ex, ey] = P(guide.x, guide.y), lw = 1 / s;
    gg.lineCap = 'round';
    gg.setLineDash([7 / s, 5 / s]); gg.strokeStyle = 'rgba(255,255,255,.9)'; gg.lineWidth = 1.7 * lw;
    gg.beginPath(); gg.moveTo(cx, cy); gg.lineTo(ex, ey); gg.stroke();
    if (guide.kind === 'ball') {
      const b = balls[guide.id], [bx, by] = P(b.x, b.y);
      gg.setLineDash([]); gg.strokeStyle = 'rgba(255,255,255,.75)'; gg.fillStyle = 'rgba(255,255,255,.14)'; gg.lineWidth = 1.5 * lw;
      gg.beginPath(); gg.arc(ex, ey, R * k, 0, 7); gg.fill(); gg.stroke();
      const [ox, oy] = P(b.x + guide.ox * guide.objLen, b.y + guide.oy * guide.objLen);
      gg.strokeStyle = '#ffd36b'; gg.lineWidth = 2.4 * lw; gg.setLineDash([]);
      gg.beginPath(); gg.moveTo(bx, by); gg.lineTo(ox, oy); gg.stroke();
      if (guide.cueLen > 0.03) { const [tx, ty] = P(guide.x + guide.cueDx * guide.cueLen, guide.y + guide.cueDy * guide.cueLen); gg.strokeStyle = '#8fdcff'; gg.lineWidth = 1.8 * lw; gg.setLineDash([4 / s, 4 / s]); gg.beginPath(); gg.moveTo(ex, ey); gg.lineTo(tx, ty); gg.stroke(); }
    } else {
      const [bx, by] = P(guide.x + guide.bx * guide.bounceLen, guide.y + guide.by * guide.bounceLen);
      gg.setLineDash([3 / s, 6 / s]); gg.strokeStyle = 'rgba(255,255,255,.4)'; gg.lineWidth = 1.4 * lw; gg.beginPath(); gg.moveTo(ex, ey); gg.lineTo(bx, by); gg.stroke();
      gg.setLineDash([]); gg.strokeStyle = 'rgba(255,255,255,.7)'; gg.beginPath(); gg.arc(ex, ey, R * k, 0, 7); gg.stroke();
    }
    gg.setLineDash([]);
  };
  const drawBalls = (gg, s) => {
    balls.forEach((b, i) => {
      if (!b) return;
      const [x, y] = P(b.x, b.y), rr_ = rBall * (1 - b.drop * 0.55), a = 1 - b.drop * 0.9;
      gg.globalAlpha = 0.34 * a; gg.fillStyle = '#000'; gg.beginPath(); gg.arc(x + rr_ * 0.16, y + rr_ * 0.24, rr_ * 1.04, 0, 7); gg.fill();
      gg.globalAlpha = a;
      const spr = ballSprite(i, rr_ * d * s), sz = spr.width / (d * s);
      gg.drawImage(spr, x - sz / 2, y - sz / 2, sz, sz);
      gg.globalAlpha = 1;
      if (i === 0 && v.ballInHand && K.mine && !replaying) { gg.strokeStyle = '#f4b942'; gg.lineWidth = 2 / s; gg.setLineDash([]); gg.beginPath(); gg.arc(x, y, rr_ + 5 / s + Math.sin(now / 260) * 1.5 / s, 0, 7); gg.stroke(); }
    });
  };
  // kitchen shade while placing the break
  if (K.mine && v.ballInHand === 'kitchen') { const [x0, y0] = P(t.headX, t.W / 2), [x1, y1] = P(-t.L / 2, -t.W / 2); g.fillStyle = 'rgba(244,185,66,.08)'; g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); }
  drawGuide(g, 1);
  drawBalls(g, 1);
  // cue stick
  let pose = null;
  if (c && (!v.finished || strokeOn)) {
    if (strokeOn) pose = strokePose(sinceArrive, rp.p0, rp.shot.power);
    else if (aim) pose = { gap: pullGap(aim.p), a: 1 };
    const ang = strokeOn ? rp.shot.angle : aim?.a;
    if (pose && pose.a > 0.01 && ang !== undefined && !(K.mode === 'place')) {
      const [cx, cy] = P(c.x, c.y), u = dirOf(ang), sp = strokeOn ? { sx: rp.shot.sx, sy: rp.shot.sy } : aim;
      const off = [(-u[1]) * (sp.sx || 0) * R * 0.55, u[0] * (sp.sx || 0) * R * 0.55];
      const tipX = cx - u[0] * (R + pose.gap) * k + off[0] * k, tipY = cy - u[1] * (R + pose.gap) * k + off[1] * k;
      g.save(); g.globalAlpha = pose.a; g.translate(tipX, tipY); g.rotate(Math.atan2(-u[1], -u[0]));
      const len = 1.25 * k, w0 = Math.max(2, 0.0125 * k), w1 = Math.max(4.5, 0.026 * k);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.moveTo(2, 3 - w0 / 2); g.lineTo(len, 3 - w1 / 2); g.lineTo(len, 3 + w1 / 2); g.lineTo(2, 3 + w0 / 2); g.closePath(); g.fill();
      const cg = g.createLinearGradient(0, 0, len, 0);
      cg.addColorStop(0, '#3a74b8'); cg.addColorStop(0.012, '#3a74b8'); cg.addColorStop(0.014, '#f6f2e6'); cg.addColorStop(0.04, '#f6f2e6'); cg.addColorStop(0.045, '#e8cf9c'); cg.addColorStop(0.55, '#d9b576'); cg.addColorStop(0.58, '#6a4020'); cg.addColorStop(0.7, '#2c1810'); cg.addColorStop(0.72, '#15151a'); cg.addColorStop(0.9, '#15151a'); cg.addColorStop(1, '#0c0c0e');
      g.fillStyle = cg; g.beginPath(); g.moveTo(0, -w0 / 2); g.lineTo(len, -w1 / 2); g.lineTo(len, w1 / 2); g.lineTo(0, w0 / 2); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(0, -w0 / 2); g.lineTo(len, -w1 / 2); g.lineTo(len, -w1 * 0.15); g.lineTo(0, -w0 * 0.15); g.closePath(); g.fill();
      g.restore();
    }
    // spin dot on the cue ball
    if (aim && (aim.sx || aim.sy) && !replaying) { const [cx, cy] = P(c.x, c.y), u = dirOf(aim.a); g.fillStyle = '#e8402a'; g.beginPath(); g.arc(cx + (-u[1] * aim.sx + u[0] * aim.sy) * rBall * 0.55, cy + (u[0] * aim.sx + u[1] * aim.sy) * rBall * 0.55, Math.max(2, rBall * 0.17), 0, 7); g.fill(); }
  }
  // loupe: the contact point magnified, so fine aim is easy and the thumb never hides it
  if (guide && K.mine && K.mode !== 'place') {
    const lr = Math.min(52, w * 0.17), zoom = 3.4, [fx, fy] = P(guide.x, guide.y);
    // put the magnifier in the corner that hides the fewest balls and is away from the finger and the contact point
    let lx = lr + 8, ly = lr + 8, best = 1e9;
    for (const [qx, qy] of [[lr + 8, lr + 8], [w - lr - 8, lr + 8], [lr + 8, h - lr - 8], [w - lr - 8, h - lr - 8]]) {
      let sc = 0;
      balls.forEach((b) => { if (!b) return; const [bx, by] = P(b.x, b.y); if (Math.hypot(bx - qx, by - qy) < lr + rBall + 4) sc += 10; });
      if (Math.hypot(fx - qx, fy - qy) < lr * 1.6) sc += 30;
      if (K.finger && Math.hypot(K.finger[0] - qx, K.finger[1] - qy) < lr * 2.2) sc += 50;
      const [ccx, ccy] = P(c.x, c.y); if (Math.hypot(ccx - qx, ccy - qy) < lr + rBall + 6) sc += 20;
      if (sc < best) { best = sc; lx = qx; ly = qy; }
    }
    g.save(); g.beginPath(); g.arc(lx, ly, lr, 0, 7); g.clip();
    g.fillStyle = '#0d4531'; g.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
    g.translate(lx, ly); g.scale(zoom, zoom); g.translate(-fx, -fy);
    g.drawImage(bed(G, d), 0, 0, w, h);
    drawGuide(g, zoom); drawBalls(g, zoom);
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2.5; g.beginPath(); g.arc(lx, ly, lr, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1; g.beginPath(); g.arc(lx, ly, lr + 1.5, 0, 7); g.stroke();
  }
  // replay events: a little haptic when the shooter's ball drops
  if (replaying && el_ >= 0 && rp.mine) { const evs = rp.rp.events; while (rp.ev < evs.length && evs[rp.ev].t * 1000 <= el_) { const e = evs[rp.ev++]; if (e.k === 'pot') { buzz(25); sfx.play('pocket'); } else if (e.k === 'hit' && !rp.clacked) { rp.clacked = true; sfx.play('clack', e.v); } } }
  // power meter for watchers
  if (K.meterFill && !K.mine) { const p = aim ? aim.p : pose ? Math.min(1, (pose.gap - 0.012) / 0.26) : 0; K.meterFill.style.height = `${clampN(p, 0, 1) * 100}%`; }
}
