// Darts: TV. A sisal board (fibre texture, black/cream segments, red/green rings, real wire spider, number ring) on a
// wood wall under a warm lamp. Darts have steel points, knurled barrels and coloured flights. Each throw is played
// one at a time (S.queue): the camera steps back to the thrower, follows the dart in, then closes on where it stuck.
// The server decides where it lands; the TV only plays it. A phone's cross-hair is shown here too (live lane).
import * as THREE from '../../vendor/three.module.min.js';
import { el, morph } from '../net.js';
import { stage, look, mat, tex, canvasTex, roundedBox, director, tween, wait, caption, banner, addCss, QUALITY, lerp, clamp, easeOut } from './arcade3d-common.js';
import { drawBoard, drawBoardBump, scoreText, modeName, RING } from './darts-common.js';

addCss('darts-tv-css', `
.dt-side { left: 24px; top: 24px; width: 380px; display: flex; flex-direction: column; gap: 10px; }
.dt-mode { font-family: var(--serif); color: var(--gold); font-size: 24px; font-weight: 800; }
.dt-round { font-size: 17px; color: var(--mint); margin-bottom: 6px; }
.dt-p { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 14px; border: 2px solid transparent; font-size: 26px; font-weight: 700; }
[data-game="darts"] .a3-hud .dt-side, [data-game="darts"] .a3-hud .dt-turn { background: linear-gradient(135deg, rgba(255,255,255,.05), rgba(255,255,255,0) 40%), #1f2b26; border: 7px solid #6b4a2a; border-radius: 10px; box-shadow: inset 0 0 40px rgba(0,0,0,.55), 0 0 0 2px #3a2614, 0 12px 28px rgba(0,0,0,.55); color: #f0ecde; }
.dt-p { border-bottom: 2px dashed rgba(240,236,222,.22); border-radius: 6px; }
.dt-p.on { background: rgba(240,236,222,.12); color: #fff; border-color: #f0ecde; border-bottom-style: solid; transform: rotate(-.6deg); }
.dt-mode { color: #fff6c8; text-shadow: 0 0 6px rgba(255,246,200,.25); }
.dt-turn .ds span { background: transparent; border: 2px solid rgba(240,236,222,.5); border-radius: 50% 46% 52% 48%; }
[data-game="darts"] .a3-hud .a3-caption { background: #1f2b26; border: 4px solid #6b4a2a; border-radius: 8px; color: #f0ecde; }
[data-game="darts"] .a3-banner { color: #f0ecde; text-shadow: 0 0 10px rgba(255,255,255,.3), 0 6px 24px rgba(0,0,0,.8); transform: translate(-50%, -50%) rotate(-3deg) scale(.9); }
[data-game="darts"] .a3-banner.on { transform: translate(-50%, -50%) rotate(-3deg) scale(1); }
.dt-p i { width: 18px; height: 18px; border-radius: 50%; flex-shrink: 0; }
.dt-p .nm { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dt-p b { font-family: var(--serif); font-size: 44px; }
.dt-turn { right: 24px; top: 24px; width: 300px; text-align: center; }
.dt-turn .who { font-family: var(--serif); font-size: 24px; font-weight: 800; }
.dt-turn .ds { display: flex; gap: 8px; justify-content: center; margin: 10px 0 4px; }
.dt-turn .ds span { min-width: 84px; padding: 8px 6px; border-radius: 12px; background: rgba(255,255,255,.08); font-size: 24px; font-weight: 800; }
.dt-turn .ds span.empty { opacity: .3; }
.dt-turn .tot { font-size: 18px; color: var(--mint); }
`);

const MM = 0.001, FLIGHT = 850, STICK = -0.004;
const IDLE = { pos: [-0.04, 0.0, 1.2], look: [-0.04, 0, 0] }; // board centred in the space right of the score panel

