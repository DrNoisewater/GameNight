// Beer Pong: TV. A long painted party table, red and blue party cups (lathe-turned, ribbed, white inside, liquid on top),
// a glossy ping-pong ball. The server says where each ball lands; the TV plays it at a readable pace (S.queue): the
// camera lines up behind the thrower, follows the ball's arc, then shows the splash and the cup being lifted away,
// or the rim bounce / miss roll-off. While a phone is pulling its slingshot (live lane) the TV shows the same
// predicted arc and landing circle.
import * as THREE from '../../vendor/three.module.min.js';
import { el, morph } from '../net.js';
import { stage, look, room, mat, tex, canvasTex, roundedBox, director, tween, wait, caption, banner, addCss, QUALITY, easeOut } from './arcade3d-common.js';
import { TEAM_COL, TEAM_NAME, CUP_R, CUP_H, BALL_R, PHONE_FROM, TABLE_L, TABLE_HALF_W, arcAt, lerp, clamp } from './cuppong-common.js';

addCss('cp-tv-css', `
.cp-team { top: 22px; width: 340px; }
.cp-team.t0 { left: 24px; } .cp-team.t1 { right: 24px; }
.cp-team h3 { margin: 0 0 6px; font-family: var(--serif); font-size: 28px; display: flex; justify-content: space-between; align-items: baseline; }
.cp-team h3 b { font-size: 44px; }
.a3-hud .cp-team { border-width: 3px; border-radius: 12px 12px 26px 26px; }
.a3-hud .cp-team.t0 { background: linear-gradient(180deg, rgba(190,30,40,.55), rgba(40,8,20,.88)); border-color: #ff5a5a; }
.a3-hud .cp-team.t1 { background: linear-gradient(180deg, rgba(40,90,210,.55), rgba(8,14,50,.88)); border-color: #6a9bff; }
.cp-team h3 { color: #fff !important; text-shadow: 0 3px 0 rgba(0,0,0,.4); }
.cp-team.on { box-shadow: 0 0 0 3px rgba(255,255,255,.85), 0 0 26px rgba(255,255,255,.35); }
[data-game="cuppong"] .a3-hud .cp-turn { border-radius: 999px; border: 3px dashed rgba(255,255,255,.55); background: rgba(14,12,40,.86); }
[data-game="cuppong"] .a3-hud .a3-caption { background: rgba(14,12,40,.86); border: 3px solid #fff; color: #fff; }
[data-game="cuppong"] .a3-banner { color: #fff; text-shadow: 0 5px 0 #d62a1f, 0 10px 0 #1f5fd0, 0 14px 30px rgba(0,0,0,.6); }
.cp-pl { display: flex; align-items: center; gap: 10px; font-size: 21px; font-weight: 700; padding: 2px 0; opacity: .7; }
.cp-pl.on { opacity: 1; color: var(--gold); }
.cp-pl i { width: 16px; height: 16px; border-radius: 50%; flex-shrink: 0; }
.cp-turn { left: 50%; top: 24px; transform: translateX(-50%); text-align: center; min-width: 360px; }
.cp-turn .who { font-family: var(--serif); font-size: 28px; font-weight: 800; }
.cp-turn .sub { font-size: 18px; color: var(--mint); margin-top: 4px; }
`);

const L2 = TABLE_L / 2, CUP_COLOR = [0xd62a1f, 0x1f5fd0], FLIGHT = 1350;
// Thrower frame (x right, d along the table from the thrower's edge, y up) -> world. Team 0 stands at +z, team 1 at -z.
const W = (t, x, y, d) => new THREE.Vector3(t === 0 ? x : -x, y, t === 0 ? L2 - d : -L2 + d);
const dirZ = (t) => (t === 0 ? -1 : 1);                       // world direction a team throws in

