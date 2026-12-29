// Marble Munchers: TV. A glossy plastic game board with four creatures on stretchy necks. The TV runs the marble physics
// at 60 fps. Phones tell the TV about a chomp at once through the live lane (and again through the server, which keeps the
// cooldown); the TV sends marble positions back to the phones ~15 times a second so every player sees their own creature
// and the marbles on their own screen. Eaten marbles are reported to the server with the TV's key, which does the counting.
import * as THREE from '../../vendor/three.module.min.js';
import { el, morph } from '../net.js';
import { stage, look, room, mat, director, canvasTex, banner, addCss, lerp, clamp, move, collide, clampSpeed, QUALITY } from './arcade3d-common.js';
import { colOf } from './hippos-common.js';

addCss('hp-tv-css', `
.hp-card { width: 300px; display: flex; align-items: center; gap: 14px; padding: 10px 18px; transition: transform .15s; }
.hp-card.pop { transform: scale(1.07); }
.hp-card i { width: 22px; height: 22px; border-radius: 50%; flex-shrink: 0; }
.hp-card .nm { flex: 1; font-size: 22px; font-weight: 800; line-height: 1.1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hp-card .nm small { display: block; font-size: 15px; font-weight: 600; color: var(--mint); }
.hp-card b { font-family: var(--serif); font-size: 62px; line-height: 1; color: var(--gold); }
.hp-c0 { left: 24px; bottom: 24px; } .hp-c1 { right: 24px; bottom: 24px; flex-direction: row-reverse; text-align: right; } .hp-c2 { right: 24px; top: 24px; flex-direction: row-reverse; text-align: right; } .hp-c3 { left: 24px; top: 24px; }
.hp-mid { left: 50%; top: 8px; padding: 2px 18px; transform: translateX(-50%); text-align: center; font-size: 20px; font-weight: 700; min-width: 260px; }
.hp-mid b { font-family: var(--serif); font-size: 28px; line-height: 1.1; color: var(--gold); display: block; }
.hp-count { position: absolute; left: 50%; top: 46%; transform: translate(-50%, -50%); font-family: var(--serif); font-size: 160px; font-weight: 800; color: var(--cream); text-shadow: 0 8px 40px rgba(0,0,0,.8); }
/* bubbly pond toy: round bubbly panels */
.hp-card, .hp-mid { border-radius: 999px !important; border: 4px solid #fff !important; background: linear-gradient(180deg, rgba(20,150,160,.92), rgba(8,100,112,.94)) !important; box-shadow: 0 7px 0 #064a52, 0 14px 26px rgba(0,0,0,.35), inset 0 3px 0 rgba(255,255,255,.35) !important; }
.hp-card b { color: #ffd23a; text-shadow: 0 3px 0 rgba(6,74,82,.8); }
.hp-card.pop { transform: scale(1.12); }
.hp-count { -webkit-text-stroke: 8px #d0680a; paint-order: stroke fill; color: #fff; }
`);

const R = 1.0, MR = 0.07, HEAD_R = 0.17, N_DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const CHOMP = { out: 0.12, hold: 0.08, back: 0.2 };        // seconds
const BOT_RATE = { easy: 0.35, normal: 0.6, hard: 0.9 };     // chance a ready bot bites when a marble is in reach (per check)
const MAX_SPEED = 1.7;

function plate(text) {
  const t = canvasTex(THREE, 256, 64, (g, w, h) => {
    g.fillStyle = 'rgba(6,17,13,.78)'; g.beginPath(); g.roundRect ? g.roundRect(4, 6, w - 8, h - 12, 20) : g.rect(4, 6, w - 8, h - 12); g.fill();
    g.fillStyle = '#f1efe8'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text.slice(0, 12), w / 2, h / 2 + 2);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
  s.scale.set(0.7, 0.175, 1); s.renderOrder = 5;
  return s;
}

const marbleTexes = new Map();
function marbleTex(color) {
  if (marbleTexes.has(color)) return marbleTexes.get(color);
  const c = '#' + new THREE.Color(color).getHexString();
  const t = canvasTex(THREE, 128, 64, (g, w, h) => {
    g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, w, h);
    g.fillStyle = c; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(0, i * 16 + 4); g.bezierCurveTo(w * 0.3, i * 16 - 10, w * 0.6, i * 16 + 24, w, i * 16 + 4); g.lineTo(w, i * 16 + 14); g.bezierCurveTo(w * 0.6, i * 16 + 34, w * 0.3, i * 16 + 4, 0, i * 16 + 14); g.fill(); }
  });
  marbleTexes.set(color, t); return t;
}

