// Pool Hall: TV. A pool hall scene built with the arcade kit: hanging lamps, mahogany rails with diamond inlays, felt,
// leather pockets, glossy numbered balls and a detailed cue. Shooters aim on their phones; the aim arrives over the live
// lane (smoothed here), the shot is replayed from the server's recorded frames at real speed, the camera glides.
import * as THREE from '../../vendor/three.module.min.js';
import { el, morph } from '../net.js';
import { stage, look, mat, tex, roundedBox, room, director, tween, wait, caption, banner, canvasTex, blob, addCss, QUALITY } from './arcade3d-common.js';
import { ballColor, isStripe, teamName, groupLabel, aimGuide, makeReplay, makeAimSmoother, strokePose, pullGap, shotText, clampN, lerpN, HIT_MS } from './pool-common.js';

addCss('pool-tv-css', `
.pl-team { top: 22px; width: 360px; font-size: 20px; transition: background .25s, border-color .25s, opacity .25s; opacity: .85; }
.pl-team.a { left: 24px; } .pl-team.b { right: 24px; text-align: right; }
[data-game="pool"] .a3-hud .pl-team { background: linear-gradient(180deg, rgba(74,40,20,.92), rgba(34,17,8,.94)); border: 2px solid #7a5420; box-shadow: inset 0 1px 0 rgba(255,210,150,.25), inset 0 0 0 1px rgba(0,0,0,.5), 0 10px 26px rgba(0,0,0,.5); border-radius: 14px; }
.pl-team.on { border-color: var(--gold); background: linear-gradient(180deg, rgba(96,54,22,.95), rgba(46,24,10,.96)); opacity: 1; box-shadow: inset 0 1px 0 rgba(255,210,150,.35), 0 0 22px rgba(var(--gold-rgb), .38), 0 10px 26px rgba(0,0,0,.5); }
.pl-team .nm { color: #f4d9a8; text-shadow: 0 2px 0 rgba(0,0,0,.5); }
[data-game="pool"] .a3-hud .a3-caption { background: linear-gradient(180deg, rgba(74,40,20,.92), rgba(34,17,8,.94)); border: 2px solid #7a5420; color: #f4d9a8; }
[data-game="pool"] .a3-banner { color: #ffc766; text-shadow: 0 4px 0 #6a3a0c, 0 8px 30px rgba(0,0,0,.8); }
.pl-team .nm { font-family: var(--serif); font-size: 28px; font-weight: 800; line-height: 1.1; }
.pl-team .gr { color: var(--mint); margin-top: 4px; font-size: 18px; }
.pl-team .balls { display: flex; gap: 5px; margin-top: 10px; flex-wrap: wrap; }
.pl-team.b .balls { justify-content: flex-end; }
.pl-team .balls i { width: 26px; height: 26px; border-radius: 50%; font-style: normal; font-size: 13px; font-weight: 800; display: flex; align-items: center; justify-content: center; color: #111; box-shadow: inset 0 -3px 0 rgba(0,0,0,.25), 0 2px 5px rgba(0,0,0,.4); }
.pl-team .balls i.gone { opacity: .16; }
[data-game="pool"] .a3-caption { bottom: 30px; font-size: 28px; }
`);

const R = 0.0286, CW = 0.05, RWD = 0.115, H_RAIL = 0.055, FLOOR = -0.82;
const P3 = (x, y) => [x, -y]; // table (x, y) -> three (x, z): the far cushion on screen is +y
const HIGH = () => QUALITY.high;

// ---- textures ----------------------------------------------------------------------------------------------------
function rngFn(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Equirectangular ball skin: the number sits on a white disc on two opposite sides, stripes are a band around the middle.
function ballTexture(i) {
  const w = HIGH() ? 1024 : 512, h = w / 2, col = ballColor(i);
  const t = canvasTex(THREE, w, h, (g) => {
    g.fillStyle = isStripe(i) || i === 0 ? '#f6f2e6' : col; g.fillRect(0, 0, w, h);
    if (isStripe(i)) { g.fillStyle = col; g.fillRect(0, h * 0.3, w, h * 0.4); }
    const rnd = rngFn(i * 77 + 5);
    for (let n = 0; n < w * 1.5; n++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},.025)`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    if (i === 0) { g.fillStyle = 'rgba(190,40,30,.85)'; for (const [u, v] of [[0, .5], [.25, .5], [.5, .5], [.75, .5], [.5, .06], [.5, .94]]) { g.beginPath(); g.arc(w * u, h * v, h * 0.018, 0, 7); g.fill(); } return; }
    for (const u of [0.25, 0.75]) {
      g.fillStyle = '#fbf9f1'; g.beginPath(); g.arc(w * u, h / 2, h * 0.17, 0, 7); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = h * 0.004; g.stroke();
      g.fillStyle = '#101010'; g.font = `800 ${Math.round(h * (i > 9 ? 0.2 : 0.26))}px "Helvetica Neue", Arial, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i), w * u, h / 2 + h * 0.012);
    }
  });
  t.anisotropy = HIGH() ? 8 : 2;
  return t;
}

