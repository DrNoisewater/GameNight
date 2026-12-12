// Marble Munchers: TV. Runs the marble physics at 60 fps in a round dish with four creatures on stretchy necks. Phone
// chomps arrive through the server (view.chomps); computer creatures chomp on the TV. Every eaten marble is reported
// to the server (with the TV's key), which does the counting.
import * as THREE from '../../vendor/three.module.min.js';
import { el, put } from '../net.js';
import { stage, lights, canvasTex, lambert, phong, banner, addCss, lerp, clamp, move, collide, clampSpeed } from './arcade3d-common.js';
import { colOf } from './hippos-common.js';

addCss('hp-tv-css', `
.hp-card { width: 300px; display: flex; align-items: center; gap: 14px; padding: 10px 18px; }
.hp-card i { width: 22px; height: 22px; border-radius: 50%; flex-shrink: 0; }
.hp-card .nm { flex: 1; font-size: 22px; font-weight: 800; line-height: 1.1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hp-card .nm small { display: block; font-size: 15px; font-weight: 600; color: var(--mint); }
.hp-card b { font-family: var(--serif); font-size: 62px; line-height: 1; color: var(--gold); }
.hp-c0 { left: 24px; bottom: 24px; } .hp-c1 { right: 24px; bottom: 24px; flex-direction: row-reverse; text-align: right; } .hp-c2 { right: 24px; top: 24px; flex-direction: row-reverse; text-align: right; } .hp-c3 { left: 24px; top: 24px; }
.hp-mid { left: 50%; top: 22px; transform: translateX(-50%); text-align: center; font-size: 22px; font-weight: 700; min-width: 300px; }
.hp-mid b { font-family: var(--serif); font-size: 40px; color: var(--gold); display: block; }
.hp-count { position: absolute; left: 50%; top: 46%; transform: translate(-50%, -50%); font-family: var(--serif); font-size: 160px; font-weight: 800; color: var(--cream); text-shadow: 0 8px 40px rgba(0,0,0,.8); }
`);

const R = 1.0, MR = 0.062, HEAD_R = 0.15, N_DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const CHOMP = { out: 0.12, hold: 0.07, back: 0.2 };       // seconds
const BOT_RATE = { easy: 0.35, normal: 0.6, hard: 0.9 };    // chance a ready bot bites when a marble is in reach (per check)

function plate(text) {
  const t = canvasTex(THREE, 256, 64, (g, w, h) => {
    g.fillStyle = 'rgba(6,17,13,.78)'; g.beginPath(); g.roundRect ? g.roundRect(4, 6, w - 8, h - 12, 20) : g.rect(4, 6, w - 8, h - 12); g.fill();
    g.fillStyle = '#f1efe8'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text.slice(0, 12), w / 2, h / 2 + 2);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
  s.scale.set(0.7, 0.175, 1); s.renderOrder = 5;
  return s;
}

function makeCreature(i, color, name) {
  const c = new THREE.Color(color), g = new THREE.Group(), dir = N_DIR[i];
  const skin = phong(THREE, c, { shininess: 50 }), dark = lambert(THREE, c.clone().multiplyScalar(0.55));
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 14), skin); body.scale.set(1, 0.85, 1); body.position.y = 0.2; body.castShadow = true;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 1, 12), skin); neck.castShadow = true;
  const head = new THREE.Group();
  const upper = new THREE.Mesh(new THREE.SphereGeometry(HEAD_R, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), skin);
  const jaw = new THREE.Group(), lower = new THREE.Mesh(new THREE.SphereGeometry(HEAD_R, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), dark);
  jaw.add(lower);
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(HEAD_R * 0.95, 18), new THREE.MeshBasicMaterial({ color: 0x2a0d12 })); mouth.rotation.x = Math.PI / 2; mouth.position.y = 0.002;
  head.add(upper, jaw, mouth);
  for (const sx of [-1, 1]) { // eyes on top, looking toward the dish
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), lambert(THREE, 0xffffff)), pu = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), lambert(THREE, 0x111111));
    eye.position.set(sx * 0.07, 0.12, -0.03); pu.position.set(0, 0, -0.03); eye.add(pu); head.add(eye);
  }
  const extra = new THREE.Group();
  if (i === 0) for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), skin); e.position.set(sx * 0.2, 0.42, 0); extra.add(e); }
  if (i === 1) for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 8), skin); e.position.set(sx * 0.18, 0.5, 0); e.rotation.z = -sx * 0.3; extra.add(e); }
  if (i === 2) for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 8), lambert(THREE, 0xf1efe8)); e.position.set(sx * 0.2, 0.5, 0); e.rotation.z = -sx * 0.5; extra.add(e); }
  if (i === 3) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), lambert(THREE, 0x444444)), bl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), lambert(THREE, 0xffd24a)); st.position.y = 0.55; bl.position.y = 0.72; extra.add(st, bl); }
  g.add(body, neck, head, extra);
  const sp = plate(name); g.add(sp);
  const a = Math.atan2(dir[0], dir[1]); // faces the centre
  return { g, body, neck, head, jaw, extra, plate: sp, dir, a, e: 0, t: -1, last: 0 };
}

