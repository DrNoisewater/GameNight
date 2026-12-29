// Cheese Chase: TV. A toy board: mice run round an oval track; build spaces add parts to a chain-reaction contraption in the
// middle; the trap space sets the whole chain off (crank, boot, bucket, ball, slide, cage) on a rival.
// Each move is played slowly, one step after another (S.queue): the die tumbles in the middle, the mouse hops tile by tile
// with the camera following it, then the landing gets its moment. The server's busy time covers all of it.
import * as THREE from '../../vendor/three.module.min.js';
import { el, morph } from '../net.js';
import { stage, look, room, mat, tex, roundedBox, director, tween, wait, caption, banner, canvasTex, addCss, lerp, clamp, ease, easeOut, easeOutBack, QUALITY } from './arcade3d-common.js';
import { sidePanel, msgPanel, nameOf, colorOf, S as snd } from './suspense-common.js';
import { N, WHEEL, drawTile, drawDie, PART_LABEL, CHAIN_LINES } from './mousetrap-common.js';

addCss('mt-css', `
.mt-parts { right: 24px; top: 24px; width: 250px; font-size: 20px; font-weight: 700; }
.mt-parts div { display: flex; justify-content: space-between; padding: 3px 0; opacity: .45; } .mt-parts div.on { opacity: 1; color: var(--gold); }
.mt-parts h4 { margin: 0 0 6px; font-family: var(--serif); font-size: 22px; color: var(--mint); }
`);
const CX = 2.0, A = 5.4, B = 3.3, TOP = 0.2;   // oval centre x, half-axes, height of the board surface
const slot = (k) => { const th = Math.PI / 2 - (((k % N) + N) % N) * 2 * Math.PI / N; return [CX + A * Math.cos(th), 0, B * Math.sin(th)]; };
const WHEEL_POS = slot(WHEEL);
const OVERVIEW = { pos: [CX, 12.4, 8.4], look: [CX, 0, -0.3] };
const OFFS = [[-0.3, -0.25], [0.3, -0.25], [-0.3, 0.25], [0.3, 0.25]];
const PARTS = ['crank', 'boot', 'bucket', 'ball', 'slide', 'cage'];

function tileTex(type) { return canvasTex(THREE, 256, 256, (g, w) => drawTile(g, type, w / 2, w / 2, w)); }
function dieMats() {
  const order = [3, 4, 1, 6, 2, 5];   // +x -x +y -y +z -z (opposite faces add to 7)
  return order.map(n => mat(THREE, 'plastic', 0xffffff, { map: canvasTex(THREE, 128, 128, (g, w) => drawDie(g, n, w / 2, w / 2, w)) }));
}
const DIE_UP = { 1: [0, 0, 0], 6: [Math.PI, 0, 0], 3: [0, 0, Math.PI / 2], 4: [0, 0, -Math.PI / 2], 2: [-Math.PI / 2, 0, 0], 5: [Math.PI / 2, 0, 0] };

