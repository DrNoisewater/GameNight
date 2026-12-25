// Shh! Grandpa's Napping: TV. A toy bedroom seen from above: a rug with a winding path of coloured tiles from START to the
// fridge, and Grandpa asleep in his bed beside an alarm clock. Everything plays as a queue of readable steps: the spinner
// lands, the mouse hops tile by tile, each alarm press is followed by a held breath before we see if he stirs.
import * as THREE from '../../vendor/three.module.min.js';
import { el, morph } from '../net.js';
import { stage, look, addCss, mat, tex, roundedBox, room, director, tween, wait, caption, banner, canvasTex, QUALITY, lerp, easeOut, easeIn, blob } from './arcade3d-common.js';
import { sidePanel, msgPanel, nameOf, colorOf, S as snd } from './suspense-common.js';

const COL = { red: '#e5484d', blue: '#3e7bfa', green: '#3fb868', yellow: '#f5c542' }, CENTER = { red: 45, blue: 135, green: 225, yellow: 315 };
const SP = 1.6, HOP = 420;
const WHEEL = `<svg viewBox="-1 -1 2 2"><path fill="${COL.red}" d="M0 0V-1A1 1 0 0 1 1 0Z"/><path fill="${COL.blue}" d="M0 0H1A1 1 0 0 1 0 1Z"/><path fill="${COL.green}" d="M0 0V1A1 1 0 0 1 -1 0Z"/><path fill="${COL.yellow}" d="M0 0H-1A1 1 0 0 1 0 -1Z"/></svg>`;
// slots 0 (start) .. 24 (fridge) on a 5 x 5 snake; the board sits left of centre
function slot(i) { const r = Math.floor(i / 5), c0 = i % 5, c = r % 2 ? 4 - c0 : c0; return [(c - 2) * SP + 0.8, 0.08, (2 - r) * SP + 0.3]; }
const HOME = { pos: [2.4, 12.6, 8.8], look: [2.4, 0, -0.1] }, BED = [8.9, 0, 0.2], CLOCK = [6.0, 1.15, 2.5];
const MOOD = ['Grandpa is fast asleep.', 'He is snoring softly...', 'He is stirring...', 'His eyelids are twitching!', 'He is about to wake up!'];

addCss('sd-css', `
.sd-spin { right: 24px; bottom: 24px; width: 200px; text-align: center; font-family: var(--serif); font-size: 24px; font-weight: 800; display: flex; flex-direction: column; align-items: center; gap: 10px; }
.sd-wh { width: 96px; height: 96px; border-radius: 50%; border: 6px solid #fff; position: relative; box-shadow: 0 8px 20px rgba(0,0,0,.5); }
.sd-wh svg { display: block; width: 100%; height: 100%; border-radius: 50%; }
.sd-spinwrap { position: relative; width: 108px; height: 108px; }
.sd-spinwrap::after { content: ''; position: absolute; left: 50%; top: -16px; margin-left: -12px; border: 12px solid transparent; border-top: 26px solid var(--cream); }
.sd-spinwrap::before { content: ''; position: absolute; z-index: 1; left: 36%; top: 36%; width: 28%; height: 28%; border-radius: 50%; background: var(--cream); }
.sd-lab { min-height: 30px; }
.sd-dots { display: flex; gap: 8px; justify-content: center; min-height: 26px; }
.sd-dots i { width: 26px; height: 26px; border-radius: 50%; background: rgba(255,255,255,.2); border: 2px solid rgba(255,255,255,.4); }
.sd-dots i.on { background: var(--gold); border-color: #fff; }
.sd-meter { display: flex; gap: 5px; justify-content: center; width: 100%; }
.sd-meter i { flex: 1; height: 12px; border-radius: 6px; background: rgba(255,255,255,.15); transition: background .4s; }
.sd-meter i.on { background: #6fcf8a; } .sd-meter i.on.hot { background: #f0a53a; } .sd-meter i.on.max { background: #e5484d; }
.sd-mood { font-family: var(--sans); font-size: 16px; font-weight: 600; color: var(--mint); }
`);

const tileCache = new Map();
function tileTex(color, need, label, ink, num) {
  const key = `${color}|${need}|${label}`; if (tileCache.has(key)) return tileCache.get(key);
  const t = canvasTex(THREE, 128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    if (label) { g.fillStyle = ink || '#fff'; g.font = '800 26px sans-serif'; g.textAlign = 'center'; g.fillText(label, w / 2, 76); return; }
    g.fillStyle = 'rgba(255,255,255,.95)';
    for (let k = 0; k < need; k++) { g.beginPath(); g.arc(w / 2 + (k - (need - 1) / 2) * 36, 74, 14, 0, 7); g.fill(); }
    g.font = '800 20px sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.9)'; g.fillText('shh', w / 2, 40);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 4; g.strokeRect(10, 10, w - 20, h - 20);
  });
  tileCache.set(key, t); return t;
}