let cupGeo = null;
function cupGeometries() {
  if (cupGeo) return cupGeo;
  const R0 = CUP_R * 0.72, R1 = CUP_R, H = CUP_H, seg = QUALITY.high ? 40 : 20, V = (r, y) => new THREE.Vector2(r, y);
  const out = [V(0.0005, 0), V(R0 * 0.95, 0), V(R0, 0.003)];
  for (let i = 0; i <= 18; i++) { // ribbed wall
    const t = i / 18, rib = 0.0016 * (Math.exp(-(((t - 0.3) / 0.045) ** 2)) + Math.exp(-(((t - 0.62) / 0.045) ** 2)));
    out.push(V(lerp(R0, R1, t) + rib, 0.003 + t * (H - 0.006)));
  }
  out.push(V(R1 + 0.0022, H - 0.001), V(R1 + 0.0032, H + 0.0012), V(R1 + 0.0012, H + 0.0032), V(R1 - 0.0012, H + 0.002));
  const inn = [V(R1 - 0.0016, H + 0.0015), V(R1 - 0.0028, H - 0.002), V(R0 - 0.0028, 0.007), V(0.0005, 0.007)];
  cupGeo = {
    outer: new THREE.LatheGeometry(out, seg), inner: new THREE.LatheGeometry(inn, seg),
    liquid: new THREE.CircleGeometry(lerp(R0, R1, 0.6) * 0.95, seg),
  };
  cupGeo.liquid.rotateX(-Math.PI / 2);
  return cupGeo;
}
const cupMats = [];
function makeCup(t) {
  const T = THREE, G = cupGeometries();
  cupMats[t] ||= {
    out: mat(T, 'plastic', CUP_COLOR[t], { roughness: 0.3 }),
    inn: mat(T, 'plastic', 0xf3eee6, { side: T.DoubleSide }),
    liq: mat(T, 'glass', 0x9fdcf0, { opacity: 0.82 }),
  };
  const M = cupMats[t], g = new T.Group();
  const o = new T.Mesh(G.outer, M.out); o.castShadow = true; o.receiveShadow = true;
  const i = new T.Mesh(G.inner, M.inn); i.receiveShadow = true;
  const q = new T.Mesh(G.liquid, M.liq); q.position.y = CUP_H * 0.6;
  g.add(o, i, q);
  return g;
}