// The cloth: grain, a brighter pool of light in the middle, head string and spots printed on.
function clothTexture(L, W, inL, inW, headX) {
  const w = HIGH() ? 2048 : 1024, h = Math.round(w * inW / inL);
  const t = canvasTex(THREE, w, h, (g) => {
    const rnd = rngFn(21);
    const gr = g.createRadialGradient(w / 2, h / 2, h * 0.05, w / 2, h / 2, w * 0.55);
    gr.addColorStop(0, '#1a7a5a'); gr.addColorStop(0.55, '#0f6046'); gr.addColorStop(1, '#073a2a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let n = 0; n < w * h / 90; n++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 1.5, 1); }
    for (let n = 0; n < 60; n++) { g.strokeStyle = `rgba(255,255,255,${0.012 + rnd() * 0.02})`; g.lineWidth = 2 + rnd() * 6; const y = rnd() * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (rnd() - 0.5) * 20); g.stroke(); }
    const X = (x) => (x + inL / 2) / inL * w, Y = (y) => (inW / 2 - y) / inW * h;
    g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = Math.max(2, w / 700); g.beginPath(); g.moveTo(X(headX), Y(W / 2)); g.lineTo(X(headX), Y(-W / 2)); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.45)'; for (const x of [headX, 0, L / 4]) { g.beginPath(); g.arc(X(x), Y(0), w / 400, 0, 7); g.fill(); }
  });
  t.anisotropy = HIGH() ? 8 : 2;
  return t;
}

function pocketTexture() {
  return canvasTex(THREE, 256, 256, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 6, w / 2, w / 2, w / 2);
    gr.addColorStop(0, '#000'); gr.addColorStop(0.7, '#050403'); gr.addColorStop(1, '#2a180c');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(120,80,45,.35)'; g.lineWidth = 1.4;
    for (let r = 30; r < w / 2; r += 16) { g.beginPath(); g.arc(w / 2, w / 2, r, 0, 7); g.stroke(); }
    for (let a = 0; a < 24; a++) { g.beginPath(); g.moveTo(w / 2, w / 2); g.lineTo(w / 2 + Math.cos(a / 24 * 6.283) * w / 2, w / 2 + Math.sin(a / 24 * 6.283) * w / 2); g.stroke(); }
  });
}

function dashTexture() {
  const t = canvasTex(THREE, 64, 4, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 0, w * 0.6, h); });
  t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; return t;
}
function fadeTexture() {
  const t = canvasTex(THREE, 64, 4, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,.15)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  t.colorSpace = THREE.NoColorSpace; return t;
}

function roundRectPath(p, x, y, w, h, r) {
  p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r); p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y);
}

