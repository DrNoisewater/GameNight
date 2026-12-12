// Shh! Grandpa's Napping: TV. A winding hallway of coloured tiles from the bedroom to the fridge, with a dozing 3D grandpa.
import * as THREE from '../../vendor/three.module.min.js';
import { el, put } from '../net.js';
import { stage, lights, canvasTex, lambert, banner, addCss, lerp } from './arcade3d-common.js';
import { sidePanel, msgPanel, nameOf, colorOf, S as snd } from './suspense-common.js';

const COL = { red: '#e5484d', blue: '#3e7bfa', green: '#3fb868', yellow: '#f5c542' };
const SP = 1.6;
// slots 0 (start) .. 24 (fridge) on a 5 x 5 snake; the board sits left of centre
function slot(i) { const r = Math.floor(i / 5), c0 = i % 5, c = r % 2 ? 4 - c0 : c0; return [(c - 2) * SP + 0.8, 0, (2 - r) * SP + 0.3]; }

addCss('sd-css', `
.sd-spin { right: 24px; top: 24px; width: 240px; text-align: center; font-family: var(--serif); font-size: 24px; font-weight: 800; }
.sd-spin .dot { display: inline-block; width: 56px; height: 56px; border-radius: 50%; border: 4px solid #fff; vertical-align: middle; margin-right: 10px; }
.sd-dots { display: flex; gap: 8px; justify-content: center; margin-top: 10px; }
.sd-dots i { width: 26px; height: 26px; border-radius: 50%; background: rgba(255,255,255,.2); }
.sd-dots i.on { background: var(--gold); }
`);

function tileTex(color, need, label, ink) {
  return canvasTex(THREE, 128, 128, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 0, w, 14); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#fff';
    if (label) { g.fillStyle = ink || '#fff'; g.font = 'bold 28px sans-serif'; g.textAlign = 'center'; g.fillText(label, w / 2, 76); return; }
    for (let k = 0; k < need; k++) { g.beginPath(); g.arc(w / 2 + (k - (need - 1) / 2) * 34, 80, 12, 0, 7); g.fill(); }
    g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.9)'; g.fillText('shh', w / 2, 50);
  });
}
function makeMouse(color) {
  const T = THREE, g = new T.Group(), m = lambert(T, new T.Color(color)), pink = lambert(T, 0xffb6c1);
  const body = new T.Mesh(new T.SphereGeometry(0.34, 14, 10), m); body.scale.set(1, 0.9, 1.3); body.position.y = 0.32; g.add(body);
  const head = new T.Mesh(new T.SphereGeometry(0.2, 12, 10), m); head.position.set(0, 0.42, 0.38); g.add(head);
  for (const s of [-1, 1]) { const e = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 0.04, 12), pink); e.rotation.x = Math.PI / 2; e.position.set(s * 0.17, 0.62, 0.34); g.add(e); const ey = new T.Mesh(new T.SphereGeometry(0.035, 6, 6), lambert(T, 0x111111)); ey.position.set(s * 0.08, 0.47, 0.55); g.add(ey); }
  const nose = new T.Mesh(new T.SphereGeometry(0.05, 6, 6), pink); nose.position.set(0, 0.4, 0.58); g.add(nose);
  const tail = new T.Mesh(new T.CylinderGeometry(0.02, 0.03, 0.5, 6), pink); tail.rotation.x = Math.PI / 2; tail.position.set(0, 0.2, -0.55); g.add(tail);
  return g;
}
function zTex() { return canvasTex(THREE, 64, 64, (g, w) => { g.fillStyle = '#fff'; g.font = 'bold 46px sans-serif'; g.textAlign = 'center'; g.fillText('Z', w / 2, 48); }); }