// ---- the dart --------------------------------------------------------------------------------------------------
let dg = null;
function dartParts() {
  if (dg) return dg;
  const V = (r, y) => new THREE.Vector2(r, y), prof = [V(0.0006, 0.032)];
  for (let i = 0; i <= 28; i++) { const y = 0.032 + i * 0.0015, r = 0.0033 + (i % 3 === 0 ? 0.0003 : 0) + 0.0004 * Math.sin(i / 28 * Math.PI); prof.push(V(r, y)); }
  prof.push(V(0.0022, 0.0755), V(0.0012, 0.077));
  const barrel = new THREE.LatheGeometry(prof, 14); barrel.rotateX(Math.PI / 2);
  const point = new THREE.CylinderGeometry(0.0009, 0.0021, 0.034, 8); point.rotateX(Math.PI / 2); point.translate(0, 0, 0.017);
  const shaft = new THREE.CylinderGeometry(0.0021, 0.0021, 0.034, 10); shaft.rotateX(Math.PI / 2); shaft.translate(0, 0, 0.094);
  const s = new THREE.Shape(); s.moveTo(0, 0.0015); s.lineTo(0.012, 0.0165); s.lineTo(0.043, 0.0175); s.lineTo(0.047, 0.0015); s.closePath();
  const vane = new THREE.ShapeGeometry(s); vane.rotateY(-Math.PI / 2); vane.translate(0, 0, 0.1);
  dg = { barrel, point, shaft, vane };
  return dg;
}
const dartMats = new Map();
function makeDart(color) {
  const T = THREE, P = dartParts(), g = new T.Group();
  let M = dartMats.get(color);
  if (!M) {
    const c = new T.Color(color);
    M = { steel: mat(T, 'metal', 0xdfe3e6, { roughness: 0.2 }), barrel: mat(T, 'metal', 0x8e959b, { roughness: 0.3 }), shaft: mat(T, 'gloss', c.clone().multiplyScalar(0.7)), flight: mat(T, 'plastic', c, { side: T.DoubleSide, roughness: 0.5 }) };
    dartMats.set(color, M);
  }
  const add = (geo, m) => { const x = new T.Mesh(geo, m); x.castShadow = true; g.add(x); return x; };
  add(P.point, M.steel); add(P.barrel, M.barrel); add(P.shaft, M.shaft);
  for (let i = 0; i < 4; i++) { const v = add(P.vane, M.flight); v.rotation.z = i * Math.PI / 2; }
  return g;
}

// Pub wall: dark red brick with pale mortar, and a corkboard for the dartboard to hang on. Drawn once each.
function brickTex(T) {
  const t = canvasTex(T, 512, 512, (g, w, h) => {
    let sd = 5; const r = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
    g.fillStyle = '#6a5a4c'; g.fillRect(0, 0, w, h);
    const bh = 64, bw = 128;
    for (let y = 0; y < h / bh; y++) for (let x = -1; x < w / bw; x++) {
      const ox = (y % 2) * bw / 2, k = r(), c = 100 + Math.floor(k * 50);
      g.fillStyle = `rgb(${c},${Math.floor(c * 0.38 + r() * 12)},${Math.floor(c * 0.3)})`; g.fillRect(x * bw + ox + 3, y * bh + 3, bw - 6, bh - 6);
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x * bw + ox + 3, y * bh + bh - 9, bw - 6, 6);
      for (let n = 0; n < 14; n++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.1)'; g.fillRect(x * bw + ox + 4 + r() * (bw - 10), y * bh + 4 + r() * (bh - 10), 2 + r() * 4, 2); }
    }
  });
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(7, 4); return t;
}
function corkTex(T) {
  return canvasTex(T, 256, 256, (g, w, h) => {
    let sd = 9; const r = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
    g.fillStyle = '#a8794a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(70,40,15,.28)' : 'rgba(230,190,130,.3)'; g.beginPath(); g.arc(r() * w, r() * h, 0.8 + r() * 2.4, 0, 7); g.fill(); }
  });
}