function makeMouse(color) {
  const T = THREE, g = new T.Group(), body = mat(T, 'gloss', color), cream = mat(T, 'plastic', 0xfff1de), pink = mat(T, 'matte', 0xffa8bd), ink = mat(T, 'gloss', 0x151515);
  const add = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
  const S = (r, n = QUALITY.high ? 20 : 10) => new T.SphereGeometry(r, n, Math.round(n * 0.75));
  add(S(0.36), body, 0, 0.34, 0, 1, 0.9, 1.25); add(S(0.28), cream, 0, 0.28, 0.1, 0.85, 0.7, 1.05);
  add(S(0.23), body, 0, 0.5, 0.42);
  for (const s of [-1, 1]) {
    add(S(0.17, 14), body, s * 0.19, 0.74, 0.36, 1, 1, 0.28); add(S(0.12, 12), pink, s * 0.19, 0.74, 0.4, 1, 1, 0.2);
    add(S(0.045, 10), ink, s * 0.09, 0.55, 0.62); add(S(0.018, 6), mat(T, 'plastic', 0xffffff), s * 0.1, 0.57, 0.655);
    add(S(0.11, 10), cream, s * 0.2, 0.06, 0.2, 1, 0.5, 1.5);
  }
  add(S(0.055, 10), pink, 0, 0.5, 0.66);
  const curve = new T.CatmullRomCurve3([new T.Vector3(0, 0.2, -0.4), new T.Vector3(0, 0.12, -0.7), new T.Vector3(0.15, 0.3, -0.95), new T.Vector3(0.05, 0.5, -1.0)]);
  add(new T.TubeGeometry(curve, 12, 0.03, 6), pink, 0, 0, 0);
  return g;
}

function makeClock() {
  const T = THREE, g = new T.Group(), red = mat(T, 'gloss', 0xe5484d), brass = mat(T, 'brass', 0xf4c542);
  const body = new T.Mesh(new T.CylinderGeometry(0.45, 0.45, 0.34, QUALITY.high ? 32 : 16), red); body.rotation.x = Math.PI / 2; body.castShadow = true; g.add(body);
  const faceT = canvasTex(T, 128, 128, (c, w) => { c.fillStyle = '#fffdf6'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.strokeStyle = '#333'; c.lineWidth = 4; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; c.beginPath(); c.moveTo(64 + Math.sin(a) * 50, 64 - Math.cos(a) * 50); c.lineTo(64 + Math.sin(a) * 58, 64 - Math.cos(a) * 58); c.stroke(); } c.lineWidth = 6; c.beginPath(); c.moveTo(64, 64); c.lineTo(64, 28); c.moveTo(64, 64); c.lineTo(88, 74); c.stroke(); });
  const face = new T.Mesh(new T.CircleGeometry(0.36, 28), new T.MeshBasicMaterial({ map: faceT })); face.position.z = 0.175; g.add(face);
  for (const s of [-1, 1]) { const bell = new T.Mesh(new T.SphereGeometry(0.17, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), brass); bell.position.set(s * 0.3, 0.38, 0); bell.rotation.z = -s * 0.5; bell.castShadow = true; g.add(bell); const leg = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 0.24, 8), brass); leg.position.set(s * 0.28, -0.42, 0); leg.rotation.z = s * 0.4; g.add(leg); }
  const hammer = new T.Mesh(new T.SphereGeometry(0.06, 8, 6), brass); hammer.position.set(0, 0.54, 0); g.add(hammer); g.userData.hammer = hammer;
  const knob = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.08, 12), brass); knob.position.set(0, 0.55, -0.1); g.add(knob);
  return g;
}