function nameTag(text, color) {
  const t = canvasTex(THREE, 256, 64, (g, w, h) => {
    g.fillStyle = 'rgba(6,17,13,.8)'; g.beginPath(); g.roundRect ? g.roundRect(4, 6, w - 8, h - 12, 20) : g.rect(4, 6, w - 8, h - 12); g.fill();
    g.fillStyle = color; g.beginPath(); g.arc(28, h / 2, 10, 0, 7); g.fill();
    g.fillStyle = '#f1efe8'; g.font = 'bold 30px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text.slice(0, 10), 48, h / 2 + 2);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.scale.set(1.4, 0.35, 1); s.renderOrder = 5; return s;
}
function makeMouse(color, name, idx = 0) {
  const T = THREE, g = new T.Group(), c = new T.Color(color), skin = mat(T, 'plastic', c), pink = mat(T, 'plastic', 0xffb6c1), dark = mat(T, 'gloss', 0x111111);
  const inner = new T.Group(); g.add(inner);
  const body = new T.Mesh(new T.SphereGeometry(0.3, 24, 16), skin); body.scale.set(0.95, 0.85, 1.35); body.position.y = 0.28; body.castShadow = true; inner.add(body);
  const belly = new T.Mesh(new T.SphereGeometry(0.22, 16, 12), mat(T, 'plastic', c.clone().lerp(new T.Color(0xffffff), 0.5))); belly.scale.set(0.9, 0.7, 1.2); belly.position.set(0, 0.2, 0.03); inner.add(belly);
  const head = new T.Mesh(new T.SphereGeometry(0.19, 20, 14), skin); head.scale.set(1, 0.95, 1.15); head.position.set(0, 0.36, 0.38); head.castShadow = true; inner.add(head);
  for (const s of [-1, 1]) {
    const ear = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 0.04, 20), skin); ear.rotation.x = Math.PI / 2; ear.position.set(s * 0.16, 0.55, 0.3); ear.rotation.y = s * 0.3; inner.add(ear);
    const ei = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.045, 16), pink); ei.rotation.x = Math.PI / 2; ei.position.set(s * 0.16, 0.55, 0.305); ei.rotation.y = s * 0.3; inner.add(ei);
    const ey = new T.Mesh(new T.SphereGeometry(0.035, 10, 8), dark); ey.position.set(s * 0.085, 0.42, 0.53); inner.add(ey);
    const foot = new T.Mesh(new T.SphereGeometry(0.07, 10, 8), pink); foot.scale.set(1, 0.6, 1.4); foot.position.set(s * 0.17, 0.04, 0.2); inner.add(foot);
    for (const k of [-1, 1]) { const w = new T.Mesh(new T.CylinderGeometry(0.004, 0.004, 0.3, 4), mat(T, 'matte', 0xdddddd)); w.rotation.z = Math.PI / 2 + k * 0.18; w.position.set(s * 0.2, 0.32 + k * 0.025, 0.58); inner.add(w); }
  }
  const nose = new T.Mesh(new T.SphereGeometry(0.05, 10, 8), pink); nose.position.set(0, 0.35, 0.58); inner.add(nose);
  const curve = new T.CatmullRomCurve3([new T.Vector3(0, 0.16, -0.38), new T.Vector3(0, 0.1, -0.7), new T.Vector3(0.14, 0.08, -0.95), new T.Vector3(0.05, 0.2, -1.1)]);
  const tail = new T.Mesh(new T.TubeGeometry(curve, 14, 0.025, 6), pink); inner.add(tail);
  const tag = nameTag(name, color); tag.position.y = 1.15 + (idx % 4) * 0.4; g.add(tag);
  return { g, inner };
}
function makeCage(r, h) {
  const T = THREE, g = new T.Group(), m = mat(T, 'metal', 0x9aa3ad);
  for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, rod = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, h, 6), m); rod.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); rod.castShadow = true; g.add(rod); }
  for (const y of [0.05, h]) { const ring = new T.Mesh(new T.TorusGeometry(r, 0.04, 6, 24), m); ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring); }
  const top = new T.Mesh(new T.SphereGeometry(r, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(T, 'metal', 0x9aa3ad, { wireframe: true })); top.position.y = h; g.add(top);
  const knob = new T.Mesh(new T.TorusGeometry(0.18, 0.04, 6, 14), m); knob.position.y = h + r + 0.12; g.add(knob);
  return g;
}

