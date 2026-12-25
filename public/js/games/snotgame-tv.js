// Goo Grab: TV. A silly giant (Gus Gloop) with a huge nose and a lid on his head; ten strands of goo hang from his nose.
// The player pulls on their own phone and everyone watches the strand stretch live (the giant sweats and trembles
// whichever strand it is: no clues). Then a held breath, and the reveal: a plop of goo, or POP goes the lid.
import * as THREE from '../../vendor/three.module.min.js';
import { el, morph } from '../net.js';
import { stage, look, mat, roundedBox, director, tween, wait, caption, banner, canvasTex, addCss, QUALITY, lerp, easeOut, easeIn } from './arcade3d-common.js';
import { sidePanel, nameOf, colorOf, S as snd } from './suspense-common.js';

addCss('gg-css', `
.gg-n { right: 24px; top: 24px; width: 300px; text-align: center; font-family: var(--serif); font-size: 26px; font-weight: 800; }
.gg-n small { display: block; font-family: var(--sans); font-size: 16px; font-weight: 600; color: var(--mint); margin-top: 4px; }
.gg-splat { position: absolute; width: 360px; height: 300px; border-radius: 46% 54% 52% 48% / 55% 45% 55% 45%; opacity: 0; pointer-events: none; transform: scale(.4); }
.gg-splat.on { animation: ggsplat 2.6s ease-out forwards; }
@keyframes ggsplat { 0% { opacity: .95; transform: scale(.3); } 12% { opacity: .95; transform: scale(1); } 70% { opacity: .85; transform: scale(1.02) translateY(30px); } 100% { opacity: 0; transform: scale(1.05) translateY(140px); } }
`);
const N = 10, CX = 0.9;
const anchor = (i) => [CX + (i - (N - 1) / 2) * 0.4, -0.12 - (i % 2) * 0.06, 2.8];
const home = (i) => [CX + (i - (N - 1) / 2) * 0.46, -1.7 - (i % 2) * 0.45, 3.3];
const REACH = 2.1; // how far a pulled strand stretches down