// Party wall painted once: navy with red and blue light washes, bunting, confetti dots and balloon clusters.
function partyWall(T) {
  const t = canvasTex(T, 1024, 384, (g, w, h) => {
    let sd = 3; const r = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
    g.fillStyle = '#141a40'; g.fillRect(0, 0, w, h);
    for (const [x, c] of [[0.1, '255,60,80'], [0.9, '60,120,255'], [0.5, '200,80,255']]) { const gr = g.createRadialGradient(w * x, h * 0.5, 10, w * x, h * 0.5, w * 0.4); gr.addColorStop(0, `rgba(${c},.45)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    for (let i = 0; i < 90; i++) { g.fillStyle = ['#ff5a5a', '#6a9bff', '#ffd27a', '#ffffff'][i % 4]; g.globalAlpha = 0.35; g.fillRect(r() * w, r() * h, 6, 3); } g.globalAlpha = 1;
    // bunting
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 175); g.quadraticCurveTo(w / 2, 255, w, 175); g.stroke();
    for (let i = 1; i < 30; i++) { const u = i / 30, x = u * w, y = 175 + 4 * u * (1 - u) * 40 + 1; g.fillStyle = ['#e0342a', '#2a6bdc', '#f6f0e2'][i % 3]; g.beginPath(); g.moveTo(x - 14, y); g.lineTo(x + 14, y); g.lineTo(x, y + 34); g.closePath(); g.fill(); }
    // balloons
    const balloon = (x, y, c) => { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y + 30); g.quadraticCurveTo(x - 8, y + 80, x + 4, h); g.stroke(); const gr = g.createRadialGradient(x - 8, y - 10, 2, x, y, 36); gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, c); gr.addColorStop(1, c); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 24, 33, 0, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(x - 5, y + 38); g.lineTo(x + 5, y + 38); g.lineTo(x, y + 31); g.fill(); };
    [[330, 300, '#e0342a'], [378, 322, '#2a6bdc'], [292, 330, '#f6c33a'], [700, 306, '#2a6bdc'], [748, 328, '#e0342a'], [660, 332, '#b04adc']].forEach(a => balloon(...a));
  });
  return t;
}
function clothTex(T) {
  return canvasTex(T, 256, 128, (g, w, h) => {
    g.fillStyle = '#c8281f'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, 'rgba(0,0,0,.25)'); gr.addColorStop(0.5, 'rgba(255,255,255,.1)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(x, 0, 16, h); }
    g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, 6, w, 6);
  });
}

function paintedTop(T) {
  const w = 512, h = 1536;
  const map = canvasTex(T, w, h, (g) => {
    g.fillStyle = '#0f4a3a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 9; g.strokeRect(10, 10, w - 20, h - 20);
    g.lineWidth = 6; g.beginPath(); g.moveTo(10, h / 2); g.lineTo(w - 10, h / 2); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 46, 0, 7); g.stroke();
    g.fillStyle = 'rgba(214,42,31,.38)'; g.fillRect(14, 14, w - 28, 120);
    g.fillStyle = 'rgba(31,95,208,.38)'; g.fillRect(14, h - 134, w - 28, 120);
  });
  map.anisotropy = QUALITY.high ? 8 : 2;
  return map;
}

function build(S) {
  const T = THREE, sc = S.scene, D = S.data;
  S.camera.fov = 40; S.camera.updateProjectionMatrix();
  look(S, { bg: 0x0b1210, fog: [10, 30], exposure: 0.95, target: [0, 0, 0], key: { from: [0.9, 3.1, 0.6], size: 3.4, intensity: 2.8 }, rim: 0.9, fill: 0.9 });
  room(S, { floorY: -0.76, size: 14, floor: 'wood', wall: 0x33443a, lamp: { at: [0, 1.75, 0], width: 1.5, color: 0xb02a2a, power: 18, angle: 0.9 } });
  const back = new T.Mesh(new T.PlaneGeometry(14, 6), mat(T, 'matte', 0x1a2048)); back.position.set(0, 2.24, 7); back.rotation.y = Math.PI; sc.add(back);
  // the table: wooden slab, painted top, legs
  const woodMap = tex.wood(T, { a: '#8a5a34', b: '#4a2c14', planks: 0 });
  const woodM = mat(T, 'wood', 0xb89a7a, { map: woodMap });
  const slab = new T.Mesh(roundedBox(T, 2 * TABLE_HALF_W + 0.06, 0.05, TABLE_L + 0.06, 0.012), woodM); slab.position.y = -0.026; slab.castShadow = slab.receiveShadow = true; sc.add(slab);
  const top = new T.Mesh(new T.PlaneGeometry(2 * TABLE_HALF_W, TABLE_L), mat(T, 'gloss', 0xcfd8d2, { map: paintedTop(T), roughness: 0.4, clearcoat: 0.4 }));
  top.rotation.x = -Math.PI / 2; top.position.y = 0.0006; top.receiveShadow = true; sc.add(top);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const lg = new T.Mesh(new T.CylinderGeometry(0.03, 0.022, 0.72, 14), woodM); lg.position.set(sx * (TABLE_HALF_W - 0.06), -0.41, sz * (L2 - 0.15)); lg.castShadow = true; sc.add(lg);
  }
  const bar = new T.Mesh(new T.BoxGeometry(0.03, 0.05, TABLE_L - 0.4), woodM); bar.position.y = -0.2; sc.add(bar);
  // paper tablecloth hanging off both long sides, red with white pleat stripes
  const clothM = mat(T, 'cloth', 0xffffff, { map: clothTex(T), side: T.DoubleSide });
  for (const sx of [-1, 1]) { const c = new T.Mesh(new T.PlaneGeometry(TABLE_L + 0.06, 0.5), clothM); c.rotation.y = sx * Math.PI / 2; c.position.set(sx * (TABLE_HALF_W + 0.031), -0.26, 0); sc.add(c); }
  // near walls behind each end of the table, with party string lights hung across them and a soft lamp glow
  const wallM = new T.MeshBasicMaterial({ map: partyWall(T) }), cordM = new T.MeshBasicMaterial({ color: 0x050505 }), bulbG = new T.SphereGeometry(0.045, 10, 8);
  for (const sz of [-1, 1]) {
    const wl = new T.Mesh(new T.PlaneGeometry(9, 3.4), wallM); wl.position.set(0, 0.95, sz * 3.4); wl.rotation.y = sz > 0 ? Math.PI : 0; wl.receiveShadow = true; sc.add(wl);
    const pl = new T.PointLight(0xffc88a, QUALITY.high ? 1.6 : 1.2, 5, 2); pl.position.set(0, 1.6, sz * 3.1); sc.add(pl);
    for (let row = 0; row < 2; row++) for (let i = 0; i < 17; i++) {
      const u = i / 16, x = -3.6 + u * 7.2, y = 0.95 - row * 0.3 - Math.sin(u * Math.PI) * 0.22;
      const b = new T.Mesh(bulbG, new T.MeshBasicMaterial({ color: [0xffd27a, 0xff7a6e, 0x8cc8ff, 0xa6f0b4][(i + row) % 4] })); b.position.set(x, y, sz * 3.3); sc.add(b);
      const gl = new T.Mesh(new T.CircleGeometry(0.16, 16), new T.MeshBasicMaterial({ color: b.material.color, transparent: true, opacity: 0.16, depthWrite: false })); gl.position.set(x, y, sz * 3.31); gl.rotation.y = sz > 0 ? Math.PI : 0; sc.add(gl);
      if (i) { const prevU = (i - 1) / 16, px = -3.6 + prevU * 7.2, py = 0.95 - row * 0.3 - Math.sin(prevU * Math.PI) * 0.22, len = Math.hypot(x - px, y - py);
        const c = new T.Mesh(new T.BoxGeometry(len, 0.006, 0.006), cordM); c.position.set((x + px) / 2, (y + py) / 2, sz * 3.3); c.rotation.z = Math.atan2(y - py, x - px); sc.add(c); }
    }
  }
  // ball, droplets, aim ghost
  D.ball = new T.Mesh(new T.SphereGeometry(BALL_R, QUALITY.high ? 32 : 16, QUALITY.high ? 20 : 10), mat(T, 'gloss', 0xfff4e2, { roughness: 0.2 }));
  D.ball.castShadow = true; D.ball.visible = false; sc.add(D.ball);
  D.dropMat = new T.MeshBasicMaterial({ color: 0xb9ecff, transparent: true, opacity: 0.9 }); D.dropGeo = new T.SphereGeometry(0.006, 6, 5);
  const gold = new T.MeshBasicMaterial({ color: 0xf4b942, transparent: true, opacity: 0.95, depthWrite: false });
  D.ghost = new T.Group(); D.ghost.visible = false;
  D.dots = Array.from({ length: 26 }, () => { const m = new T.Mesh(new T.SphereGeometry(0.0065, 6, 5), gold); D.ghost.add(m); return m; });
  D.ring = new T.Mesh(new T.RingGeometry(0.93, 1, 48), new T.MeshBasicMaterial({ color: 0xf4b942, transparent: true, opacity: 0.95, side: T.DoubleSide, depthWrite: false }));
  D.disc = new T.Mesh(new T.CircleGeometry(1, 40), new T.MeshBasicMaterial({ color: 0xf4b942, transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false }));
  for (const m of [D.ring, D.disc]) { m.rotation.x = -Math.PI / 2; m.renderOrder = 3; D.ghost.add(m); }
  sc.add(D.ghost);
  S.cam = director(S, { pos: [0, 0.6, L2 + 0.4], look: [0, 0.05, -0.6], drift: 0.006 });
  D.cap = caption(S); D.say = banner(S); S.hud.lastChild.style.top = '62%';
  D.cups = [new Map(), new Map()]; D.fx = []; D.live = null; D.sig = ''; D.ready = false; D.seen = -1;
  D.hud = { t0: el('div', { class: 'a3-pill cp-team t0' }), t1: el('div', { class: 'a3-pill cp-team t1' }), turn: el('div', { class: 'a3-pill cp-turn' }) };
  S.hud.append(D.hud.t0, D.hud.t1, D.hud.turn);
}

// What the table looks like for the team that throws next: the camera stands behind their end, a little above.
const restSpot = (t) => W(t, 0.16, BALL_R, 1.3);
const idlePose = (t) => ({ pos: W(t, 0, 0.5, 0.35).toArray(), look: W(t, 0, 0.03, 2.05).toArray() });

function syncCups(S, v) {
  const D = S.data;
  for (const t of [0, 1]) {
    const map = D.cups[t], want = new Set(), thrower = 1 - t;
    for (const c of v.teams[t].cups) {
      want.add(c.id);
      const p = W(thrower, c.x, 0, c.d);
      let m = map.get(c.id);
      if (!m) { m = { obj: makeCup(t), t }; m.obj.position.set(p.x, 0, p.z); S.scene.add(m.obj); map.set(c.id, m); }
      m.tx = p.x; m.tz = p.z;
    }
    for (const [id, m] of map) if (!want.has(id)) { S.scene.remove(m.obj); map.delete(id); }
  }
}

function hud(S, v, ctx) {
  const D = S.data, P = ctx.players;
  for (const t of [0, 1]) {
    morph(D.hud['t' + t], el('h3', { style: { color: TEAM_COL[t] } }, `${TEAM_NAME[t]} cups`, el('b', {}, String(v.teams[t].cups.length))),
      v.teams[t].ids.map(id => el('div', { class: `cp-pl${id === v.current ? ' on' : ''}` }, el('i', { style: { background: P.get(id)?.color || '#888' } }), P.get(id)?.name || '?')));
    D.hud['t' + t].classList.toggle('on', !v.finished && v.turn.team === t);
  }
  const who = v.finished ? `${TEAM_NAME[v.winnerTeam]} cups win!` : `${P.get(v.current)?.name || '?'} to throw`;
  const sub = v.finished ? 'Every cup is gone' : v.redeem ? 'Redemption: keep throwing until you miss' : `Ball ${v.turn.ball} of 2${v.turn.back ? ' · balls back!' : ''}${v.overtime ? ' · overtime' : ''}`;
  morph(D.hud.turn, el('div', { class: 'who' }, who), el('div', { class: 'sub' }, sub));
}

// Everything that should be true when no throw is playing: cups, scoreboard, caption, camera.
function settle(S, ctx, instant) {
  const D = S.data, v = D.v;
  syncCups(S, v); hud(S, v, ctx);
  const P = ctx.players;
  D.cap(v.finished ? '' : `${P.get(v.current)?.name || '?'} (${TEAM_NAME[v.turn.team]}) is up: pull the ball back on your phone`);
  const pose = v.finished ? { pos: [1.3, 0.9, 0.2], look: [0, 0.05, 0] } : idlePose(v.turn.team);
  if (instant) { S.cam.set(pose.pos, pose.look); for (const t of [0, 1]) for (const m of D.cups[t].values()) { m.obj.position.x = m.tx; m.obj.position.z = m.tz; } }
  else S.cam.to({ ...pose, ms: 1100 });
}

function splash(S, p, n = 22) {
  const D = S.data;
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(D.dropGeo, D.dropMat), a = Math.random() * 6.3, sp = 0.05 + Math.random() * 0.16;
    m.position.copy(p); S.scene.add(m);
    D.fx.push({ m, vx: Math.cos(a) * sp, vy: 0.9 + Math.random() * 1.1, vz: Math.sin(a) * sp, life: 0.9 });
  }
}

async function play(S, l, ctx) {
  const D = S.data, t = l.team, foe = 1 - t, name = ctx.players.get(l.by)?.name || 'Player', ball = D.ball;
  const endY = l.result === 'miss' ? BALL_R : CUP_H + BALL_R, to = [l.x, endY, l.d];
  D.ghost.visible = false; D.live = null;
  D.cap(`${name} throws…`);
  ball.visible = true; ball.scale.setScalar(1); const rest = restSpot(t).clone(), start = W(t, PHONE_FROM[0], PHONE_FROM[1], PHONE_FROM[2]); ball.position.copy(rest);
  const launch = { pos: W(t, l.ax * 0.3, 0.55, -0.15), look: W(t, l.ax * 0.5, 0.1, 1.9) };
  await Promise.all([S.cam.to({ pos: launch.pos.toArray(), look: launch.look.toArray(), ms: 650 }), tween(S, 650, (k) => { ball.position.lerpVectors(rest, start, k); })]);
  ctx.sfx.flip();
  // flight: the camera glides in behind the ball and follows it down the table
  const back = new THREE.Vector3(0, 0, -dirZ(t)), fwd = back.clone().negate();
  const hold = new THREE.Vector3();
  await tween(S, FLIGHT, (k) => {
    const p = arcAt(PHONE_FROM, to, k), w = W(t, p[0], p[1], p[2]);
    ball.position.copy(w); ball.rotation.x = -dirZ(t) * k * 14; ball.rotation.z = k * 3;
    const b = easeOut(clamp(k / 0.45, 0, 1));
    const cp = w.clone().addScaledVector(back, 0.5 - 0.1 * k).add(hold.set(l.ax * 0.1 * (1 - k), 0.17, 0));
    cp.lerpVectors(launch.pos, cp, b);
    const lk = w.clone().addScaledVector(fwd, 0.5 + 0.5 * k); lk.y = lerp(launch.look.y, w.y * 0.6, b);
    S.cam.set(cp.toArray(), lk.toArray());
  }, (x) => x);
  // landing
  const land = W(t, l.x, 0, l.d), m = l.result === 'sunk' ? D.cups[foe].get(l.cup) : null;
  const camSide = (extra = 0.5) => ({ pos: land.clone().add(new THREE.Vector3(0.42 * (l.x >= 0 ? 1 : -1) * (t === 0 ? 1 : -1), 0.34, -dirZ(t) * (0.45 + extra * 0.2))).toArray(), look: land.clone().setY(0.07).toArray() });
  if (l.result === 'sunk' && m) {
    ctx.sfx.splash();
    S.cam.to({ ...camSide(), ms: 750 });
    const cupPos = m.obj.position;
    await tween(S, 200, (k) => { ball.position.set(lerp(land.x, cupPos.x, k), lerp(CUP_H + BALL_R, 0.075, k), lerp(land.z, cupPos.z, k)); }, (x) => x);
    splash(S, new THREE.Vector3(cupPos.x, CUP_H * 0.62, cupPos.z));
    S.cam.shake(0.008, 250);
    D.say(l.rim ? 'RIM AND IN!' : 'SPLASH!', 1400);
    D.cap(`${name} sinks a ${TEAM_NAME[foe].toLowerCase()} cup`);
    const rel = ball.position.clone().sub(cupPos); m.obj.add(ball); ball.position.copy(rel);
    await tween(S, 450, (k) => { ball.position.y = 0.072 + Math.sin(k * 6.3) * 0.004 * (1 - k); }, (x) => x);
    // the cup is lifted away
    const sgn = cupPos.x >= 0 ? 1 : -1, p0 = cupPos.clone();
    await tween(S, 900, (k) => {
      const e = k * k * (3 - 2 * k);
      m.obj.position.set(p0.x + sgn * 0.45 * e, 0.38 * Math.sin(Math.min(1, k * 1.3) * Math.PI / 2) + 0.1 * e, p0.z - dirZ(t) * 0.1 * e);
      m.obj.rotation.z = -sgn * 0.7 * e; m.obj.scale.setScalar(1 - 0.75 * e);
    }, (x) => x);
    S.scene.remove(m.obj); D.cups[foe].delete(l.cup); m.obj.remove(ball); ball.visible = false;
  } else {
    // rim or miss: the ball bounces on and rolls off
    let vel = new THREE.Vector3((to[0] - PHONE_FROM[0]) * (t === 0 ? 1 : -1) / (FLIGHT / 1000) * 0.5, -1.0, dirZ(t) * (to[2] - PHONE_FROM[2]) / (FLIGHT / 1000) * 0.6);
    let rimCup = null;
    if (l.result === 'rim') {
      let bd = 9; for (const c of D.cups[foe].values()) { const d = Math.hypot(c.obj.position.x - land.x, c.obj.position.z - land.z); if (d < bd) { bd = d; rimCup = c; } }
      if (rimCup) {
        const out = new THREE.Vector3(land.x - rimCup.obj.position.x, 0, land.z - rimCup.obj.position.z); if (out.lengthSq() < 1e-8) out.set(l.x >= 0 ? 1 : -1, 0, 0); out.normalize();
        vel = new THREE.Vector3(out.x * 0.55, 1.5, out.z * 0.55 + dirZ(t) * 0.12);
        ctx.sfx.tick(); D.say('RIM!', 1000); D.cap(`${name}: off the rim`);
        S.cam.to({ ...camSide(), ms: 700 });
        const c0 = rimCup.obj, ax = -out.z, az = out.x;
        tween(S, 700, (k) => { const a = Math.sin(k * 20) * 0.12 * (1 - k); c0.rotation.x = az * a; c0.rotation.z = -ax * a; }, (x) => x);
      }
    } else { ctx.sfx.tick(); D.say('MISS', 900); D.cap(`${name} misses`); S.cam.to({ ...camSide(0), ms: 700 }); }
    const pos = ball.position.clone(); let last = performance.now(), hits = 0;
    const cups = [...D.cups[0].values(), ...D.cups[1].values()].map(c => c.obj.position);
    await tween(S, 1500, () => {
      const now = performance.now(), dt = Math.min(0.04, (now - last) / 1000); last = now;
      vel.y -= 9.8 * dt; pos.addScaledVector(vel, dt);
      const onTable = Math.abs(pos.x) < TABLE_HALF_W + 0.02 && Math.abs(pos.z) < L2 + 0.02;
      if (onTable && pos.y < BALL_R && vel.y < 0) { pos.y = BALL_R; vel.y = -vel.y * 0.58; if (Math.abs(vel.y) < 0.2) vel.y = 0; vel.x *= 0.93; vel.z *= 0.93; if (hits++ < 3) ctx.sfx.tick(); }
      if (onTable && pos.y <= BALL_R + 0.001) { vel.x *= 1 - 0.8 * dt; vel.z *= 1 - 0.8 * dt; }
      for (const c of cups) { // cups are in the way
        const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz);
        if (pos.y < CUP_H && d < CUP_R + BALL_R && d > 1e-5) { const n = (CUP_R + BALL_R) / d; pos.x = c.x + dx * n; pos.z = c.z + dz * n; const dot = (vel.x * dx + vel.z * dz) / d; if (dot < 0) { vel.x -= 1.5 * dot * dx / d; vel.z -= 1.5 * dot * dz / d; } }
      }
      if (pos.y < -0.72) { pos.y = -0.72 + BALL_R; vel.y = -vel.y * 0.4; vel.x *= 0.8; vel.z *= 0.8; }
      ball.position.copy(pos); ball.rotation.x += vel.z * dt * 30; ball.rotation.z -= vel.x * dt * 30;
    }, (x) => x);
    ball.visible = false;
  }
  if (l.note === 'Balls back!') { D.say('BALLS BACK!', 1400); ctx.sfx.chime(); }
  if (l.rerack) D.say('RE-RACK!', 1400);
  if (l.note === 'Last cup! Redemption') { D.say('LAST CUP! REDEMPTION', 1800); ctx.sfx.chime(); }
  if (l.note === 'Overtime!') D.say('OVERTIME!', 1600);
  if (l.note === 'Redemption missed') ctx.sfx.chime();
  await wait(S, 500);
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'cuppong', build);
  if (!S) return;
  const D = S.data; D.v = v; D.ctx = ctx;
  ctx.onLive?.('cuppong-tv', (d, m) => {
    if (m?.tv || d?.k !== 'cpaim') return;
    D.live = { ...d, at: performance.now() };
    if (!D.relay) D.relay = (() => { let busy = false; return (x) => { if (busy) return; busy = true; setTimeout(() => { busy = false; }, 50); ctx.live?.(x); }; })();
    if (d.on) D.relay(d); else ctx.live?.(d);
  });
  const sig = `${v.seq}|${v.current}|${v.finished}|${v.teams[0].cups.length}|${v.teams[1].cups.length}|${v.turn.ball}`;
  if (!D.ready) { D.ready = true; D.seen = v.seq; D.sig = sig; settle(S, ctx, true); }
  else if (v.last && v.seq !== D.seen) {
    D.seen = v.seq; D.sig = sig;
    const l = v.last;
    S.queue.add(async () => { await play(S, l, ctx); settle(S, ctx, false); });
  } else if (sig !== D.sig && !S.queue.busy) { D.sig = sig; settle(S, ctx, false); }
  S.frame = (dt) => {
    const vv = D.v, now = performance.now();
    for (const t of [0, 1]) for (const m of D.cups[t].values()) {
      if (m.tx !== undefined && !S.queue.busy) { m.obj.position.x = lerp(m.obj.position.x, m.tx, 1 - Math.pow(0.04, dt)); m.obj.position.z = lerp(m.obj.position.z, m.tz, 1 - Math.pow(0.04, dt)); }
    }
    for (const f of D.fx.slice()) {
      f.life -= dt; f.vy -= 6 * dt; f.m.position.x += f.vx * dt; f.m.position.y += f.vy * dt; f.m.position.z += f.vz * dt;
      f.m.scale.setScalar(clamp(f.life * 2, 0, 1));
      if (f.life <= 0 || f.m.position.y < 0) { S.scene.remove(f.m); D.fx.splice(D.fx.indexOf(f), 1); }
    }
    // a phone is pulling its slingshot: show the same predicted arc and landing circle
    const a = D.live, show = !!a && a.on && now - a.at < 1500 && !S.queue.busy && !vv.finished;
    D.ghost.visible = show;
    if (show) {
      const t = vv.turn.team, to = [a.x, CUP_H, a.d];
      D.dots.forEach((m, i) => { const p = arcAt(PHONE_FROM, to, (i + 1) / D.dots.length); m.position.copy(W(t, p[0], p[1], p[2])); m.scale.setScalar(1.3 - 0.6 * i / D.dots.length); });
      const c = W(t, a.x, CUP_H + 0.003, a.d), r = vv.wobble || 0.027;
      for (const m of [D.ring, D.disc]) { m.position.copy(c); m.scale.setScalar(r); }
    }
    if (!S.queue.busy) { D.ball.visible = !vv.finished; D.ball.position.copy(restSpot(vv.turn.team)); }
  };
}
export const resultsBehind = true;