function build(S, v, ctx) {
  const T = THREE, sc = S.scene;
  S.camera.fov = 42; S.camera.updateProjectionMatrix();
  S.camera.position.set(0, 4.3, 2.2); S.camera.lookAt(0, 0, 0.3);
  lights(S, { size: 4.2, from: [0.5, 4, 1.5], key: 2.0, fill: 1.8 });
  const floorTex = canvasTex(T, 512, 512, (g, w, h) => {
    g.fillStyle = '#e8d9a8'; g.fillRect(0, 0, w, h);
    const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(120,80,30,.25)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120,80,30,.35)'; g.lineWidth = 6; for (const r of [60, 120, 190]) { g.beginPath(); g.arc(w / 2, h / 2, r, 0, 7); g.stroke(); }
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 190, h / 2 + Math.sin(a) * 190); g.lineTo(w / 2 + Math.cos(a) * 250, h / 2 + Math.sin(a) * 250); g.stroke(); }
  });
  const dish = new T.Mesh(new T.CylinderGeometry(R, R, 0.06, 56), lambert(THREE, 0xffffff, { map: floorTex })); dish.position.y = -0.03; dish.receiveShadow = true; sc.add(dish);
  const wall = new T.Mesh(new T.TorusGeometry(R + 0.03, 0.05, 10, 64), phong(THREE, 0x4a6d8c, { shininess: 70 })); wall.rotation.x = Math.PI / 2; wall.position.y = 0.04; sc.add(wall);
  const base = new T.Mesh(new T.CylinderGeometry(R + 0.55, R + 0.7, 0.25, 56), lambert(THREE, 0x203b30)); base.position.y = -0.2; base.receiveShadow = true; sc.add(base);
  const floor = new T.Mesh(new T.PlaneGeometry(20, 20), lambert(THREE, 0x0d1713)); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.33; sc.add(floor);
  const D = S.data;
  D.cr = v.order.map((id, i) => { const c = makeCreature(i, colOf(ctx, id, i), (ctx.players.get(id)?.name || CREATURE_NAME(v, i))); sc.add(c.g); return c; });
  D.marbles = []; D.byId = new Map(); D.pend = []; D.say = banner(S); D.released = 0; D.chomps = v.chomps.slice(); D.t = 0; D.spawn = []; D.reports = new Set();
  D.cards = v.order.map((_, i) => { const c = el('div', { class: `a3-pill hp-card hp-c${i}` }); S.hud.append(c); return c; });
  D.mid = el('div', { class: 'a3-pill hp-mid' }); D.count = el('div', { class: 'hp-count' }); S.hud.append(D.mid, D.count);
  D.sig = ''; D.waveSeen = -1;
}
const CREATURE_NAME = (v, i) => v.names[i] || 'Muncher';

const MARBLE_COLORS = [0xe0664a, 0x5aa9e6, 0xf4b942, 0x6fbf73, 0xc78ad9, 0xf1efe8];
const marbleGeo = () => marbleGeo.g || (marbleGeo.g = new THREE.SphereGeometry(MR, 12, 9));

function spawnMarble(S, id) {
  const D = S.data, a = Math.random() * 6.283, sp = 0.9 + Math.random() * 0.9;
  const m = { id, x: Math.cos(a) * 0.08, y: Math.sin(a) * 0.08, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: MR, m: 1, obj: new THREE.Mesh(marbleGeo(), phong(THREE, MARBLE_COLORS[id % MARBLE_COLORS.length], { shininess: 120 })), eaten: false, still: 0 };
  m.obj.castShadow = true; m.obj.position.set(m.x, MR, m.y); S.scene.add(m.obj);
  D.marbles.push(m); D.byId.set(id, m);
}