function makeCreature(i, color, name) {
  const g = new THREE.Group(), dir = N_DIR[i], T = THREE;
  const c = new T.Color(color), skin = mat(T, 'gloss', c), belly = mat(T, 'plastic', c.clone().lerp(new T.Color(0xffffff), 0.45)), dark = mat(T, 'plastic', c.clone().multiplyScalar(0.62));
  const body = new T.Mesh(new T.SphereGeometry(0.26, 28, 20), skin); body.scale.set(1.1, 0.85, 1); body.castShadow = true;
  const bellyM = new T.Mesh(new T.SphereGeometry(0.22, 20, 14), belly); bellyM.position.set(0, -0.04, 0);
  const neck = new T.Mesh(new T.CylinderGeometry(0.085, 0.1, 1, 16), skin); neck.castShadow = true;
  const head = new T.Group();
  const upper = new T.Mesh(new T.SphereGeometry(HEAD_R, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), skin); upper.castShadow = true;
  const jaw = new T.Group(), lower = new T.Mesh(new T.SphereGeometry(HEAD_R, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), dark); lower.castShadow = true;
  jaw.add(lower);
  const mouth = new T.Mesh(new T.CircleGeometry(HEAD_R * 0.96, 28), new T.MeshBasicMaterial({ color: 0x3a0f18 })); mouth.rotation.x = Math.PI / 2; mouth.position.y = 0.002;
  const tongue = new T.Mesh(new T.CircleGeometry(HEAD_R * 0.6, 20), new T.MeshBasicMaterial({ color: 0xe0788a })); tongue.rotation.x = Math.PI / 2; tongue.position.set(0, 0.004, 0.02);
  head.add(upper, jaw, mouth, tongue);
  const white = mat(T, 'gloss', 0xffffff), black = mat(T, 'gloss', 0x111111);
  for (const sx of [-1, 1]) {
    const eye = new T.Mesh(new T.SphereGeometry(0.05, 14, 10), white), pu = new T.Mesh(new T.SphereGeometry(0.026, 10, 8), black), nos = new T.Mesh(new T.SphereGeometry(0.018, 8, 6), black);
    eye.position.set(sx * 0.085, 0.13, -0.045); pu.position.set(0, 0.005, -0.034); eye.add(pu);
    nos.position.set(sx * 0.05, 0.1, -0.13);
    const ear = new T.Mesh(new T.SphereGeometry(0.04, 10, 8), skin); ear.position.set(sx * 0.13, 0.12, 0.07); ear.scale.set(1, 0.8, 0.7);
    head.add(eye, nos, ear);
  }
  const extra = new T.Group();
  const lever = new T.Group(), stem = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.22, 8), mat(T, 'metal', 0xb8bcc4)), knob = new T.Mesh(new T.SphereGeometry(0.06, 14, 10), mat(T, 'gloss', 0xe8e3d4));
  stem.position.y = 0.11; knob.position.y = 0.24; lever.add(stem, knob); lever.position.set(-dir[1] * 0.0 - dir[0] * -0.0, 0.2, 0); extra.add(lever);
  g.add(body, bellyM, neck, head, extra);
  const sp = plate(name); g.add(sp);
  const a = Math.atan2(dir[0], dir[1]);
  return { g, body, belly: bellyM, neck, head, jaw, extra, lever, plate: sp, dir, a, e: 0, t: -1, gulp: -9, next: 0 };
}

