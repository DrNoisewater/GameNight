// Darts: TV. A 3D board on the wall; darts fly in to where the server says they landed.
import * as THREE from '../../vendor/three.module.min.js';
import { el, put } from '../net.js';
import { stage, lights, canvasTex, lambert, phong, banner, addCss, lerp } from './arcade3d-common.js';
import { drawBoard, scoreText, modeName } from './darts-common.js';

addCss('darts-tv-css', `
.dt-side { left: 24px; top: 24px; bottom: 24px; width: 400px; display: flex; flex-direction: column; gap: 10px; }
.dt-mode { font-family: var(--serif); color: var(--gold); font-size: 24px; font-weight: 800; }
.dt-round { font-size: 17px; color: var(--mint); margin-bottom: 6px; }
.dt-p { display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 14px; border: 2px solid transparent; font-size: 22px; font-weight: 700; }
.dt-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.dt-p i { width: 18px; height: 18px; border-radius: 50%; flex-shrink: 0; }
.dt-p .nm { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dt-p b { font-family: var(--serif); font-size: 34px; }
.dt-turn { right: 24px; bottom: 24px; width: 330px; text-align: center; }
.dt-turn .who { font-family: var(--serif); font-size: 26px; font-weight: 800; }
.dt-turn .ds { display: flex; gap: 8px; justify-content: center; margin: 10px 0 4px; }
.dt-turn .ds span { min-width: 84px; padding: 8px 6px; border-radius: 12px; background: rgba(255,255,255,.08); font-size: 24px; font-weight: 800; }
.dt-turn .ds span.empty { opacity: .3; }
.dt-turn .tot { font-size: 18px; color: var(--mint); }
`);

const MM = 0.001;

function makeDart(color) {
  const g = new THREE.Group();
  const steel = phong(THREE, 0xb8bec4, { shininess: 90 }), barrel = phong(THREE, 0x9a9fa5, { shininess: 70 });
  const add = (geo, mat, z) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = Math.PI / 2; m.position.z = z; m.castShadow = true; g.add(m); return m; };
  add(new THREE.CylinderGeometry(0.0008, 0.0012, 0.03, 6), steel, 0.015);       // point (tip at z = 0)
  add(new THREE.CylinderGeometry(0.0035, 0.003, 0.045, 8), barrel, 0.052);      // barrel
  add(new THREE.CylinderGeometry(0.0018, 0.0018, 0.035, 6), lambert(THREE, 0x222222), 0.092); // shaft
  const fl = lambert(THREE, color, { side: THREE.DoubleSide });
  for (const r of [0, Math.PI / 2]) { // two crossed flights along the dart's axis
    const h = new THREE.Group(), f = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.03), fl);
    f.rotation.y = Math.PI / 2; h.add(f); h.rotation.z = r; h.position.z = 0.118; g.add(h);
  }
  return g;
}

function build(S) {
  const T = THREE, sc = S.scene;
  S.camera.fov = 38; S.camera.updateProjectionMatrix();
  S.camera.position.set(-0.17, -0.04, 1.05); S.camera.lookAt(-0.17, 0, 0);
  lights(S, { size: 1.2, target: [0, 0, 0], from: [0.25, 0.9, 1.3], key: 2.6, fill: 1.2 });
  const wall = canvasTex(T, 256, 256, (g, w, h) => { g.fillStyle = '#2a1d14'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { g.fillStyle = x % 64 ? '#2f2017' : '#26190f'; g.fillRect(x, 0, 30, h); } });
  wall.wrapS = wall.wrapT = T.RepeatWrapping; wall.repeat.set(4, 2);
  const back = new T.Mesh(new T.PlaneGeometry(4, 2.4), lambert(THREE, 0xffffff, { map: wall })); back.position.z = -0.04; back.receiveShadow = true; sc.add(back);
  const cab = new T.Mesh(new T.BoxGeometry(0.62, 0.62, 0.03), phong(THREE, 0x3a2414, { shininess: 20 })); cab.position.z = -0.025; cab.receiveShadow = true; sc.add(cab);
  const face = canvasTex(T, 1024, 1024, (g, s) => drawBoard(g, s));
  const edge = new T.Mesh(new T.CylinderGeometry(0.225, 0.225, 0.035, 48), lambert(THREE, 0x111111));
  edge.rotation.x = Math.PI / 2; edge.position.z = -0.0175; sc.add(edge);
  const board = new T.Mesh(new T.CircleGeometry(0.225, 64), lambert(THREE, 0xffffff, { map: face }));
  board.position.z = 0.0002; board.receiveShadow = true; sc.add(board);
  const ring = new T.Mesh(new T.RingGeometry(0.012, 0.016, 24), new T.MeshBasicMaterial({ color: 0xf4b942, transparent: true, opacity: 0.85, depthWrite: false }));
  ring.position.z = 0.003; sc.add(ring);
  const D = S.data;
  D.ring = ring; D.darts = []; D.seen = new Set(); D.say = banner(S);
  D.hud = { side: el('div', { class: 'a3-pill dt-side' }), turn: el('div', { class: 'a3-pill dt-turn' }) };
  S.hud.append(D.hud.side, D.hud.turn);
}