function chomp(S, i, ctx) {
  const c = S.data.cr[i], now = S.data.t;
  if (c.t >= 0 && now - c.t < CHOMP.out + CHOMP.hold + CHOMP.back) return;
  c.t = now; ctx.sfx.flip();
}
const extOf = (c, now) => {
  if (c.t < 0) return 0;
  const k = now - c.t;
  if (k < CHOMP.out) return k / CHOMP.out;
  if (k < CHOMP.out + CHOMP.hold) return 1;
  if (k < CHOMP.out + CHOMP.hold + CHOMP.back) return 1 - (k - CHOMP.out - CHOMP.hold) / CHOMP.back;
  c.t = -1; return 0;
};

function report(S, id, idx) {
  const D = S.data;
  if (D.reports.has(id)) return; D.reports.add(id);
  let tries = 0;
  const send = () => {
    const v = D.v; if (!v || v.finished || !S.wrap.isConnected) return;
    const human = v.order.find(p => !(v.bots || []).some(b => b.id === p));
    D.ctx.actAs(human, { type: 'eat', key: v.simKey, marble: id, creature: idx }).catch(() => { if (++tries < 4) setTimeout(send, 600); });
  };
  send();
}

function step(S, dt) {
  const D = S.data, v = D.v, ctx = D.ctx, t = D.t;
  const play = v.phase === 'play';
  // gentle swirl of the dish so nothing sits still for ever
  const sx = Math.cos(t * 0.7) * 0.22, sy = Math.sin(t * 0.7) * 0.22;
  for (const m of D.marbles) {
    if (m.eaten) continue;
    m.vx += sx * dt; m.vy += sy * dt;
    move(m, dt, 0.35); clampSpeed(m, 2.6);
    const d = Math.hypot(m.x, m.y);
    if (d + m.r > R) { const nx = m.x / d, ny = m.y / d; m.x = nx * (R - m.r); m.y = ny * (R - m.r); const vn = m.vx * nx + m.vy * ny; if (vn > 0) { m.vx -= 1.6 * vn * nx; m.vy -= 1.6 * vn * ny; } }
    const sp = Math.hypot(m.vx, m.vy);
    m.still = sp < 0.05 ? m.still + dt : 0;
    if (m.still > 1.2) { const a = Math.random() * 6.283; m.vx = Math.cos(a) * 0.5; m.vy = Math.sin(a) * 0.5; m.still = 0; }
  }
  const live = D.marbles.filter(m => !m.eaten);
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const hit = collide(live[i], live[j], 0.9); if (hit > 0.5 && Math.random() < 0.15) ctx.sfx.tick(); }
  // creatures: heads push marbles and, with the mouth open, eat them
  D.cr.forEach((c, i) => {
    const e = extOf(c, t); c.e = e;
    const rh = 1.1 - 0.62 * e, hx = c.dir[0] * rh, hy = c.dir[1] * rh;
    const head = { x: hx, y: hy, vx: 0, vy: 0, r: HEAD_R * 0.9, m: Infinity };
    for (const m of live) {
      if (m.eaten) continue;
      const open = e > 0.55 && play;
      const mx = hx - c.dir[0] * 0.07, my = hy - c.dir[1] * 0.07;
      if (open && Math.hypot(m.x - mx, m.y - my) < HEAD_R * 0.95) { m.eaten = true; m.eatT = t; m.by = i; m.fromX = m.x; m.fromY = m.y; report(S, m.id, i); ctx.sfx.tick(); continue; }
      collide(head, m, 0.6);
    }
  });
  // computer creatures
  if (play) v.order.forEach((id, i) => {
    if (!(v.bots || []).some(b => b.id === id)) return;
    const c = D.cr[i]; c.next = c.next || t + 1;
    if (t < c.next) return;
    const lvl = BOT_RATE[v.level] || BOT_RATE.normal, tx = c.dir[0] * 0.5, ty = c.dir[1] * 0.5;
    const near = live.some(m => !m.eaten && Math.hypot(m.x - tx, m.y - ty) < 0.3);
    if ((near && Math.random() < lvl) || Math.random() < 0.05) chomp(S, i, ctx);
    c.next = t + 0.38 + 0.12 + Math.random() * 0.25;
  });
  for (const m of D.marbles) if (m.eaten && t - m.eatT > 0.3 && m.obj.parent) S.scene.remove(m.obj);
  D.marbles = D.marbles.filter(m => !m.eaten || t - m.eatT <= 0.3);
}

