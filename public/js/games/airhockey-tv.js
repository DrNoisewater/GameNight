// Air Hockey: TV. Runs the puck simulation at 60 fps, takes mallet positions from the phones over the live lane
// (ctx.onLive, newest wins), streams puck + mallets back to the phones ~30 times a second, and reports goals to the
// server (which keeps the score). The 3D table is built with the kit: glossy rink, lit rails, glowing puck.
import * as THREE from '../../vendor/three.module.min.js';
import { el, morph } from '../net.js';
import { stage, look, room, director, mat, roundedBox, canvasTex, blob, banner, addCss, move, collide, walls, clampSpeed, clamp, QUALITY } from './arcade3d-common.js';

addCss('ah-tv-css', `
.ah-score { top: 22px; min-width: 290px; display: flex; align-items: center; gap: 16px; font-size: 24px; font-weight: 700; border-top: 5px solid var(--c, #888) !important; }
.ah-score.L { left: 24px; } .ah-score.R { right: 24px; flex-direction: row-reverse; text-align: right; }
.ah-score b { font-family: var(--serif); font-size: 68px; line-height: 1; color: var(--cream); text-shadow: 0 0 22px var(--c, #888); }
.ah-score i { width: 22px; height: 22px; border-radius: 50%; flex-shrink: 0; background: var(--c, #888); box-shadow: 0 0 14px var(--c, #888); }
.ah-score small { display: block; font-size: 15px; color: var(--mint); font-weight: 600; }
[data-game="airhockey"] .a3-hud .a3-pill { background: rgba(6,8,24,.82); border: 2px solid rgba(127,233,255,.55); box-shadow: 0 0 18px rgba(79,216,255,.25), inset 0 0 14px rgba(255,63,208,.12); }
[data-game="airhockey"] .a3-hud .ah-score.L { border-color: var(--c); box-shadow: 0 0 20px var(--c), inset 0 0 14px rgba(255,255,255,.06); }
[data-game="airhockey"] .a3-hud .ah-score.R { border-color: var(--c); box-shadow: 0 0 20px var(--c), inset 0 0 14px rgba(255,255,255,.06); }
[data-game="airhockey"] .a3-banner { text-shadow: 0 0 12px currentColor, 0 0 34px currentColor, 0 6px 30px rgba(0,0,0,.7); letter-spacing: 3px; }
.ah-to { left: 50%; top: 26px; transform: translateX(-50%); font-size: 18px; color: var(--mint); }
.ah-count { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); font-family: var(--serif); font-size: 190px; font-weight: 800; color: var(--cream); text-shadow: 0 8px 40px rgba(0,0,0,.85), 0 0 60px rgba(127,233,255,.45); animation: ahpop .95s ease-out; }
@keyframes ahpop { 0% { transform: translate(-50%, -50%) scale(1.7); opacity: 0; } 22% { opacity: 1; } 100% { transform: translate(-50%, -50%) scale(.85); opacity: .85; } }
.ah-flash { position: absolute; inset: 0; opacity: 0; pointer-events: none; }
.ah-flash.go { animation: ahflash 1s ease-out; }
@keyframes ahflash { 0% { opacity: .55; } 100% { opacity: 0; } }
`);

const HL = 1.0, HW = 0.5, GOAL = 0.16, PR = 0.04, MR = 0.06, MAX_MALLET = 8, MAX_PUCK = 8, SUB = 3;
// Computer levels: top speed (m/s), how often it re-decides (s), aim error (m), how well it reads the puck's path (0..1),
// and the puck speed above which it won't risk an attack.
const LV = {
  easy: { sp: 1.7, think: 0.22, err: 0.11, pred: 0.25, atk: 2.2 },
  normal: { sp: 3.0, think: 0.12, err: 0.05, pred: 0.7, atk: 4.0 },
  hard: { sp: 4.6, think: 0.05, err: 0.015, pred: 1, atk: 6.5 },
};

// Phone rink coords (u across 0..1, w along 0..1 with own goal at w=1) -> rink metres for a side.
function fromUW(side, u, w) {
  return side === 'R' ? [w * 2 * HL - HL, u * 2 * HW - HW] : [HL - w * 2 * HL, HW - u * 2 * HW];
}
const r3 = (n) => Math.round(n * 1000) / 1000;

function glowTex(T) { return canvasTex(T, 64, 64, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }); }

