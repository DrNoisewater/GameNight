// Ice Breaker: TV. A toy ice-block tray on a wooden table with a little penguin on the four middle blocks.
// The player aims on their own phone (their block lights up here, live); then a big hammer swings, the block pops out,
// cut-off blocks follow one by one, and the penguin wobbles. Every step is queued so the TV plays at a followable pace.
import * as THREE from '../../vendor/three.module.min.js';
import { el } from '../net.js';
import { stage, look, mat, tex, roundedBox, room, director, tween, wait, caption, banner, canvasTex, QUALITY, lerp, easeOut, easeIn, blob } from './arcade3d-common.js';
import { sidePanel, msgPanel, nameOf, colorOf, S as snd } from './suspense-common.js';

const SP = 1.02, N = 6, CRIT = [14, 15, 20, 21], HALF = (N * SP) / 2;
const pos = (i) => [((i % N) - (N - 1) / 2) * SP, ((Math.floor(i / N)) - (N - 1) / 2) * SP];
const BLOCK_H = 0.62, TOP = BLOCK_H / 2, WATER = -0.42;
const PARK = { x: 5.6, y: 3.0, z: 1.0, th: 0.9 };

function makePenguin() {
  const T = THREE, g = new T.Group(), navy = mat(T, 'gloss', 0x2a3556), cream = mat(T, 'plastic', 0xfaf3df), orange = mat(T, 'gloss', 0xffa63d);
  const add = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1, parent = g) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; parent.add(o); return o; };
  const sph = (r, seg = QUALITY.high ? 28 : 14) => new T.SphereGeometry(r, seg, Math.round(seg * 0.75));
  const body = new T.Group(); g.add(body); g.userData.body = body;
  add(sph(0.7), navy, 0, 0.95, 0, 1, 1.25, 0.95, body);
  add(sph(0.55), cream, 0, 0.85, 0.3, 0.95, 1.15, 0.65, body);
  add(sph(0.46), navy, 0, 1.95, 0, 1.05, 0.95, 1, body);
  const face = add(sph(0.3), cream, 0, 1.88, 0.3, 1.1, 0.85, 0.5, body); face.castShadow = false;
  g.userData.eyes = [];
  for (const s of [-1, 1]) {
    const eye = new T.Group(); eye.position.set(s * 0.17, 2.02, 0.4); body.add(eye);
    add(sph(0.11, 12), mat(T, 'plastic', 0xffffff), 0, 0, 0, 1, 1, 1, eye);
    add(sph(0.055, 10), mat(T, 'gloss', 0x111111), 0, 0, 0.09, 1, 1, 1, eye);
    g.userData.eyes.push(eye);
    add(sph(0.09, 8), mat(T, 'matte', 0xff9db0), s * 0.3, 1.88, 0.36, 1, 0.6, 0.4, body); // cheeks
    add(sph(0.22, 12), orange, s * 0.3, 0.12, 0.28, 1.2, 0.4, 1.6, body); // feet
    const wing = new T.Group(); wing.position.set(s * 0.68, 1.3, 0); body.add(wing);
    add(sph(0.2, 12), navy, s * 0.06, -0.3, 0, 0.45, 1.5, 0.8, wing); g.userData['w' + s] = wing;
  }
  const beak = add(new T.ConeGeometry(0.13, 0.32, 14), orange, 0, 1.9, 0.62, 1, 1, 1, body); beak.rotation.x = Math.PI / 2;
  const hat = add(new T.ConeGeometry(0.3, 0.55, 16), mat(T, 'gloss', 0xe5484d), 0.06, 2.55, 0, 1, 1, 1, body); hat.rotation.z = -0.18;
  add(sph(0.09, 10), mat(T, 'plastic', 0xffffff), 0.17, 2.85, 0, 1, 1, 1, body);
  return g;
}