function hud(S, v, ctx) {
  const D = S.data, P = ctx.players;
  v.order.forEach((id, i) => put(D.cards[i], el('i', { style: { background: colOf(ctx, id, i) } }), el('div', { class: 'nm' }, P.get(id)?.name || '?', el('small', {}, v.names[i])), el('b', {}, String(v.eaten[id]))));
  const left = v.total - v.eatenCount;
  put(D.mid, v.finished ? el('b', {}, 'All gobbled up!') : v.phase === 'ready' ? el('b', {}, 'Get ready to chomp!') : el('b', {}, `Wave ${Math.max(1, v.wave + 1)} of ${v.waves}`), el('div', {}, v.finished ? `${v.eatenCount} marbles eaten` : `${left} marbles left`));
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'hippos', (S) => build(S, v, ctx));
  if (!S) return;
  const D = S.data; D.v = v; D.ctx = ctx;
  const sig = `${v.seq}|${v.phase}|${v.wave}|${v.finished}`;
  if (sig !== D.sig) { D.sig = sig; hud(S, v, ctx); }
  // phone chomps
  v.chomps.forEach((n, i) => { if (n !== D.chomps[i]) { D.chomps[i] = n; chomp(S, i, ctx); } });
  // new wave: marbles pour in from the middle
  if (v.released > D.released) { for (let id = D.released; id < v.released; id++) D.spawn.push({ id, at: D.t + (id - D.released) * 0.14 }); D.released = v.released; if (v.wave >= 0 && D.waveSeen !== v.wave) { D.waveSeen = v.wave; ctx.sfx.rattle(); D.say(`Wave ${v.wave + 1}!`, 1100); } }
  if (v.finished && !D.over) { D.over = true; ctx.sfx.chime(); }
  S.frame = (dt, t) => {
    const vv = D.v;
    D.t += dt;
    for (const s of D.spawn.slice()) if (D.t >= s.at) { spawnMarble(S, s.id); D.spawn.splice(D.spawn.indexOf(s), 1); }
    const left = vv.startAt - D.ctx.now(), txt = vv.phase === 'ready' && left > 0 ? String(Math.ceil(left / 1000)) : '';
    if (D.count.textContent !== txt) D.count.textContent = txt;
    step(S, dt / 2); step(S, dt / 2);
    for (const m of D.marbles) {
      if (!m.eaten) m.obj.position.set(m.x, MR, m.y);
      else { const k = clamp((D.t - m.eatT) / 0.3, 0, 1), c = D.cr[m.by]; m.obj.position.set(lerp(m.fromX, c.dir[0] * 0.9, k), MR + k * 0.15, lerp(m.fromY, c.dir[1] * 0.9, k)); m.obj.scale.setScalar(1 - k * 0.8); }
    }
    D.cr.forEach((c, i) => {
      const e = c.e, rh = 1.1 - 0.62 * e, bx = c.dir[0] * 1.55, by = c.dir[1] * 1.55;
      c.g.position.set(0, 0, 0);
      c.body.position.set(bx, 0.2 + Math.sin(D.t * 2 + i) * 0.01, by);
      c.head.position.set(c.dir[0] * rh, 0.1, c.dir[1] * rh); c.head.rotation.y = c.a;
      c.jaw.rotation.x = -(0.15 + e * 0.9);
      const nx = (bx + c.dir[0] * rh) / 2, nz = (by + c.dir[1] * rh) / 2, len = Math.hypot(bx - c.dir[0] * rh, by - c.dir[1] * rh);
      c.neck.position.set(nx, 0.14, nz); c.neck.scale.set(1, len, 1); c.neck.rotation.order = 'YXZ'; c.neck.rotation.set(Math.PI / 2, c.a, 0);
      c.extra.position.set(bx, 0, by); c.plate.position.set(bx + c.dir[0] * 0.05, 0.62, by + c.dir[1] * 0.05);
    });
  };
}
export const resultsBehind = true;