function build(S) {
  const T = THREE, sc = S.scene, D = S.data;
  S.camera.fov = 44; S.camera.updateProjectionMatrix();
  S.wrap.classList.add('gt-sleepy');
  look(S, { bg: 0x120e2c, fog: [16, 40], exposure: 1.0, target: [3.4, 0, 0.3], key: { from: [-3, 9, 5], size: 20, intensity: 2.2, color: new T.Color(0xa9b8ff) }, rim: 1.0, fill: 1.0, warm: 0.2 });
  const rm = room(S, { floorY: -0.02, size: 34, floor: 'wood', wall: 0x2a2150 });
  rm.floor.material.color.set(0x8a6c60);
  D.cam = director(S, { pos: HOME.pos, look: HOME.look, drift: 0.02 });
  // rug + the path
  const rugBorder = new T.Mesh(new T.PlaneGeometry(10.6, 10.4), mat(T, 'cloth', 0xf0c871)); rugBorder.rotation.x = -Math.PI / 2; rugBorder.position.set(0.8, 0.005, 0.3); rugBorder.receiveShadow = true; sc.add(rugBorder);
  const rug = new T.Mesh(new T.PlaneGeometry(10.1, 9.9), mat(T, 'cloth', 0xb58ad8, { map: tex.carpet(T, { a: '#4b3a73', b: '#37285a', repeat: [4, 4] }) })); rug.rotation.x = -Math.PI / 2; rug.position.set(0.8, 0.012, 0.3); rug.receiveShadow = true; sc.add(rug);
  D.tileGroup = new T.Group(); sc.add(D.tileGroup);
  // the fridge
  const fr = new T.Group(), fridge = mat(T, 'gloss', 0xe8f1f5), grey = mat(T, 'metal', 0x9aa6b2);
  const fb = new T.Mesh(roundedBox(T, 1.9, 3.0, 1.5, 0.14), fridge); fb.position.y = 1.5; fb.castShadow = fb.receiveShadow = true; fr.add(fb);
  const fdoor = new T.Group(); fdoor.position.set(-0.95, 1.5, 0.76); fr.add(fdoor); D.fdoor = fdoor;
  const door = new T.Mesh(roundedBox(T, 1.8, 2.9, 0.1, 0.05), fridge); door.position.x = 0.9; fdoor.add(door);
  const hd = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 1.0, 10), grey); hd.position.set(1.55, 0.3, 0.12); fdoor.add(hd);
  const glow = new T.Mesh(new T.PlaneGeometry(1.7, 2.8), new T.MeshBasicMaterial({ color: 0xfff3c4 })); glow.position.set(0, 1.5, 0.72); glow.visible = false; fr.add(glow); D.fglow = glow;
  for (const [c, x, y] of [[0xe5484d, -0.3, 2.3], [0x3e7bfa, 0.1, 2.0], [0xf5c542, 0.35, 2.4]]) { const mg = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.05, 12), mat(T, 'plastic', c)); mg.rotation.x = Math.PI / 2; mg.position.set(x, y, 0.84); fdoor.add(mg); mg.position.x += 0.9; }
  const fp = slot(24); fr.position.set(fp[0] + 0.2, 0, fp[2] - 1.9); sc.add(fr); D.fridge = fr;
  // Grandpa's bed
  const bed = new T.Group(); bed.position.set(...BED); sc.add(bed); D.bed = bed;
  const woodM = mat(T, 'wood', 0xa56a3a, { map: tex.wood(T, { a: '#a56a3a', b: '#6a4120', seed: 5 }) });
  const frame = new T.Mesh(roundedBox(T, 3.9, 0.6, 6.2, 0.16), woodM); frame.position.y = 0.3; frame.castShadow = frame.receiveShadow = true; bed.add(frame);
  const hb = new T.Mesh(roundedBox(T, 4.0, 1.6, 0.3, 0.12), woodM); hb.position.set(0, 0.9, -3.15); hb.castShadow = true; bed.add(hb);
  const mattress = new T.Mesh(roundedBox(T, 3.5, 0.45, 5.8, 0.18), mat(T, 'cloth', 0xfaf4e6)); mattress.position.y = 0.78; mattress.receiveShadow = true; bed.add(mattress);
  const pillow = new T.Mesh(roundedBox(T, 2.3, 0.4, 1.35, 0.18), mat(T, 'cloth', 0xffffff)); pillow.position.set(0, 1.18, -2.2); pillow.castShadow = true; bed.add(pillow);
  const quilt = canvasTex(T, 128, 128, (g, w, h) => { // patchwork squares with stitching and little stars
    const cols = ['#4a7bd0', '#e8a23a', '#7a5ac8', '#4aa88a']; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { g.fillStyle = cols[(a + b * 2) % 4]; g.fillRect(a * 32, b * 32, 32, 32); }
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.setLineDash([4, 4]); for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * 32, 0); g.lineTo(k * 32, h); g.moveTo(0, k * 32); g.lineTo(w, k * 32); g.stroke(); } g.setLineDash([]);
    g.fillStyle = 'rgba(255,248,210,.85)'; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { if ((a + b) % 2) continue; g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 4 : 9, an = k * Math.PI / 5 - Math.PI / 2; g.lineTo(a * 32 + 16 + Math.cos(an) * r, b * 32 + 16 + Math.sin(an) * r); } g.closePath(); g.fill(); }
  });
  quilt.wrapS = quilt.wrapT = T.RepeatWrapping; quilt.repeat.set(3, 3);
  const blanket = new T.Mesh(roundedBox(T, 3.45, 0.7, 3.5, 0.3), (() => { const top = mat(T, 'cloth', 0xffffff, { map: quilt }), side = mat(T, 'cloth', 0x8a7fd0); return [side, side, top, side, side, side]; })()); blanket.position.set(0, 1.25, 0.95); blanket.castShadow = true; bed.add(blanket); D.blanket = blanket;
  const fold = new T.Mesh(roundedBox(T, 3.5, 0.2, 0.6, 0.09), mat(T, 'cloth', 0xfff6e0)); fold.position.set(0, 1.62, -0.75); bed.add(fold);
  // Grandpa: head faces the ceiling; features sit on the +y side of the head
  const head = new T.Group(); head.position.set(0, 1.55, -2.1); bed.add(head); D.head = head;
  const skin = mat(T, 'matte', 0xf3bd98);
  const face = new T.Mesh(new T.SphereGeometry(0.8, 28, 22), skin); face.scale.set(1, 0.92, 1); face.castShadow = true; head.add(face);
  const nose = new T.Mesh(new T.SphereGeometry(0.21, 16, 12), mat(T, 'matte', 0xe8a283)); nose.position.set(0, 0.8, 0.12); nose.scale.set(1, 0.85, 1.25); head.add(nose);
  const white = mat(T, 'cloth', 0xf6f4ee);
  for (const s of [-1, 1]) {
    const stache = new T.Mesh(new T.CapsuleGeometry(0.1, 0.45, 6, 10), white); stache.rotation.z = Math.PI / 2; stache.rotation.y = s * 0.3; stache.position.set(s * 0.26, 0.66, 0.42); head.add(stache);
    const hair = new T.Mesh(new T.SphereGeometry(0.28, 12, 10), white); hair.position.set(s * 0.78, 0.1, -0.15); hair.scale.set(0.7, 0.9, 1); head.add(hair);
    const ear = new T.Mesh(new T.SphereGeometry(0.17, 10, 8), skin); ear.position.set(s * 0.84, 0.05, 0.1); ear.scale.set(0.5, 1, 0.8); head.add(ear);
    const cheek = new T.Mesh(new T.SphereGeometry(0.15, 10, 8), mat(T, 'matte', 0xf29aa0)); cheek.position.set(s * 0.5, 0.6, 0.35); cheek.scale.set(1, 0.4, 1); head.add(cheek);
  }
  D.eyes = [];
  for (const s of [-1, 1]) {
    const eg = new T.Group(); eg.position.set(s * 0.3, 0.72, -0.25); eg.rotation.x = -0.2; head.add(eg);
    const lid = new T.Mesh(new T.TorusGeometry(0.12, 0.028, 8, 16, Math.PI), mat(T, 'matte', 0x3a2a22)); lid.rotation.x = Math.PI / 2; lid.rotation.z = Math.PI; eg.add(lid);
    const ball = new T.Mesh(new T.SphereGeometry(0.15, 14, 10), mat(T, 'plastic', 0xffffff)); ball.scale.y = 0.01; ball.visible = false; eg.add(ball);
    const pup = new T.Mesh(new T.SphereGeometry(0.07, 10, 8), mat(T, 'gloss', 0x111111)); pup.position.set(0, 0.11, 0); ball.add(pup);
    const brow = new T.Mesh(new T.CapsuleGeometry(0.045, 0.28, 4, 8), white); brow.rotation.z = Math.PI / 2; brow.position.set(0, 0.04, -0.2); eg.add(brow);
    D.eyes.push({ eg, lid, ball, brow, s });
  }
  const mouth = new T.Mesh(new T.SphereGeometry(0.12, 12, 8), mat(T, 'matte', 0x6a2a2a)); mouth.position.set(0, 0.62, 0.6); mouth.scale.set(1.2, 0.3, 0.8); head.add(mouth); D.mouth = mouth;
  const cap = new T.Mesh(new T.ConeGeometry(0.82, 1.7, 20), mat(T, 'cloth', 0x4a7bd0)); cap.rotation.x = -Math.PI / 2 - 0.15; cap.position.set(0, 0.45, -1.0); cap.castShadow = true; head.add(cap);
  const brim = new T.Mesh(new T.TorusGeometry(0.8, 0.14, 10, 24), mat(T, 'cloth', 0xffffff)); brim.rotation.x = Math.PI / 2 - 0.3; brim.position.set(0, 0.4, -0.2); head.add(brim);
  const pom = new T.Mesh(new T.SphereGeometry(0.2, 12, 10), mat(T, 'cloth', 0xffffff)); pom.position.set(0, 0.05, -1.95); head.add(pom);
  D.arms = [];
  for (const s of [-1, 1]) { const arm = new T.Mesh(new T.CapsuleGeometry(0.2, 0.9, 6, 10), skin); arm.position.set(s * 1.55, 1.15, -0.7); arm.rotation.z = s * 1.2; arm.castShadow = true; bed.add(arm); D.arms.push(arm); }
  // nightstand, clock and lamp
  const ns = new T.Mesh(roundedBox(T, 1.6, 1.2, 1.6, 0.12), woodM); ns.position.set(CLOCK[0], 0.6, CLOCK[2]); ns.castShadow = ns.receiveShadow = true; sc.add(ns);
  D.clock = makeClock(); D.clock.position.set(CLOCK[0], CLOCK[1] + 0.75, CLOCK[2]); sc.add(D.clock);
  D.clock.rotation.x = -0.9;
  const lampBase = new T.Mesh(new T.CylinderGeometry(0.12, 0.2, 0.9, 12), mat(T, 'ceramic', 0xf5c542)); lampBase.position.set(CLOCK[0] + 3.0, 0.6, CLOCK[2] - 2.2); sc.add(lampBase);
  const shade = new T.Mesh(new T.CylinderGeometry(0.28, 0.5, 0.55, 20, 1, true), new T.MeshBasicMaterial({ color: 0xffdc9a, side: T.DoubleSide })); shade.position.set(CLOCK[0] + 3.0, 1.35, CLOCK[2] - 2.2); sc.add(shade);
  if (QUALITY.high) { const pl = new T.PointLight(0xffc27a, 6, 8, 2); pl.position.set(CLOCK[0] + 3.0, 1.3, CLOCK[2] - 2.2); sc.add(pl); D.lampLight = pl; }
  { // night dressing: warm lamp pool, a cool patch of moonlight through the window, a teddy and slippers
    const pool = canvasTex(T, 128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,200,120,.75)'); r.addColorStop(0.5, 'rgba(255,170,80,.28)'); r.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
    const lp = new T.Mesh(new T.PlaneGeometry(7, 7), new T.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); lp.rotation.x = -Math.PI / 2; lp.position.set(CLOCK[0] + 3.0, 0.03, CLOCK[2] - 2.2); sc.add(lp);
    const win = canvasTex(T, 128, 160, (g, w, h) => { g.fillStyle = 'rgba(170,195,255,.9)'; for (const [x, y] of [[6, 6], [68, 6], [6, 84], [68, 84]]) g.fillRect(x, y, 54, 70); const r = g.createLinearGradient(0, 0, 0, h); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
    const wp = new T.Mesh(new T.PlaneGeometry(3.4, 4.2), new T.MeshBasicMaterial({ map: win, transparent: true, opacity: 0.34, depthWrite: false, blending: T.AdditiveBlending, fog: false })); wp.rotation.set(-Math.PI / 2, 0, 0.5); wp.position.set(-6.4, 0.03, -2.2); sc.add(wp);
    const fur = mat(T, 'cloth', 0xb98152), cream = mat(T, 'cloth', 0xe8c9a0), tb = new T.Group(); tb.position.set(-6.2, 0, 3.0); tb.rotation.y = 0.6; sc.add(tb);
    const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new T.Mesh(new T.SphereGeometry(r, 12, 9), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; tb.add(o); return o; };
    ball(0.5, fur, 0, 0.5, 0, 1, 1.1, 0.9); ball(0.34, cream, 0, 0.45, 0.35, 1, 1.1, 0.5); ball(0.38, fur, 0, 1.2, 0.05); ball(0.17, cream, 0, 1.12, 0.38, 1, 0.8, 0.8); ball(0.05, mat(T, 'gloss', 0x1a1210), 0, 1.16, 0.52);
    for (const s of [-1, 1]) { ball(0.14, fur, s * 0.3, 1.5, 0, 1, 1, 0.6); ball(0.045, mat(T, 'gloss', 0x1a1210), s * 0.14, 1.28, 0.34); ball(0.17, fur, s * 0.5, 0.75, 0.1, 0.8, 1.2, 0.8); ball(0.19, fur, s * 0.3, 0.12, 0.25, 1, 0.7, 1.4); }
    const slip = mat(T, 'cloth', 0x4a7bd0); for (const z of [-0.5, 0.5]) { const sl = new T.Mesh(new T.SphereGeometry(0.28, 12, 8), slip); sl.scale.set(0.75, 0.45, 1.5); sl.position.set(6.3, 0.14, z + 1.2); sl.castShadow = true; sc.add(sl); }
  }
  // toys on the floor
  [[-4.6, 4.6, 0xe5484d, 0.5], [-3.9, 5.1, 0x3fb868, 0.4], [-4.2, 4.2, 0xf5c542, 0.45]].forEach(([x, z, c, s], k) => { const b = new T.Mesh(roundedBox(T, s, s, s, 0.06), mat(T, 'plastic', c)); b.position.set(x, s / 2, z); b.rotation.y = k * 0.7; b.castShadow = true; sc.add(b); });
  // current-player ring, Z's, particles
  D.ring = new T.Mesh(new T.RingGeometry(0.5, 0.62, 32), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false })); D.ring.rotation.x = -Math.PI / 2; sc.add(D.ring);
  const zt = canvasTex(T, 64, 64, (g, w) => { g.fillStyle = '#fff'; g.font = '800 50px sans-serif'; g.textAlign = 'center'; g.fillText('Z', w / 2, 50); });
  D.zs = Array.from({ length: 3 }, () => { const sp = new T.Sprite(new T.SpriteMaterial({ map: zt, transparent: true, opacity: 0.9, depthWrite: false })); sc.add(sp); return sp; });
  D.conf = Array.from({ length: QUALITY.high ? 36 : 16 }, (_, k) => { const m = new T.Mesh(new T.BoxGeometry(0.14, 0.03, 0.2), new T.MeshBasicMaterial({ color: [0xe5484d, 0x3e7bfa, 0x3fb868, 0xf5c542][k % 4] })); m.visible = false; sc.add(m); return { m, vx: 0, vy: 0, vz: 0, life: 0 }; });
  D.mice = {}; D.say = banner(S); D.cap = caption(S); D.stir = 0; D.eyeOpen = 0; D.wakeT = 0; D.clockPush = 0; D.ringing = 0;
  D.hud = { side: el('div', { class: 'a3-pill sus-side' }), msg: el('div', { class: 'a3-pill sus-msg', style: { bottom: 'auto', top: '24px', width: '360px', right: 'auto', left: '50%', transform: 'translateX(-50%)' } }), spin: el('div', { class: 'a3-pill sd-spin' }) };
  D.wheel = el('div', { class: 'sd-wh', html: WHEEL }); D.wlab = el('div', { class: 'sd-lab' }, 'Spin!'); D.wdots = el('div', { class: 'sd-dots' });
  D.meter = el('div', { class: 'sd-meter' }, Array.from({ length: 5 }, () => el('i'))); D.mood = el('div', { class: 'sd-mood' }, MOOD[0]);
  D.hud.spin.append(el('div', { class: 'sd-spinwrap' }, D.wheel), D.wlab, D.wdots, D.meter, D.mood);
  S.hud.append(D.hud.side, D.hud.spin);
  D.wrot = 0; D.seen = -1; D.ready = false;
}