// Back wall of the hall, painted once: dark wood wainscot, oxblood wallpaper, a cue rack, framed prints, a chalkboard
// score strip and warm pools of lamp light. One textured plane, no lights, so it costs one draw call.
function hallWall(S) {
  const T = THREE, w = 2048, h = 768;
  const map = canvasTex(T, w, h, (g) => {
    const rnd = rngFn(9);
    g.fillStyle = '#3a1219'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 3;
    for (let x = 0; x < w; x += 64) for (let y = 0; y < h * 0.9; y += 64) { g.beginPath(); g.moveTo(x + 32, y + 10); g.lineTo(x + 52, y + 32); g.lineTo(x + 32, y + 54); g.lineTo(x + 12, y + 32); g.closePath(); g.stroke(); }
    // wainscot
    const wy = h * 0.9; g.fillStyle = '#4a2814'; g.fillRect(0, wy, w, h - wy);
    for (let i = 0; i < 400; i++) { g.strokeStyle = `rgba(0,0,0,${0.05 + rnd() * 0.12})`; g.lineWidth = 1 + rnd() * 2; const y = wy + rnd() * (h - wy); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (rnd() - 0.5) * 8); g.stroke(); }
    for (let x = 40; x < w; x += 170) { g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 5; g.strokeRect(x, wy + 36, 130, h - wy - 70); g.strokeStyle = 'rgba(255,190,110,.12)'; g.lineWidth = 2; g.strokeRect(x + 5, wy + 41, 120, h - wy - 80); }
    g.fillStyle = '#6a3b1c'; g.fillRect(0, wy - 14, w, 22); g.fillStyle = 'rgba(255,210,150,.3)'; g.fillRect(0, wy - 14, w, 3); // chair rail
    // props sit low on the wall: the camera only sees the band just above the table
    g.save(); g.setTransform(0.75, 0, 0, 0.75, 256, 330);
    // cue rack (left)
    g.fillStyle = '#2a140a'; g.fillRect(150, 150, 170, 330); g.fillStyle = '#6a3b1c'; g.fillRect(150, 150, 170, 16); g.fillRect(150, 440, 170, 16);
    for (let i = 0; i < 4; i++) { const x = 176 + i * 36; const cg = g.createLinearGradient(x, 0, x + 14, 0); cg.addColorStop(0, '#d9b57a'); cg.addColorStop(1, '#8a5a2a'); g.fillStyle = cg; g.fillRect(x, 120, 12, 360); g.fillStyle = '#2a150c'; g.fillRect(x - 1, 360, 14, 120); g.fillStyle = '#c9a24a'; g.fillRect(x - 1, 356, 14, 4); }
    // framed prints
    const frame = (x, y, fw, fh, fn) => { g.fillStyle = '#c9a24a'; g.fillRect(x - 10, y - 10, fw + 20, fh + 20); g.fillStyle = '#2a140a'; g.fillRect(x - 4, y - 4, fw + 8, fh + 8); g.save(); g.beginPath(); g.rect(x, y, fw, fh); g.clip(); fn(x, y, fw, fh); g.restore(); };
    frame(560, 130, 220, 170, (x, y, a, b) => { const gr = g.createLinearGradient(0, y, 0, y + b); gr.addColorStop(0, '#2f4a6a'); gr.addColorStop(0.6, '#d9a066'); gr.addColorStop(1, '#2a3a2a'); g.fillStyle = gr; g.fillRect(x, y, a, b); g.fillStyle = '#1a2416'; g.beginPath(); g.moveTo(x, y + b); g.lineTo(x + a * 0.3, y + b * 0.55); g.lineTo(x + a * 0.55, y + b * 0.8); g.lineTo(x + a * 0.8, y + b * 0.5); g.lineTo(x + a, y + b); g.fill(); });
    frame(1740, 150, 150, 200, (x, y, a, b) => { g.fillStyle = '#e8dcc0'; g.fillRect(x, y, a, b); g.fillStyle = '#8a1f2a'; g.beginPath(); g.arc(x + a / 2, y + b * 0.4, 44, 0, 7); g.fill(); g.fillStyle = '#e8dcc0'; g.beginPath(); g.arc(x + a / 2, y + b * 0.4, 22, 0, 7); g.fill(); g.fillStyle = '#8a1f2a'; g.fillRect(x + 20, y + b * 0.78, a - 40, 8); });
    // chalkboard strip with tally marks
    g.fillStyle = '#c9a24a'; g.fillRect(1290, 150, 380, 190); g.fillStyle = '#1c2a22'; g.fillRect(1300, 160, 360, 170);
    g.strokeStyle = 'rgba(245,240,225,.8)'; g.lineWidth = 4; g.lineCap = 'round';
    for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) { const x0 = 1330 + k * 100, y0 = 205 + r * 70; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x0 + i * 14, y0); g.lineTo(x0 + i * 14, y0 + 38); g.stroke(); } g.beginPath(); g.moveTo(x0 - 6, y0 + 30); g.lineTo(x0 + 54, y0 + 8); g.stroke(); }
    // sconces and warm light pools
    for (const x of [450, 1100, 1560]) { const gr = g.createRadialGradient(x, 240, 4, x, 240, 340); gr.addColorStop(0, 'rgba(255,196,110,.55)'); gr.addColorStop(1, 'rgba(255,196,110,0)'); g.fillStyle = gr; g.fillRect(x - 340, 0, 680, h); g.fillStyle = '#c9a24a'; g.fillRect(x - 6, 226, 12, 40); g.fillStyle = '#fff2c8'; g.beginPath(); g.arc(x, 220, 14, 0, 7); g.fill(); }
    g.restore();
    const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,.6)'); v.addColorStop(0.45, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  });
  const wall = new T.Mesh(new T.PlaneGeometry(6.6, 2.45), new T.MeshBasicMaterial({ map, fog: true }));
  wall.position.set(0, FLOOR + 1.225, -1.9);
  S.scene.add(wall);
}