function rinkTex(T, cl, cr) {
  return canvasTex(T, 1024, 512, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0a1230'); bg.addColorStop(0.5, '#142450'); bg.addColorStop(1, '#0a1230');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    for (const [x0, col] of [[0, cl], [w / 2, cr]]) { // faint colour wash on each player's half
      const gr = g.createLinearGradient(x0 === 0 ? 0 : w, 0, w / 2, 0); gr.addColorStop(0, col + '55'); gr.addColorStop(1, col + '00');
      g.fillStyle = gr; g.fillRect(x0, 0, w / 2, h);
    }
    g.strokeStyle = 'rgba(80,200,255,.12)'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= w; x += 64) { g.moveTo(x, 0); g.lineTo(x, h); } for (let y = 0; y <= h; y += 64) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke();
    g.fillStyle = 'rgba(130,220,255,.2)'; // the air holes
    for (let x = 6; x < w; x += 12) for (let y = 6 + ((x / 12) % 2) * 6; y < h; y += 12) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); }
    g.shadowBlur = 14; g.shadowColor = '#ff3fd0'; g.strokeStyle = '#ff5fd8'; g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
    g.shadowColor = '#7fe9ff'; g.strokeStyle = '#7fe9ff'; g.beginPath(); g.arc(w / 2, h / 2, 70, 0, 7); g.stroke();
    g.fillStyle = '#ff5fd8'; g.beginPath(); g.arc(w / 2, h / 2, 9, 0, 7); g.fill();
    g.lineWidth = 5;
    for (const [x, col, a0, a1] of [[0, cl, -Math.PI / 2, Math.PI / 2], [w, cr, Math.PI / 2, Math.PI * 1.5]]) { g.shadowColor = col; g.shadowBlur = 14; g.strokeStyle = col; g.beginPath(); g.arc(x, h / 2, 150, a0, a1); g.stroke(); }
  });
}