function syncDarts(S, v, ctx) {
  const D = S.data, now = ctx.now();
  const list = v.turnDarts.length ? v.turnDarts : (now < v.busyUntil && v.lastTurn ? v.lastTurn.darts : []);
  const keep = new Set(list.map(d => d.seq));
  D.darts = D.darts.filter(d => { if (keep.has(d.seq)) return true; S.scene.remove(d.obj); return false; });
  for (const d of list) {
    if (D.darts.some(x => x.seq === d.seq)) continue;
    const col = ctx.players.get(d.by)?.color || '#f4b942';
    const obj = makeDart(new THREE.Color(col));
    S.scene.add(obj);
    const fresh = !D.seen.has(d.seq) && D.ready;
    D.darts.push({ seq: d.seq, obj, x: d.x * MM, y: d.y * MM, t0: fresh ? performance.now() : 0, miss: d.label === 'Miss' && Math.hypot(d.x, d.y) > 225, d });
    D.seen.add(d.seq);
    if (fresh) setTimeout(() => {
      ctx.sfx.tick();
      if (d.bust) { D.say('Bust!'); ctx.sfx.boom(); }
      else if (d.note === 'Checkout!' || d.note === 'Round the clock!') { D.say(d.note, 2200); ctx.sfx.chime(); }
      else if (d.label === 'Bull' || d.label.startsWith('T')) D.say(d.label === 'Bull' ? 'Bullseye!' : `Treble ${d.label.slice(1)}!`, 900);
    }, 330);
  }
  D.ready = true;
}

function hud(S, v, ctx) {
  const D = S.data, P = ctx.players;
  put(D.hud.side, el('div', { class: 'dt-mode' }, modeName(v.mode)), el('div', { class: 'dt-round' }, `Round ${Math.min(v.round, v.maxRounds)} of ${v.maxRounds}`),
    v.order.map(id => el('div', { class: `dt-p${id === v.current ? ' on' : ''}` }, el('i', { style: { background: P.get(id)?.color || '#888' } }), el('span', { class: 'nm' }, P.get(id)?.name || '?'), el('b', {}, scoreText(v, id)))));
  const showLast = !v.turnDarts.length && v.lastTurn && ctx.now() < v.busyUntil;
  const darts = showLast ? v.lastTurn.darts : v.turnDarts, who = showLast ? v.lastTurn.by : v.current;
  const total = darts.reduce((s, d) => s + d.pts, 0);
  put(D.hud.turn, el('div', { class: 'who' }, v.finished ? `${P.get(v.winner)?.name} wins!` : `${P.get(who)?.name || '?'}${showLast ? '' : ' throwing'}`),
    el('div', { class: 'ds' }, [0, 1, 2].map(i => el('span', { class: darts[i] ? '' : 'empty' }, darts[i] ? darts[i].label : '·'))),
    el('div', { class: 'tot' }, showLast && v.lastTurn.bust ? 'Bust: score unchanged' : v.mode === 'clock' ? `Target: ${scoreText(v, who || v.order[0])}` : `${total} this turn`));
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'darts', build);
  if (!S) return;
  const D = S.data; D.v = v; D.ctx = ctx;
  syncDarts(S, v, ctx); hud(S, v, ctx);
  clearTimeout(D.clear);
  if (!v.turnDarts.length && ctx.now() < v.busyUntil) D.clear = setTimeout(() => { if (D.v === v) { syncDarts(S, v, ctx); hud(S, v, ctx); } }, v.busyUntil - ctx.now() + 30);
  S.frame = (dt, t) => {
    const vv = D.v;
    D.ring.visible = !vv.finished && !!vv.current;
    D.ring.position.x = lerp(D.ring.position.x, vv.aim[0] * MM, 0.25); D.ring.position.y = lerp(D.ring.position.y, vv.aim[1] * MM, 0.25);
    for (const d of D.darts) {
      const k = d.t0 ? Math.min(1, (performance.now() - d.t0) / 330) : 1;
      const z = d.miss ? -0.02 : 0;
      // flies from below the camera in an arc, nose first, and wobbles a little as it sticks
      d.obj.position.set(lerp(d.x * 0.3 - 0.1, d.x, k), lerp(-0.35, d.y, k) + Math.sin(k * Math.PI) * 0.12, lerp(0.95, z + 0.002, k));
      const wob = k >= 1 && d.t0 ? Math.sin((performance.now() - d.t0) / 40) * Math.max(0, 1 - (performance.now() - d.t0 - 330) / 400) * 0.06 : 0;
      d.obj.rotation.set(-0.12 + (1 - k) * 0.5 + wob, 0.05, 0);
    }
  };
}
export const resultsBehind = true;