function ensureTiles(S, v) {
  const D = S.data; if (D.tilesDone) return; D.tilesDone = true;
  const T = THREE, geo = roundedBox(T, SP - 0.14, 0.16, SP - 0.14, 0.06), decal = new T.PlaneGeometry(SP - 0.4, SP - 0.4);
  for (let i = 0; i <= 24; i++) {
    const p = slot(i), start = i === 0, end = i === 24;
    const base = start ? 0x9a8fc4 : end ? 0xeef4f7 : new T.Color(COL[v.path[i - 1].color]);
    const m = new T.Mesh(geo, mat(T, 'gloss', base)); m.position.set(p[0], 0.08, p[2]); m.castShadow = m.receiveShadow = true; D.tileGroup.add(m);
    const d = new T.Mesh(decal, new T.MeshBasicMaterial({ map: start ? tileTex('#fff', 0, 'START', '#fff') : end ? tileTex('#fff', 0, 'FRIDGE', '#445') : tileTex('#fff', v.path[i - 1].need), transparent: true, depthWrite: false }));
    d.rotation.x = -Math.PI / 2; d.position.set(p[0], 0.165, p[2]); D.tileGroup.add(d);
  }
}
function mouseFor(S, id, ctx, v) {
  const D = S.data; if (D.mice[id]) return D.mice[id];
  const g = makeMouse(colorOf(ctx, id)); S.scene.add(g); g.scale.setScalar(1.2);
  const k = v.order.indexOf(id);
  return (D.mice[id] = { g, at: 0, busy: false, offs: [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]][k % 4], color: colorOf(ctx, id), sc: 1.2 });
}
const spot = (m, i) => { const p = slot(i); return [p[0] + m.offs[0], p[1] + 0.09, p[2] + m.offs[1]]; };