// ---- the board ---------------------------------------------------------------------------------------------------
function build(S) {
  const T = THREE, sc = S.scene, D = S.data;
  S.camera.fov = 38; S.camera.updateProjectionMatrix();
  look(S, { bg: 0x0d0907, fog: false, exposure: 0.8, target: [0, 0, 0], key: { from: [0.45, 0.8, 1.3], size: 1.3, intensity: 2.2 }, rim: 0, fill: 0.45, warm: 0.7 });
  // pub lamp pooling light on the board
  const spot = new T.SpotLight(0xffd9a0, QUALITY.high ? 14 : 12, 7, 0.5, 0.9, 1.6); spot.position.set(0, 1.1, 1.2); spot.target.position.set(0, 0, 0); sc.add(spot, spot.target);
  // wall: dark wood panelling, with a plaster band on top
  const wall = new T.Mesh(new T.PlaneGeometry(6, 3.2), mat(T, 'matte', 0x9a8c84, { map: brickTex(T) })); wall.position.set(0, 0, -0.06); wall.receiveShadow = true; sc.add(wall);
  // cork surround behind the board, inside the cabinet frame
  const cork = new T.Mesh(new T.PlaneGeometry(0.8, 0.8), mat(T, 'matte', 0xa8a098, { map: corkTex(T) })); cork.position.z = -0.0055; cork.receiveShadow = true;
  const cab = new T.Mesh(roundedBox(T, 0.86, 0.86, 0.05, 0.012), mat(T, 'wood', 0x6b4a30, { map: tex.wood(T, { a: '#6a4528', b: '#2f1b0d', seed: 3 }) })); cab.position.z = -0.032; cab.castShadow = cab.receiveShadow = true; sc.add(cab, cork);
  // board
  const S1 = QUALITY.high ? 2048 : 1024, face = canvasTex(T, S1, S1, (g, s) => drawBoard(g, s, { wire: false }));
  face.anisotropy = QUALITY.high ? 8 : 2;
  const opt = { map: face };
  if (QUALITY.high) { const b = canvasTex(T, 1024, 1024, (g, s) => drawBoardBump(g, s)); b.colorSpace = T.NoColorSpace; opt.bumpMap = b; opt.bumpScale = 1.2; }
  const board = new T.Mesh(new T.CircleGeometry(0.225, 96), mat(T, 'felt', 0xffffff, opt)); board.position.z = 0.0004; board.receiveShadow = true; sc.add(board);
  const side = new T.Mesh(new T.CylinderGeometry(0.2255, 0.2255, 0.04, 64, 1, true), mat(T, 'felt', 0x6a5a3c)); side.rotation.x = Math.PI / 2; side.position.z = -0.02; sc.add(side);
  const sur = new T.Mesh(new T.RingGeometry(0.2262, 0.29, 96), mat(T, 'rubber', 0x121212)); sur.position.z = 0.0008; sur.receiveShadow = true; sc.add(sur);
  const rim = new T.Mesh(new T.TorusGeometry(0.2258, 0.0016, 8, 128), mat(T, 'metal', 0xcfd3d6)); rim.position.z = 0.0016; sc.add(rim);
  // the wire spider, as real geometry so it catches the light
  const wireM = mat(T, 'metal', 0xdadde0, { roughness: 0.22 });
  for (const r of [RING.outer, RING.tripleIn, RING.tripleOut, RING.doubleIn, RING.doubleOut, RING.bull]) {
    const w = new T.Mesh(new T.TorusGeometry(r * MM, 0.00055, 5, r > 50 ? 128 : 48), wireM); w.position.z = 0.0007; sc.add(w);
  }
  const rl = (RING.doubleOut - RING.outer) * MM, rg = new T.BoxGeometry(rl, 0.0011, 0.0011);
  for (let i = 0; i < 20; i++) {
    const a = (90 + 9 - i * 18) * Math.PI / 180, mid = (RING.outer + RING.doubleOut) / 2 * MM, w = new T.Mesh(rg, wireM);
    w.position.set(Math.cos(a) * mid, Math.sin(a) * mid, 0.0007); w.rotation.z = a; sc.add(w);
  }
  // aim cross-hair (a phone is aiming) and flight bookkeeping
  const gold = new T.MeshBasicMaterial({ color: 0xf4b942, transparent: true, opacity: 0.95, depthWrite: false });
  D.aim = new T.Group(); D.aim.visible = false;
  D.aimRing = new T.Mesh(new T.RingGeometry(0.93, 1, 40), gold); D.aimRing.scale.setScalar(15 * MM);
  const arm = new T.PlaneGeometry(1, 0.0012);
  for (const [w, h, r] of [[0.05, 1, 0], [0.05, 1, Math.PI / 2]]) { const m = new T.Mesh(arm, gold); m.scale.x = w; m.rotation.z = r; D.aim.add(m); }
  D.aim.add(D.aimRing); D.aim.position.z = 0.004; D.aim.renderOrder = 4; sc.add(D.aim);
  S.cam = director(S, { pos: IDLE.pos, look: IDLE.look, drift: 0.004 });
  D.darts = []; D.live = null; D.ready = false; D.seen = -1; D.sig = '';
  D.cap = caption(S); D.say = banner(S);
  D.hud = { side: el('div', { class: 'a3-pill dt-side' }), turn: el('div', { class: 'a3-pill dt-turn' }) };
  S.hud.append(D.hud.side, D.hud.turn);
}