function build(S, v, ctx) {
  const T = THREE, sc = S.scene, hi = QUALITY.high, P = ctx.players;
  const col = (side) => new T.Color(P.get(v.sides[side])?.color || (side === 'L' ? '#3b7dd9' : '#e6b85c'));
  const cols = { L: col('L'), R: col('R') };
  look(S, { bg: 0x060616, fog: [4, 13], exposure: 1.12, key: { from: [0.8, 3, 1.5], size: 3.2 }, rim: 0.9, fill: 0.9 });
  room(S, { floorY: -0.75, size: 14, floor: 'wood', wall: 0x0e131b, lamp: hi ? { at: [0, 1.95, 0], width: 1.5, power: 10, color: 0x18222f } : null });
  director(S, { pos: [0, 1.7, 1.7], look: [0, -0.04, 0.08], drift: 0.008 });

  // neon grid floor laid just over the room floor, plus glowing strips round the cabinet
  const gridTex = canvasTex(T, 512, 512, (g, w, h) => {
    g.fillStyle = '#080a1e'; g.fillRect(0, 0, w, h);
    g.lineWidth = 3; g.shadowBlur = 8;
    for (let i = 0; i <= 8; i++) { const p = i * w / 8; g.strokeStyle = i % 2 ? '#2fb8e8' : '#e03cc4'; g.shadowColor = g.strokeStyle; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.moveTo(0, p); g.lineTo(w, p); g.stroke(); }
  });
  gridTex.wrapS = gridTex.wrapT = T.RepeatWrapping; gridTex.repeat.set(5, 5);
  const grid = new T.Mesh(new T.PlaneGeometry(14, 14), new T.MeshBasicMaterial({ map: gridTex, fog: true, color: 0x70707e }));
  grid.rotation.x = -Math.PI / 2; grid.position.y = -0.749; sc.add(grid);
  const strip = (w, d, x, z, c) => { const m = new T.Mesh(new T.BoxGeometry(w, 0.014, d), new T.MeshBasicMaterial({ color: c })); m.position.set(x, -0.1, z); sc.add(m); };
  for (const z of [-1, 1]) { strip(HL + 0.17, 0.016, -(HL + 0.17) / 2, z * (HW + 0.175), 0x35e6ff); strip(HL + 0.17, 0.016, (HL + 0.17) / 2, z * (HW + 0.175), 0xff3fd0); }
  strip(0.016, 2 * HW + 0.35, -(HL + 0.175), 0, 0x35e6ff); strip(0.016, 2 * HW + 0.35, HL + 0.175, 0, 0xff3fd0);

  // glow pools on the floor
  const gt = glowTex(T);
  for (const s of ['L', 'R']) {
    const m = new T.Mesh(new T.PlaneGeometry(2.8, 2.4), new T.MeshBasicMaterial({ map: gt, color: cols[s], transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2; m.position.set(s === 'L' ? -0.75 : 0.75, -0.745, 0); sc.add(m);
  }
  // table body, legs, surface
  const body = new T.Mesh(roundedBox(T, 2 * HL + 0.34, 0.3, 2 * HW + 0.34, 0.04), mat(T, 'plastic', 0x131923)); body.position.y = -0.155; body.receiveShadow = true; sc.add(body);
  const legM = mat(T, 'metal', 0x9aa5b1);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const l = new T.Mesh(new T.CylinderGeometry(0.035, 0.045, 0.6, 14), legM); l.position.set(x * 1.0, -0.45, z * 0.5); sc.add(l); }
  const top = new T.Mesh(new T.PlaneGeometry(2 * HL, 2 * HW), mat(T, 'gloss', 0xffffff, { map: rinkTex(T, '#' + cols.L.getHexString(), '#' + cols.R.getHexString()) }));
  top.rotation.x = -Math.PI / 2; top.position.y = 0.0005; top.receiveShadow = true; sc.add(top);
  // rails (each half lit in its player's colour), goal slots and posts
  const rail = (c) => mat(T, 'plastic', c, { emissive: c, emissiveIntensity: 0.55 });
  for (const s of [1, -1]) for (const e of ['L', 'R']) {
    const len = HL + 0.06, m = new T.Mesh(roundedBox(T, len, 0.07, 0.065, 0.02), rail(cols[e]));
    m.position.set((e === "L" ? -1 : 1) * (len / 2), 0.032, s * (HW + 0.0325)); m.castShadow = m.receiveShadow = true; sc.add(m);
  }
  for (const e of ['L', 'R']) for (const t of [1, -1]) {
    const len = HW - GOAL + 0.065, m = new T.Mesh(roundedBox(T, 0.065, 0.07, len, 0.02), rail(cols[e]));
    m.position.set((e === 'L' ? -1 : 1) * (HL + 0.0325), 0.032, t * (GOAL + len / 2)); m.castShadow = m.receiveShadow = true; sc.add(m);
  }
  
  for (const e of ['L', 'R']) {
    const x = (e === 'L' ? -1 : 1) * (HL + 0.06);
    const pit = new T.Mesh(new T.BoxGeometry(0.12, 0.07, 2 * GOAL), new T.MeshBasicMaterial({ color: 0x020305 })); pit.position.set(x, 0.0, 0); sc.add(pit);
    const glow = new T.Mesh(new T.PlaneGeometry(2 * GOAL, 0.05), new T.MeshBasicMaterial({ color: cols[e], transparent: true, opacity: 0.5 }));
    glow.rotation.y = e === 'L' ? Math.PI / 2 : -Math.PI / 2; glow.position.set(x + (e === 'L' ? 0.062 : -0.062), 0.02, 0); sc.add(glow);
    for (const t of [1, -1]) { const p = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.075, 14), mat(T, 'metal', 0xdfe5ec)); p.position.set((e === 'L' ? -1 : 1) * HL, 0.035, t * GOAL); p.castShadow = true; sc.add(p); }
  }
  // puck: dark body, glowing cyan ring, soft halo, short motion trail
  const puck = new T.Group();
  const pb = new T.Mesh(new T.CylinderGeometry(PR, PR * 1.02, 0.016, 32), mat(T, 'plastic', 0x161a22)); pb.position.y = 0.008; pb.castShadow = true; puck.add(pb);
  const ring = new T.Mesh(new T.RingGeometry(PR * 0.55, PR * 0.78, 32), new T.MeshBasicMaterial({ color: 0x7fe9ff })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.0168; puck.add(ring);
  const halo = new T.Mesh(new T.PlaneGeometry(PR * 6, PR * 6), new T.MeshBasicMaterial({ map: gt, color: 0x4fd8ff, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = 0.004; puck.add(halo);
  if (hi) { const pl = new T.PointLight(0x7fe9ff, 0.7, 0.7, 2); pl.position.y = 0.07; puck.add(pl); }
  sc.add(puck);
  const NT = hi ? 12 : 7, trail = [];
  for (let i = 0; i < NT; i++) {
    const t = new T.Mesh(new T.CircleGeometry(PR * 0.9, 18), new T.MeshBasicMaterial({ color: 0x66e0ff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    t.rotation.x = -Math.PI / 2; t.position.y = 0.003; t.renderOrder = 2; sc.add(t); trail.push(t);
  }
  const pshadow = blob(T, PR * 1.8, 0.35); pshadow.position.y = 0.002; sc.add(pshadow);
  // mallets: coloured plastic base, chrome ring, raised centre, chrome handle and a glossy knob
  const mallet = (side) => {
    const c = cols[side], g = new T.Group();
    const base = new T.Mesh(new T.CylinderGeometry(MR, MR * 1.04, 0.03, 40), mat(T, 'plastic', c)); base.position.y = 0.015;
    const rim = new T.Mesh(new T.TorusGeometry(MR * 0.8, 0.007, 10, 40), mat(T, 'metal', 0xe6ebf2)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.031;
    const mid = new T.Mesh(new T.CylinderGeometry(MR * 0.6, MR * 0.7, 0.014, 32), mat(T, 'plastic', c.clone().multiplyScalar(0.75))); mid.position.y = 0.037;
    const neck = new T.Mesh(new T.CylinderGeometry(0.013, 0.019, 0.05, 16), mat(T, 'metal', 0xdfe5ec)); neck.position.y = 0.067;
    const knob = new T.Mesh(new T.SphereGeometry(0.034, 24, 16), mat(T, 'gloss', c)); knob.scale.y = 0.85; knob.position.y = 0.1;
    const aura = new T.Mesh(new T.PlaneGeometry(MR * 4.2, MR * 4.2), new T.MeshBasicMaterial({ map: gt, color: c, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending })); aura.rotation.x = -Math.PI / 2; aura.position.y = 0.004;
    g.add(aura, base, rim, mid, neck, knob); g.traverse(o => { o.castShadow = true; }); sc.add(g); return g;
  };
  const D = S.data;
  D.meshes = { puck, pshadow, trail, L: mallet('L'), R: mallet('R') };
  D.hist = [];
  D.puck = { x: 0, y: 0, vx: 0, vy: 0, r: PR, m: 1 };
  D.m = { L: { x: -0.8, y: 0, vx: 0, vy: 0, r: MR, m: Infinity }, R: { x: 0.8, y: 0, vx: 0, vy: 0, r: MR, m: Infinity } };
  D.posts = [-1, 1].flatMap(e => [-1, 1].map(t => ({ x: e * HL, y: t * GOAL, vx: 0, vy: 0, r: 0.018, m: Infinity })));
  D.tgt = { L: null, R: null };
  D.ai = { t: 0, tx: HL - 0.2, ty: 0 };
  D.point = -1; D.live = false; D.sid = Math.random().toString(36).slice(2, 8); D.n = 0; D.sendT = 0; D.camX = 0;
  D.say = banner(S); D.sayEl = S.hud.lastElementChild;
  const card = (side) => el('div', { class: `a3-pill ah-score ${side}` });
  D.hud = { L: card('L'), R: card('R'), to: el('div', { class: 'a3-pill ah-to' }), count: el('div', { class: 'ah-count' }), flash: el('div', { class: 'ah-flash' }) };
  S.hud.append(D.hud.flash, D.hud.L, D.hud.R, D.hud.to, D.hud.count);
  D.cols = { L: '#' + cols.L.getHexString(), R: '#' + cols.R.getHexString() };
}

function serve(D, v) {
  D.puck.x = v.serve === 'L' ? -0.35 : 0.35; D.puck.y = 0; D.puck.vx = D.puck.vy = 0; D.hist.length = 0;
}

// Computer opponent (right side). It re-decides every `think` seconds, aims with some error, only attacks a puck it can
// handle, and reads the puck's bounce path to defend. Easy is slow and sloppy; hard is quick and accurate but beatable.
function ai(D, v, dt) {
  const L = LV[v.level] || LV.normal, a = D.ai, m = D.m.R, p = D.puck;
  a.t -= dt;
  if (a.t <= 0) {
    a.t = L.think * (0.8 + Math.random() * 0.4);
    const err = (Math.random() - 0.5) * 2 * L.err, speed = Math.hypot(p.vx, p.vy);
    let tx, ty;
    if (!D.live) { tx = HL - 0.2; ty = 0; }
    else if (p.x > 0.05 && (p.vx > -0.4 || p.x > 0.45) && speed < L.atk) { // attack: get behind the puck and push it toward the left goal
      const aimY = (Math.random() - 0.5) * GOAL * 1.2, dx = -HL - p.x, dy = aimY - p.y, n = Math.hypot(dx, dy) || 1;
      tx = p.x - dx / n * (PR + MR) * 0.6; ty = p.y - dy / n * (PR + MR) * 0.6 + err;
      if (m.x < p.x - 0.02) { tx = p.x + PR + MR + 0.02; ty = p.y + (p.y > m.y ? -0.12 : 0.12); } // got caught in front: go round
    } else { // defend: stand on the goal line where the puck is heading
      const xd = HL - 0.2; let py = p.y;
      if (p.vx > 0.3 && p.x < xd) {
        py = p.y + p.vy * ((xd - p.x) / p.vx); const span = HW - PR, f = (((py + span) % (4 * span)) + 4 * span) % (4 * span); py = f < 2 * span ? f - span : 3 * span - f; // fold off the side walls
        py = py * L.pred + p.y * (1 - L.pred);
      } else py = p.y * 0.5;
      tx = xd; ty = clamp(py + err, -GOAL * 1.5, GOAL * 1.5);
    }
    a.tx = clamp(tx, MR + 0.02, HL - MR); a.ty = clamp(ty, -HW + MR, HW - MR);
  }
  return [a.tx, a.ty, L.sp];
}

function step(S, dt) {
  const D = S.data, v = D.v, ctx = D.ctx, p = D.puck;
  const bot = (side) => (v.bots || []).some(b => b.id === v.sides[side]);
  for (const side of ['L', 'R']) {
    const m = D.m[side];
    let tx = m.x, ty = m.y, sp = MAX_MALLET, k = 1;
    if (bot(side)) [tx, ty, sp] = ai(D, v, dt);
    else if (D.tgt[side]) { [tx, ty] = D.tgt[side]; k = 1 - Math.exp(-dt * 40); } // phones draw their own mallet at once; the TV one catches up in a frame or two
    let dx = (tx - m.x) * k, dy = (ty - m.y) * k; const d = Math.hypot(dx, dy), max = sp * dt;
    if (d > max) { dx *= max / d; dy *= max / d; }
    m.vx = dx / dt; m.vy = dy / dt; m.x += dx; m.y += dy;
    m.x = side === 'L' ? clamp(m.x, -HL + MR, -MR) : clamp(m.x, MR, HL - MR); m.y = clamp(m.y, -HW + MR, HW - MR); // own half only
  }
  if (!D.live) return;
  move(p, dt, 0.12);
  let hit = 0;
  for (const side of ['L', 'R']) hit = Math.max(hit, collide(D.m[side], p, 0.92));
  for (const q of D.posts) hit = Math.max(hit, collide(q, p, 0.8));
  clampSpeed(p, MAX_PUCK);
  const wall = walls(p, -HL, HL, -HW, HW, 0.88, 0.97, (b) => Math.abs(b.y) < GOAL - PR * 0.3);
  if (hit > 0.3) { D.hitAt = performance.now(); if (hit > 0.8 && performance.now() - (D.sndAt || 0) > 70) { D.sndAt = performance.now(); ctx.sfx.tick(); } }
  else if (wall > 0.5 && performance.now() - (D.sndAt || 0) > 70) { D.sndAt = performance.now(); ctx.sfx.flip(); }
  if (Math.abs(p.x) > HL + PR) { // goal
    const scorer = p.x > 0 ? 'L' : 'R';
    D.live = false; p.vx = p.vy = 0;
    D.goal = { scorer, point: v.point, at: 0 };
    ctx.sfx.boom(); goalFx(D, v, ctx, scorer);
  }
}

function goalFx(D, v, ctx, scorer) {
  const name = ctx.players.get(v.sides[scorer])?.name || '';
  D.sayEl.style.color = D.cols[scorer]; D.say(`GOAL! ${name}`, 1700);
  D.hud.flash.style.background = `radial-gradient(circle, ${D.cols[scorer]}aa, ${D.cols[scorer]}00 70%)`;
  D.hud.flash.classList.remove('go'); void D.hud.flash.offsetWidth; D.hud.flash.classList.add('go');
  D.S.cam.shake(0.06, 320);
}

function hud(S, v, ctx) {
  const D = S.data, P = ctx.players;
  for (const side of ['L', 'R']) {
    const id = v.sides[side], p = P.get(id);
    D.hud[side].style.setProperty('--c', p?.color || '#888');
    morph(D.hud[side], el('i'), el('div', {}, p?.name || '?', el('small', {}, side === 'L' ? 'Left goal' : 'Right goal')), el('b', {}, String(v.score[side])));
  }
  morph(D.hud.to, v.finished ? 'Final score' : `First to ${v.to}`);
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'airhockey', (S) => { S.data.S = S; build(S, v, ctx); });
  if (!S) return;
  const D = S.data;
  D.v = v; D.ctx = ctx;
  ctx.onLive('ah', (d, msg) => { // a phone's mallet: newest wins; the TV clamps it to that player's half
    if (!d || d.k !== 'm' || msg.tv) return;
    const side = ['L', 'R'].find(s => D.v.sides[s] === msg.from); if (!side) return;
    const u = Number(d.u), w = Number(d.w); if (!Number.isFinite(u) || !Number.isFinite(w)) return;
    D.tgt[side] = fromUW(side, clamp(u, 0, 1), clamp(w, 0.5, 1));
  });
  if (D.score !== `${v.score.L}-${v.score.R}-${v.finished}`) { D.score = `${v.score.L}-${v.score.R}-${v.finished}`; hud(S, v, ctx); }
  if (v.point !== D.point) { D.point = v.point; D.live = false; D.goal = null; serve(D, v); if (v.finished) { ctx.sfx.chime(); } }
  S.smooth = true;
  S.frame = (dt) => {
    const vv = D.v, left = vv.resumeAt - D.ctx.now();
    if (!D.live && !vv.finished && D.point === vv.point && left <= 0 && Math.abs(D.puck.x) <= HL) D.live = true;
    const txt = !vv.finished && !D.live && left > 0 && left < 3000 ? String(Math.ceil(left / 1000)) : '';
    if (D.hud.count.textContent !== txt) {
      D.hud.count.textContent = txt; D.hud.count.style.display = txt ? '' : 'none';
      D.hud.count.style.animation = 'none'; void D.hud.count.offsetWidth; D.hud.count.style.animation = '';
    }
    for (let i = 0; i < SUB; i++) step(S, dt / SUB);
    const g = D.goal; // report the goal (and again every 3 s until the server has counted it)
    if (g && g.point === vv.point && !vv.finished && performance.now() - g.at > 3000) {
      g.at = performance.now();
      const human = vv.order.find(id => !(vv.bots || []).some(b => b.id === id));
      D.ctx.actAs(human, { type: 'goal', key: vv.simKey, point: g.point, scorer: g.scorer }).catch(() => {});
    }
    // stream the puck and both mallets to the phones (~30/s, or ~10/s while nothing moves)
    D.sendT += dt;
    const p = D.puck, moving = Math.abs(p.vx) + Math.abs(p.vy) > 0.02;
    if (D.sendT >= (moving ? 1 / 30 : 0.1)) {
      D.sendT = 0;
      D.ctx.live({ k: 's', sid: D.sid, n: ++D.n, p: [r3(p.x), r3(p.y), r3(p.vx), r3(p.vy)], L: [r3(D.m.L.x), r3(D.m.L.y)], R: [r3(D.m.R.x), r3(D.m.R.y)] });
    }
    // draw
    const M = D.meshes, gone = Math.abs(p.x) > HL + PR * 0.9;
    M.puck.visible = M.pshadow.visible = !gone;
    M.puck.position.x = p.x; M.puck.position.z = -p.y; M.pshadow.position.x = p.x; M.pshadow.position.z = -p.y;
    for (const s of ['L', 'R']) { M[s].position.x = D.m[s].x; M[s].position.z = -D.m[s].y; }
    D.hist.unshift([p.x, -p.y]); if (D.hist.length > M.trail.length * 2 + 2) D.hist.pop();
    const sp = Math.hypot(p.vx, p.vy), n = M.trail.length;
    M.trail.forEach((t, i) => {
      const h = D.hist[(i + 1) * 2];
      t.visible = !!h && !gone;
      if (h) { t.position.x = h[0]; t.position.z = h[1]; t.scale.setScalar(1 - (i / n) * 0.55); t.material.opacity = (1 - i / n) * 0.4 * Math.min(1, sp / 2.5); }
    });
    // camera leans gently toward the puck so it always reads as 3D
    D.camX += (p.x * 0.14 - D.camX) * Math.min(1, dt * 3);
    S.cam.pos.x = D.camX; S.cam.look.x = D.camX * 0.8;
  };
}
export const resultsBehind = true;