function setStir(D, n) {
  D.stir = n;
  D.meter.childNodes.forEach((c, i) => { c.className = i <= n ? `on${n >= 4 ? ' max' : n >= 3 ? ' hot' : ''}` : ''; });
  morph(D.mood, MOOD[n]);
}
function spinWheel(D, color) { const want = (360 - CENTER[color]) % 360, d = ((want - D.wrot) % 360 + 360) % 360; D.wrot += 360 * 4 + d; D.wheel.style.transition = 'transform 2s cubic-bezier(.12,.7,.18,1)'; D.wheel.style.transform = `rotate(${D.wrot}deg)`; }
const idleCaption = (D, ctx) => { const v = D.v; D.cap(v.finished || v.ending ? '' : v.phase === 'spin' ? `${nameOf(ctx, v.current)}: tap the wheel on your phone` : `${nameOf(ctx, v.current)}: press the alarm ${v.need - v.done} more time${v.need - v.done === 1 ? '' : 's'}`); };

function confetti(D, x, z) { for (const c of D.conf) { c.life = 1.6; c.m.visible = true; c.m.position.set(x + (Math.random() - 0.5), 0.5, z + (Math.random() - 0.5)); c.vx = (Math.random() - 0.5) * 6; c.vz = (Math.random() - 0.5) * 6; c.vy = 5 + Math.random() * 5; } }