function numTex(n) { return canvasTex(THREE, 64, 64, (g, w) => { g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.arc(w / 2, w / 2, 24, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '800 34px sans-serif'; g.textAlign = 'center'; g.fillText(String(n), w / 2, 46); }); }

function build(S) {
  const T = THREE, sc = S.scene, D = S.data;
  S.camera.fov = 40; S.camera.updateProjectionMatrix();
  S.wrap.classList.add('gt-goo');
  look(S, { bg: 0x241d4e, fog: [20, 48], exposure: 1.1, target: [CX, 0, 0], key: { from: [-4, 6, 9], size: 18, intensity: 2.6 }, rim: 1.3, fill: 1.2, warm: 0.55 });
  D.cam = director(S, { pos: [CX + 0.2, -0.1, 14.8], look: [CX, -0.3, 0], drift: 0.025 }); D.home = { pos: [CX + 0.2, -0.1, 14.8], look: [CX, -0.3, 0] };
  const paper = canvasTex(T, 256, 256, (g, w, h) => { g.fillStyle = '#4a3f8c'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.07)'; for (let k = 0; k < 8; k += 2) g.fillRect(k * 32, 0, 32, h); g.fillStyle = 'rgba(190,255,60,.5)'; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { g.beginPath(); g.arc(a * 64 + 32 + (b % 2) * 32, b * 64 + 32, 7, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(a * 64 + 30 + (b % 2) * 32, b * 64 + 29, 2, 0, 7); g.fill(); g.fillStyle = 'rgba(190,255,60,.5)'; } });
  paper.wrapS = paper.wrapT = T.RepeatWrapping; paper.repeat.set(7, 5);
  const wall = new T.Mesh(new T.PlaneGeometry(50, 30), mat(T, 'matte', 0xffffff, { map: paper })); wall.position.z = -3.2; wall.receiveShadow = true; sc.add(wall);
  const ledge = new T.Mesh(roundedBox(T, 30, 0.6, 5, 0.2), mat(T, 'gloss', 0x6a3aa8)); ledge.position.set(CX, -5.7, 1.2); ledge.receiveShadow = true; ledge.castShadow = true; sc.add(ledge);
  { // slime dripping down the top of the wall, green puddles and toy blocks on the ledge, bubbles floating up
    const drip = canvasTex(T, 1024, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d6ff5e'); gr.addColorStop(1, '#8fd10a'); g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, 0); let x = 0, k = 0; while (x < w) { const dw = 50 + (k * 37) % 50, dl = 50 + (k * 71) % 150; g.lineTo(x, 36); g.quadraticCurveTo(x + dw * 0.5, 36 + dl * 0.1, x + dw * 0.5 - 14, 36 + dl * 0.6); g.arc(x + dw * 0.5, 36 + dl * 0.6, 14, Math.PI, 0, true); g.quadraticCurveTo(x + dw * 0.5 + 6, 36 + dl * 0.1, x + dw, 36); x += dw; k++; } g.lineTo(w, 0); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(0, 10, w, 6);
    });
    const dm = new T.Mesh(new T.PlaneGeometry(25, 6.25), new T.MeshBasicMaterial({ map: drip, transparent: true, depthWrite: false, fog: false })); dm.position.set(CX, 6.4 - 3.1, -3.1); sc.add(dm);
    const slime = mat(T, 'gloss', 0x9fe22a, { emissive: 0x2a5a00, emissiveIntensity: 0.4 }), pg = new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    [[-7.5, 0.4, 2.0, 0.55], [-1.5, 0.9, 2.8, 0.7], [5.8, 0.3, 2.4, 0.6], [9.5, 0.7, 1.6, 0.5], [2.6, 0.45, 3.2, 0.45]].forEach(([x, , z, r]) => { const m = new T.Mesh(pg, slime); m.position.set(x, -5.38, z); m.scale.set(r * 2.6, r * 0.5, r * 1.6); sc.add(m); });
    const blk = roundedBox(T, 0.9, 0.9, 0.9, 0.1); [[-9.5, 0xe5484d, 0.3], [-8.4, 0x3e7bfa, -0.4], [-9.0, 0xf5c542, 0.1]].forEach(([x, c, r], k) => { const b = new T.Mesh(blk, mat(T, 'plastic', c)); b.position.set(x, -4.9 + (k === 2 ? 0.9 : 0), 1.4); b.rotation.y = r; b.castShadow = true; sc.add(b); });
    const bg = new T.SphereGeometry(1, 10, 8), bm = new T.MeshBasicMaterial({ color: 0xc8ff5a, transparent: true, opacity: 0.3, depthWrite: false });
    D.bubbles = Array.from({ length: QUALITY.high ? 14 : 7 }, (_, k) => { const m = new T.Mesh(bg, bm), r = 0.12 + (k % 4) * 0.08; m.scale.setScalar(r); const b = { m, x: CX - 10 + (k * 7.3) % 20, y: -6 + (k * 3.7) % 12, sp: 0.35 + (k % 3) * 0.2, ph: k }; m.position.set(b.x, b.y, -2 - (k % 3) * 0.3); sc.add(m); return b; });
  }
  const g = new T.Group(); g.position.set(CX, 0.6, 0); sc.add(g); D.giant = g;
  const skin = mat(T, 'plastic', 0xf3b48a), pinkM = mat(T, 'gloss', 0xee8f7a);
  const add = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1, par = g) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; par.add(o); return o; };
  const sph = (r, n = QUALITY.high ? 36 : 20) => new T.SphereGeometry(r, n, Math.round(n * 0.75));
  add(sph(3.4), mat(T, 'cloth', 0x2f9a68), 0, -4.4, -0.2, 1.5, 0.95, 0.65); // shirt
  add(sph(1.2), mat(T, 'cloth', 0xfff1b8), 0, -3.2, 1.6, 1.3, 0.8, 0.3); // bib
  D.head = add(sph(2.1), skin, 0, 0.5, 0, 1.12, 1, 0.9);
  for (const s of [-1, 1]) { add(sph(0.55, 16), skin, s * 2.45, 0.4, 0, 0.5, 1.15, 0.5); add(sph(0.3, 12), pinkM, s * 2.5, 0.4, 0.1, 0.35, 0.8, 0.3); add(sph(0.2, 10), mat(T, 'matte', 0xf0a090), s * 1.45, -0.55, 1.55, 1.2, 0.7, 0.4); } // ears, cheeks
  D.eyes = [];
  for (const s of [-1, 1]) {
    const ew = add(sph(0.64, 24), mat(T, 'gloss', 0xffffff), s * 0.95, 1.35, 1.55); const pu = add(sph(0.27, 14), mat(T, 'gloss', 0x151515), 0, 0, 0.55, 1, 1, 0.6, ew);
    add(sph(0.08, 8), mat(T, 'plastic', 0xffffff), 0.08, 0.1, 0.14, 1, 1, 1, pu);
    const br = add(new T.CapsuleGeometry(0.1, 1.0, 4, 8), mat(T, 'matte', 0x5c3a1f), s * 0.95, 2.15, 1.75); br.rotation.z = Math.PI / 2 + s * 0.2;
    D.eyes.push({ ew, pu, br, s });
  }
  D.nose = add(sph(1.2), pinkM, 0, 0.0, 2.0, 1.7, 0.78, 0.9); D.noseBase = D.nose.scale.clone();
  for (const s of [-1, 1]) add(sph(0.3, 12), mat(T, 'matte', 0x3a1a1a), s * 0.6, -0.6, 2.6, 1.1, 0.7, 0.5);
  D.mouth = add(sph(0.5, 16), mat(T, 'matte', 0x7a2a2a), 0, -1.2, 1.5, 1.7, 0.35, 0.5);
  D.sweat = add(sph(0.16, 10), mat(T, 'gloss', 0x9fdcff), 1.9, 2.0, 1.4, 0.8, 1.3, 0.8); D.sweat.visible = false;
  // the lid
  const lid = new T.Group(); lid.position.set(0, 2.5, 0); g.add(lid); D.lid = lid;
  const cap = add(new T.SphereGeometry(1.7, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mat(T, 'gloss', 0xffcf33), 0, 0, 0, 1.15, 0.8, 0.95, lid);
  add(sph(0.28, 12), mat(T, 'gloss', 0xe5484d), 0, 1.35, 0, 1, 1, 1, lid);
  D.spring = add(new T.CylinderGeometry(0.1, 0.1, 1, 8), mat(T, 'metal', 0xb0b0b8), 0, 0, 0, 1, 0.1, 1, g); D.lidY = 0; D.lidV = 0;
  // the goo strands: a stretchy string and a glossy blob with its number on it
  D.strands = [];
  const sGeo = new T.CylinderGeometry(1, 1, 1, QUALITY.high ? 10 : 6);
  for (let i = 0; i < N; i++) {
    const m = mat(T, 'gloss', 0xffffff, { emissive: 0x000000 }), str = new T.Mesh(sGeo, m), blob = new T.Mesh(sph(0.34, 18), m);
    const lab = new T.Sprite(new T.SpriteMaterial({ map: numTex(i + 1), transparent: true, depthWrite: false })); lab.scale.set(0.55, 0.55, 1); lab.position.set(0, 0, 0.45); blob.add(lab);
    str.castShadow = blob.castShadow = true; sc.add(str, blob);
    D.strands.push({ str, blob, m, state: 'in', p: 0, shownP: 0, pos: new T.Vector3(...home(i)), t: 0 });
  }
  D.drops = Array.from({ length: QUALITY.high ? 40 : 18 }, () => { const m = new T.Mesh(new T.SphereGeometry(0.16, 10, 8), mat(T, 'gloss', 0xffffff)); m.visible = false; sc.add(m); return { m, vx: 0, vy: 0, vz: 0, life: 0 }; });
  D.puffs = Array.from({ length: 10 }, () => { const m = new T.Mesh(new T.SphereGeometry(0.3, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false })); m.visible = false; sc.add(m); return { m, vx: 0, vy: 0, life: 0 }; });
  D.say = banner(S); D.cap = caption(S);
  D.splat = el('div', { class: 'gg-splat' }); S.hud.append(D.splat);
  D.hud = { side: el('div', { class: 'a3-pill sus-side' }), msg: el('div', { class: 'a3-pill gg-n' }) };
  S.hud.append(D.hud.side, D.hud.msg);
  D.seen = -1; D.ready = false; D.trem = 0; D.tension = 0; D.blink = 0; D.bulge = 0; D.relief = 0; D.pull = null;
}