const stuckZ = (x, y) => (Math.hypot(x, y) > 0.34 ? -0.06 + 0.0 : STICK);
function place(d, x, y) { d.obj.position.set(x, y, stuckZ(x, y)); d.obj.rotation.set(0.05, 0, d.spin || 0); d.obj.lookAt(x, y + 0.004, stuckZ(x, y) + 1); }

// Darts on the board: this turn's (or the one that just ended, until it is pulled).
function syncDarts(S, v, ctx) {
  const D = S.data, list = v.turnDarts, keep = new Set(list.map(d => d.seq));
  D.darts = D.darts.filter(d => { if (keep.has(d.seq) || d.playing) return true; S.scene.remove(d.obj); return false; });
  for (const d of list) {
    if (D.darts.some(x => x.seq === d.seq)) continue;
    const obj = makeDart(ctx.players.get(d.by)?.color || '#f4b942'); S.scene.add(obj);
    const rec = { seq: d.seq, obj, d, spin: (d.seq * 1.7) % 6.28 };
    place(rec, d.x * MM, d.y * MM); D.darts.push(rec);
  }
}

function hud(S, v, ctx) {
  const D = S.data, P = ctx.players;
  morph(D.hud.side, el('div', { class: 'dt-mode' }, modeName(v.mode)), el('div', { class: 'dt-round' }, `Round ${Math.min(v.round, v.maxRounds)} of ${v.maxRounds}`),
    v.order.map(id => el('div', { class: `dt-p${id === v.current ? ' on' : ''}` }, el('i', { style: { background: P.get(id)?.color || '#888' } }), el('span', { class: 'nm' }, P.get(id)?.name || '?'), el('b', {}, scoreText(v, id)))));
  const darts = v.turnDarts.length ? v.turnDarts : (v.lastTurn?.darts || []), who = v.turnDarts.length || v.finished ? (v.current || v.winner) : (v.lastTurn?.by || v.current);
  const total = darts.reduce((s, d) => s + d.pts, 0), ended = !v.turnDarts.length;
  morph(D.hud.turn, el('div', { class: 'who' }, v.finished ? `${P.get(v.winner)?.name} wins!` : `${P.get(who)?.name || '?'}${ended ? '' : ' throwing'}`),
    el('div', { class: 'ds' }, [0, 1, 2].map(i => el('span', { class: darts[i] ? '' : 'empty' }, darts[i] ? darts[i].label : '·'))),
    el('div', { class: 'tot' }, ended && v.lastTurn?.bust ? 'Bust: score unchanged' : v.mode === 'clock' ? `Target: ${scoreText(v, who || v.order[0])}` : `${total} this turn`));
}

function settle(S, ctx, instant) {
  const D = S.data, v = D.v, P = ctx.players;
  syncDarts(S, v, ctx); hud(S, v, ctx);
  const cur = P.get(v.current)?.name || '?', lt = v.lastTurn, ltName = P.get(lt?.by)?.name;
  const ltTotal = (lt?.darts || []).reduce((a, d) => a + d.pts, 0);
  D.cap(v.finished ? '' : v.turnDarts.length ? `${cur}: dart ${v.turnDarts.length + 1} next · ${scoreText(v, v.current)} ${v.mode === 'clock' ? '' : 'left'}`.trim()
    : lt && !instant ? `${ltName || '?'} ${lt.bust ? 'busted' : `scored ${ltTotal}`} · ${cur} is up (${scoreText(v, v.current)})` : `${cur} is up: aim, then flick on your phone`);
  if (instant) S.cam.set(IDLE.pos, IDLE.look); else S.cam.to({ ...IDLE, ms: 900 });
}

