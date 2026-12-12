// Cup Pong: TV. A long 3D table with a triangle of water cups at each end; the camera swings behind whoever is
// throwing. The server says where each ball lands; the TV only animates it (arc, splash, rim bounce, miss).
import * as THREE from '../../vendor/three.module.min.js';
import { el, put } from '../net.js';
import { stage, lights, canvasTex, lambert, phong, banner, addCss, lerp, clamp } from './arcade3d-common.js';
import { TEAM_COL, TEAM_NAME, CUP_R } from './cuppong-common.js';

addCss('cp-tv-css', `
.cp-team { top: 22px; width: 380px; }
.cp-team.t0 { left: 24px; } .cp-team.t1 { right: 24px; }
.cp-team h3 { margin: 0 0 6px; font-family: var(--serif); font-size: 30px; display: flex; justify-content: space-between; align-items: baseline; }
.cp-team h3 b { font-size: 46px; }
.cp-team.on { border-color: var(--gold); box-shadow: 0 0 0 3px rgba(244,185,66,.5); }
.cp-pl { display: flex; align-items: center; gap: 10px; font-size: 22px; font-weight: 700; padding: 2px 0; opacity: .75; }
.cp-pl.on { opacity: 1; color: var(--gold); }
.cp-pl i { width: 16px; height: 16px; border-radius: 50%; flex-shrink: 0; }
.cp-turn { left: 50%; top: 24px; transform: translateX(-50%); text-align: center; min-width: 420px; }
.cp-turn .who { font-family: var(--serif); font-size: 30px; font-weight: 800; }
.cp-turn .sub { font-size: 19px; color: var(--mint); margin-top: 4px; }
`);

const L = 1.2, W = 0.35, BALL = 0.02, TFLY = 0.9, HOLD = 1700;
// Table end of the team that throws: team 0 stands at +z, team 1 at -z.
const endZ = (t) => (t === 0 ? L : -L);
// A cup of team t (given in the thrower's frame, thrown at from the other end) -> world x, z.
const cupX = (t, x) => (t === 0 ? -x : x);
const cupZ = (t, d) => (t === 0 ? -L + d : L - d);

function makeCup(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(CUP_R, CUP_R * 0.72, 0.11, 18, 1, true), phong(THREE, color, { side: THREE.DoubleSide, shininess: 80 }));
  body.position.y = 0.055; body.castShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(CUP_R, 0.004, 6, 20), lambert(THREE, 0xffffff)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.11;
  const water = new THREE.Mesh(new THREE.CylinderGeometry(CUP_R * 0.9, CUP_R * 0.74, 0.01, 16), new THREE.MeshLambertMaterial({ color: 0x8fd8ee, transparent: true, opacity: 0.85 })); water.position.y = 0.075;
  const base = new THREE.Mesh(new THREE.CircleGeometry(CUP_R * 0.72, 16), lambert(THREE, color)); base.rotation.x = -Math.PI / 2; base.position.y = 0.002;
  g.add(body, rim, water, base);
  return g;
}