function build(S) {
  const T = THREE, sc = S.scene, D = S.data, hi = QUALITY.high;
  S.camera.fov = 42; S.camera.updateProjectionMatrix();
  S.wrap.classList.add('gt-cheese');
  look(S, { bg: 0x3a2a1a, fog: [20, 48], exposure: 1.1, target: [CX, 0, 0], key: { from: [4, 10, 5], size: 16, intensity: 2.8 }, rim: 0.6, fill: 1.2, warm: 0.7 });
  const rm = room(S, { floorY: -0.3, size: 40, floor: 'wood', wall: 0x7a5530, lamp: null });
  // kitchen floor: cream and cheese-yellow checker tiles
  const chk = canvasTex(T, 128, 128, (g, w, h) => { g.fillStyle = '#f3e3b0'; g.fillRect(0, 0, w, h); g.fillStyle = '#e0a93a'; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2); g.strokeStyle = 'rgba(90,50,10,.35)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); });
  chk.wrapS = chk.wrapT = T.RepeatWrapping; chk.repeat.set(16, 16);
  rm.floor.material = mat(T, 'ceramic', 0xffffff, { map: chk });
  const slab = new T.Mesh(new T.CylinderGeometry(1, 1, 0.4, hi ? 72 : 40), mat(T, 'wood', 0xffffff, { map: tex.wood(T, { a: '#9a6a3c', b: '#4e2d14', seed: 9, planks: 0, repeat: [3, 2] }) })); slab.scale.set(A + 1.55, 1, B + 1.55); slab.position.set(CX, -0.1, 0); slab.receiveShadow = true; slab.castShadow = true; sc.add(slab);
  const gingham = canvasTex(T, 64, 64, (g, w, h) => { g.fillStyle = '#fff4dc'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(214,64,58,.55)'; g.fillRect(0, 0, w / 2, h); g.fillRect(0, 0, w, h / 2); g.fillStyle = 'rgba(214,64,58,.45)'; g.fillRect(0, 0, w / 2, h / 2); }); gingham.wrapS = gingham.wrapT = T.RepeatWrapping; gingham.repeat.set(26, 17);
  const felt = new T.Mesh(new T.CylinderGeometry(1, 1, 0.05, hi ? 72 : 40), mat(T, 'cloth', 0xffffff, { map: gingham })); felt.scale.set(A + 1.1, 1, B + 1.1); felt.position.set(CX, 0.1, 0); felt.receiveShadow = true; sc.add(felt);
  const island = new T.Mesh(new T.CylinderGeometry(1, 1, 0.06, hi ? 72 : 40), mat(T, 'matte', 0xffffff, { map: canvasTex(T, 256, 256, (g, w, h) => { g.fillStyle = '#244a78'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(190,225,255,.22)'; g.lineWidth = 1.5; for (let k = 0; k <= 16; k++) { g.beginPath(); g.moveTo(k * 16, 0); g.lineTo(k * 16, h); g.moveTo(0, k * 16); g.lineTo(w, k * 16); g.stroke(); } g.strokeStyle = 'rgba(210,235,255,.5)'; g.lineWidth = 3; for (const [cx, cy, r] of [[70, 80, 26], [190, 170, 34], [60, 200, 16]]) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, cy, r * 0.4, 0, 7); g.stroke(); for (let a = 0; a < 8; a++) { g.beginPath(); g.moveTo(cx + Math.cos(a * 0.785) * r, cy + Math.sin(a * 0.785) * r); g.lineTo(cx + Math.cos(a * 0.785) * (r + 7), cy + Math.sin(a * 0.785) * (r + 7)); g.stroke(); } } }) })); island.scale.set(A - 0.95, 1, B - 0.95); island.position.set(CX, 0.13, 0); island.receiveShadow = true; sc.add(island);
  D.tileGroup = new T.Group(); sc.add(D.tileGroup); D.tilesBuilt = false;
  D.tileMat = {}; for (const t of ['plain', 'cheese', 'build', 'trap']) D.tileMat[t] = mat(T, 'plastic', 0xffffff, { map: tileTex(t) });
  D.tileGeo = roundedBox(T, 1.12, 0.14, 1.12, 0.04);
  // contraption parts
  D.parts = {};
  const grey = mat(T, 'metal', 0x9aa3ad), wood = mat(T, 'wood', 0xc08a52), red = mat(T, 'gloss', 0xe5484d), blue = mat(T, 'gloss', 0x3e7bfa), yellow = mat(T, 'gloss', 0xf5c542);
  const part = (name, x, z) => { const g = new T.Group(); g.position.set(x, TOP, z); g.visible = false; sc.add(g); D.parts[name] = g; return g; };
  const cast = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  { const g = part('crank', CX - 3.0, 0.9);
    g.add(cast(new T.Mesh(roundedBox(T, 0.8, 0.6, 0.8, 0.05), wood))); g.children[0].position.y = 0.3;
    const wheel = new T.Group(); wheel.position.y = 1.05; g.add(wheel); D.crank = wheel;
    const disc = cast(new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 0.12, 28), red)); disc.rotation.x = Math.PI / 2; wheel.add(disc);
    const h = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.5, 8), grey); h.rotation.x = Math.PI / 2; h.position.set(0.38, 0, 0.3); wheel.add(h);
    const knob = new T.Mesh(new T.SphereGeometry(0.14, 12, 10), yellow); knob.position.set(0.38, 0, 0.55); wheel.add(knob); }
  { const g = part('boot', CX - 1.5, 0.9);
    const post = cast(new T.Mesh(roundedBox(T, 0.25, 1.4, 0.25, 0.03), wood)); post.position.y = 0.7; g.add(post);
    const arm = new T.Group(); arm.position.y = 1.3; g.add(arm); D.boot = arm;
    const rod = cast(new T.Mesh(roundedBox(T, 1.2, 0.14, 0.14, 0.03), grey)); rod.position.x = 0.5; arm.add(rod);
    const leg = cast(new T.Mesh(roundedBox(T, 0.34, 0.55, 0.34, 0.06), blue)); leg.position.set(1.1, -0.2, 0); arm.add(leg);
    const foot = cast(new T.Mesh(roundedBox(T, 0.62, 0.22, 0.36, 0.08), mat(T, 'rubber', 0x5c3a1f))); foot.position.set(1.28, -0.55, 0); arm.add(foot);
    arm.rotation.z = 0.9; }
  { const g = part('bucket', CX + 0.1, 0.9);
    const post = cast(new T.Mesh(roundedBox(T, 0.2, 1.9, 0.2, 0.03), wood)); post.position.y = 0.95; g.add(post);
    const piv = new T.Group(); piv.position.set(0, 1.8, 0); g.add(piv); D.bucket = piv;
    const bk = cast(new T.Mesh(new T.CylinderGeometry(0.42, 0.3, 0.55, 20, 1, true), mat(T, 'metal', 0xd0d4da, { side: T.DoubleSide }))); bk.position.set(0.55, -0.1, 0); piv.add(bk);
    const bot = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.05, 20), grey); bot.position.set(0.55, -0.37, 0); piv.add(bot);
    const arm = new T.Mesh(new T.BoxGeometry(0.7, 0.08, 0.08), grey); arm.position.set(0.25, 0.12, 0); piv.add(arm); }
  { const g = part('ball', 0, 0); g.position.y = 0; const b = cast(new T.Mesh(new T.SphereGeometry(0.24, 20, 14), red)); g.add(b); D.ball = g; }
  { const g = part('slide', CX + 0.9, 0);
    const p0 = new T.Vector3(0, 1.6, 0.5), p1 = new T.Vector3(0, 0.4, -2.0), len = p0.distanceTo(p1);
    const ramp = cast(new T.Mesh(roundedBox(T, 0.7, 0.1, len, 0.03), mat(T, 'gloss', 0x4fa86a))); ramp.position.copy(p0).add(p1).multiplyScalar(0.5); ramp.rotation.x = Math.atan2(p0.y - p1.y, p0.z - p1.z) * -1; g.add(ramp);
    for (const s of [-1, 1]) { const rail = cast(new T.Mesh(roundedBox(T, 0.08, 0.2, len, 0.02), wood)); rail.position.copy(ramp.position).add(new T.Vector3(s * 0.38, 0.12, 0)); rail.rotation.copy(ramp.rotation); g.add(rail); }
    const leg = cast(new T.Mesh(roundedBox(T, 0.15, 1.6, 0.15, 0.02), wood)); leg.position.set(0, 0.8, 0.5); g.add(leg);
    D.slide = { p0: p0.clone().add(new T.Vector3(CX + 0.9, TOP + 0.25, 0)), p1: p1.clone().add(new T.Vector3(CX + 0.9, TOP + 0.25, 0)) }; }
  { const g = part('cage', WHEEL_POS[0], WHEEL_POS[2]); const c = makeCage(0.7, 1.2); g.add(c); D.cageBig = g; g.position.y = TOP + 2.6;
    const rope = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 3, 6), grey); rope.position.y = 1.2 + 0.7 + 1.6; c.add(rope); }
  // the cheese wheel
  { const w = new T.Group(); w.position.set(WHEEL_POS[0], TOP + 0.05, WHEEL_POS[2]); sc.add(w); D.wheel = w;
    const body = cast(new T.Mesh(new T.CylinderGeometry(0.95, 0.95, 0.3, 36), mat(T, 'plastic', 0xf2c23c))); body.position.y = 0.15; w.add(body);
    const hole = mat(T, 'matte', 0xb8860b);
    for (const [x, z, r] of [[0.4, 0.2, 0.14], [-0.3, 0.45, 0.1], [-0.1, -0.5, 0.15], [0.5, -0.4, 0.08], [-0.55, -0.1, 0.12]]) { const hh = new T.Mesh(new T.CylinderGeometry(r, r, 0.02, 16), hole); hh.position.set(x, 0.305, z); w.add(hh); } }
  // workshop and kitchen props around the table (shared materials, few meshes)
  { const FL = -0.3, cheeseTex = canvasTex(T, 128, 128, (g, w, h) => { g.fillStyle = '#ffd24a'; g.fillRect(0, 0, w, h); g.fillStyle = '#d99a14'; for (const [x, y, r] of [[28, 30, 14], [90, 40, 10], [60, 88, 16], [108, 104, 9], [20, 100, 8]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }), cheeseM = mat(T, 'plastic', 0xffffff, { map: cheeseTex });
    // toolbox with a handle and a wrench
    const tb = new T.Group(); tb.position.set(-6.4, FL, 4.6); tb.rotation.y = 0.5; sc.add(tb);
    const body = new T.Mesh(roundedBox(T, 2.0, 0.9, 0.9, 0.08), mat(T, 'gloss', 0xd8372f)); body.position.y = 0.45; body.castShadow = true; tb.add(body);
    const lid = new T.Mesh(roundedBox(T, 2.05, 0.18, 0.95, 0.06), mat(T, 'gloss', 0xb82a24)); lid.position.y = 0.98; tb.add(lid);
    const hnd = new T.Mesh(new T.TorusGeometry(0.4, 0.05, 6, 14, Math.PI), mat(T, 'metal', 0xaab2bb)); hnd.position.y = 1.07; tb.add(hnd);
    const latch = new T.Mesh(new T.BoxGeometry(0.2, 0.22, 0.06), mat(T, 'brass', 0xf4c542)); latch.position.set(0, 0.85, 0.48); tb.add(latch);
    const wr = new T.Group(); wr.position.set(-4.7, FL + 0.06, 5.6); wr.rotation.y = 0.9; sc.add(wr);
    const wrh = new T.Mesh(new T.BoxGeometry(1.3, 0.1, 0.18), mat(T, 'metal', 0xaab2bb)); wr.add(wrh);
    for (const sx of [-1, 1]) { const jaw = new T.Mesh(new T.TorusGeometry(0.2, 0.07, 6, 12, Math.PI * 1.5), mat(T, 'metal', 0xaab2bb)); jaw.rotation.x = Math.PI / 2; jaw.position.x = sx * 0.7; wr.add(jaw); }
    // cheese wedges (triangular prisms) and a stack of cheese blocks
    const wedge = new T.CylinderGeometry(0.9, 0.9, 0.7, 3);
    [[9.5, 4.8, 0.3], [11.1, 3.2, 1.2], [-8.4, -3.2, 2.2]].forEach(([x, z, r]) => { const w = new T.Mesh(wedge, cheeseM); w.position.set(x, FL + 0.35, z); w.rotation.y = r; w.castShadow = true; sc.add(w); });
    const blk = roundedBox(T, 1.2, 0.7, 1.2, 0.08); [[10.2, -4.6, 0], [10.4, -4.5, 0.3], [-9.4, 4.4, 0.2]].forEach(([x, z, r], k) => { const b = new T.Mesh(blk, cheeseM); b.position.set(x, FL + 0.35 + (k === 1 ? 0.7 : 0), z); b.rotation.y = r; b.castShadow = true; sc.add(b); });
    // oil can and a big gear lying on the floor
    const oil = new T.Mesh(new T.CylinderGeometry(0.4, 0.4, 0.9, 14), mat(T, 'gloss', 0xe8b43a)); oil.position.set(-8.6, FL + 0.45, 1.2); oil.castShadow = true; sc.add(oil);
    const spout = new T.Mesh(new T.CylinderGeometry(0.06, 0.1, 0.7, 8), mat(T, 'metal', 0xaab2bb)); spout.position.set(-8.3, FL + 1.1, 1.2); spout.rotation.z = -0.9; sc.add(spout);
    const gear = new T.Mesh(new T.CylinderGeometry(0.8, 0.8, 0.12, 10), mat(T, 'plastic', 0xb4bcc6)); gear.position.set(10.6, FL + 0.06, 0.2); sc.add(gear); const ghub = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.16, 12), mat(T, 'matte', 0x3a2a1a)); ghub.position.copy(gear.position); sc.add(ghub);
  }
  D.cages = {}; D.mice = {};
  const die = new T.Mesh(roundedBox(T, 0.9, 0.9, 0.9, 0.12), dieMats()); die.castShadow = true; die.visible = false; sc.add(die); D.die = die;
  D.say = banner(S); D.cap = caption(S); D.seen = -1; D.ready = false; D.cheese = {}; D.shown = new Set(); D.follow = null;
  D.cam = director(S, { pos: OVERVIEW.pos, look: OVERVIEW.look, drift: 0.02 });
  D.hud = { side: el('div', { class: 'a3-pill sus-side' }), msg: el('div', { class: 'a3-pill sus-msg' }), parts: el('div', { class: 'a3-pill mt-parts' }) };
  S.hud.append(D.hud.side, D.hud.msg, D.hud.parts);
}
function ensureTiles(S, v) {
  const D = S.data; if (D.tilesBuilt) return; D.tilesBuilt = true;
  for (let k = 0; k < N; k++) {
    const type = v.types[k], p = slot(k);
    if (type === 'wheel') continue;
    const m = new THREE.Mesh(D.tileGeo, D.tileMat[type]); m.position.set(p[0], TOP - 0.02, p[2]); m.receiveShadow = true; m.castShadow = true; D.tileGroup.add(m);
  }
  const s0 = slot(0), start = new THREE.Mesh(roundedBox(THREE, 1.4, 0.05, 0.4, 0.02), mat(THREE, 'gloss', 0x3fb868)); start.position.set(s0[0], TOP + 0.03, s0[2] + 0.95); D.tileGroup.add(start);
}
function mouseFor(S, id, ctx, v) {
  const D = S.data; if (D.mice[id]) return D.mice[id];
  const mm = makeMouse(colorOf(ctx, id), nameOf(ctx, id), Math.max(0, v.order.indexOf(id))); S.scene.add(mm.g);
  return (D.mice[id] = { ...mm, cur: 0, offs: OFFS[v.order.indexOf(id) % 4], hop: 0 });
}
const place = (m, k, lift = 0) => {
  const i0 = Math.floor(k), f = k - i0, a = slot(i0), b = slot(i0 + 1);
  m.g.position.set(lerp(a[0], b[0], f) + m.offs[0], TOP + lift, lerp(a[2], b[2], f) + m.offs[1]);
  m.g.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
};