function build(S) {
  const T = THREE, sc = S.scene, D = S.data;
  S.camera.fov = 44; S.camera.position.set(2.6, 11.4, 8.0); S.camera.lookAt(2.6, 0, 0.5);
  lights(S, { shadow: false, from: [2, 8, 3], key: 2.1, fill: 1.9 });
  const floor = new T.Mesh(new T.PlaneGeometry(40, 30), lambert(T, 0x6b4a3a)); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.06; sc.add(floor);
  const rug = new T.Mesh(new T.PlaneGeometry(9.6, 9.4), lambert(T, 0x3a2a4f)); rug.rotation.x = -Math.PI / 2; rug.position.set(0.8, -0.04, 0.3); sc.add(rug);
  D.tileGroup = new T.Group(); sc.add(D.tileGroup);
  // fridge
  const fr = new T.Group(), fb = new T.Mesh(new T.BoxGeometry(1.5, 2.4, 1.3), lambert(T, 0xe9eef2)); fb.position.y = 1.2; fr.add(fb);
  const fd = new T.Mesh(new T.BoxGeometry(0.08, 0.9, 0.1), lambert(T, 0x888e99)); fd.position.set(0.55, 1.5, 0.7); fr.add(fd);
  const fl = new T.Mesh(new T.BoxGeometry(1.5, 0.05, 0.05), lambert(T, 0x9aa3ad)); fl.position.set(0, 1.6, 0.66); fr.add(fl);
  const fp = slot(24); fr.position.set(fp[0] + 0.1, 0, fp[2] - 1.2); sc.add(fr);
  // grandpa's bed on the right
  const bed = new T.Group(); bed.position.set(8.4, 0, 0.3); sc.add(bed); D.bed = bed;
  const frame = new T.Mesh(new T.BoxGeometry(3.6, 0.5, 5.6), lambert(T, 0x7a4a2a)); frame.position.y = 0.25; bed.add(frame);
  const mat = new T.Mesh(new T.BoxGeometry(3.3, 0.35, 5.3), lambert(T, 0xf4efe3)); mat.position.y = 0.65; bed.add(mat);
  const pillow = new T.Mesh(new T.BoxGeometry(2.2, 0.35, 1.2), lambert(T, 0xffffff)); pillow.position.set(0, 1.0, -2.05); bed.add(pillow);
  const blanket = new T.Mesh(new T.BoxGeometry(3.4, 0.7, 3.4), lambert(T, 0x4a7bd0)); blanket.position.set(0, 1.0, 0.9); bed.add(blanket); D.blanket = blanket;
  const stripe = new T.Mesh(new T.BoxGeometry(3.45, 0.2, 0.5), lambert(T, 0xf5c542)); stripe.position.set(0, 1.28, -0.6); bed.add(stripe);
  const head = new T.Group(); head.position.set(0, 1.5, -2.05); bed.add(head); D.head = head;
  const face = new T.Mesh(new T.SphereGeometry(0.75, 20, 16), lambert(T, 0xf0b894)); face.scale.set(1, 0.9, 1); head.add(face);
  // the face looks up at the ceiling, so the big nose points up
  const nz = new T.Mesh(new T.SphereGeometry(0.2, 10, 8), lambert(T, 0xe49b78)); nz.position.set(0, 0.76, 0.18); nz.scale.set(1, 0.8, 1.2); head.add(nz);
  const hair = new T.Mesh(new T.SphereGeometry(0.6, 12, 8), lambert(T, 0xf2f2f2)); hair.scale.set(1.2, 0.55, 0.7); hair.position.set(0, 0.45, -0.55); head.add(hair);
  const stache = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.7, 10), lambert(T, 0xf2f2f2)); stache.rotation.z = Math.PI / 2; stache.position.set(0, 0.68, 0.46); head.add(stache); D.stache = stache;
  D.lids = []; D.eyes = [];
  for (const s of [-1, 1]) {
    const eyeW = new T.Mesh(new T.SphereGeometry(0.15, 10, 8), lambert(T, 0xffffff)); eyeW.position.set(s * 0.3, 0.7, -0.15); eyeW.visible = false; head.add(eyeW); D.eyes.push(eyeW);
    const pup = new T.Mesh(new T.SphereGeometry(0.07, 8, 6), lambert(T, 0x111111)); pup.position.set(0, 0.1, 0.05); eyeW.add(pup);
    const lid = new T.Mesh(new T.BoxGeometry(0.34, 0.05, 0.1), lambert(T, 0x3b2a22)); lid.position.set(s * 0.3, 0.72, -0.15); head.add(lid); D.lids.push(lid);
    const arm = new T.Mesh(new T.CylinderGeometry(0.17, 0.15, 1.2, 10), lambert(T, 0xf0b894)); arm.position.set(s * 1.45, 1.15, -0.6); arm.rotation.z = s * 1.2; bed.add(arm); (D.arms = D.arms || []).push(arm);
  }
  // nightstand + clock
  const ns = new T.Mesh(new T.BoxGeometry(1.3, 1.1, 1.3), lambert(T, 0x8a5a33)); ns.position.set(5.6, 0.55, 2.4); sc.add(ns);
  const clock = new T.Group(); clock.position.set(5.6, 1.15, 2.4); sc.add(clock); D.clock = clock;
  const cb = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.3, 18), lambert(T, 0xd9534f)); cb.rotation.x = Math.PI / 2; clock.add(cb);
  const cf = new T.Mesh(new T.CircleGeometry(0.34, 18), lambert(T, 0xffffff)); cf.position.z = 0.16; clock.add(cf);
  for (const s of [-1, 1]) { const bell = new T.Mesh(new T.SphereGeometry(0.14, 8, 6), lambert(T, 0xf5c542)); bell.position.set(s * 0.3, 0.42, 0); clock.add(bell); }
  // Z sprites
  D.zs = [];
  const zt = zTex();
  for (let k = 0; k < 3; k++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: zt, transparent: true, opacity: 0.9 })); sp.scale.set(0.8, 0.8, 1); bed.add(sp); D.zs.push(sp); }
  D.mice = {}; D.say = banner(S); D.seen = -1; D.ready = false; D.zt = zt;
  D.hud = { side: el('div', { class: 'a3-pill sus-side' }), msg: el('div', { class: 'a3-pill sus-msg' }), spin: el('div', { class: 'a3-pill sd-spin' }) };
  S.hud.append(D.hud.side, D.hud.msg, D.hud.spin);
}
function ensureTiles(S, v) {
  const D = S.data; if (D.tilesDone) return; D.tilesDone = true;
  for (let i = 0; i <= 24; i++) {
    const p = slot(i);
    const tex = i === 0 ? tileTex('#8e8aa8', 0, 'START', '#fff') : i === 24 ? tileTex('#e9eef2', 0, 'FRIDGE', '#334') : tileTex(COL[v.path[i - 1].color], v.path[i - 1].need);
    const m = new THREE.Mesh(new THREE.BoxGeometry(SP - 0.16, 0.12, SP - 0.16), lambert(THREE, 0xffffff, { map: tex })); m.position.set(p[0], 0.0, p[2]); D.tileGroup.add(m);
  }
}
function mouseFor(S, id, ctx, v) {
  const D = S.data; if (D.mice[id]) return D.mice[id];
  const g = makeMouse(colorOf(ctx, id)); S.scene.add(g); g.scale.setScalar(1.15);
  const k = v.order.indexOf(id);
  return (D.mice[id] = { g, idx: 0, target: 0, pop: 0, offs: [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]][k % 4], hop: 0 });
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'sleepydad', build, { bg: 0x1a1426 });
  if (!S) return;
  const D = S.data; D.v = v; ensureTiles(S, v); D.hud.side.style.width = '320px';
  const reset = !D.ready || v.seq < D.seen;
  for (const id of v.order) { const m = mouseFor(S, id, ctx, v); if (reset) { m.idx = m.target = v.pos[id]; m.pop = 0; } else m.target = v.pos[id]; }
  const ev = v.event;
  if (!reset && ev && ev.seq > D.seen) {
    if (ev.type === 'wake') {
      const m = D.mice[ev.by]; m.target = ev.from; m.idx = ev.from; m.pop = 1; D.wakeT = 1; D.say('He woke up!', 2200); snd.wake();
      setTimeout(() => snd.pop(), 700);
    } else if (ev.type === 'press') { D.clockT = 0.35; snd.alarm(); }
    else if (ev.type === 'move') { D.say(`${ev.color.toUpperCase()}!`, 900); snd.ding(); }
  }
  if (v.finished && !D.won) { D.won = true; D.say(`${nameOf(ctx, v.winner)} reached the fridge!`, 3500); snd.yay(); }
  if (!v.finished) D.won = false;
  D.seen = v.seq; D.ready = true;
  sidePanel(D.hud.side, v, ctx, { title: "Grandpa's Napping", sub: `Round ${Math.min(v.round, v.maxRounds)}`, score: id => v.pos[id] >= v.fridge ? 'WIN' : v.pos[id] });
  const cur = v.current;
  msgPanel(D.hud.msg, v.finished ? `${nameOf(ctx, v.winner)} wins!` : v.phase === 'spin' ? `${nameOf(ctx, cur)}: spin!` : `${nameOf(ctx, cur)}: press the alarm`, v.phase === 'press' && !v.finished ? 'Shhh... not too many times' : 'Race to the fridge');
  put(D.hud.spin, v.spin ? el('span', { class: 'dot', style: { background: COL[v.spin] } }) : null, v.spin ? v.spin.toUpperCase() : 'Spin!', v.phase === 'press' ? el('div', { class: 'sd-dots' }, Array.from({ length: v.need }, (_, i) => el('i', { class: i < v.done ? 'on' : '' }))) : null);
  S.frame = (dt, t) => {
    const vv = D.v;
    for (const id of vv.order) {
      const m = D.mice[id]; if (!m) continue;
      if (m.idx !== m.target) { const dir = Math.sign(m.target - m.idx); m.idx += dir * Math.min(Math.abs(m.target - m.idx), dt * 6); m.hop = (m.hop + dt * 9) % (Math.PI * 2); }
      const i0 = Math.floor(m.idx), f = m.idx - i0, a = slot(i0), b = slot(Math.min(24, i0 + 1));
      m.g.position.set(lerp(a[0], b[0], f) + m.offs[0], Math.abs(Math.sin(m.hop)) * (m.idx !== m.target ? 0.35 : 0), lerp(a[2], b[2], f) + m.offs[1]);
      const dx = b[0] - a[0], dz = b[2] - a[2]; if (dx || dz) m.g.rotation.y = Math.atan2(dx, dz);
      if (m.pop > 0) { // wake-up pop: puff up, burst, reappear at the start
        m.pop = Math.max(0, m.pop - dt * 1.4);
        const k = 1 - m.pop; m.g.scale.setScalar((k < 0.45 ? 1 + k * 2.6 : k < 0.55 ? 0.01 : (k - 0.55) / 0.45) * 1.15);
        if (k >= 0.5 && m.idx !== 0) { m.idx = m.target = 0; }
        if (m.pop === 0) m.g.scale.setScalar(1.15);
      }
    }
    // grandpa: breathing, drifting Zs, startle when he wakes
    const w = D.wakeT > 0 ? (D.wakeT = Math.max(0, D.wakeT - dt * 0.45)) : 0;
    D.blanket.scale.y = 1 + Math.sin(t / 700) * 0.04; D.head.rotation.z = Math.sin(t / 1300) * 0.04;
    D.bed.position.x = 8.4 + (w > 0 ? Math.sin(t / 30) * 0.08 * w : 0);
    D.eyes.forEach(e => { e.visible = w > 0.05; }); D.lids.forEach(l => { l.visible = w <= 0.05; });
    D.arms.forEach((a, k) => { a.rotation.z = (k ? 1 : -1) * (1.2 + w * 0.7); a.position.y = 1.15 + w * 0.6; });
    D.zs.forEach((z, k) => { const ph = ((t / 2500) + k / 3) % 1; z.position.set(-0.6 + ph * 0.8, 2.4 + ph * 1.5, -2.0); z.material.opacity = w > 0 ? 0 : 0.9 * (1 - ph); z.scale.setScalar(0.5 + ph * 0.7); });
    D.clockT = Math.max(0, (D.clockT || 0) - dt); D.clock.rotation.z = D.clockT > 0 ? Math.sin(t / 25) * 0.25 : 0; D.clock.position.y = 1.15 + (D.clockT > 0 ? Math.abs(Math.sin(t / 40)) * 0.12 : 0);
  };
}
