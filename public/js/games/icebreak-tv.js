// Ice Breaker: TV. A frame of ice blocks seen from above with a penguin-like critter in the middle.
import * as THREE from '../../vendor/three.module.min.js';
import { el, put } from '../net.js';
import { stage, lights, canvasTex, lambert, banner, addCss, lerp } from './arcade3d-common.js';
import { sidePanel, msgPanel, nameOf, S as snd } from './suspense-common.js';

const SP = 1.02; // block spacing

function pos(i, rows, cols) { return [(i % cols - (cols - 1) / 2) * SP, 0, (Math.floor(i / cols) - (rows - 1) / 2) * SP]; }

function makeCritter() {
  const T = THREE, g = new T.Group();
  const body = new T.Mesh(new T.SphereGeometry(0.62, 20, 16), lambert(T, 0x24304a)); body.scale.set(1, 1.25, 0.95); body.position.y = 0.8; g.add(body);
  const belly = new T.Mesh(new T.SphereGeometry(0.5, 16, 12), lambert(T, 0xf7f3e8)); belly.scale.set(0.95, 1.1, 0.7); belly.position.set(0, 0.72, 0.28); g.add(belly);
  const head = new T.Mesh(new T.SphereGeometry(0.42, 18, 14), lambert(T, 0x24304a)); head.position.y = 1.62; g.add(head);
  for (const s of [-1, 1]) {
    const eye = new T.Mesh(new T.SphereGeometry(0.11, 10, 8), lambert(T, 0xffffff)); eye.position.set(s * 0.17, 1.7, 0.33); g.add(eye);
    const pu = new T.Mesh(new T.SphereGeometry(0.055, 8, 6), lambert(T, 0x111111)); pu.position.set(s * 0.17, 1.7, 0.43); g.add(pu);
    const foot = new T.Mesh(new T.SphereGeometry(0.2, 10, 8), lambert(T, 0xffa63d)); foot.scale.set(1.2, 0.45, 1.5); foot.position.set(s * 0.28, 0.1, 0.2); g.add(foot);
    const wing = new T.Mesh(new T.SphereGeometry(0.2, 10, 8), lambert(T, 0x1b2540)); wing.scale.set(0.35, 1.2, 0.7); wing.position.set(s * 0.68, 0.85, 0); wing.rotation.z = -s * 0.35; wing.userData.side = s; g.add(wing); g.userData['w' + s] = wing;
  }
  const beak = new T.Mesh(new T.ConeGeometry(0.12, 0.3, 10), lambert(T, 0xffa63d)); beak.rotation.x = Math.PI / 2; beak.position.set(0, 1.58, 0.5); g.add(beak);
  const hat = new T.Mesh(new T.ConeGeometry(0.3, 0.45, 10), lambert(T, 0xe5484d)); hat.position.set(0.05, 2.1, 0); hat.rotation.z = -0.15; g.add(hat); // little party hat
  const pom = new T.Mesh(new T.SphereGeometry(0.09, 8, 6), lambert(T, 0xffffff)); pom.position.set(0.1, 2.35, 0); g.add(pom);
  g.traverse(o => { o.castShadow = false; });
  return g;
}