function hud(S, v, ctx) {
  const D = S.data, cur = v.current;
  sidePanel(D.hud.side, v, ctx, { title: 'Cheese Chase', sub: `Round ${Math.min(v.round, v.maxRounds)} of ${v.maxRounds}`, score: id => D.cheese[id] ?? v.cheese[id], out: id => D.cagedShown && D.cagedShown[id] });
  msgPanel(D.hud.msg, v.finished ? `${nameOf(ctx, v.winner)} wins!` : v.phase === 'trap' ? `${nameOf(ctx, cur)}: spring the trap?` : `${nameOf(ctx, cur)}: roll the die`,
    v.finished ? 'Last mouse free, or most cheese' : v.phase === 'trap' ? 'Choose a rival on the phone' : D.shown.size < 6 ? 'Land on a build space to add a part' : 'Contraption ready! Land on a trap space');
  morph(D.hud.parts, el('h4', {}, 'Contraption'), PARTS.map(p => el('div', { class: D.shown.has(p) ? 'on' : '' }, el('span', {}, PART_LABEL[p]), el('span', {}, D.shown.has(p) ? 'built' : '...'))));
}

// ---- the queued shows ------------------------------------------------------------------------------------------
const followCam = (S, m, k) => { const D = S.data; D.follow = m; };
async function playMove(S, v, ev, ctx) {
  const D = S.data, id = ev.by, m = D.mice[id], T = v.timing || { roll: 1750, hop: 400, land: 1500 }, name = nameOf(ctx, id), d = ev.roll, die = D.die;
  if (!m) return;
  D.cap(`${name} rolls the die…`);
  D.cam.to({ pos: OVERVIEW.pos, look: OVERVIEW.look, ms: 700 });
  // the die tumbles in the middle of the board
  const up = DIE_UP[d], qFinal = new THREE.Quaternion().setFromEuler(new THREE.Euler(up[0], up[1], up[2])), axis = new THREE.Vector3(0.6, 0.7, 0.4).normalize(), qSpin = new THREE.Quaternion();
  die.visible = true; snd.clack();
  const tumble = T.roll - 450;
  await tween(S, tumble, t => {
    const rest = 1 - t;
    qSpin.setFromAxisAngle(axis, rest * rest * 14);
    die.quaternion.copy(qFinal).premultiply(qSpin);
    die.position.set(CX + (1 - t) * (1 - t) * -2.2, TOP + 0.45 + Math.abs(Math.sin(t * Math.PI * 3.2)) * (1 - t) * 1.6 + 0.05, 0.2 - (1 - t) * 1.4);
    die.scale.setScalar(0.6 + 0.4 * Math.min(1, t * 4));
  }, x => x);
  die.quaternion.copy(qFinal); die.position.set(CX, TOP + 0.5, 0.2);
  D.cap(`${name} rolled a ${d}!`); ctx.sfx.tick(); D.cam.shake(0.01, 150);
  await wait(S, 450);
  die.visible = false;
  // hop, tile by tile, with the camera following
  const base = Math.floor(m.cur / N) * N + ev.from;
  m.cur = base; D.follow = m;
  for (let s = 0; s < d; s++) {
    await tween(S, T.hop, t => { m.cur = base + s + t; place(m, m.cur, Math.sin(t * Math.PI) * 0.45); m.inner.rotation.x = -Math.sin(t * Math.PI) * 0.25; }, x => x);
    m.inner.rotation.x = 0; ctx.sfx.tick();
  }
  m.cur = base + d; place(m, m.cur);
  D.follow = null;
  // landing
  const lt = T.land, t0 = performance.now();
  if (ev.space === 'cheese') {
    D.cheese[id] = (D.cheese[id] || 0) + 1; hud(S, D.v, ctx); snd.ding(); D.cap(`${name} finds cheese!`); D.say('Cheese!', 1000);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.45, 3), mat(THREE, 'plastic', 0xf6d453)); c.rotation.z = Math.PI / 2; S.scene.add(c);
    await tween(S, 1000, t => { c.position.copy(m.g.position); c.position.y += 0.9 + Math.sin(t * Math.PI) * 0.7; c.rotation.y = t * 10; c.scale.setScalar(1 - Math.max(0, t - 0.7) * 3); }, x => x);
    S.scene.remove(c);
  } else if (ev.space === 'build' && ev.note) {
    const name2 = D.v.partNames[D.shown.size] || null;
    if (name2) {
      const g = D.parts[name2], y0 = g.position.y; g.visible = true; D.shown.add(name2); hud(S, D.v, ctx);
      D.cap(`${name} builds the ${PART_LABEL[name2]}! (${D.shown.size} of 6)`); D.say(`${PART_LABEL[name2]}!`, 1100); snd.crack();
      D.cam.to({ pos: [CX - 1, 7.2, 6.2], look: [g.position.x, 0.8, g.position.z], ms: 800 });
      await tween(S, 900, t => { g.position.y = y0 + (1 - t) * 3; g.scale.setScalar(Math.max(0.01, t)); }, easeOutBack);
      g.position.y = y0; g.scale.setScalar(1); D.cam.shake(0.015, 200);
    }
  } else if (ev.space === 'build') D.cap(`${name} lands on a build space, but the contraption is finished`);
  else if (ev.space === 'trap') { D.cap(v.phase === 'trap' ? `${name} is on the trap space and can spring it!` : `A trap space, but the contraption isn't finished yet`); D.say('Trap space!', 1000); snd.alarm && snd.alarm(); }
  else if (ev.space === 'wheel') D.cap(`${name} is on the cheese wheel. Careful!`);
  else D.cap(`${name} lands on a quiet space`);
  const left = lt - (performance.now() - t0); if (left > 0) await wait(S, left);
  D.cam.to({ pos: OVERVIEW.pos, look: OVERVIEW.look, ms: 900 });
}