function makeHammer(headMat) {
  const T = THREE, g = new T.Group(), L = 2.0;
  const handle = new T.Mesh(new T.CylinderGeometry(0.07, 0.085, L, 12), mat(T, 'wood', 0xc58a4e)); handle.position.y = -L / 2; handle.castShadow = true; g.add(handle);
  const head = new T.Mesh(roundedBox(T, 0.95, 0.5, 0.5, 0.12), headMat); head.position.y = -L - 0.05; head.castShadow = true; g.add(head);
  for (const s of [-1, 1]) { const cap = new T.Mesh(roundedBox(T, 0.08, 0.54, 0.54, 0.03), mat(T, 'brass', 0xf4c542)); cap.position.set(s * 0.46, -L - 0.05, 0); g.add(cap); }
  const grip = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.4, 12), mat(T, 'rubber', 0xf4c542)); grip.position.y = -0.2; g.add(grip);
  return g;
}

function build(S) {
  const T = THREE, sc = S.scene, D = S.data;
  S.camera.fov = 42; S.camera.updateProjectionMatrix();
  S.wrap.classList.add('gt-ice');
  look(S, { bg: 0xa9d3ee, fog: [16, 38], exposure: 0.88, target: [0, 0, 0], key: { from: [2.5, 7, 4], size: 12, intensity: 2.6 }, rim: 1.3, fill: 1.1, warm: 0.2 });
  const rm = room(S, { floorY: -0.62, size: 34, floor: 'wood', wall: 0x8fb9dc, lamp: null });
  // snowy ground instead of the wooden floor: soft drifts, sparkle and a few footprints
  const snow = canvasTex(T, 256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#f4fbff'); gr.addColorStop(1, '#d9ecf8'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(150,200,235,.28)'; for (let k = 0; k < 14; k++) { g.beginPath(); g.ellipse((k * 83) % w, (k * 131) % h, 30 + (k % 4) * 14, 9 + (k % 3) * 5, 0.3 * k, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.95)'; for (let k = 0; k < 70; k++) g.fillRect((k * 53 + k * k) % w, (k * 97 + 7 * k) % h, 2, 2);
  });
  snow.wrapS = snow.wrapT = T.RepeatWrapping; snow.repeat.set(5, 5);
  rm.floor.material = mat(T, 'matte', 0xffffff, { map: snow });
  const sky = canvasTex(T, 8, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5ea8dc'); gr.addColorStop(1, '#d6edfb'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  rm.group.children.forEach(c => { if (c !== rm.floor) c.material = new T.MeshBasicMaterial({ map: sky, fog: false }); });
  D.cam = director(S, { pos: [0.5, 9.0, 7.6], look: [1.1, 0, 0.3], drift: 0.02 });
  D.home = { pos: [0.5, 9.0, 7.6], look: [1.1, 0, 0.3] };
  // wooden tray with a pool of water under the blocks
  const W = N * SP + 0.12, rimM = mat(T, 'cloth', 0xf2fbff, { map: snow });
  const bar = (w, d, x, z) => { const m = new T.Mesh(roundedBox(T, w, 0.8, d, 0.14), rimM); m.position.set(x, -0.1, z); m.castShadow = m.receiveShadow = true; sc.add(m); };
  const R = 0.55;
  bar(W + R * 2, R, 0, -(W / 2 + R / 2)); bar(W + R * 2, R, 0, W / 2 + R / 2); bar(R, W, -(W / 2 + R / 2), 0); bar(R, W, W / 2 + R / 2, 0);
  const pool = new T.Mesh(new T.BoxGeometry(W, 0.1, W), mat(T, 'matte', 0x0b2c4a)); pool.position.y = -0.56; pool.receiveShadow = true; sc.add(pool);
  const ripTex = canvasTex(T, 256, 256, (g, w, h) => { g.fillStyle = '#2b86c4'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 3; for (let k = 0; k < 14; k++) { g.beginPath(); const y0 = (k + 0.5) * h / 14; for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 + Math.sin(x / 22 + k) * 6); g.stroke(); } });
  ripTex.wrapS = ripTex.wrapT = T.RepeatWrapping; ripTex.repeat.set(2, 2); D.ripTex = ripTex;
  const water = new T.Mesh(new T.PlaneGeometry(W, W), mat(T, 'gloss', 0xffffff, { map: ripTex, transparent: true, opacity: 0.9 }));
  water.rotation.x = -Math.PI / 2; water.position.y = WATER; water.receiveShadow = true; sc.add(water); D.water = water;
  // ice blocks: shared materials; one tinted material per player for the aimed block
  // low tier (Phong): a flat white specular over the dark water washed the far rows out to grey, so keep it faint and the tint stronger
  const frost = canvasTex(T, 128, 128, (g, w, h) => {
    g.fillStyle = '#eef9ff'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120,190,235,.45)'; g.lineWidth = 1.5;
    for (let k = 0; k < 9; k++) { const x = (k * 37) % w, y = (k * 59) % h; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) g.lineTo(x + (j + 1) * 14 * (k % 2 ? 1 : -1), y + (j % 2 ? 10 : -6) * (j + 1)); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.8)'; for (let k = 0; k < 40; k++) g.fillRect((k * 29) % w, (k * 71) % h, 2, 2);
    const e = g.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.75); e.addColorStop(0, 'rgba(255,255,255,0)'); e.addColorStop(1, 'rgba(255,255,255,.65)'); g.fillStyle = e; g.fillRect(0, 0, w, h);
  });
  const lowIce = QUALITY.high ? { envMapIntensity: 0.35, opacity: 0.95 } : { specular: 0x1c2c38, shininess: 50, emissive: 0x2a78b8, emissiveIntensity: 0.6, opacity: 1, transparent: false };
  const iceM = mat(T, 'ice', 0x9fdcff, { map: frost, emissive: 0x163e60, emissiveIntensity: 0.5, ...(QUALITY.high ? { roughnessMap: tex.noise(T, { repeat: [1, 1] }) } : {}), ...lowIce }), critM = mat(T, 'ice', 0x86d0f6, { map: frost, emissive: 0x163e60, emissiveIntensity: 0.5, ...lowIce });
  D.iceM = iceM; D.critM = critM; D.selM = mat(T, 'ice', 0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.45 });
  const geo = roundedBox(T, SP - 0.07, BLOCK_H, SP - 0.07, 0.1), capGeo = roundedBox(T, SP - 0.3, 0.05, SP - 0.3, 0.02);
  const shine = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });
  D.blocks = [];
  for (let i = 0; i < N * N; i++) {
    const [x, z] = pos(i), m = new T.Mesh(geo, CRIT.includes(i) ? critM : iceM); m.position.set(x, 0, z); m.castShadow = true; m.receiveShadow = true;
    const cap = new T.Mesh(capGeo, shine); cap.position.y = TOP - 0.02; m.add(cap);
    sc.add(m); D.blocks.push({ m, x, z, state: 'in', vx: 0, vy: 0, vz: 0, spin: [0, 0, 0], t: 0, splashed: false, i });
  }
  D.sel = new T.Mesh(roundedBox(T, SP - 0.02, 0.08, SP - 0.02, 0.04), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })); D.sel.visible = false; sc.add(D.sel);
  // the penguin
  D.critter = makePenguin(); sc.add(D.critter); D.cy = 0; D.cvy = 0; D.cmode = 'stand'; D.amp = 0.02; D.cx = 0; D.cz = 0;
  D.shadow = blob(T, 1.0, 0.4); D.shadow.position.set(0, TOP + 0.01, 0); sc.add(D.shadow);
  // hammer (head takes the player's colour)
  D.headM = mat(T, 'gloss', 0xe5484d); D.hammer = makeHammer(D.headM); D.h = { ...PARK }; sc.add(D.hammer); D.mode = 'follow';
  // props: a little pile of fish for the penguin and a bucket
  const fishM = mat(T, 'gloss', 0xff8a3d);
  for (let k = 0; k < 3; k++) { const f = new T.Mesh(new T.CapsuleGeometry(0.16, 0.5, 6, 12), fishM); f.rotation.set(0, k * 0.8, Math.PI / 2 + k * 0.1); f.position.set(-5.2 + k * 0.1, -0.35 + (k === 2 ? 0.28 : 0), 3.6 + k * 0.24 - (k === 2 ? 0.12 : 0)); f.castShadow = true; sc.add(f); }
  const bucket = new T.Mesh(new T.CylinderGeometry(0.55, 0.42, 0.8, 24, 1, true), mat(T, 'metal', 0x6b7a8f, { side: T.DoubleSide })); bucket.position.set(-5.8, -0.2, 3.5); bucket.castShadow = true; sc.add(bucket);
  // arctic set dressing (cheap: shared geometry/materials, no shadows on the small bits)
  const snowM = mat(T, 'cloth', 0xf6fbff), mound = new T.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), FL = -0.62;
  const heap = (x, z, r, h) => { const m = new T.Mesh(mound, snowM); m.position.set(x, FL, z); m.scale.set(r, h, r * 0.8); m.receiveShadow = true; sc.add(m); return m; };
  [[-7.5, 1.0, 1.7, 0.8], [-8.4, -1.0, 1.9, 0.9], [-3.2, -6.4, 2.3, 1.0], [6.4, -5.8, 2.0, 0.8], [9.8, -1.5, 1.4, 0.6], [-9.2, -2.8, 1.5, 0.7]].slice(0, QUALITY.high ? 6 : 4).forEach(a => heap(...a));
  { // igloo: snow-brick dome with a dark doorway
    const brick = canvasTex(T, 128, 128, (g, w, h) => { g.fillStyle = '#f2f9ff'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,175,215,.7)'; g.lineWidth = 3; for (let r = 0; r < 4; r++) { const y = r * 32; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let c = 0; c < 4; c++) { const x = c * 32 + (r % 2) * 16; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } } });
    brick.wrapS = brick.wrapT = T.RepeatWrapping; brick.repeat.set(4, 2);
    const ig = new T.Group(); ig.position.set(8.3, FL, 2.2); ig.rotation.y = -0.9; sc.add(ig);
    const dome = new T.Mesh(new T.SphereGeometry(2.0, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(T, 'cloth', 0xffffff, { map: brick })); dome.scale.y = 0.85; dome.castShadow = dome.receiveShadow = true; ig.add(dome);
    const tun = new T.Mesh(new T.CylinderGeometry(0.8, 0.8, 1.6, 16, 1, false, 0, Math.PI), mat(T, 'cloth', 0xffffff, { map: brick })); tun.rotation.set(Math.PI / 2, 0, Math.PI / 2); tun.position.set(0, 0, 1.8); tun.scale.set(1, 1, 1); ig.add(tun);
    const door = new T.Mesh(new T.CircleGeometry(0.62, 16, 0, Math.PI), new T.MeshBasicMaterial({ color: 0x0b2540 })); door.position.set(0, 0.02, 2.62); ig.add(door);
  }
  { // two little pine trees dusted with snow
    const pine = mat(T, 'cloth', 0x2f7d5a), trunk = mat(T, 'matte', 0x6b4a2c), cone = new T.ConeGeometry(1, 1, 12), cap = new T.ConeGeometry(0.62, 0.5, 12);
    [[7.0, -5.6, 1.1], [9.0, -4.4, 0.8]].forEach(([x, z, k]) => {
      const t = new T.Group(); t.position.set(x, FL, z); t.scale.setScalar(k); sc.add(t);
      const tr = new T.Mesh(new T.CylinderGeometry(0.16, 0.2, 0.6, 8), trunk); tr.position.y = 0.3; t.add(tr);
      for (let j = 0; j < 3; j++) { const c = new T.Mesh(cone, pine); c.scale.set(1.5 - j * 0.35, 1.1, 1.5 - j * 0.35); c.position.y = 0.95 + j * 0.7; c.castShadow = !!j; t.add(c); const sn = new T.Mesh(cap, snowM); sn.scale.set(1.55 - j * 0.38, 0.9, 1.55 - j * 0.38); sn.position.y = 1.18 + j * 0.7; sn.scale.multiplyScalar(0.9); t.add(sn); }
    });
  }
  { // falling snow: one Points draw call, moved in place every frame
    const n = QUALITY.high ? 90 : 40, pos = new Float32Array(n * 3), geo = new T.BufferGeometry();
    for (let k = 0; k < n; k++) { pos[k * 3] = (Math.random() - 0.5) * 22; pos[k * 3 + 1] = Math.random() * 9 - 0.5; pos[k * 3 + 2] = (Math.random() - 0.5) * 14; }
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const dot = canvasTex(T, 32, 32, (g, w) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 15); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
    const pts = new T.Points(geo, new T.PointsMaterial({ map: dot, size: 0.22, transparent: true, depthWrite: false, opacity: 0.9, color: 0xffffff })); pts.frustumCulled = false; sc.add(pts);
    D.snow = { pos, geo, n };
  }
  // splash rings, droplets and ice shards (small pools, recycled)
  D.rings = Array.from({ length: 6 }, () => { const m = new T.Mesh(new T.RingGeometry(0.35, 0.42, 40), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; m.visible = false; sc.add(m); return { m, t: 9, s: 1 }; });
  const nP = QUALITY.high ? 28 : 12, partM = mat(T, 'ice', 0xffffff, { opacity: 0.9 });
  D.parts = Array.from({ length: nP }, () => { const m = new T.Mesh(new T.OctahedronGeometry(0.1, 0), partM); m.visible = false; sc.add(m); return { m, vx: 0, vy: 0, vz: 0, life: 0 }; });
  D.drops = Array.from({ length: nP }, () => { const m = new T.Mesh(new T.SphereGeometry(0.07, 8, 6), new T.MeshBasicMaterial({ color: 0xbfe9ff })); m.visible = false; sc.add(m); return { m, vx: 0, vy: 0, vz: 0, life: 0 }; });
  D.say = banner(S); D.cap = caption(S);
  D.hud = { side: el('div', { class: 'a3-pill sus-side' }), msg: el('div', { class: 'a3-pill sus-msg', style: { bottom: 'auto', top: '24px', width: '360px' } }) };
  S.hud.append(D.hud.side, D.hud.msg);
  D.seen = -1; D.ready = false; D.hover = -1; D.steady = 4;
}

// ---- small effects ----------------------------------------------------------------------------------------
function ring(D, x, z, size = 1) { const r = D.rings.find(q => q.t >= 1) || D.rings[0]; r.t = 0; r.s = size; r.m.position.set(x, WATER + 0.02, z); r.m.visible = true; }
function shards(D, x, y, z, n, up = 3) { let k = 0; for (const p of D.parts) { if (p.life > 0 || k >= n) continue; k++; p.life = 1; p.m.visible = true; p.m.position.set(x, y, z); p.vx = (Math.random() - 0.5) * 5; p.vz = (Math.random() - 0.5) * 5; p.vy = up + Math.random() * 3; p.m.scale.setScalar(0.6 + Math.random() * 1.2); } }
function droplets(D, x, z, n) { let k = 0; for (const p of D.drops) { if (p.life > 0 || k >= n) continue; k++; p.life = 1; p.m.visible = true; p.m.position.set(x, WATER, z); p.vx = (Math.random() - 0.5) * 3; p.vz = (Math.random() - 0.5) * 3; p.vy = 2.5 + Math.random() * 3; } }
function splash(D, S, x, z, size = 1) { ring(D, x, z, size); setTimeout(() => ring(D, x, z, size * 1.5), 160); droplets(D, x, z, Math.round(8 * size)); }
const hammerTo = (S, to, ms, curve = undefined) => { const D = S.data, from = { ...D.h }; D.mode = 'script'; return tween(S, ms, k => { for (const key in to) D.h[key] = lerp(from[key], to[key], k); }, curve); };
const hoverPose = (b) => ({ x: b.x, y: TOP + 2.0 + 0.7, z: b.z + 0.1, th: 0.32 });

function setSteady(D, n) { D.steady = n; D.amp = [0, 0.3, 0.17, 0.08, 0.02][Math.max(0, Math.min(4, n))]; }
const idleCaption = (D, ctx) => { const v = D.v; D.cap(v.finished || v.ending ? '' : `${nameOf(ctx, v.current)} is choosing a block...`); };

async function playKnock(S, v, ctx) {
  const D = S.data, L = v.last, b = D.blocks[L.i], name = nameOf(ctx, L.by), col = colorOf(ctx, L.by);
  D.headM.color.set(col); D.hover = -1; D.windup = false;
  D.cap(`${name} swings the hammer...`);
  D.cam.to({ pos: [b.x * 0.35 + 0.5, 8.2, b.z * 0.3 + 6.9], look: [b.x * 0.6 + 0.8, 0, b.z * 0.6 + 0.1], ms: 900 });
  const hp = hoverPose(b);
  await hammerTo(S, hp, Math.abs(D.h.x - hp.x) + Math.abs(D.h.z - hp.z) < 0.4 ? 200 : 650);
  // wind-up with a held breath
  await hammerTo(S, { x: b.x, y: hp.y + 0.5, z: b.z - 0.1, th: 1.0 }, 480);
  await wait(S, 380);
  await hammerTo(S, { x: b.x, y: TOP + 2.0 + 0.27, z: b.z + 0.05, th: -0.02 }, 150, easeIn);
  // impact
  snd.crack(); D.cam.shake(0.07, 280);
  shards(D, b.x, TOP, b.z, QUALITY.high ? 14 : 7);
  b.state = 'out'; b.t = 0; b.vx = (b.x >= 0 ? 1 : -1) * (2.2 + Math.random()) + (Math.random() - 0.5); b.vz = (b.z >= 0 ? 1 : -1) * 1.8; b.vy = 5.5; b.spin = [(Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, 7 * (Math.random() < 0.5 ? -1 : 1)]; b.splashed = false;
  hammerTo(S, hoverPose(b), 420);
  await wait(S, 900);
  if (L.fell.length) {
    D.cap('The ice is cracking...'); snd.rumble();
    await wait(S, 520);
    for (const j of L.fell) { const f = D.blocks[j]; f.state = 'shake'; f.t = 0; }
    D.say(L.fell.length > 2 ? 'Avalanche!' : 'Crack!', 1100);
    await wait(S, 450);
    for (const j of L.fell) { const f = D.blocks[j]; f.state = 'out'; f.t = 0; f.vx = (Math.random() - 0.5) * 0.5; f.vz = (Math.random() - 0.5) * 0.5; f.vy = 0; f.spin = [(Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2]; f.splashed = false; await wait(S, 280); }
    await wait(S, 500);
  }
  setSteady(D, v.steady);
  if (!L.critter) {
    D.cap(v.steady >= 4 ? 'The penguin does not mind.' : v.steady === 3 ? 'The penguin shuffles...' : v.steady === 2 ? 'The penguin is wobbling!' : 'The penguin is hanging on!');
    await wait(S, 800);
    D.mode = 'follow'; D.cam.to({ pos: D.home.pos, look: D.home.look, ms: 900 });
    await wait(S, 500);
    idleCaption(D, ctx);
    return;
  }
  // the penguin falls: a slow, nervous build-up, a beat of silence, then the splash
  D.cap(`Oh no... ${name}...`);
  D.cam.to({ pos: [1.2, 3.6, 6.2], look: [0, 1.0, 0], ms: 1000 });
  D.amp = 0.24; D.panic = true; await wait(S, 1200);
  D.amp = 0; await wait(S, 650); // silence: he freezes
  D.amp = 0.35; await wait(S, 450);
  D.cmode = 'fall'; D.cvy = 0; D.panic = true; D.cap('');
  snd.boing();
  await wait(S, 800);
  snd.splash(); D.cam.shake(0.14, 600);
  D.say(`${name} dropped the penguin!`, 3600);
  await wait(S, 1800);
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'icebreak', build, { bg: 0x16253d });
  if (!S) return;
  const D = S.data; D.v = v;
  if (S.fresh || !D.live) {
    D.live = true;
    ctx.onLive?.('icebreak-tv', (d, m) => { if (d && d.k === 'ib-aim') { D.hover = d.i; D.hoverBy = m && m.from; if (d.smash) D.windup = true; } });
    S.dispose = () => ctx.onLive?.('icebreak-tv', null);
  }
  if (!D.ready || v.seq < D.seen) { // first paint or a new game: snap to the state of the view
    S.queue.clear(); D.mode = 'follow'; D.h = { ...PARK };
    D.blocks.forEach((b, i) => { b.state = v.grid[i] ? 'in' : 'gone'; b.m.visible = !!v.grid[i]; b.m.position.set(b.x, 0, b.z); b.m.rotation.set(0, 0, 0); });
    D.cmode = 'stand'; D.cy = 0; D.cvy = 0; D.panic = false; D.fellIn = false; D.bob = false; D.windup = false; D.critter.visible = true; D.critter.rotation.set(0, 0, 0); setSteady(D, v.steady);
    D.cam.set(D.home.pos, D.home.look);
  } else if (v.seq > D.seen && v.last) {
    const snap = v;
    S.queue.add(() => playKnock(S, snap, ctx), `k${v.seq}`);
  }
  D.seen = v.seq; D.ready = true;
  D.headM.color.set(colorOf(ctx, v.current || v.last?.by));
  sidePanel(D.hud.side, v, ctx, { title: 'Ice Breaker', sub: `${v.left} blocks left`, score: () => '' });
  msgPanel(D.hud.msg, v.finished ? `${nameOf(ctx, v.loser)} loses!` : v.ending ? `${nameOf(ctx, v.loser)}...` : `${nameOf(ctx, v.current)}'s turn`, v.finished || v.ending ? 'The penguin took a swim' : 'Aim on your phone, then SMASH');
  if (!S.queue.busy) idleCaption(D, ctx);
  S.frame = (dt, t) => {
    const vv = D.v;
    // water shimmer
    D.ripTex.offset.set(t / 21000, t / 33000);
    { const sn = D.snow, p = sn.pos; for (let k = 0; k < sn.n; k++) { const j = k * 3; p[j + 1] -= dt * (0.6 + (k % 5) * 0.12); p[j] += Math.sin(t / 900 + k) * dt * 0.25; if (p[j + 1] < -0.6) p[j + 1] = 8.5; } sn.geo.attributes.position.needsUpdate = true; }
    // aimed block: lifts and glows in the player's colour (live from their phone)
    const hov = D.mode === 'follow' && !S.queue.busy && !vv.finished && !vv.ending ? D.hover : -1;
    D.blocks.forEach((b, i) => {
      const m = b.m;
      if (b.state === 'in') {
        const on = hov === i;
        m.position.y = lerp(m.position.y, on ? 0.12 : 0, Math.min(1, dt * 14));
        const want = on ? D.selM : CRIT.includes(i) ? D.critM : D.iceM; if (m.material !== want) m.material = want;
        m.rotation.set(0, 0, 0);
      } else if (b.state === 'shake') {
        b.t += dt; m.position.x = b.x + Math.sin(b.t * 80) * 0.02; m.position.y = Math.sin(b.t * 55) * 0.015;
      } else if (b.state === 'out') {
        b.t += dt; b.vy -= 13 * dt; m.position.x += b.vx * dt; m.position.y += b.vy * dt; m.position.z += b.vz * dt;
        m.rotation.x += b.spin[0] * dt; m.rotation.y += b.spin[1] * dt; m.rotation.z += b.spin[2] * dt;
        // blocks sail over the rim and out of the tray, or sink into the pool
        if (!b.splashed && m.position.y < WATER + 0.1 && Math.abs(m.position.x) < HALF && Math.abs(m.position.z) < HALF) { b.splashed = true; splash(D, S, m.position.x, m.position.z, 0.7); snd.splash(); b.vx *= 0.1; b.vz *= 0.1; b.vy *= 0.3; }
        if (m.position.y < -1.6 || m.position.y < -0.3 && (Math.abs(m.position.x) > HALF + 0.3 || Math.abs(m.position.z) > HALF + 0.3) && m.position.y < -0.55) { m.visible = false; b.state = 'gone'; }
      }
    });
    const hb = hov >= 0 ? D.blocks[hov] : null;
    D.sel.visible = !!hb && D.blocks[hov].state === 'in';
    if (hb) { D.sel.position.set(hb.x, 0.12 + TOP + 0.03, hb.z); D.sel.material.color.set(D.headM.color); D.sel.material.opacity = 0.5 + Math.sin(t / 130) * 0.25; }
    D.selM.emissive.set(D.headM.color); D.selM.emissiveIntensity = 0.3 + Math.sin(t / 130) * 0.1;
    // hammer: follows the aimed block, or waits at the side of the table
    const H = D.h;
    if (D.mode === 'follow') {
      const tgt = hb && hb.state === 'in' ? { x: hb.x, y: TOP + 2.7 + Math.sin(t / 300) * 0.06 + (D.windup ? 0.5 : 0), z: hb.z + 0.1, th: D.windup ? 0.95 : 0.32 } : PARK;
      if (!hb || hb.state !== 'in') D.windup = false;
      const k = Math.min(1, dt * 7); for (const key in tgt) H[key] = lerp(H[key], tgt[key], k);
    }
    const showH = D.mode === 'script' || hb ? 1 : 0; D.hs = lerp(D.hs ?? 0, showH, Math.min(1, dt * 8)); D.hammer.visible = D.hs > 0.03; D.hammer.scale.setScalar(Math.max(0.01, D.hs));
    D.hammer.position.set(H.x, H.y, H.z); D.hammer.rotation.set(H.th, 0, 0);
    // penguin: wobbles more with every missing block; falls when it has lost its footing
    const c = D.critter, body = c.userData.body, w1 = c.userData.w1, w2 = c.userData['w-1'];
    const nervous = D.steady <= 2 || D.panic;
    if (D.cmode === 'stand') {
      D.cy = 0; c.position.set(0, TOP + 0.02, 0);
      const sp = nervous ? 70 : 170; body.rotation.z = Math.sin(t / sp) * D.amp; body.rotation.x = Math.cos(t / (sp * 1.25)) * D.amp * 0.6;
      const flap = nervous ? 0.6 + 0.5 * Math.sin(t / 90) : 0.12 * Math.sin(t / 600);
      if (w1) { w1.rotation.z = -0.3 - flap; w2.rotation.z = 0.3 + (nervous ? 0.6 + 0.5 * Math.cos(t / 90) : 0.12 * Math.cos(t / 600)); }
    } else {
      D.cvy -= 11 * dt; D.cy += D.cvy * dt; c.position.y = TOP + 0.02 + D.cy; c.rotation.x += 2.2 * dt; c.rotation.z += 1.1 * dt;
      if (w1) { w1.rotation.z = -2.4 + Math.sin(t / 50) * 0.4; w2.rotation.z = 2.4 - Math.sin(t / 50) * 0.4; }
      if (!D.fellIn && c.position.y < WATER + 0.9) { D.fellIn = true; splash(D, S, 0, 0, 1.8); }
      if (c.position.y < WATER - 0.1 && D.cvy < 0) { D.cvy = Math.abs(D.cvy) * 0.35; D.cy = WATER - 0.1 - TOP - 0.02; D.bob = true; }
      if (D.bob) { D.cvy = 0; D.cy = lerp(D.cy, WATER + 0.1 - TOP + Math.sin(t / 380) * 0.06, dt * 4); c.rotation.z = lerp(c.rotation.z, Math.PI * 0.9 + Math.sin(t / 420) * 0.08, dt * 2); c.rotation.x = lerp(c.rotation.x, 0, dt * 2); }
    }
    D.critter.userData.eyes.forEach(e => { const s = nervous ? 1.35 : 1; e.scale.setScalar(lerp(e.scale.x, s, dt * 8)); });
    D.shadow.visible = D.cmode === 'stand'; D.shadow.scale.setScalar(1 + Math.sin(t / 700) * 0.02);
    // effects
    for (const r of D.rings) { if (r.t >= 1) continue; r.t = Math.min(1, r.t + dt * 0.9); r.m.scale.setScalar(0.4 + r.t * 3.6 * r.s); r.m.material.opacity = (1 - r.t) * 0.7; if (r.t >= 1) r.m.visible = false; }
    for (const p of D.parts) { if (p.life <= 0) continue; p.life -= dt * 0.9; p.vy -= 12 * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; p.m.rotation.x += dt * 6; if (p.life <= 0 || p.m.position.y < WATER) { p.life = 0; p.m.visible = false; } }
    for (const p of D.drops) { if (p.life <= 0) continue; p.life -= dt * 1.1; p.vy -= 12 * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; if (p.life <= 0 || p.m.position.y < WATER) { p.life = 0; p.m.visible = false; } }
  };
}
export const resultsBehind = true;