function build(S, v, ctx) {
  const T = THREE, sc = S.scene, D = S.data, hi = QUALITY.high;
  S.camera.fov = 44; S.camera.updateProjectionMatrix();
  look(S, { bg: 0x0a5560, fog: [8, 20], exposure: 1.15, target: [0, 0, 0.2], key: { from: [1.2, 4.2, 2.2], size: 6, intensity: 2.8 }, rim: 0.8, fill: 1.0, warm: 0.4 });
  const floorY = -0.46;
  const rm = room(S, { floorY, size: 16, floor: 'wood', wall: 0x0d6e7a, lamp: hi ? { at: [0, 3.6, 0.3], color: 0xd9a21b, width: 1.6, power: 20, angle: 0.9 } : null });
  rm.floor.material.map = null; rm.floor.material.color.set(0x1b98a6); rm.floor.material.needsUpdate = true;
  // the board: a round tray with the player colours as wedges, a raised rim and a chunky base
  const wedge = canvasTex(T, 1024, 1024, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    const wg = g.createRadialGradient(cx, cy, 20, cx, cy, cx); wg.addColorStop(0, '#7ff0e8'); wg.addColorStop(0.6, '#2fc4c8'); wg.addColorStop(1, '#128a9a'); g.fillStyle = wg; g.fillRect(0, 0, w, h);
    v.order.forEach((id, i) => {
      const a0 = Math.atan2(N_DIR[i][1], N_DIR[i][0]) - Math.PI / 4;
      g.fillStyle = colOf(ctx, id, i); g.globalAlpha = 0.38; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, cx, a0, a0 + Math.PI / 2); g.closePath(); g.fill(); g.globalAlpha = 1;
    });
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 8; for (const r of [130, 260, 390]) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); }
    // lily pads on the corners between creatures, with a pink flower, plus a few bubbles
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4, px = cx + Math.cos(a) * 330, py = cy + Math.sin(a) * 330;
      g.fillStyle = '#2f9a4a'; g.strokeStyle = '#1c6a33'; g.lineWidth = 6; g.beginPath(); g.moveTo(px, py); g.arc(px, py, 78, a + 0.3, a + 6.0); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#ff7ab8'; for (let q = 0; q < 6; q++) { g.beginPath(); g.ellipse(px + Math.cos(q) * 14, py + Math.sin(q) * 14, 16, 8, q, 0, 7); g.fill(); }
      g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(px, py, 8, 0, 7); g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 4; g.fillStyle = 'rgba(255,255,255,.22)';
    for (let k = 0; k < 14; k++) { const a = k * 2.4, r = 120 + (k * 53) % 300, br = 10 + (k * 7) % 16; g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, br, 0, 7); g.fill(); g.stroke(); }
    const gr = g.createRadialGradient(cx, cy, 20, cx, cy, cx); gr.addColorStop(0.75, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,60,80,.3)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const dish = new T.Mesh(new T.CircleGeometry(R, 72), mat(T, 'gloss', 0xffffff, { map: wedge })); dish.rotation.x = -Math.PI / 2; dish.position.y = 0.012; dish.receiveShadow = true; sc.add(dish);
  const rim = new T.Mesh(new T.TorusGeometry(R + 0.04, 0.07, 16, 80), mat(T, 'gloss', 0xff8a1f)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.05; rim.castShadow = true; sc.add(rim);
  const slope = new T.Mesh(new T.CylinderGeometry(R + 0.05, R + 0.05, 0.1, 72, 1, true), mat(T, 'plastic', 0xe0680a, { side: T.DoubleSide })); slope.position.y = 0.0; sc.add(slope);
  const base = new T.Mesh(new T.CylinderGeometry(R + 0.12, R + 0.32, 0.26, 72), mat(T, 'gloss', 0xff9a2a)); base.position.y = -0.14; base.receiveShadow = true; base.castShadow = true; sc.add(base);
  const disc = new T.Mesh(new T.CylinderGeometry(R + 0.85, R + 0.9, 0.12, 72), mat(T, 'gloss', 0x2fb4b8)); disc.position.y = floorY + 0.06; disc.receiveShadow = true; sc.add(disc);
  const cap = new T.Mesh(new T.CylinderGeometry(0.14, 0.16, 0.05, 28), mat(T, 'gloss', 0xf4b942)); cap.position.y = 0.04; sc.add(cap);
  if (hi) { const bm = mat(T, 'glass', 0xcff8f4, { transparent: true, opacity: 0.45 }), bg = new T.SphereGeometry(1, 12, 8); D.bub = []; for (let k = 0; k < 10; k++) { const b = new T.Mesh(bg, bm), r = 0.04 + (k % 4) * 0.02; b.scale.setScalar(r); b.userData = { a: k * 0.63, r: 1.15 + (k % 3) * 0.12, ph: k * 1.7, s: r }; sc.add(b); D.bub.push(b); } }
  D.cr = v.order.map((id, i) => { const c = makeCreature(i, colOf(ctx, id, i), (ctx.players.get(id)?.name || CREATURE_NAME(v, i))); sc.add(c.g); return c; });
  D.marbles = []; D.byId = new Map(); D.say = banner(S); D.released = 0; D.chomps = v.chomps.slice(); D.t = 0; D.spawn = []; D.reports = new Set(); D.eaten = Object.assign({}, v.eaten);
  D.cards = v.order.map((_, i) => { const c = el('div', { class: `a3-pill hp-card hp-c${i}` }); S.hud.append(c); return c; });
  D.mid = el('div', { class: 'a3-pill hp-mid' }); D.count = el('div', { class: 'hp-count' }); S.hud.append(D.mid, D.count);
  D.sig = ''; D.waveSeen = -1; D.sendAt = 0;
  D.cam = director(S, { pos: [0, 5.0, 2.9], look: [0, 0, -0.14], drift: 0.012 });
}
const CREATURE_NAME = (v, i) => v.names[i] || 'Muncher';