async function playTrap(S, v, ev, ctx) {
  const D = S.data; D.chain = true;
  const  name = nameOf(ctx, ev.by), vic = nameOf(ctx, ev.target), m = D.mice[ev.target];
  D.cap(`${name} goes for the trap…`); D.say(`${name} springs the trap!`, 1600); snd.rumble();
  for (const p of PARTS) { D.parts[p].visible = true; D.shown.add(p); } hud(S, D.v, ctx);
  D.cam.to({ pos: [CX - 1.2, 6.8, 6.6], look: [CX - 0.8, 0.9, 0.4], ms: 1000 });
  // the victim runs to the cheese wheel if it isn't there already
  if (m && Math.abs((((m.cur % N) + N) % N) - WHEEL) > 0.01) {
    const a = m.g.position.clone(), w = slot(WHEEL);
    await tween(S, 900, t => { m.g.position.set(lerp(a.x, w[0] + m.offs[0], t), TOP + Math.abs(Math.sin(t * Math.PI * 4)) * 0.25, lerp(a.z, w[2] + m.offs[1], t)); });
    m.cur = WHEEL;
  } else await wait(S, 900);
  await wait(S, 300);
  const played = {}, mark = (k, f) => { if (!played[k]) { played[k] = 1; f(); } };
  const bucketPos = new THREE.Vector3(CX + 0.1 + 0.55, TOP + 1.65, 0.9), cageY = TOP + 2.6, w = slot(WHEEL);
  if (m) { m.g.position.set(w[0] + m.offs[0], TOP, w[2] + m.offs[1]); m.g.rotation.y = 0; }
  const K = (T, a, b) => T < a ? 0 : T > b ? 1 : (T - a) / (b - a);
  let stage = -1;
  const say = (i) => { if (i !== stage) { stage = i; D.cap(CHAIN_LINES[i]); } };
  try {
  await tween(S, 9000, (t) => {
    const T = t * 9;
    if (T < 1.6) say(0); else if (T < 2.1) say(1); else if (T < 3.2) say(2); else if (T < 6.2) say(3); else say(4);
    D.crank.rotation.z = -K(T, 0, 1.6) * Math.PI * 6;
    D.boot.rotation.z = lerp(0.9, -0.55, K(T, 1.4, 2.0)); mark('boot', () => setTimeout(snd.crack, 1450));
    D.bucket.rotation.z = lerp(0, 1.5, K(T, 2.0, 3.0));
    const bp = new THREE.Vector3();
    if (T < 3.0) bp.copy(bucketPos);
    else if (T < 3.8) { const k = K(T, 3.0, 3.8); bp.set(lerp(bucketPos.x, D.slide.p0.x, k), lerp(bucketPos.y, D.slide.p0.y, k) + Math.sin(k * Math.PI) * 0.3, lerp(bucketPos.z, D.slide.p0.z, k)); }
    else { const k = K(T, 3.8, 6.2); bp.lerpVectors(D.slide.p0, D.slide.p1, k * k * 0.5 + k * 0.5); }
    D.ball.position.copy(bp); D.ball.rotation.x = T * 6;
    mark('roll', () => setTimeout(snd.rumble, 3000));
    if (T > 3.4 && T < 6.4) { const k = K(T, 3.4, 6.2); D.cam.set([lerp(CX - 1.2, CX + 1.5, k), 6.8 - k * 0.6, lerp(6.6, 5.2, k)], [lerp(CX - 0.8, CX + 1.3, k), 0.9, lerp(0.4, -1.2, k)]); }
    const kc = K(T, 6.2, 6.9); D.cageBig.position.y = lerp(cageY, TOP, kc * kc);
    mark('drop', () => setTimeout(() => { snd.crack(); snd.boing(); D.cam.shake(0.05, 400); }, 6700));
    if (T > 6.9 && T < 7.4) D.cageBig.position.y = TOP + Math.abs(Math.sin((T - 6.9) * 12)) * 0.2 * (1 - K(T, 6.9, 7.4));
    if (T > 8.0) D.cageBig.position.y = lerp(TOP, cageY, K(T, 8.0, 9.0));
    if (T > 6.2 && T < 6.4) D.cam.set([CX + 0.5, 5.6, -0.2], [WHEEL_POS[0], 0.6, WHEEL_POS[2]]);
    if (m) m.g.position.y = TOP + (T > 6.2 && T < 6.9 ? 0 : Math.abs(Math.sin(T * 9)) * 0.15 * (T < 6.2 ? 1 : 0));
  }, x => x);
  } finally { D.chain = false; }
  // the cage stays on the mouse
  D.cagedShown = D.cagedShown || {}; D.cagedShown[ev.target] = true;
  if (!D.cages[ev.target]) { const c = makeCage(0.5, 0.95); c.position.copy(m.g.position); S.scene.add(c); D.cages[ev.target] = c; }
  for (const p of PARTS) { D.parts[p].visible = false; } D.shown.clear(); hud(S, D.v, ctx);
  D.parts.cage.visible = false;
  D.chain = false; D.cap(`${vic} is caged!`); snd.boing();
  D.cam.to({ pos: OVERVIEW.pos, look: OVERVIEW.look, ms: 1000 });
  await wait(S, 1300);
  D.cap('');
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'mousetrap', build, { bg: 0x10201a });
  if (!S) return;
  const D = S.data; D.v = v; ensureTiles(S, v);
  const reset = !D.ready || v.seq < D.seen;
  const ev = v.event, newEv = !reset && ev && ev.seq > D.seen;
  for (const id of v.order) {
    const m = mouseFor(S, id, ctx, v);
    if (reset) { m.cur = v.pos[id]; place(m, m.cur); }
  }
  if (reset) {
    S.queue.clear();
    D.cheese = Object.assign({}, v.cheese); D.shown = new Set(v.parts); D.cagedShown = Object.assign({}, v.caged);
    for (const p of PARTS) D.parts[p].visible = D.shown.has(p);
    for (const id of v.order) if (v.caged[id] && !D.cages[id]) { const c = makeCage(0.5, 0.95); const m = D.mice[id]; c.position.copy(m.g.position); S.scene.add(c); D.cages[id] = c; }
    for (const id of Object.keys(D.cages)) if (!v.caged[id]) { S.scene.remove(D.cages[id]); delete D.cages[id]; }
    D.won = false;
  }
  D.seen = v.seq; D.ready = true;
  if (newEv && ev.type === 'move') S.queue.add(() => playMove(S, D.v, ev, ctx), `m${ev.seq}`);
  else if (newEv && ev.type === 'trap') S.queue.add(() => playTrap(S, D.v, ev, ctx), `t${ev.seq}`);
  if (newEv) { // scores and parts update when the show reaches them, but make sure they catch up if the show was skipped
    S.queue.add(async () => { D.cheese = Object.assign({}, D.v.cheese); hud(S, D.v, ctx); }, `c${ev.seq}`);
  }
  if (v.finished && !D.won) {
    D.won = true;
    S.queue.add(async () => { D.say(`${nameOf(ctx, D.v.winner)} wins!`, 3200); snd.yay(); D.cap(''); D.cam.to({ pos: [CX, 9.5, 6.2], look: OVERVIEW.look, ms: 1400 }); await wait(S, 600); }, 'win');
  }
  if (!v.finished) D.won = false;
  hud(S, v, ctx);
  S.frame = (dt, t) => {
    const vv = D.v;
    D.wheel.rotation.y = t / 3000;
    if (!D.chain) D.ball.position.set(CX + 0.65, TOP + 1.65, 0.9);
    for (const id of vv.order) {
      const m = D.mice[id]; if (!m) continue;
      const c = D.cages[id];
      if (c) { c.position.set(m.g.position.x, TOP, m.g.position.z); }
      // idle: mice breathe and look about
      if (!S.queue.busy || m !== D.follow) m.inner.position.y = Math.sin(t / 400 + vv.order.indexOf(id)) * 0.01;
    }
    if (D.follow) {   // the camera trails the hopping mouse
      const p = D.follow.g.position;
      D.cam.set([p.x * 0.65 + CX * 0.35, 5.6, p.z * 0.65 + 5.8], [p.x, 0.2, p.z * 0.8]);
    }
  };
}
export const resultsBehind = true;

// The trap chain and the victim being caged play before the game-over card.
export const resultsDelay = 9000;