function build(S) {
  const T = THREE, sc = S.scene, D = S.data;
  S.camera.fov = 42; S.camera.updateProjectionMatrix();
  S.camera.position.set(0, 8.6, 7.6); S.camera.lookAt(0.8, 0, 0.3);
  lights(S, { shadow: false, from: [2, 6, 3], key: 2.2, fill: 1.9 });
  // water below, frame around, ice blocks inside
  const water = new T.Mesh(new T.PlaneGeometry(40, 40), lambert(T, 0x14507a)); water.rotation.x = -Math.PI / 2; water.position.y = -2.2; sc.add(water);
  const tex = canvasTex(T, 128, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#d8f4ff'); gr.addColorStop(1, '#8fd0ee'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(20, 30); g.lineTo(60, 50); g.lineTo(50, 90); g.moveTo(90, 20); g.lineTo(100, 70); g.stroke(); });
  const frameM = lambert(T, 0x8a5a33);
  const side = (w, d, x, z) => { const m = new T.Mesh(new T.BoxGeometry(w, 0.8, d), frameM); m.position.set(x, -0.1, z); sc.add(m); };
  const W = 6 * SP + 0.2, H = 0.55;
  side(W + 1.2, 0.6, 0, -(W / 2 + 0.3)); side(W + 1.2, 0.6, 0, W / 2 + 0.3); side(0.6, W, -(W / 2 + 0.3), 0); side(0.6, W, W / 2 + 0.3, 0);
  D.blocks = [];
  const geo = new T.BoxGeometry(SP - 0.08, 0.7, SP - 0.08), mat = lambert(T, 0xffffff, { map: tex, transparent: true, opacity: 0.93 });
  const matCrit = lambert(T, 0xffffff, { map: tex, transparent: true, opacity: 0.93, emissive: 0x2a4a66 });
  for (let i = 0; i < 36; i++) {
    const m = new T.Mesh(geo, [14, 15, 20, 21].includes(i) ? matCrit : mat), p = pos(i, 6, 6); m.position.set(p[0], 0, p[2]);
    sc.add(m); D.blocks.push({ m, home: p, vx: 0, vy: 0, vz: 0, spin: 0, state: 'in', t: 0, hit: false });
  }
  D.critter = makeCritter(); D.critter.position.y = 0.35; sc.add(D.critter); D.cy = 0; D.cvy = 0; D.fall = false;
  D.say = banner(S);
  D.hud = { side: el('div', { class: 'a3-pill sus-side' }), msg: el('div', { class: 'a3-pill sus-msg' }) };
  S.hud.append(D.hud.side, D.hud.msg);
  D.seen = -1; D.ready = false;
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'icebreak', build, { bg: 0x0b2a44 });
  if (!S) return;
  const D = S.data; D.v = v;
  const fresh = D.ready && v.seq !== D.seen && v.last && v.seq > D.seen;
  if (v.seq < D.seen || !D.ready) { // new game or first paint: snap everything into place
    D.blocks.forEach((b, i) => { b.state = v.grid[i] ? 'in' : 'gone'; b.m.visible = v.grid[i]; b.m.position.set(b.home[0], 0, b.home[2]); b.m.rotation.set(0, 0, 0); b.m.material.opacity = 0.93; });
    D.critter.visible = true; D.fall = false; D.cy = 0; D.cvy = 0; D.critter.rotation.set(0, 0, 0);
  }
  if (fresh) {
    const L = v.last;
    D.blocks.forEach((b, i) => {
      if (v.grid[i] || b.state !== 'in') return;
      if (i === L.i) { b.state = 'out'; b.vx = (b.home[0] >= 0 ? 1 : -1) * 3 + (Math.random() - 0.5); b.vz = (b.home[2] >= 0 ? 1 : -1) * 2; b.vy = 4; b.spin = 5; snd.crack(); }
      else { b.state = 'out'; b.vx = (Math.random() - 0.5) * 0.6; b.vz = (Math.random() - 0.5) * 0.6; b.vy = 0; b.spin = (Math.random() - 0.5) * 2; D.splashAt = performance.now() + 600; }
      b.t = 0;
    });
    if (L.fell.length) { snd.rumble(); if (!L.critter) D.say(L.fell.length > 2 ? 'Avalanche!' : 'Crack!', 1000); }
  }
  if (v.finished && !D.fall) { D.fall = true; D.cvy = 0; D.say(`${nameOf(ctx, v.loser)} dropped the critter!`, 4000); setTimeout(() => snd.splash(), 700); }
  D.seen = v.seq; D.ready = true;
  sidePanel(D.hud.side, v, ctx, { title: 'Ice Breaker', sub: `${v.left} blocks left`, score: () => '' });
  const cur = v.current;
  msgPanel(D.hud.msg, v.finished ? `${nameOf(ctx, v.loser)} loses!` : `${nameOf(ctx, cur)}'s turn`, v.finished ? 'The critter took a swim' : 'Tap a block on your phone');
  S.frame = (dt, t) => {
    const vv = D.v;
    if (D.splashAt && performance.now() > D.splashAt) { D.splashAt = 0; snd.splash(); }
    const present = vv.critter.filter(i => vv.grid[i]).length;
    for (const b of D.blocks) {
      if (b.state !== 'out') continue;
      b.t += dt; b.vy -= 14 * dt; b.m.position.x += b.vx * dt; b.m.position.z += b.vz * dt; b.m.position.y += b.vy * dt; b.m.rotation.x += b.spin * dt; b.m.rotation.z += b.spin * 0.6 * dt;
      if (b.m.position.y < -1.8) { b.m.visible = false; b.state = 'gone'; }
    }
    const c = D.critter;
    if (D.fall) { D.cvy -= 12 * dt; D.cy += D.cvy * dt; c.rotation.x += 2.5 * dt; c.rotation.z += 1.5 * dt; if (D.cy < -2.4) c.visible = false; c.position.y = 0.35 + D.cy; }
    else {
      const wob = (4 - present) * 0.04;
      c.rotation.z = Math.sin(t / 140) * wob; c.rotation.x = Math.cos(t / 170) * wob * 0.6;
      c.position.y = 0.35 + Math.abs(Math.sin(t / 900)) * 0.03;
      const w1 = c.userData.w1, w2 = c.userData['w-1']; if (w1) { w1.rotation.z = -0.35 - (4 - present) * 0.25 * (0.5 + 0.5 * Math.sin(t / 120)); w2.rotation.z = 0.35 + (4 - present) * 0.25 * (0.5 + 0.5 * Math.cos(t / 120)); }
    }
  };
}
export const resultsBehind = true;