async function playMove(S, v, ev, ctx) {
  const D = S.data, m = D.mice[ev.by], name = nameOf(ctx, ev.by), col = colorOf(ctx, ev.by);
  D.cap(`${name} spins the wheel...`); morph(D.wlab, '...');
  D.cam.to({ pos: HOME.pos, look: HOME.look, ms: 700 });
  spinWheel(D, ev.color); snd.rattle?.();
  await wait(S, 2000);
  D.wlab.textContent = ev.color.toUpperCase(); D.wlab.style.color = COL[ev.color]; D.say(`${ev.color.toUpperCase()}!`, 1100); snd.ding();
  await wait(S, 500);
  D.cap(`${name} tiptoes to the next ${ev.color} space`);
  m.busy = true;
  for (let k = ev.from + 1; k <= ev.to; k++) {
    const a = k - 1 === m.at ? spot(m, m.at) : spot(m, k - 1), b = spot(m, k), ry = Math.atan2(b[0] - a[0], b[2] - a[2]);
    D.cam.to({ pos: [b[0] * 0.55 + 2.0, 9.2, b[2] * 0.45 + 6.6], look: [b[0] * 0.75 + 0.8, 0, b[2] * 0.75], ms: HOP * 1.4 });
    m.g.rotation.y = ry;
    await tween(S, HOP, e => { m.g.position.set(lerp(a[0], b[0], e), a[1] + Math.sin(e * Math.PI) * 0.6, lerp(a[2], b[2], e)); const sq = Math.sin(e * Math.PI); m.g.scale.set(m.sc * (1 - sq * 0.06), m.sc * (1 + sq * 0.12), m.sc * (1 - sq * 0.06)); }, x => x);
    m.at = k; if (k < ev.to) snd.tick?.();
  }
  m.busy = false; m.g.scale.setScalar(m.sc);
  if (ev.to >= v.fridge) { // the fridge: door swings open, light, confetti, little dance
    D.cap(''); D.cam.to({ pos: [fridgeX() + 0.4, 6.2, fridgeZ() + 5.0], look: [fridgeX(), 1.2, fridgeZ() - 0.6], ms: 1000 });
    await wait(S, 500); snd.ding();
    D.fglow.visible = true; await tween(S, 700, e => { D.fdoor.rotation.y = -e * 1.7; });
    snd.yay(); D.say(`${name} reached the fridge!`, 3800); confetti(D, fridgeX(), fridgeZ());
    m.busy = true; const b = spot(m, ev.to);
    for (let j = 0; j < 3; j++) await tween(S, 350, e => { m.g.position.set(b[0], b[1] + Math.sin(e * Math.PI) * 0.9, b[2]); m.g.rotation.y += 0.25; }, x => x);
    m.busy = false; await wait(S, 1200); return;
  }
  await wait(S, 250);
  D.cam.to({ pos: HOME.pos, look: HOME.look, ms: 800 });
  idleCaption(D, ctx);
}
const fridgeX = () => slot(24)[0] + 0.2, fridgeZ = () => slot(24)[2] - 1.9;