async function play(S, l, ctx) {
  const D = S.data, name = ctx.players.get(l.by)?.name || 'Player', col = ctx.players.get(l.by)?.color || '#f4b942';
  const x = l.x * MM, y = l.y * MM, z = stuckZ(x, y);
  D.aim.visible = false; D.live = null;
  const obj = makeDart(col), rec = { seq: l.seq, obj, d: l, playing: true, spin: (l.seq * 1.7) % 6.28 };
  S.scene.add(obj); D.darts.push(rec);
  D.cap(`${name} throws…`);
  const view = { pos: [x * 0.2 + 0.05, 0.08, 1.7], look: [0, 0, 0] };
  const from = new THREE.Vector3(0.09, -0.13, 1.5), to = new THREE.Vector3(x, y, z);
  obj.position.copy(from); obj.lookAt(to.x, to.y + 0.05, to.z - 1); obj.visible = false;
  await S.cam.to({ ...view, ms: 550 });
  obj.visible = true; ctx.sfx.flip();
  const T = FLIGHT * (0.8 + 0.4 * (1 - (l.pw ?? 0.5))) , vel = new THREE.Vector3(), prev = new THREE.Vector3();
  prev.copy(from);
  await tween(S, T, (k) => {
    const p = from.clone().lerp(to, k); p.y += Math.sin(k * Math.PI) * 0.09;
    obj.position.copy(p);
    vel.copy(p).sub(prev); prev.copy(p);
    if (vel.lengthSq() > 1e-12) obj.lookAt(p.x - vel.x, p.y - vel.y, p.z - vel.z); // tip (local -z side) leads along the velocity
    obj.rotateZ(k * 14);
    S.cam.set([lerp(view.pos[0], x * 0.5 - 0.06, k), lerp(view.pos[1], y * 0.5 + 0.03, k), lerp(1.7, 1.05, k)], [x * 0.6, y * 0.6, 0]);
  }, (t) => t);
  // stuck
  place(rec, x, y); rec.playing = false; rec.hitAt = performance.now();
  ctx.sfx.tick(); S.cam.shake(0.006, 220);
  tween(S, 520, (k) => { const a = Math.sin(k * 26) * 0.07 * (1 - k); obj.rotateX(a * 0.2); obj.rotateY(a * 0.2); }, (t) => t);
  const miss = l.label === 'Miss';
  D.cap(`${name}: ${miss ? 'Miss' : `${l.label} · ${l.pts}`}${l.bust ? ' — Bust!' : ''}${l.note && !l.bust ? ' — ' + l.note : ''}`);
  if (l.bust) { D.say('BUST!', 1500); ctx.sfx.boom(); }
  else if (l.note === 'Checkout!' || l.note === 'Round the clock!') { D.say(l.note.toUpperCase(), 2200); ctx.sfx.chime(); }
  else if (l.label === 'Bull') D.say('BULLSEYE!', 1100);
  else if (l.label.startsWith('T')) D.say(`TREBLE ${l.label.slice(1)}!`, 1000);
  else if (l.label.startsWith('D') && l.pts >= 40) D.say(`DOUBLE ${l.label.slice(1)}`, 900);
  await S.cam.to({ pos: [x * 0.6 - 0.02, y * 0.6 + 0.03, 0.62], look: [x, y, 0], ms: 550 });
  await wait(S, 800);
}

// After a throw: when the turn is over the darts are pulled out, then the camera goes back to the whole board.
async function after(S, ctx) {
  const D = S.data, v = D.v;
  if (!v.turnDarts.length && D.darts.length) {
    if (v.lastTurn?.total === 180) { D.say('ONE HUNDRED AND EIGHTY!', 2000); ctx.sfx.chime(); }
    await wait(S, 700);
    const gone = D.darts.slice();
    await tween(S, 450, (k) => { for (const d of gone) { d.obj.position.z = stuckZ(d.obj.position.x, d.obj.position.y) + 0.12 * k; d.obj.scale.setScalar(1 - k * 0.9); } });
    for (const d of gone) S.scene.remove(d.obj);
    D.darts = D.darts.filter(d => !gone.includes(d));
  }
  settle(S, ctx, false);
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'darts', build);
  if (!S) return;
  const D = S.data; D.v = v; D.ctx = ctx;
  ctx.onLive?.('darts-tv', (d, m) => {
    if (m?.tv || d?.k !== 'dtaim') return;
    D.live = { ...d, at: performance.now() };
  });
  const sig = `${v.seq}|${v.current}|${v.finished}|${v.dart}`;
  if (!D.ready) { D.ready = true; D.seen = v.seq; D.sig = sig; settle(S, ctx, true); }
  else if (v.last && v.seq !== D.seen) {
    D.seen = v.seq; D.sig = sig;
    const l = v.last;
    S.queue.add(async () => { await play(S, l, ctx); await after(S, ctx); });
  } else if (sig !== D.sig && !S.queue.busy) { D.sig = sig; settle(S, ctx, false); }
  S.frame = () => {
    const vv = D.v, a = D.live, show = !!a && a.on && performance.now() - a.at < 1500 && !S.queue.busy && !vv.finished;
    D.aim.visible = show;
    if (show) D.aim.position.set(lerp(D.aim.position.x, a.x * MM, 0.4), lerp(D.aim.position.y, a.y * MM, 0.4), 0.004);
  };
}
export const resultsBehind = true;