function build(S) {
  const T = THREE, sc = S.scene;
  S.camera.fov = 36; S.camera.updateProjectionMatrix();
  lights(S, { size: 4.2, target: [0, 0, 0], from: [0.8, 3.2, 0.6], key: 2.0, fill: 1.7 });
  const top = canvasTex(T, 256, 512, (g, w, h) => {
    g.fillStyle = '#1d5a4a'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,.07)'; for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 4);
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    g.lineWidth = 4; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 34, 0, 7); g.stroke();
    g.fillStyle = 'rgba(217,87,59,.32)'; g.fillRect(8, 8, w - 16, 70);
    g.fillStyle = 'rgba(59,125,217,.32)'; g.fillRect(8, h - 78, w - 16, 70);
  });
  const tb = new T.Mesh(new T.BoxGeometry(2 * W, 0.04, 2 * L), lambert(THREE, 0xffffff, { map: top })); tb.position.y = -0.02; tb.receiveShadow = true; sc.add(tb);
  const wood = phong(THREE, 0x6b4426, { shininess: 25 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const lg = new T.Mesh(new T.BoxGeometry(0.07, 0.72, 0.07), wood); lg.position.set(sx * (W - 0.05), -0.4, sz * (L - 0.1)); sc.add(lg); }
  const edge = new T.Mesh(new T.BoxGeometry(2 * W + 0.06, 0.05, 2 * L + 0.06), wood); edge.position.y = -0.065; sc.add(edge);
  const floor = new T.Mesh(new T.PlaneGeometry(60, 60), lambert(THREE, 0x15201c)); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.77; floor.receiveShadow = true; sc.add(floor);
  const ring = new T.Mesh(new T.RingGeometry(0.018, 0.027, 24), new T.MeshBasicMaterial({ color: 0xf4b942, transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.004; sc.add(ring);
  const D = S.data;
  D.ring = ring; D.cups = [new Map(), new Map()]; D.balls = []; D.fx = []; D.say = banner(S); S.hud.lastChild.style.top = '64%';
  D.cam = { a: 0 }; D.seen = -1; D.hold = 0; D.ready = false; D.sig = '';
  D.hud = { t0: el('div', { class: 'a3-pill cp-team t0' }), t1: el('div', { class: 'a3-pill cp-team t1' }), turn: el('div', { class: 'a3-pill cp-turn' }) };
  S.hud.append(D.hud.t0, D.hud.t1, D.hud.turn);
}

function syncCups(S, v) {
  const D = S.data;
  for (const t of [0, 1]) {
    const map = D.cups[t], want = new Set();
    for (const c of v.teams[t].cups) {
      want.add(c.id);
      let m = map.get(c.id);
      if (!m) { m = { obj: makeCup(TEAM_COL[t]), x: cupX(t, c.x), z: cupZ(t, c.d), sink: 0 }; m.obj.position.set(m.x, 0, m.z); S.scene.add(m.obj); map.set(c.id, m); }
      m.tx = cupX(t, c.x); m.tz = cupZ(t, c.d);
    }
    for (const [id, m] of map) if (!want.has(id) && !m.sink) { S.scene.remove(m.obj); map.delete(id); }
  }
}

function hud(S, v, ctx) {
  const D = S.data, P = ctx.players;
  for (const t of [0, 1]) {
    put(D.hud['t' + t], el('h3', { style: { color: TEAM_COL[t] } }, `${TEAM_NAME[t]} cups`, el('b', {}, String(v.teams[t].cups.length))),
      v.teams[t].ids.map(id => el('div', { class: `cp-pl${id === v.current ? ' on' : ''}` }, el('i', { style: { background: P.get(id)?.color || '#888' } }), P.get(id)?.name || '?')));
    D.hud['t' + t].classList.toggle('on', !v.finished && v.turn.team === t);
  }
  const l = v.last;
  const who = v.finished ? `${TEAM_NAME[v.winnerTeam]} cups win!` : `${P.get(v.current)?.name || '?'} to throw`;
  const sub = v.finished ? 'Every cup is gone' : `Ball ${v.turn.ball} of 2${v.turn.back ? ' · balls back!' : ''}`;
  put(D.hud.turn, el('div', { class: 'who' }, who), el('div', { class: 'sub' }, sub));
}

function launch(S, v, ctx, l) {
  const D = S.data, foe = 1 - l.team, sz = endZ(l.team);
  const tx = cupX(foe, l.x), tz = cupZ(foe, l.d);
  const ball = { obj: new THREE.Mesh(new THREE.SphereGeometry(BALL, 12, 10), lambert(THREE, 0xfff5e0)), t0: performance.now(), sx: clamp(cupX(foe, l.ax) * 0.15, -0.1, 0.1), sz: sz + (l.team === 0 ? 0.12 : -0.12), tx, tz, l, free: null };
  ball.obj.castShadow = true; S.scene.add(ball.obj); D.balls.push(ball);
  D.hold = performance.now() + HOLD;
  ctx.sfx.flip();
  setTimeout(() => {
    if (!S.wrap.isConnected) return;
    if (l.result === 'sunk') {
      const m = D.cups[foe].get(l.cup); if (m) m.sink = performance.now();
      ctx.sfx.splash(); D.say(l.rim ? 'Rim and in!' : 'Splash!', 1100);
      for (let i = 0; i < 7; i++) D.fx.push({ obj: Object.assign(new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 5), new THREE.MeshBasicMaterial({ color: 0x9fe0f2 })), {}), x: tx, y: 0.1, z: tz, vx: (Math.random() - 0.5) * 0.5, vy: 0.9 + Math.random() * 0.7, vz: (Math.random() - 0.5) * 0.5, life: 0.8 });
      for (const f of D.fx) if (!f.obj.parent) S.scene.add(f.obj);
    } else if (l.result === 'rim') { ctx.sfx.tick(); D.say('Rim!', 900); }
    else { ctx.sfx.tick(); D.say('Miss', 800); }
    if (l.note === 'Balls back!') setTimeout(() => D.say('Balls back!', 1200), 1000);
    if (l.rerack) setTimeout(() => D.say('Re-rack!', 1000), 1000);
    if (l.note === 'Last cup!') setTimeout(() => ctx.sfx.chime(), 700);
  }, TFLY * 1000);
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'cuppong', build);
  if (!S) return;
  const D = S.data; D.v = v; D.ctx = ctx;
  const sig = `${v.seq}|${v.current}|${v.finished}|${v.teams[0].cups.length}|${v.teams[1].cups.length}`;
  if (sig !== D.sig) { D.sig = sig; hud(S, v, ctx); }
  if (!D.ready) { D.ready = true; D.seen = v.seq; syncCups(S, v); D.hold = 0; }
  else if (v.last && v.seq !== D.seen) { D.seen = v.seq; launch(S, v, ctx, v.last); }
  if (performance.now() >= D.hold) syncCups(S, v);
  S.frame = (dt) => {
    const vv = D.v, now = performance.now();
    if (now >= D.hold && D.dirty !== vv.seq) { D.dirty = vv.seq; syncCups(S, vv); }
    // camera: behind whoever throws, swinging round the table
    const ta = vv.turn.team === 0 ? 0 : Math.PI;
    D.cam.a = lerp(D.cam.a, ta, 1 - Math.pow(0.02, dt));
    const a = D.cam.a, R = L + 0.3;
    S.camera.position.set(Math.sin(a) * R * 0.1, 0.95, Math.cos(a) * R);
    S.camera.lookAt(0, 0.06, -Math.cos(a) * 0.9);
    // aim marker on the target triangle
    const foe = 1 - vv.turn.team;
    D.ring.visible = !vv.finished && now >= D.hold;
    D.ring.position.x = lerp(D.ring.position.x, cupX(foe, vv.aim.x), 0.3); D.ring.position.z = lerp(D.ring.position.z, cupZ(foe, vv.aim.d), 0.3);
    for (const t of [0, 1]) for (const [id, m] of D.cups[t]) {
      if (m.tx !== undefined) { m.x = lerp(m.x, m.tx, 0.12); m.z = lerp(m.z, m.tz, 0.12); m.obj.position.x = m.x; m.obj.position.z = m.z; }
      if (m.sink) {
        const k = (now - m.sink) / 500;
        if (k >= 1) { S.scene.remove(m.obj); D.cups[t].delete(id); } else { m.obj.scale.setScalar(1 - k * 0.9); m.obj.position.y = -k * 0.08; m.obj.rotation.z = k * 0.4; }
      }
    }
    for (const b of D.balls.slice()) {
      const k = (now - b.t0) / (TFLY * 1000), o = b.obj, l = b.l;
      if (k < 1) {
        const y0 = 0.32;
        o.position.set(lerp(b.sx, b.tx, k), lerp(y0, BALL, k * k) + Math.sin(k * Math.PI) * 0.42, lerp(b.sz, b.tz, k));
      } else if (l.result === 'sunk') { S.scene.remove(o); D.balls.splice(D.balls.indexOf(b), 1); }
      else {
        if (!b.free) { const dx = b.tx - b.sx, dz = b.tz - b.sz, n = Math.hypot(dx, dz) || 1; b.free = { x: b.tx, y: BALL, z: b.tz, vx: dx / n * 0.5 + (l.result === 'rim' ? (l.x > 0 ? 0.4 : -0.4) : 0), vy: l.result === 'rim' ? 1.4 : 0.9, vz: dz / n * 0.7 }; }
        const f = b.free; f.vy -= 7 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
        if (f.y < BALL && Math.abs(f.x) < W && Math.abs(f.z) < L) { f.y = BALL; f.vy = Math.abs(f.vy) * 0.5; f.vx *= 0.95; f.vz *= 0.95; }
        o.position.set(f.x, f.y, f.z);
        if (f.y < -0.9) { S.scene.remove(o); D.balls.splice(D.balls.indexOf(b), 1); }
      }
    }
    for (const f of D.fx.slice()) {
      f.life -= dt; f.vy -= 4 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.obj.position.set(f.x, f.y, f.z);
      if (f.life <= 0) { S.scene.remove(f.obj); D.fx.splice(D.fx.indexOf(f), 1); }
    }
  };
}
export const resultsBehind = true;