const MARBLE_COLORS = [0xe0664a, 0x2f86d6, 0xf4b942, 0x3fae5f, 0xa45bc8, 0xe86aa8];
const marbleGeo = () => marbleGeo.g || (marbleGeo.g = new THREE.SphereGeometry(MR, 20, 14));

function spawnMarble(S, id) {
  const D = S.data, a = Math.random() * 6.283, sp = 0.5 + Math.random() * 0.6, col = MARBLE_COLORS[id % MARBLE_COLORS.length];
  const m = { id, x: Math.cos(a) * 0.08, y: Math.sin(a) * 0.08, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: MR, m: 1, obj: new THREE.Mesh(marbleGeo(), mat(THREE, 'gloss', 0xffffff, { map: marbleTex(col) })), eaten: false, still: 0, age: 0, col };
  m.obj.castShadow = true; m.obj.position.set(m.x, MR + 0.6, m.y); S.scene.add(m.obj);
  D.marbles.push(m); D.byId.set(id, m);
  D.ctx.sfx.tick();
}

function chomp(S, i, ctx) {
  const c = S.data.cr[i], now = S.data.t;
  if (!c || (c.t >= 0 && now - c.t < CHOMP.out + CHOMP.hold + CHOMP.back)) return;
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
  const sx = Math.cos(t * 0.7) * 0.2, sy = Math.sin(t * 0.7) * 0.2;
  for (const m of D.marbles) {
    if (m.eaten) continue;
    m.vx += sx * dt; m.vy += sy * dt;
    move(m, dt, 0.4); clampSpeed(m, MAX_SPEED);
    const d = Math.hypot(m.x, m.y);
    if (d + m.r > R) { const nx = m.x / d, ny = m.y / d; m.x = nx * (R - m.r); m.y = ny * (R - m.r); const vn = m.vx * nx + m.vy * ny; if (vn > 0) { m.vx -= 1.7 * vn * nx; m.vy -= 1.7 * vn * ny; } }
    const sp = Math.hypot(m.vx, m.vy);
    m.still = sp < 0.05 ? m.still + dt : 0;
    if (m.still > 1.2) { const a = Math.random() * 6.283; m.vx = Math.cos(a) * 0.4; m.vy = Math.sin(a) * 0.4; m.still = 0; }
  }
  const live = D.marbles.filter(m => !m.eaten);
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const hit = collide(live[i], live[j], 0.9); if (hit > 0.6 && Math.random() < 0.12) ctx.sfx.tick(); }
  D.cr.forEach((c, i) => {
    const e = extOf(c, t); c.e = e;
    const rh = 1.12 - 0.64 * e, hx = c.dir[0] * rh, hy = c.dir[1] * rh;
    const head = { x: hx, y: hy, vx: 0, vy: 0, r: HEAD_R * 0.9, m: Infinity };
    for (const m of live) {
      if (m.eaten) continue;
      const open = e > 0.55 && play;
      const mx = hx - c.dir[0] * 0.07, my = hy - c.dir[1] * 0.07;
      if (open && Math.hypot(m.x - mx, m.y - my) < HEAD_R * 0.95) { m.eaten = true; m.eatT = t; m.by = i; m.fromX = m.x; m.fromY = m.y; report(S, m.id, i); ctx.sfx.chime?.(); c.gulp = t; D.pop = D.pop || []; D.pop.push(i); continue; }
      collide(head, m, 0.6);
    }
  });
  if (play) v.order.forEach((id, i) => {
    if (!(v.bots || []).some(b => b.id === id)) return;
    const c = D.cr[i]; c.next = c.next || t + 1.2;
    if (t < c.next) return;
    const lvl = BOT_RATE[v.level] || BOT_RATE.normal, tx = c.dir[0] * 0.5, ty = c.dir[1] * 0.5;
    const near = live.some(m => !m.eaten && Math.hypot(m.x - tx, m.y - ty) < 0.32);
    if ((near && Math.random() < lvl) || Math.random() < 0.04) chomp(S, i, ctx);
    c.next = t + 0.45 + 0.15 + Math.random() * 0.3;
  });
  for (const m of D.marbles) if (m.eaten && t - m.eatT > 0.35 && m.obj.parent) S.scene.remove(m.obj);
  D.marbles = D.marbles.filter(m => !m.eaten || t - m.eatT <= 0.35);
}