const CLOSE = { pos: [6.2, 5.6, 6.0], look: [7.4, 1.0, -0.6] };
async function playPress(S, v, ev, ctx) {
  const D = S.data, name = nameOf(ctx, ev.by);
  D.cap(`${name} presses the alarm button... (${ev.n} of ${ev.need})`);
  D.cam.to({ ...CLOSE, ms: 800 });
  if (performance.now() - (D.livePressAt || 0) > 2500) { D.clockPush = 1; snd.alarm(); await wait(S, 350); } // (a human's press was already shown the moment they tapped)
  await wait(S, 600 + v.stir * 80); // the held breath: Grandpa's face is all we watch
  setStir(D, v.stir);
  D.cap(ev.n >= ev.need ? `Phew! ${name} is done.` : 'Phew... he is still asleep.'); D.puff = 1;
  await wait(S, 450);
  if (ev.n >= ev.need) { D.cam.to({ pos: HOME.pos, look: HOME.look, ms: 800 }); await wait(S, 300); }
  idleCaption(D, ctx);
}
async function playWake(S, v, ev, ctx) {
  const D = S.data, name = nameOf(ctx, ev.by), m = D.mice[ev.by];
  D.cap(`${name} presses the alarm button...`); D.cam.to({ ...CLOSE, ms: 700 });
  if (performance.now() - (D.livePressAt || 0) > 2500) { D.clockPush = 1; await wait(S, 350); }
  await wait(S, 800); // the longest breath
  D.ringing = 1.6; snd.alarm(); setTimeout(() => snd.alarm(), 350);
  await wait(S, 450);
  D.wakeT = 1; D.say('HE WOKE UP!', 2400); snd.wake(); D.cam.shake(0.2, 800); D.cap(`${name} is sent back to the start!`); setStir(D, 0);
  await wait(S, 1100);
  m.busy = true; const from = m.g.position.clone();
  await tween(S, 700, e => { m.g.scale.setScalar(m.sc * (e < 0.6 ? 1 + e * 0.9 : (1 - e) * 3.2)); }, x => x);
  m.at = 0; const s0 = spot(m, 0); m.g.position.set(...s0); m.g.rotation.y = 0; snd.pop();
  await tween(S, 450, e => { m.g.scale.setScalar(Math.max(0.01, m.sc * e)); m.g.position.y = s0[1] + Math.sin(e * Math.PI) * 0.4; }, x => x);
  m.busy = false; m.g.scale.setScalar(m.sc);
  D.wakeT = 0.9; await wait(S, 900);
  D.cam.to({ pos: HOME.pos, look: HOME.look, ms: 900 }); await wait(S, 400);
  idleCaption(D, ctx);
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'sleepydad', build, { bg: 0x1d1730 });
  if (!S) return;
  const D = S.data; D.v = v; ensureTiles(S, v);
  if (S.fresh || !D.live) {
    D.live = true;
    ctx.onLive?.('sleepydad-tv', (d) => { if (d && d.k === 'sd-press') { D.livePressAt = performance.now(); D.clockPush = 1; D.cam.to({ ...CLOSE, ms: 800 }); snd.alarm(); } });
    S.dispose = () => ctx.onLive?.('sleepydad-tv', null);
  }
  const reset = !D.ready || v.seq < D.seen;
  for (const id of v.order) { const m = mouseFor(S, id, ctx, v); if (reset) { m.at = v.pos[id]; m.busy = false; m.g.scale.setScalar(m.sc); } }
  if (reset) { S.queue.clear(); setStir(D, v.stir); D.fdoor.rotation.y = 0; D.fglow.visible = false; D.cam.set(HOME.pos, HOME.look); D.wakeT = 0; }
  else {
    const ev = v.event;
    if (ev && ev.seq > D.seen) {
      const snap = v;
      S.queue.add(() => ev.type === 'move' ? playMove(S, snap, ev, ctx) : ev.type === 'press' ? playPress(S, snap, ev, ctx) : playWake(S, snap, ev, ctx), `e${ev.seq}`);
    }
  }
  D.seen = v.seq; D.ready = true;
  sidePanel(D.hud.side, v, ctx, { title: "Grandpa's Napping", sub: `Round ${Math.min(v.round, v.maxRounds)}`, score: id => v.pos[id] >= v.fridge ? 'WIN' : v.pos[id] });
  morph(D.wdots, v.phase === 'press' && !v.ending && !v.finished ? Array.from({ length: v.need }, (_, i) => el('i', { class: i < v.done ? 'on' : '' })) : null);
  if (!S.queue.busy) { D.wlab.style.color = ''; morph(D.wlab, v.finished || v.ending ? '' : v.phase === 'spin' ? 'Spin!' : 'Shhh...'); idleCaption(D, ctx); }
  S.frame = (dt, t) => {
    const vv = D.v;
    for (const id of vv.order) {
      const m = D.mice[id]; if (!m || m.busy) continue;
      const p = spot(m, m.at); m.g.position.set(p[0], p[1] + Math.abs(Math.sin(t / 700 + m.at)) * 0.03, p[2]);
    }
    // ring under whoever's turn it is
    const cm = vv.current && D.mice[vv.current];
    D.ring.visible = !!cm && !vv.finished && !vv.ending;
    if (cm) { D.ring.position.set(cm.g.position.x, 0.19, cm.g.position.z); D.ring.material.color.set(cm.color); D.ring.scale.setScalar(1 + Math.sin(t / 250) * 0.08); }
    // grandpa: breathing, snoring, twitching eyelids, startle
    const w = D.wakeT > 0 ? (D.wakeT = Math.max(0, D.wakeT - dt * 0.4)) : 0;
    const br = Math.sin(t / 900);
    D.blanket.scale.y = 1 + br * 0.045; D.blanket.position.y = 1.25 + br * 0.03;
    D.mouth.scale.set(1.2 + (br > 0 ? br * 0.4 : 0), 0.3 + (br > 0 ? br * 0.3 : 0) + w * 0.9, 0.8);
    D.head.rotation.z = Math.sin(t / 1300) * 0.03 + (D.stir >= 3 ? Math.sin(t / 90) * 0.012 * D.stir : 0);
    D.head.position.y = 1.55 + w * 0.5; D.head.rotation.x = -w * 0.5;
    D.bed.position.x = BED[0] + (w > 0.3 ? Math.sin(t / 28) * 0.06 * w : 0);
    const target = w > 0.05 ? 1 : D.stir >= 4 ? 0.3 + 0.2 * Math.sin(t / 150) ** 2 : D.stir === 3 ? (Math.sin(t / 260) > 0.75 ? 0.18 : 0) : 0;
    D.eyeOpen = lerp(D.eyeOpen, target, Math.min(1, dt * 10));
    D.eyes.forEach((e, k) => { const o = k === 0 || D.stir >= 4 || w > 0.05 ? D.eyeOpen : D.eyeOpen * 0.5; e.ball.visible = o > 0.04; e.ball.scale.y = Math.max(0.01, o); e.lid.visible = o < 0.35; e.brow.position.y = 0.04 + (D.stir >= 3 ? 0.03 : 0) + w * 0.12; e.brow.rotation.y = e.s * (0.1 + D.stir * 0.06); });
    D.arms.forEach((a, k) => { a.rotation.z = (k ? 1 : -1) * (1.2 + w * 0.8); a.position.y = 1.15 + w * 0.7; });
    D.puff = Math.max(0, (D.puff || 0) - dt * 2);
    D.zs.forEach((z, k) => { const ph = ((t / (2800 - D.stir * 300)) + k / 3) % 1; z.position.set(BED[0] + 0.5 + ph * 0.9, 3.0 + ph * 1.7, BED[2] - 2.1); z.material.opacity = w > 0 ? 0 : 0.9 * (1 - ph) * (1 + D.puff * 0.3); z.scale.setScalar((0.55 + ph * 0.7) * (1 + D.stir * 0.1 + D.puff * 0.3)); });
    // clock: pressed down, ringing
    D.clockPush = Math.max(0, D.clockPush - dt * 3); D.ringing = Math.max(0, D.ringing - dt);
    const ck = D.clock; ck.position.y = CLOCK[1] + 0.75 - Math.sin(D.clockPush * Math.PI) * 0.12;
    ck.rotation.z = D.ringing > 0 ? Math.sin(t / 22) * 0.2 : 0; ck.userData.hammer.position.x = D.ringing > 0 ? Math.sin(t / 25) * 0.25 : 0;
    ck.scale.setScalar(1 + (D.ringing > 0 ? 0.08 * Math.sin(t / 30) : 0));
    for (const c of D.conf) { if (c.life <= 0) continue; c.life -= dt; c.vy -= 11 * dt; c.m.position.x += c.vx * dt; c.m.position.y += c.vy * dt; c.m.position.z += c.vz * dt; c.m.rotation.x += dt * 8; c.m.rotation.z += dt * 5; if (c.life <= 0 || c.m.position.y < 0.05) { c.life = 0; c.m.visible = false; } }
  };
}