function spray(D, from, col, n, speed = 5) { let k = 0; for (const p of D.drops) { if (p.life > 0 || k >= n) continue; k++; p.life = 1.4; p.m.visible = true; p.m.material.color.set(col); p.m.position.set(...from); p.vx = (Math.random() - 0.5) * speed; p.vy = Math.random() * speed * 0.8 + 1; p.vz = Math.random() * speed * 0.8; } }
function puff(D, x, y) { for (const p of D.puffs.slice(0, 5)) { p.life = 1; p.m.visible = true; p.m.position.set(x + (Math.random() - 0.5) * 0.3, y, 1.0); p.vx = Math.sign(x - CX) * (1 + Math.random()); p.vy = 1 + Math.random(); } }
function splat(D, col) { const s = D.splat; s.style.background = col; s.style.left = `${250 + Math.random() * 700}px`; s.style.top = `${120 + Math.random() * 300}px`; s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); }
const stretchTo = (S, st, i, p, ms) => { const from = st.p; return tween(S, ms, k => { st.p = lerp(from, p, k); }); };
const idleCaption = (D, ctx) => { const v = D.v; D.cap(v.finished || v.ending ? '' : D.pull ? `${nameOf(ctx, v.current)} is pulling strand ${D.pull.i + 1}...` : `${nameOf(ctx, v.current)} is choosing a strand...`); };