// ---- the scene --------------------------------------------------------------------------------------------------
function build(S, v) {
  const T = THREE, hi = HIGH(), { L, W, pockets, cornerMouth: cm, sideMouth: sm } = v.table, sc = S.scene, D = S.data;
  look(S, { bg: 0x120a06, fog: [7, 24], exposure: hi ? 1.05 : 1.15, target: [0, 0, 0], key: { from: [0.9, 3.2, 1.3], size: 3.4, intensity: hi ? 1.1 : 1.1 }, rim: 0.4, fill: 0.5, warm: 0.65 });
  const rm = room(S, { floorY: FLOOR, size: 16, floor: 'wood', wall: 0x1a0d07 });
  rm.floor.material.color.set(HIGH() ? 0x6a5a50 : 0x9a8a80);
  hallWall(S);
  S.cam = director(S, { pos: [0, 1.85, 2.3], look: [0, 0, 0.1], drift: 0.008 });
  S.camera.fov = 38; S.camera.updateProjectionMatrix();

  const inL = L + 2 * CW, inW = W + 2 * CW, outL = inL + 2 * RWD, outW = inW + 2 * RWD;
  const woodMap = tex.wood(T, { a: '#8a4d27', b: '#3b1b0a', repeat: [1.6, 1.6] });
  const woodDark = tex.wood(T, { a: '#5a3018', b: '#26110a', seed: 3, repeat: [1.2, 1.2] });
  const wood = mat(T, 'wood', 0xffffff, { map: woodMap }), woodD = mat(T, 'wood', 0xffffff, { map: woodDark });

  // felt bed
  const bedMap = clothTexture(L, W, inL, inW, v.table.headX);
  const bed = new T.Mesh(new T.PlaneGeometry(inL, inW), mat(T, 'felt', 0xffffff, { map: bedMap }));
  bed.rotation.x = -Math.PI / 2; bed.receiveShadow = true; sc.add(bed);
  const under = new T.Mesh(new T.BoxGeometry(inL, 0.06, inW), mat(T, 'matte', 0x0f3a28)); under.position.y = -0.031; sc.add(under);

  // wooden frame (one extrusion with the cloth opening cut out)
  const sh = new T.Shape(); roundRectPath(sh, -outL / 2, -outW / 2, outL, outW, 0.07);
  const hole = new T.Path(); roundRectPath(hole, -inL / 2, -inW / 2, inL, inW, 0.012); sh.holes.push(hole);
  const depth = 0.16, bt = 0.012;
  const fg = new T.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bt, bevelSize: 0.012, bevelSegments: hi ? 4 : 1, curveSegments: hi ? 10 : 4 });
  fg.rotateX(-Math.PI / 2); fg.translate(0, H_RAIL - depth - bt, 0);
  const frame = new T.Mesh(fg, wood); frame.castShadow = true; frame.receiveShadow = true; sc.add(frame);
  // cabinet under the rails, and legs
  const skirt = new T.Mesh(roundedBox(T, outL - 0.07, 0.2, outW - 0.07, 0.035), woodD); skirt.position.y = -0.21; skirt.castShadow = true; skirt.receiveShadow = true; sc.add(skirt);
  const trim = new T.Mesh(roundedBox(T, outL - 0.02, 0.025, outW - 0.02, 0.01), mat(T, 'brass', 0xb08a3a)); trim.position.y = -0.1; sc.add(trim);
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const leg = new T.Mesh(roundedBox(T, 0.17, FLOOR * -1 - 0.3, 0.17, 0.03), woodD); leg.position.set(sx * (outL / 2 - 0.2), (FLOOR - 0.31) / 2, sz * (outW / 2 - 0.2)); leg.castShadow = true; sc.add(leg);
    const foot = new T.Mesh(roundedBox(T, 0.2, 0.05, 0.2, 0.02), mat(T, 'brass', 0x9a7a35)); foot.position.set(leg.position.x, FLOOR + 0.025, leg.position.z); sc.add(foot);
  }

  // cushions: green rubber, angled at the pocket ends
  const feltM = mat(T, 'felt', 0xffffff, { map: tex.felt(T, { color: '#1a7550', repeat: [6, 6] }) });
  const cushion = (len, ang, cx, cz) => {
    const m = CW * 0.9, s = new T.Shape(); s.moveTo(-len / 2, 0); s.lineTo(len / 2, 0); s.lineTo(len / 2 - m, CW); s.lineTo(-len / 2 + m, CW); s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 });
    g.rotateX(-Math.PI / 2);
    const mesh = new T.Mesh(g, feltM); mesh.rotation.y = ang; mesh.position.set(cx, 0.002, cz); mesh.castShadow = true; mesh.receiveShadow = true; sc.add(mesh);
  };
  for (const s of [1, -1]) for (const q of [1, -1]) {
    const x0 = sm, x1 = L / 2 - cm;
    cushion(x1 - x0, s > 0 ? 0 : Math.PI, q * (x0 + x1) / 2, -s * W / 2);
  }
  for (const s of [1, -1]) cushion(W - 2 * cm, s > 0 ? -Math.PI / 2 : Math.PI / 2, s * L / 2, 0);

  // diamonds (mother of pearl) in the rails
  const pearl = mat(T, 'ceramic', 0xf3ead2), dg = new T.CylinderGeometry(0.0105, 0.0105, 0.004, 4);
  const dia = (x, z) => { const m = new T.Mesh(dg, pearl); m.position.set(x, H_RAIL + 0.002, z); m.rotation.y = Math.PI / 4; m.scale.set(0.75, 1, 1); sc.add(m); };
  const off = CW + RWD / 2;
  for (let j = 1; j < 8; j++) if (j !== 4) for (const s of [1, -1]) dia(-L / 2 + j * L / 8, s * (W / 2 + off));
  for (let j = 1; j < 4; j++) for (const s of [1, -1]) { const m = new T.Mesh(dg, pearl); m.position.set(s * (L / 2 + off), H_RAIL + 0.002, -W / 2 + j * W / 4); m.scale.set(0.75, 1, 1); m.rotation.y = Math.PI / 4 + Math.PI / 2; sc.add(m); }

  // pockets: black leather cups with a brass ring
  const pt = pocketTexture(), brass = mat(T, 'brass', 0xc9a24a), leather = mat(T, 'rubber', 0x1e1109);
  for (const p of pockets) {
    const [x, z] = P3(p.x, p.y), pr = p.r * 1.04;
    const disc = new T.Mesh(new T.CircleGeometry(pr, hi ? 40 : 24), new T.MeshBasicMaterial({ map: pt })); disc.rotation.x = -Math.PI / 2; disc.position.set(x, H_RAIL + 0.0015, z); sc.add(disc);
    const collar = new T.Mesh(new T.TorusGeometry(pr + 0.003, 0.0125, 10, hi ? 40 : 24), leather); collar.rotation.x = Math.PI / 2; collar.position.set(x, H_RAIL + 0.004, z); collar.castShadow = true; sc.add(collar);
    const ring = new T.Mesh(new T.TorusGeometry(pr + 0.017, 0.0042, 8, hi ? 40 : 24), brass); ring.rotation.x = Math.PI / 2; ring.position.set(x, H_RAIL + 0.002, z); sc.add(ring);
  }
  // a chalk cube on a corner of the rail
  const chalk = new T.Mesh(roundedBox(T, 0.032, 0.03, 0.032, 0.004), mat(T, 'matte', 0x3f7fb5)); chalk.position.set(L / 2 - 0.45, H_RAIL + 0.016, W / 2 + off + 0.002); chalk.rotation.y = 0.5; chalk.castShadow = true; sc.add(chalk);

  // hanging lamp: three shades on one bar, warm light pools on the cloth
  const lampY = 1.0, lampMat = mat(T, 'plastic', 0x2c1a10, { side: T.DoubleSide, roughness: 0.5 });
  const lamp = new T.Group();
  const bar = new T.Mesh(roundedBox(T, 1.9, 0.045, 0.05, 0.015), mat(T, 'brass', 0x8a6a2a)); bar.position.y = 0.2; lamp.add(bar);
  const profile = [[0.05, 0.19], [0.07, 0.17], [0.15, 0.1], [0.26, 0.02], [0.3, 0]].map(([r, y]) => new T.Vector2(r, y));
  const lathe = new T.LatheGeometry(profile, hi ? 40 : 24);
  for (const x of [-0.7, 0, 0.7]) {
    const g = new T.Group(); g.position.x = x;
    g.add(new T.Mesh(lathe, lampMat));
    const rim = new T.Mesh(new T.TorusGeometry(0.3, 0.008, 6, hi ? 36 : 20), mat(T, 'brass', 0xc9a24a)); rim.rotation.x = Math.PI / 2; g.add(rim);
    const bulb = new T.Mesh(new T.SphereGeometry(0.045, 16, 12), new T.MeshBasicMaterial({ color: 0xffe2a8 })); bulb.position.y = 0.06; g.add(bulb);
    const rod = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 0.18, 6), mat(T, 'brass', 0x8a6a2a)); rod.position.y = 0.27; g.add(rod);
    lamp.add(g);
    const sp = new T.SpotLight(0xffe0aa, hi ? 4 : 3.5, 6, 0.62, 1, 1.5); sp.position.set(x, 0.03, 0); sp.target.position.set(x * 0.8, -lampY, 0); lamp.add(sp, sp.target);
  }
  for (const x of [-0.8, 0.8]) { const ch = new T.Mesh(new T.CylinderGeometry(0.004, 0.004, 3, 4), mat(T, 'metal', 0x222222)); ch.position.set(x, 1.7, 0); lamp.add(ch); }
  lamp.position.y = lampY;
  sc.add(lamp);

  // balls
  const geo = new T.SphereGeometry(R, hi ? 56 : 28, hi ? 40 : 20);
  D.balls = Array.from({ length: 16 }, (_, i) => {
    const m = new T.Mesh(geo, mat(T, 'gloss', 0xffffff, { map: ballTexture(i) }));
    m.castShadow = true; m.position.y = R; m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    const b = blob(T, R * 1.9, 0.42); b.position.y = 0.0012; sc.add(b); m.userData.blob = b;
    sc.add(m); return m;
  });
  D.pos = Array(16).fill(null);

  // cue: tip at the origin, butt towards -x
  const cue = new T.Group();
  const cyl = (r0, r1, len, at, m) => { const c = new T.Mesh(new T.CylinderGeometry(r1, r0, len, 16), m); c.rotation.z = Math.PI / 2; c.position.x = -(at + len / 2); cue.add(c); return c; };
  cyl(0.0064, 0.0064, 0.012, 0, mat(T, 'rubber', 0x3a78b8));
  cyl(0.0066, 0.0066, 0.026, 0.012, mat(T, 'ceramic', 0xf4f0e6));
  cyl(0.0066, 0.0108, 0.80, 0.038, mat(T, 'wood', 0xe6c690));
  cyl(0.0108, 0.0112, 0.014, 0.838, mat(T, 'brass', 0xc9a24a));
  cyl(0.0112, 0.0142, 0.40, 0.852, mat(T, 'wood', 0x3a1f12));
  cyl(0.0142, 0.0148, 0.012, 1.252 - 0.2, mat(T, 'brass', 0xc9a24a));
  cyl(0.0132, 0.0138, 0.20, 1.0, mat(T, 'cloth', 0x15151a));
  cyl(0.0142, 0.0152, 0.18, 1.252, mat(T, 'wood', 0x2a150c));
  cyl(0.0152, 0.0152, 0.022, 1.432, mat(T, 'rubber', 0x101010));
  cue.traverse(o => { if (o.isMesh) o.castShadow = true; });
  sc.add(cue); D.cue = cue;

  // aim guides: dashed aim line, ghost ball, object ball path, cue ball deflection
  const dash = dashTexture(), fade = fadeTexture(), unit = new T.PlaneGeometry(1, 1); unit.translate(0.5, 0, 0);
  const mk = (color, map, opacity, width) => {
    const m = new T.Mesh(unit, new T.MeshBasicMaterial({ color, map, transparent: true, opacity, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.scale.y = width; m.renderOrder = 2;
    const g = new T.Group(); g.position.y = 0.0045; g.add(m); sc.add(g); g.userData.m = m; return g;
  };
  const dashMap = dash.clone(); dashMap.needsUpdate = true;
  D.line = mk(0xffffff, dashMap, 0.8, 0.0045); D.objLine = mk(0xffd36b, fade, 0.95, 0.007); D.cueLine = mk(0x8fdcff, fade, 0.8, 0.0045); D.bounce = mk(0xffffff, dash.clone(), 0.35, 0.003);
  D.objLine.userData.m.material.map.needsUpdate = true;
  const ghost = new T.Group();
  const ring = new T.Mesh(new T.RingGeometry(R - 0.0032, R, 40), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
  const fill = new T.Mesh(new T.CircleGeometry(R, 32), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, depthWrite: false }));
  ring.rotation.x = fill.rotation.x = -Math.PI / 2; ghost.add(ring, fill); ghost.position.y = 0.0046; sc.add(ghost); D.ghost = ghost;
  const hand = new T.Mesh(new T.RingGeometry(R * 1.35, R * 1.6, 40), new T.MeshBasicMaterial({ color: 0xf4b942, transparent: true, opacity: 0.9, depthWrite: false }));
  hand.rotation.x = -Math.PI / 2; hand.position.y = 0.005; sc.add(hand); D.hand = hand;

  // HUD
  const team = (cls) => el('div', { class: `a3-pill pl-team ${cls}` });
  D.hud = { a: team('a'), b: team('b') };
  S.hud.append(D.hud.a, D.hud.b);
  D.say = banner(S); D.cap = caption(S);
  D.aim = makeAimSmoother(); D.shot = null; D.spd = Array(16).fill(0);
  D.camP = new T.Vector3(0, 1.85, 2.3); D.camL = new T.Vector3(0, 0, 0.1); D.focus = [0, 0];
  D.lastHit = 0;
}

// ---- balls -------------------------------------------------------------------------------------------------------
const AX = new THREE.Vector3();
function setBall(S, i, p, drop = 0, dt = 0.016) {
  const D = S.data, m = D.balls[i], prev = D.pos[i];
  if (!p || drop >= 1) { m.visible = false; m.userData.blob.visible = false; D.pos[i] = null; D.spd[i] = 0; return; }
  m.visible = true; m.userData.blob.visible = drop < 0.2;
  const [x, z] = P3(p[0], p[1]);
  D.spd[i] = 0;
  if (prev) {
    const dx = x - prev[0], dz = z - prev[1], d = Math.hypot(dx, dz);
    if (d > 1e-6 && d < 0.4) { m.rotateOnWorldAxis(AX.set(dz / d, 0, -dx / d), d / R); D.spd[i] = d / Math.max(dt, 1e-3); }
  }
  m.position.set(x, R - drop * 0.075, z); m.scale.setScalar(1 - drop * 0.25);
  const b = m.userData.blob; b.position.x = x; b.position.z = z;
  D.pos[i] = [x, z];
}
function settle(S, v) { for (let i = 0; i < 16; i++) setBall(S, i, v.balls[i]); }

// ---- cue and guides ----------------------------------------------------------------------------------------------
function poseCue(S, c, a, gap, sx, sy, show) {
  const D = S.data; D.cue.visible = !!show;
  if (!show) return;
  const dirx = Math.cos(a), dirz = -Math.sin(a), rx = Math.sin(a), rz = Math.cos(a), [x, z] = P3(c[0], c[1]);
  const lat = (sx || 0) * R * 0.5, up = (sy || 0) * R * 0.5;
  D.cue.position.set(x - dirx * (R + gap) + rx * lat, R + up + 0.002, z - dirz * (R + gap) + rz * lat);
  D.cue.rotation.set(0, a, -0.07);
}
function placeGuides(S, v, balls, a, on) {
  const D = S.data, c = balls[0];
  const hide = () => { D.line.visible = D.objLine.visible = D.cueLine.visible = D.ghost.visible = D.bounce.visible = false; };
  if (!on || !c) return hide();
  const g = aimGuide({ ...v, balls }, a); if (!g) return hide();
  const [x, z] = P3(c[0], c[1]), len = Math.hypot(g.x - c[0], g.y - c[1]);
  D.line.visible = true; D.line.position.set(x, 0.0045, z); D.line.rotation.y = a; D.line.scale.x = Math.max(0.001, len - 0.0);
  D.line.userData.m.material.map.repeat.x = Math.max(1, len / 0.035);
  D.objLine.visible = D.cueLine.visible = D.ghost.visible = D.bounce.visible = false;
  const [gx, gz] = P3(g.x, g.y);
  if (g.kind === 'ball') {
    const b = balls[g.id], [bx, bz] = P3(b[0], b[1]);
    D.ghost.visible = true; D.ghost.position.set(gx, 0.0046, gz);
    D.objLine.visible = true; D.objLine.position.set(bx, 0.0045, bz); D.objLine.rotation.y = Math.atan2(g.oy, g.ox); D.objLine.scale.x = Math.max(0.01, g.objLen);
    if (g.cueLen > 0.04) { D.cueLine.visible = true; D.cueLine.position.set(gx, 0.0045, gz); D.cueLine.rotation.y = Math.atan2(g.cueDy, g.cueDx); D.cueLine.scale.x = g.cueLen; }
  } else {
    D.ghost.visible = true; D.ghost.position.set(gx, 0.0046, gz);
    D.bounce.visible = true; D.bounce.position.set(gx, 0.0045, gz); D.bounce.rotation.y = Math.atan2(g.by, g.bx); D.bounce.scale.x = Math.max(0.01, g.bounceLen);
    D.bounce.userData.m.material.map.repeat.x = Math.max(1, g.bounceLen / 0.04);
  }
}

// ---- HUD ---------------------------------------------------------------------------------------------------------
function hud(S, v, ctx) {
  const P = ctx.players, H = S.data.hud;
  const team = (node, side) => {
    const g = v.groups?.[side];
    const ids = g === 'solids' ? [1, 2, 3, 4, 5, 6, 7] : g === 'stripes' ? [9, 10, 11, 12, 13, 14, 15] : [];
    node.classList.toggle('on', !v.finished && v.side === side);
    const shooter = v.side === side && v.current && v.teams[side].length > 1 ? ` · ${P.get(v.current)?.name || ''}` : '';
    morph(node, el('div', { class: 'nm' }, teamName(v, P, side)), el('div', { class: 'gr' }, groupLabel(g) + shooter),
      ids.length ? el('div', { class: 'balls' }, ids.map(i => el('i', { class: v.balls[i] ? '' : 'gone', style: { background: isStripe(i) ? `linear-gradient(180deg,#f4f1e6 28%,${ballColor(i)} 28% 72%,#f4f1e6 72%)` : ballColor(i), color: [2, 4, 7].includes(i) ? '#fff' : '#111' } }, String(i)))) : null);
  };
  team(H.a, 0); team(H.b, 1);
}
function idleText(v, P) {
  const n = P.get(v.current)?.name || '?';
  if (v.finished) return v.resultTitle || '';
  if (v.thinking) return `${n} is lining up a shot`;
  if (v.ballInHand === 'kitchen') return `${n} places the cue ball to break`;
  if (v.ballInHand) return `${n} has ball in hand`;
  return v.isBreak ? `${n} is about to break` : `${n} is lining up a shot`;
}

// ---- playing a shot ----------------------------------------------------------------------------------------------
async function playShot(S, v) {
  const D = S.data, shot = v.shot, ctx = D.ctx, rp = makeReplay(shot, v.table), now = performance.now(), t00 = now;
  const cur = D.aim.step(0);
  D.shot = { shot, rp, a0: now, t0: 0, phase: 'stroke', p0: cur ? cur.p : shot.power * 0.6, ev: 0 };
  D.cap('');
  await tween(S, HIT_MS, () => {}, x => x);
  D.shot.phase = 'roll'; D.shot.t0 = performance.now();
  ctx.sfx.play('cue');
  await tween(S, rp.dur * 1000 + 120, () => {}, x => x);
  D.shot.phase = 'done';
  settle(S, v);
  const text = shotText(v, ctx.players);
  D.capHold = performance.now() + 2600; D.capText = text; D.cap(text);
  if (v.last?.foul) D.say('Foul!', 1500);
  if (v.finished) { ctx.sfx.chime(); D.say(v.resultTitle || 'Game over', 2800); }
  await wait(S, 700);
  D.shot = null; D.lastTxt = null;
  if (!(D.liveAt > t00)) D.aim.reset();
  D.liveCue = null;
  settle(S, D.v); hud(S, D.v, ctx);
}

// ---- entry point -------------------------------------------------------------------------------------------------
export function render(root, v, ctx) {
  const S = stage(THREE, root, 'pool', (S) => build(S, v), { fov: 38, bg: 0x07100c });
  if (!S) return;
  const D = S.data, prev = D.v;
  D.v = v; D.ctx = ctx;
  ctx.onLive('pool', (d, msg) => {
    if (msg.tv || !D.v || msg.from !== D.v.current) return;
    if (d.k === 'aim') { D.aim.push(d); D.liveAt = performance.now(); }
    else if (d.k === 'cue') { D.liveCue = { x: d.x, y: d.y, seq: D.v.seq }; }
  });
  if (S.fresh) {
    settle(S, v); hud(S, v, ctx); D.seen = v.shot?.seq; D.lastCur = v.current; D.lastTxt = '';
    D.wantText = idleText(v, ctx.players);
  } else {
    if (v.shot && v.shot.pk && v.shot.seq !== D.seen) {
      D.seen = v.shot.seq;
      const snap = v; S.queue.add(() => playShot(S, snap));
    }
    if (v.current !== D.lastCur) { D.aim.reset(); D.liveCue = null; D.lastCur = v.current; }
    if (!S.queue.busy && !D.shot) { settle(S, v); hud(S, v, ctx); }
    D.wantText = idleText(v, ctx.players);
  }
  if (D.liveCue && v.seq > D.liveCue.seq) D.liveCue = null;
  if (S.fresh) {
    S.frame = (dt, t) => frame(S, dt, t);
    D.capHold = 0;
  }
}

function frame(S, dt, t) {
  const D = S.data, v = D.v, ctx = D.ctx, now = performance.now(), table = v.table;
  const shot = D.shot;
  let focus = null;
  if (shot) {
    const tms = now - shot.a0;
    let pose;
    if (shot.phase === 'stroke') pose = strokePose(tms, shot.p0, shot.shot.power);
    else pose = strokePose(Math.max(HIT_MS, now - shot.a0), shot.p0, shot.shot.power);
    const start = shot.rp.at(0), c0 = start[0] || { x: v.balls[0]?.[0] || 0, y: v.balls[0]?.[1] || 0 };
    if (shot.phase === 'roll') {
      const tt = (now - shot.t0) / 1000, pos = shot.rp.at(tt);
      let sx = 0, sz = 0, n = 0;
      for (let i = 0; i < 16; i++) { const p = pos[i]; setBall(S, i, p ? [p.x, p.y] : null, p ? p.drop : 0, dt); if (p && D.spd[i] > 0.12) { const w = i === 0 ? 1.5 : 1; sx += p.x * w; sz += p.y * w; n += w; } }
      if (n) focus = [sx / n, sz / n];
      const evs = shot.rp.events;
      while (shot.ev < evs.length && evs[shot.ev].t <= tt) {
        const e = evs[shot.ev++];
        if (e.k === 'hit' && e.v > 0.1 && now - D.lastHit > 30) { ctx.sfx.play('clack', e.v); D.lastHit = now; if (e.v > 2.6) S.cam.shake(0.012, 280); }
        else if (e.k === 'rail' && e.v > 0.5 && now - D.lastHit > 30) { ctx.sfx.play('rail'); D.lastHit = now; }
        else if (e.k === 'pot') { ctx.sfx.play('pocket'); S.cam.shake(0.006, 200); }
      }
    } else if (shot.phase === 'stroke') {
      for (let i = 0; i < 16; i++) setBall(S, i, start[i] ? [start[i].x, start[i].y] : null, 0, dt);
    }
    poseCue(S, [c0.x, c0.y], shot.shot.angle, pose.gap, shot.shot.sx, shot.shot.sy, pose.a > 0.04 && shot.phase !== 'done');
    if (D.guideKey !== 'off') { D.guideKey = 'off'; placeGuides(S, v, [], 0, false); } D.hand.visible = false;
  } else {
    // aiming: human shooters stream their aim from the phone, the computer through the game state
    const c = v.balls[0] ? (D.liveCue && v.ballInHand ? [D.liveCue.x, D.liveCue.y] : v.balls[0]) : null;
    if (c && v.ballInHand && D.liveCue) setBall(S, 0, c, 0, dt);
    if (v.thinking) D.aim.push({ a: v.aim.angle, p: v.aim.pull ? v.aim.power : 0, sx: 0, sy: 0 });
    else if (!D.aim.has) D.aim.push({ a: v.aim.angle, p: 0, sx: 0, sy: 0 });
    const a = D.aim.step(dt), on = !v.finished && !!v.current && !!c && !!a;
    if (on) {
      poseCue(S, c, a.a, pullGap(a.p) + 0.004, a.sx, a.sy, true);
      // the guide only changes when the aim or the cue ball moves: don't rebuild it (and make garbage) every frame
      const key = `${v.seq}|${Math.round(a.a * 1e4)}|${Math.round(c[0] * 1e4)}|${Math.round(c[1] * 1e4)}`;
      if (key !== D.guideKey) { D.guideKey = key; const balls = v.balls.slice(); balls[0] = c; placeGuides(S, v, balls, a.a, true); }
    } else { D.cue.visible = false; if (D.guideKey !== 'off') { D.guideKey = 'off'; placeGuides(S, v, [], 0, false); } }
    D.hand.visible = !!(on && v.ballInHand);
    if (D.hand.visible) { D.hand.position.x = P3(c[0], c[1])[0]; D.hand.position.z = P3(c[0], c[1])[1]; D.hand.material.opacity = 0.55 + Math.sin(now / 240) * 0.3; }
    D.focusCue = c;
    // caption follows the state once a result has been shown for a while
    if (now > (D.capHold || 0) && D.lastTxt !== D.wantText) { D.lastTxt = D.wantText; D.cap(D.wantText); }
  }
  // camera: overview while aiming (leaning a little toward the cue ball), a gentle follow during the shot
  const cue = D.focusCue;
  let tp, tl, k = 1 - Math.exp(-dt * 1.5);
  if (shot && shot.phase === 'roll') {
    const f = focus || D.focus; D.focus = f;
    tl = [f[0] * 0.5, 0, -f[1] * 0.5 + 0.06]; tp = [f[0] * 0.45, 1.55, 1.85 - f[1] * 0.3];
  } else if (shot) { tl = [D.camL.x, 0, D.camL.z]; tp = [D.camP.x, D.camP.y, D.camP.z]; }
  else if (cue && !v.finished) { tl = [cue[0] * 0.22, 0, -cue[1] * 0.22 + 0.1]; tp = [cue[0] * 0.2, 1.8, 2.25 - cue[1] * 0.1]; k = 1 - Math.exp(-dt * 1.1); }
  else { tl = [0, 0, 0.1]; tp = [0, 1.85, 2.3]; }
  D.camP.x = lerpN(D.camP.x, tp[0], k); D.camP.y = lerpN(D.camP.y, tp[1], k); D.camP.z = lerpN(D.camP.z, tp[2], k);
  D.camL.x = lerpN(D.camL.x, tl[0], k); D.camL.y = lerpN(D.camL.y, tl[1], k); D.camL.z = lerpN(D.camL.z, tl[2], k);
  S.cam.pos.copy(D.camP); S.cam.look.copy(D.camL);
}
export const resultsBehind = true;