function hud(S, v, ctx) {
  const D = S.data, P = ctx.players;
  v.order.forEach((id, i) => morph(D.cards[i], el('i', { style: { background: colOf(ctx, id, i) } }), el('div', { class: 'nm' }, P.get(id)?.name || '?', el('small', {}, v.names[i])), el('b', {}, String(v.eaten[id]))));
  const left = v.total - v.eatenCount;
  morph(D.mid, v.finished ? el('b', {}, 'All gobbled up!') : v.phase === 'ready' ? el('b', {}, 'Get ready to chomp!') : el('b', {}, `Wave ${Math.max(1, v.wave + 1)} of ${v.waves}`), el('div', {}, v.finished ? `${v.eatenCount} marbles eaten` : `${left} marbles left`));
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'hippos', (S) => build(S, v, ctx));
  if (!S) return;
  const D = S.data; D.v = v; D.ctx = ctx;
  // a phone says "chomp" instantly over the live lane; the server's count (below) is the fallback
  ctx.onLive('hp-tv', (d, msg) => { if (d && d.k === 'hp' && d.t === 'c' && !msg?.tv && Number.isInteger(d.i)) chomp(S, d.i, ctx); });
  const sig = `${v.seq}|${v.phase}|${v.wave}|${v.finished}`;
  if (sig !== D.sig) {
    D.sig = sig; hud(S, v, ctx);
    v.order.forEach((id, i) => { if (v.eaten[id] > (D.eaten[id] || 0)) { D.cards[i].classList.add('pop'); setTimeout(() => D.cards[i]?.classList.remove('pop'), 220); } D.eaten[id] = v.eaten[id]; });
  }
  v.chomps.forEach((n, i) => { if (n !== D.chomps[i]) { D.chomps[i] = n; chomp(S, i, ctx); } });
  if (v.released > D.released) {
    for (let id = D.released; id < v.released; id++) D.spawn.push({ id, at: D.t + 0.6 + (id - D.released) * 0.2 });
    D.released = v.released;
    if (v.wave >= 0 && D.waveSeen !== v.wave) { D.waveSeen = v.wave; ctx.sfx.rattle(); D.say(`Wave ${v.wave + 1} of ${v.waves}!`, 1400); D.cam.shake(0.01, 250); }
  }
  if (v.finished && !D.over) {
    D.over = true; ctx.sfx.chime();
    const top = (v.winners || []).map(id => ctx.players.get(id)?.name || '?');
    D.say(top.length === 1 ? `${top[0]} wins!` : 'It\'s a tie!', 2600);
  }
  S.smooth = true;
  S.frame = (dt, t) => {
    const vv = D.v;
    D.t += dt;
    for (const s of D.spawn.slice()) if (D.t >= s.at) { spawnMarble(S, s.id); D.spawn.splice(D.spawn.indexOf(s), 1); }
    const left = vv.startAt - D.ctx.now(), txt = vv.phase === 'ready' && left > 0 ? String(Math.ceil(left / 1000)) : '';
    if (D.count.textContent !== txt) D.count.textContent = txt;
    if (D.bub) for (const b of D.bub) { const u = b.userData, k = (D.t * 0.25 + u.ph) % 1; b.position.set(Math.cos(u.a) * u.r + Math.sin(D.t + u.ph) * 0.04, -0.36 + k * 1.6, Math.sin(u.a) * u.r); }
    step(S, dt / 2); step(S, dt / 2);
    for (const m of D.marbles) {
      if (!m.eaten) { m.age += dt; m.obj.position.set(m.x, MR + Math.max(0, 0.6 * (1 - m.age / 0.45) ** 2), m.y); m.obj.rotation.x += m.vy * dt / MR; m.obj.rotation.z -= m.vx * dt / MR; }
      else { const k = clamp((D.t - m.eatT) / 0.35, 0, 1), c = D.cr[m.by]; m.obj.position.set(lerp(m.fromX, c.dir[0] * 0.95, k), MR + k * 0.12, lerp(m.fromY, c.dir[1] * 0.95, k)); m.obj.scale.setScalar(1 - k * 0.8); }
    }
    D.cr.forEach((c, i) => {
      const e = c.e, rh = 1.12 - 0.64 * e, bx = c.dir[0] * 1.58, by = c.dir[1] * 1.58, gl = Math.max(0, 1 - (D.t - c.gulp) / 0.4);
      c.body.position.set(bx, 0.22 + Math.sin(D.t * 2 + i) * 0.008, by); c.body.scale.set(1.1 + gl * 0.1, 0.85 + gl * 0.1, 1 + gl * 0.1); c.body.rotation.y = c.a;
      c.belly.position.set(bx - c.dir[0] * 0.08, 0.18, by - c.dir[1] * 0.08);
      c.head.position.set(c.dir[0] * rh, 0.1, c.dir[1] * rh); c.head.rotation.y = c.a;
      c.jaw.rotation.x = -(0.12 + e * 0.95);
      const nx = (bx + c.dir[0] * rh) / 2, nz = (by + c.dir[1] * rh) / 2, len = Math.hypot(bx - c.dir[0] * rh, by - c.dir[1] * rh);
      c.neck.position.set(nx, 0.15, nz); c.neck.scale.set(1, len, 1); c.neck.rotation.order = 'YXZ'; c.neck.rotation.set(Math.PI / 2, c.a, 0);
      c.extra.position.set(bx + c.dir[0] * 0.3, -0.02 - e * 0.05, by + c.dir[1] * 0.3); c.plate.position.set(bx + c.dir[0] * 0.25, 0.5, by + c.dir[1] * 0.25);
    });
    // tell the phones what the board looks like (about 15 times a second)
    if (vv.phase !== 'over' && performance.now() - D.sendAt > 66 && D.ctx.live) {
      D.sendAt = performance.now();
      D.ctx.live({ k: 'hp', m: D.marbles.filter(m => !m.eaten && m.age > 0.3).map(m => [m.id, Math.round(m.x * 100), Math.round(m.y * 100), m.col]), e: D.cr.map(c => Math.round(c.e * 10)) });
    }
  };
}
export const resultsBehind = true;