async function playPull(S, v, ctx) {
  const D = S.data, L = v.last, st = D.strands[L.i], name = nameOf(ctx, L.by), col = v.cols[L.i];
  D.pull = null; st.live = false;
  D.cap(`${name} pulls strand ${L.i + 1}...`);
  D.cam.to({ pos: [CX + 0.2, 0.2, 12.4], look: [CX, -0.9, 0], ms: 1200 });
  if (st.p < 0.95) await stretchTo(S, st, L.i, 1, 700 + (1 - st.p) * 700);
  st.state = 'held'; D.holding = true;
  await wait(S, 1000); // the held breath: the giant trembles, nobody knows
  D.holding = false; D.tension = 0;
  if (!L.pop) {
    snd.squelch(); st.state = 'out'; st.t = 0; st.vz = 14; st.vy = 3; D.relief = 1;
    D.cap('Plop! Safe...'); spray(D, [home(L.i)[0], -3.5, 3.4], col, 10);
    await wait(S, 350); splat(D, col); await wait(S, 1200);
    D.cam.to({ pos: D.home.pos, look: D.home.look, ms: 900 }); await wait(S, 500);
    idleCaption(D, ctx); return;
  }
  // POP: the strand yanks free, his eyes bulge, the lid blasts off
  st.state = 'out'; st.t = 0; st.vz = 8; st.vy = -4; D.bulge = 1;
  snd.pop(); await wait(S, 280);
  D.lidV = 15; D.lidFly = true; D.say('POP!', 2200); D.cap(`${name}'s strand popped his lid!`); D.cam.shake(0.3, 1000);
  setTimeout(() => snd.boing(), 220);
  puff(D, CX - 2.5, 1.2); puff(D, CX + 2.5, 1.2);
  for (let i = 0; i < N; i++) spray(D, [CX, 0, 2.8], v.cols[i], 3, 9);
  D.splat.style.background = col; splat(D, col);
  await wait(S, 1900);
  D.cam.to({ pos: D.home.pos, look: D.home.look, ms: 1100 });
  D.cap('The lid goes back on. A new secret strand is hidden...');
  await wait(S, 1700);
  idleCaption(D, ctx);
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'snotgame', build, { bg: 0x241d4e });
  if (!S) return;
  const D = S.data; D.v = v;
  if (S.fresh || !D.live) {
    D.live = true;
    ctx.onLive?.('snotgame-tv', (d, m) => {
      if (!d || d.k !== 'gg' || (m && m.tv)) return;
      const vv = D.v; if (!vv || vv.finished || vv.ending || S.queue.busy) return;
      if (d.p > 0) D.pull = { i: d.i, p: d.p }; else D.pull = null;
      ctx.live?.({ k: 'gg-v', i: d.i, p: d.p }); // tell the other phones too, so everyone can watch the stretch
    });
    S.dispose = () => ctx.onLive?.('snotgame-tv', null);
  }
  v.cols.forEach((c, i) => { const s = D.strands[i]; s.m.color.set(c); s.m.emissive.set(c); s.m.emissiveIntensity = 0.12; });
  const reset = !D.ready || v.seq < D.seen;
  if (reset) {
    S.queue.clear(); D.pull = null; D.holding = false; D.lidV = 0; D.lidY = 0; D.lidFly = false; D.bulge = 0;
    D.strands.forEach((s, i) => { s.state = v.left.includes(i) ? 'in' : 'gone'; s.p = 0; s.shownP = 0; s.str.visible = s.blob.visible = v.left.includes(i); s.blob.position.set(...home(i)); });
    D.cam.set(D.home.pos, D.home.look);
  } else if (v.seq > D.seen && v.last) { const snap = v; S.queue.add(() => playPull(S, snap, ctx), `p${v.seq}`); }
  D.seen = v.seq; D.ready = true;
  const n = v.left.length;
  sidePanel(D.hud.side, v, ctx, { title: 'Goo Grab', sub: `${n} strands left`, score: id => v.got[id], out: id => v.out[id] });
  morph(D.hud.msg, v.finished ? `${nameOf(ctx, v.winner)} wins!` : v.ending ? 'Pop... or plop?' : `${nameOf(ctx, v.current)}'s turn`, el('small', {}, v.finished ? 'Last one in, or most goo' : `1 in ${n} strands pops his lid`));
  if (!S.queue.busy) idleCaption(D, ctx);
  S.frame = (dt, t) => {
    for (const b of D.bubbles) { b.y += dt * b.sp; if (b.y > 7) b.y = -6.5; b.m.position.set(b.x + Math.sin(t / 900 + b.ph) * 0.25, b.y, b.m.position.z); }
    const vv = D.v, g = D.giant, act = D.pull && !S.queue.busy ? D.pull : null;
    // live pull from the phone: strand follows the finger (smoothed), tension builds on the giant's face
    D.strands.forEach((s, i) => { if (s.state === 'in') { const tgt = act && act.i === i ? act.p : 0; s.p = lerp(s.p, tgt, Math.min(1, dt * 9)); } });
    const pl = D.holding ? 1 : act ? act.p : 0;
    D.tension = lerp(D.tension, pl, Math.min(1, dt * 6)); D.relief = Math.max(0, D.relief - dt * 0.8); D.bulge = Math.max(0, D.bulge - dt * 0.9);
    const scared = vv.left.length <= 4 || D.tension > 0.5, tr = D.tension * 0.05 * (D.holding ? 1.6 : 1);
    g.position.set(CX + (tr ? Math.sin(t / 22) * tr : 0), 0.6 + Math.sin(t / 650) * 0.07 + (tr ? Math.cos(t / 27) * tr * 0.6 : 0), 0);
    D.nose.scale.set(D.noseBase.x * (1 + D.tension * 0.08), D.noseBase.y * (1.0 + Math.sin(t / 380) * 0.03 + D.tension * 0.12 - D.relief * 0.05), D.noseBase.z);
    D.head.scale.x = 1.12 + D.bulge * 0.12 - D.relief * 0.02;
    D.mouth.scale.set(1.7 - D.tension * 0.8, 0.35 + D.tension * 0.5 + D.bulge * 0.6 + D.relief * 0.2, 0.5);
    D.sweat.visible = scared; D.sweat.position.y = 2.0 - ((t / 900) % 1) * 1.2;
    const blink = (t % 3600) < 120 ? 0.1 : 1;
    D.eyes.forEach((e, k) => {
      e.ew.scale.setScalar((1 + D.bulge * 0.55 + (scared ? 0.18 : 0) + D.tension * 0.12) * 1); e.ew.scale.y *= D.relief > 0.4 ? 0.3 : blink;
      const tx = act ? (act.i - 4.5) * 0.06 : Math.sin(t / 1100) * 0.08; e.pu.position.x = lerp(e.pu.position.x, tx * 2, 0.1); e.pu.position.y = act ? -0.12 : Math.sin(t / 1700) * 0.05;
      e.br.position.y = 2.15 + (scared ? 0.15 : 0) + D.bulge * 0.3; e.br.rotation.z = Math.PI / 2 + e.s * (scared ? -0.35 : 0.2);
    });
    // lid: spring physics. A pop sends it flying; it lands back on the head
    if (D.lidFly) { D.lidV -= 22 * dt; D.lidY += D.lidV * dt; D.lid.rotation.z += dt * 4; if (D.lidY <= 0 && D.lidV < 0) { D.lidY = 0; D.lidV = 0; D.lidFly = false; D.lid.rotation.z = 0; snd.clack?.(); } }
    else { D.lidY = D.holding ? Math.abs(Math.sin(t / 35)) * 0.12 : D.tension * Math.abs(Math.sin(t / 60)) * 0.06; D.lid.rotation.z = lerp(D.lid.rotation.z, 0, 0.2); }
    D.lid.position.y = 2.5 + D.lidY; D.spring.scale.y = Math.max(0.05, D.lidY + 0.1); D.spring.position.y = 2.4 + D.lidY / 2;
    // strands
    D.strands.forEach((s, i) => {
      if (s.state === 'gone') return;
      const a = anchor(i), h = home(i), P = s.pos;
      if (s.state === 'in' || s.state === 'held') {
        const p = s.state === 'held' ? 1 : s.p, wob = p > 0.6 ? Math.sin(t / 40 + i) * 0.06 * (p - 0.6) * 2 : 0;
        P.set(h[0] + wob, h[1] + Math.sin(t / 500 + i) * 0.05 - p * REACH, h[2] + p * 0.9);
      } else if (s.state === 'out') {
        s.t += dt; P.z += s.vz * dt; P.y += s.vy * dt; s.vy -= 9 * dt; P.x += (i % 2 ? 1 : -1) * dt * 1.5;
        s.blob.scale.set(1 + s.t * 1.2, 1 + s.t * 0.6, 1 + s.t * 1.2);
        if (s.t > 1.1 || P.z > 11) { s.state = 'gone'; s.str.visible = s.blob.visible = false; s.blob.scale.setScalar(1); return; }
      }
      s.blob.position.copy(P); const stretch = s.state === 'in' || s.state === 'held' ? (s.state === 'held' ? 1 : s.p) : 0.6;
      s.blob.scale.y = s.state === 'out' ? s.blob.scale.y : 1 + stretch * 0.5; if (s.state !== 'out') { s.blob.scale.x = s.blob.scale.z = 1 - stretch * 0.3; }
      const dx = P.x - a[0], dy = P.y - a[1], dz = P.z - a[2], len = Math.hypot(dx, dy, dz) || 0.01, rad = Math.max(0.045, 0.13 * (1 - stretch * 0.7));
      s.str.position.set((a[0] + P.x) / 2, (a[1] + P.y) / 2, (a[2] + P.z) / 2); s.str.scale.set(rad, len, rad);
      s.str.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize());
    });
    for (const p of D.drops) { if (p.life <= 0) continue; p.life -= dt; p.vy -= 10 * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; if (p.life <= 0 || p.m.position.y < -6) { p.life = 0; p.m.visible = false; } }
    for (const p of D.puffs) { if (p.life <= 0) continue; p.life -= dt * 0.8; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.scale.setScalar(1 + (1 - p.life) * 2.5); p.m.material.opacity = p.life * 0.7; if (p.life <= 0) p.m.visible = false; }
  };
}
export const resultsBehind = true;
