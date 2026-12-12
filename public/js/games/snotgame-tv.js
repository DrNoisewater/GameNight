// Goo Grab: TV. A silly giant (Gus Gloop) with a huge nose and a lid on his head. Strands of goo hang from his nose.
import * as THREE from '../../vendor/three.module.min.js';
import { el, put } from '../net.js';
import { stage, lights, canvasTex, lambert, banner, addCss, lerp } from './arcade3d-common.js';
import { sidePanel, msgPanel, nameOf, S as snd } from './suspense-common.js';

addCss('gg-css', `.gg-n { right: 24px; top: 24px; width: 200px; text-align: center; font-family: var(--serif); font-size: 26px; font-weight: 800; }`);
const N = 10;
function numTex(n, col) { return canvasTex(THREE, 64, 64, (g, w) => { g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.arc(w / 2, w / 2, 26, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText(String(n), w / 2, 45); }); }
const home = (i) => [0.2 + (i - (N - 1) / 2) * 0.74, -2.45, 3.3];

function build(S) {
  const T = THREE, sc = S.scene, D = S.data;
  S.camera.fov = 40; S.camera.position.set(0.9, 0.6, 13.5); S.camera.lookAt(0.9, 0.6, 0);
  lights(S, { shadow: false, from: [2, 5, 6], key: 2.1, fill: 1.9 });
  const wall = new T.Mesh(new T.PlaneGeometry(40, 24), lambert(T, 0x3b3170)); wall.position.z = -3; sc.add(wall);
  for (let k = -6; k <= 6; k++) { const st = new T.Mesh(new T.PlaneGeometry(1.1, 24), lambert(T, 0x453a82)); st.position.set(k * 2.2, 0, -2.98); sc.add(st); }
  const skin = lambert(T, 0xf2b58a), g = new T.Group(); g.position.set(0.9, 0.6, 0); sc.add(g); D.giant = g;
  const body = new T.Mesh(new T.SphereGeometry(3.4, 24, 18), lambert(T, 0x2f7a55)); body.scale.set(1.5, 0.9, 0.6); body.position.y = -3.6; g.add(body);
  const head = new T.Mesh(new T.SphereGeometry(2.1, 28, 20), skin); head.scale.set(1.12, 1, 0.9); head.position.y = 0.5; g.add(head); D.head = head;
  const ears = [-1, 1].map(s => { const e = new T.Mesh(new T.SphereGeometry(0.55, 12, 10), skin); e.scale.set(0.5, 1.1, 0.5); e.position.set(s * 2.4, 0.4, 0); g.add(e); return e; });
  D.eyes = [];
  for (const s of [-1, 1]) {
    const ew = new T.Mesh(new T.SphereGeometry(0.62, 16, 12), lambert(T, 0xffffff)); ew.position.set(s * 0.95, 1.35, 1.6); g.add(ew);
    const pu = new T.Mesh(new T.SphereGeometry(0.26, 10, 8), lambert(T, 0x111111)); pu.position.set(s * 0.12 * -1, 0, 0.52); ew.add(pu); D.eyes.push({ ew, pu });
    const br = new T.Mesh(new T.BoxGeometry(1.1, 0.2, 0.2), lambert(T, 0x5c3a1f)); br.position.set(s * 0.95, 2.1, 1.7); br.rotation.z = s * 0.25; g.add(br);
  }
  const nose = new T.Mesh(new T.SphereGeometry(1.0, 20, 16), lambert(T, 0xee9a7d)); nose.scale.set(1.15, 1.05, 1.0); nose.position.set(0, 0.2, 2.0); g.add(nose); D.nose = nose;
  for (const s of [-1, 1]) { const nh = new T.Mesh(new T.SphereGeometry(0.34, 12, 10), lambert(T, 0x3a1a1a)); nh.scale.set(0.9, 1.2, 0.5); nh.position.set(s * 0.42, -0.55, 2.6); g.add(nh); }
  const mouth = new T.Mesh(new T.TorusGeometry(0.9, 0.09, 8, 20, Math.PI), lambert(T, 0x7a2a2a)); mouth.position.set(0, -1.3, 1.75); mouth.rotation.z = Math.PI; g.add(mouth);
  // the lid on top of his head
  const lid = new T.Group(); lid.position.set(0, 2.15, 0); g.add(lid); D.lid = lid;
  const cap = new T.Mesh(new T.SphereGeometry(1.7, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), lambert(T, 0xffcf33)); cap.scale.set(1.15, 0.8, 0.95); lid.add(cap);
  const knob = new T.Mesh(new T.SphereGeometry(0.28, 10, 8), lambert(T, 0xe5484d)); knob.position.y = 1.45; lid.add(knob);
  const spring = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 1, 8), lambert(T, 0x999999)); spring.position.set(0, 0.0, 0); lid.add(spring); D.spring = spring;
  D.lidY = 0; D.lidV = 0; D.lidA = 0;
  // goo strands: a string from the nose to a blob, one per strand
  D.strands = [];
  for (let i = 0; i < N; i++) {
    const mat = lambert(T, 0xffffff), blobM = lambert(T, 0xffffff);
    const str = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 1, 6), mat), blobM2 = new T.Mesh(new T.SphereGeometry(0.4, 14, 10), blobM);
    blobM2.scale.set(1, 1.3, 1);
    const lab = new T.Sprite(new T.SpriteMaterial({ map: numTex(i + 1), transparent: true })); lab.scale.set(0.5, 0.5, 1); lab.position.set(0, 0, 0.4); blobM2.add(lab);
    sc.add(str, blobM2);
    D.strands.push({ str, blob: blobM2, mat, blobM, state: 'in', t: 0, pull: 0, shown: true });
  }
  D.splats = [];
  D.say = banner(S); D.seen = -1; D.ready = false;
  D.hud = { side: el('div', { class: 'a3-pill sus-side' }), msg: el('div', { class: 'a3-pill sus-msg' }) };
  S.hud.append(D.hud.side, D.hud.msg);
}
const anchor = (i) => [0.9 + (i - (N - 1) / 2) * 0.16, 0.2 - 0.55, 2.5]; // where each strand leaves the nose

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'snotgame', build, { bg: 0x241d4e });
  if (!S) return;
  const D = S.data; D.v = v;
  v.cols.forEach((c, i) => { const s = D.strands[i]; s.mat.color.set(c); s.blobM.color.set(c); });
  const reset = !D.ready || v.seq < D.seen;
  if (reset) D.strands.forEach((s, i) => { s.state = v.left.includes(i) ? 'in' : 'gone'; s.pull = 0; s.str.visible = s.blob.visible = v.left.includes(i); s.blob.scale.set(1, 1.3, 1); D.lidY = 0; D.lidV = 0; D.lidA = 0; });
  if (!reset && v.last && v.seq > D.seen) {
    const s = D.strands[v.last.i];
    if (s && s.state === 'in') { s.state = v.last.pop ? 'pop' : 'out'; s.t = 0; }
    if (v.last.pop) { D.lidV = 14; D.lidA = 1; D.bulge = 1; D.say('POP!', 1600); snd.pop(); setTimeout(() => snd.boing(), 250); }
    else { snd.squelch(); }
  }
  D.grab = v.grab;
  if (v.finished && !D.won) { D.won = true; D.say(`${nameOf(ctx, v.winner)} wins!`, 3000); snd.yay(); }
  if (!v.finished) D.won = false;
  D.seen = v.seq; D.ready = true;
  sidePanel(D.hud.side, v, ctx, { title: 'Goo Grab', sub: `${v.left.length} strands left`, score: id => v.got[id], out: id => v.out[id] });
  msgPanel(D.hud.msg, v.finished ? `${nameOf(ctx, v.winner)} wins!` : `${nameOf(ctx, v.current)}: pull a strand`, v.finished ? 'Last one in, or most goo' : 'Slow and steady... one strand pops his lid');
  S.frame = (dt, t) => {
    const vv = D.v, g = D.giant;
    g.position.y = 0.6 + Math.sin(t / 600) * 0.06; D.nose.scale.y = 1.05 + Math.sin(t / 380) * 0.03;
    D.eyes.forEach(e => { e.pu.position.x = Math.sin(t / 900) * 0.08; });
    // lid spring
    D.lidV -= 30 * D.lidY * dt + 3 * D.lidV * dt; D.lidY += D.lidV * dt; if (D.lidY < 0) { D.lidY = 0; D.lidV = Math.abs(D.lidV) * 0.3; }
    D.lid.position.y = 2.15 + D.lidY; D.lid.rotation.z = Math.sin(t / 50) * 0.1 * Math.min(1, D.lidY); D.spring.scale.y = 0.1 + D.lidY; D.spring.position.y = -0.3 + D.lidY / 2;
    D.bulge = Math.max(0, (D.bulge || 0) - dt * 1.2); D.eyes.forEach(e => e.ew.scale.setScalar(1 + D.bulge * 0.5)); D.head.scale.x = 1.12 + D.bulge * 0.08;
    D.strands.forEach((s, i) => {
      const a = anchor(i), h = home(i);
      let bx = h[0], by = h[1] + Math.sin(t / 500 + i) * 0.05, bz = h[2];
      if (s.state === 'in') { if (D.grab === i && vv.current && !vv.finished) { by -= 0.35; s.blob.scale.set(1.15, 1.5, 1.15); } else s.blob.scale.set(1, 1.3, 1); }
      else if (s.state === 'out' || s.state === 'pop') {
        s.t += dt; const k = Math.min(1, s.t / 0.9);
        by = h[1] - k * 2.4 + (k > 0.6 ? (k - 0.6) * 6 : 0) * 0; bz = h[2] + k * 6; bx = lerp(h[0], 0.9 + (i % 2 ? 2 : -2), k);
        s.blob.scale.set(1 + k, 1.3 - k * 0.6, 1 + k); if (s.t > 1.1) { s.state = 'gone'; s.str.visible = s.blob.visible = false; return; }
      } else return;
      s.blob.position.set(bx, by, bz);
      const dx = bx - a[0], dy = by - a[1], dz = bz - a[2], len = Math.hypot(dx, dy, dz);
      s.str.position.set((a[0] + bx) / 2, (a[1] + by) / 2, (a[2] + bz) / 2); s.str.scale.set(1, len, 1);
      s.str.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize());
    });
  };
}
