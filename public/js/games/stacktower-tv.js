// Tumble Tower: TV. A wooden tower on a round table. The phone of the player whose turn it is shows the same tower and
// streams the slide (ctx.live 'st': which block, how far it is out, how wobbly); the TV mirrors it in real time, then plays
// the server's result slowly: block out, lifted, carried to the top, dropped on, or (seeded by the server) the tumble.
import * as THREE from '../../vendor/three.module.min.js';
import { el, morph } from '../net.js';
import { stage, look, room, mat, tex, roundedBox, director, tween, wait, caption, banner, addCss, canvasTex, lerp, clamp, ease, easeOut, QUALITY } from './arcade3d-common.js';

addCss('st-tv-css', `
.st-side { left: 24px; top: 24px; width: 360px; }
.st-side h3 { margin: 0 0 8px; font-family: var(--serif); font-size: 26px; color: var(--gold); }
.st-p { display: flex; align-items: center; gap: 12px; padding: 7px 12px; border-radius: 14px; border: 2px solid transparent; font-size: 24px; font-weight: 700; }
.st-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.st-p i { width: 18px; height: 18px; border-radius: 50%; flex-shrink: 0; }
.st-p .nm { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.st-p b { font-family: var(--serif); font-size: 30px; }
.st-turn { right: 24px; top: 24px; width: 360px; text-align: center; }
.st-turn .who { font-family: var(--serif); font-size: 30px; font-weight: 800; }
.st-turn .do { font-size: 21px; color: var(--mint); margin-top: 4px; }
.st-meter { right: 24px; bottom: 24px; width: 360px; }
.st-meter small { display: block; font-size: 17px; color: var(--mint); margin-bottom: 6px; font-weight: 700; }
.st-meter .bar { height: 18px; border-radius: 10px; background: rgba(255,255,255,.12); overflow: hidden; }
.st-meter .bar i { display: block; height: 100%; border-radius: 10px; transition: width .25s, background .25s; }
/* warm wooden den: carved plank panels */
.st-side, .st-turn, .st-meter { background: linear-gradient(180deg, rgba(110,70,36,.92), rgba(70,42,20,.94)) !important; border: 3px solid #c58a4c !important; border-radius: 16px !important; box-shadow: 0 8px 0 rgba(30,16,6,.7), 0 14px 28px rgba(0,0,0,.4), inset 0 2px 0 rgba(255,220,170,.25) !important; }
.st-p { border-radius: 10px; }
.st-p.on { background: #f3dcb4; border-color: #b8752a; box-shadow: 0 3px 0 rgba(0,0,0,.35); }
.st-meter .bar { background: rgba(30,16,6,.6); border: 2px solid #c58a4c; }
`);

const U = 0.25, BL = 0.75, BH = 0.15;      // block width, length, height (world units; a real tower block is 1 : 3 : 0.6)
const pos = (i, s) => { const c = (s - 1) * U; return i % 2 === 0 ? [0, c] : [c, 0]; };   // even layers lie along x
function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

let kit = null;
function blocks() {
  if (kit) return kit;
  const maps = [['#e3bd86', '#8d5b2c', 3], ['#d8a96b', '#7a4a22', 8], ['#ecc994', '#9a6a38', 13], ['#cf9d62', '#6e4220', 21]].map(([a, b, seed]) => tex.wood(THREE, { a, b, seed }));
  kit = { geo: roundedBox(THREE, BL, BH * 0.985, U * 0.985, 0.01), maps };
  return kit;
}
function makeBlock(i, s) {
  const K = blocks(), n = (i * 7 + s * 3 + (i >> 1)) % 4, tints = [0xffffff, 0xf6e4cc, 0xe9cfae, 0xfff2de, 0xdcc09a, 0xf3d9b5];
  const m = new THREE.Mesh(K.geo, mat(THREE, 'wood', tints[(i * 5 + s * 2) % tints.length], { map: K.maps[n] }));
  m.castShadow = m.receiveShadow = true;
  m.rotation.y = i % 2 ? Math.PI / 2 : 0;
  const [x, z] = pos(i, s); m.position.set(x, i * BH + BH / 2, z);
  return m;
}
const setGlow = (m, on) => { if (m.material.emissive) m.material.emissive.setHex(on ? 0x6a4500 : 0); };
const topY = (v) => v.layers.length * BH;
// where the carried block waits: right of the tower as the camera sees it, above the top
const hoverPos = (v) => new THREE.Vector3(0.95, topY(v) + 0.32, -0.65);

function build(S) {
  const T = THREE, sc = S.scene, D = S.data, hi = QUALITY.high;
  S.camera.fov = 38; S.camera.updateProjectionMatrix();
  look(S, { bg: 0x2a1809, fog: [7, 20], exposure: 1.2, target: [0, 1.1, 0], key: { from: [2.4, 5, 2.8], size: 7, intensity: 2.8 }, rim: 0.9, fill: 0.9, warm: 0.7 });
  const rm = room(S, { floorY: -0.95, floor: 'wood', wall: 0x6b4a30, lamp: hi ? { at: [0, 3.4, 0], color: 0x7a3b1c, width: 1.5, power: 26, angle: 0.8 } : null });
  rm.floor.material.color.set(0xb89066);
  // woven rug under the table + a warm lamp glow on the wall + a mug and a spare block (cheap extras)
  const rug = new T.Mesh(new T.CircleGeometry(2.6, 48), new T.MeshLambertMaterial({ map: canvasTex(T, 512, 512, (g, w, h) => {
    g.fillStyle = '#8c2f2a'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 9; r++) { g.strokeStyle = ['#e8c98f', '#2f5a4a', '#c9783a'][r % 3]; g.lineWidth = r % 2 ? 10 : 22; g.beginPath(); g.arc(w / 2, h / 2, 245 - r * 26, 0, 6.283); g.stroke(); }
    g.globalAlpha = 0.18; g.strokeStyle = '#000'; g.lineWidth = 1; for (let y = 0; y < h; y += 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  }) }));
  rug.rotation.x = -Math.PI / 2; rug.position.y = -0.94; rug.receiveShadow = true; sc.add(rug);
  const glow = new T.Mesh(new T.PlaneGeometry(9, 5), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, map: canvasTex(T, 128, 128, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(255,200,110,.55)'); r.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }) }));
  glow.position.set(-2.6, 1.9, -6.9); sc.add(glow);
  const mug = new T.Group(), mugM = mat(T, 'ceramic', 0xd9573b);
  const cup = new T.Mesh(new T.CylinderGeometry(0.11, 0.1, 0.2, 20), mugM); cup.position.y = 0.1; cup.castShadow = true;
  const hdl = new T.Mesh(new T.TorusGeometry(0.06, 0.015, 8, 16), mugM); hdl.position.set(0.12, 0.1, 0); mug.add(cup, hdl); mug.position.set(-1.05, 0, 0.5); sc.add(mug);
  const spare = new T.Mesh(blocks().geo, mat(T, 'wood', 0xe9cfae, { map: blocks().maps[1] })); spare.position.set(1.05, BH / 2, -0.2); spare.rotation.y = 0.5; spare.castShadow = true; sc.add(spare);
  if (hi) { const spare2 = spare.clone(); spare2.position.set(1.1, BH * 1.5, -0.18); spare2.rotation.y = 0.35; sc.add(spare2); }
  const top = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, 0.1, hi ? 64 : 36), mat(T, 'wood', 0xffffff, { map: tex.wood(T, { a: '#9a6a3c', b: '#4e2d14', seed: 5, planks: 5, repeat: [2, 2] }) }));
  top.position.y = -0.05; top.receiveShadow = true; top.castShadow = true; sc.add(top);
  const leg = new T.Mesh(new T.CylinderGeometry(0.12, 0.2, 0.9, 16), mat(T, 'wood', 0x6b4426)); leg.position.y = -0.55; sc.add(leg);
  const foot = new T.Mesh(new T.CylinderGeometry(0.7, 0.75, 0.05, 32), mat(T, 'wood', 0x5a3a20)); foot.position.y = -0.925; sc.add(foot);
  D.ring = new T.Mesh(new T.TorusGeometry(0.62, 0.014, 8, 72), new T.MeshBasicMaterial({ color: 0xffffff })); D.ring.rotation.x = Math.PI / 2; D.ring.position.y = 0.006; sc.add(D.ring);
  D.tower = new T.Group(); sc.add(D.tower);
  D.blocks = new Map(); D.hold = new Set(); D.say = banner(S); D.cap = caption(S); D.seen = -1; D.ready = false; D.fall = null; D.hover = null;
  D.live = { p: 0, wob: 0, at: 0, layer: -1, slot: -1 }; D.shownP = 0; D.wobNow = 0; D.camKey = '';
  D.cam = director(S, { pos: [3.4, 2.4, 3.4], look: [0, 1, 0], drift: 0.02 });
  D.hud = { side: el('div', { class: 'a3-pill st-side' }), turn: el('div', { class: 'a3-pill st-turn' }), meter: el('div', { class: 'a3-pill st-meter' }) };
  S.hud.append(D.hud.side, D.hud.turn, D.hud.meter);
}

function sync(S, v) {
  const D = S.data, want = new Set();
  v.layers.forEach((l, i) => l.forEach((on, s) => {
    const k = `${i}:${s}`;
    if (!on || D.hold.has(k)) return;
    want.add(k);
    if (!D.blocks.has(k)) { const m = makeBlock(i, s); D.tower.add(m); D.blocks.set(k, m); }
  }));
  for (const [k, m] of D.blocks) if (!want.has(k)) { D.tower.remove(m); D.blocks.delete(k); }
}

// Camera framing. Same viewpoint as the phone's picture (looking at the tower's x+ / z+ corner).
function frame(S, v, mode, layer) {
  const D = S.data, n = v.layers.length, h = n * BH;
  const key = `${mode}:${layer}:${n}`;
  if (key === D.camKey) return; D.camKey = key;
  if (mode === 'pick') { const y = layer * BH + BH / 2; D.cam.to({ pos: [3.1, y + 1.0, 3.1], look: [0.1, y - 0.05, 0.1], ms: 1100 }); }
  else if (mode === 'top') D.cam.to({ pos: [3.3, h + 0.95, 3.3], look: [0.3, h - 0.45, -0.1], ms: 1100 });
  else { const d = 2.2 + n * 0.1; D.cam.to({ pos: [d, h * 0.62 + 0.8, d], look: [0, h * 0.45, 0], ms: 1400 }); }
}

function startFall(S, v, l, extra) {
  const D = S.data, rnd = rng(l.collapse.seed), [dx, dz] = l.collapse.dir, from = Math.max(0, l.collapse.layer), list = [];
  for (const [k, m] of D.blocks) {
    const i = +k.split(':')[0]; if (i <= from) continue;
    const h = (i - from) / Math.max(1, v.layers.length - from), sp = 0.5 + rnd() * 0.9 + h * 0.8;
    list.push({ m, vx: dx * sp + (rnd() - 0.5) * 0.9, vz: dz * sp + (rnd() - 0.5) * 0.9, vy: rnd() * 0.8, wx: (rnd() - 0.5) * 6, wy: (rnd() - 0.5) * 4, wz: (rnd() - 0.5) * 6, rest: false });
  }
  for (const m of extra || []) list.push({ m, vx: 0.8, vz: 0.2, vy: 0.4, wx: 2, wy: 1, wz: 2, rest: false });
  D.fall = { t0: performance.now(), list };
  D.cam.shake(0.05, 700);
  D.ctx.sfx.rattle(); setTimeout(() => D.ctx.sfx.boom(), 450);
  D.say('TIMBER!', 2600);
  D.cap('');
  D.cam.to({ pos: [3.6, 2.3, 3.9], look: [0, 0.5, 0], ms: 1600 });
}

// ---- the queued, slowed-down steps -----------------------------------------------------------------------------
function playPull(S, v, l, name) {
  const D = S.data, k = `${l.layer}:${l.slot}`;
  const m = D.blocks.get(k); D.blocks.delete(k);
  if (!m) return;
  const axis = l.layer % 2 === 0 ? 'x' : 'z', base = m.position[axis];
  const p0 = D.live.layer === l.layer && D.live.slot === l.slot ? Math.max(D.shownP, D.live.p) : 0;
  D.carry = m; D.live.p = 0; D.shownP = 0;
  S.queue.add(async () => {
    frame(S, v, 'pick', l.layer);
    D.cap(`${name} is easing it out…`);
    const dur = clamp(l.ms * (1 - p0), 350, 2600);
    if (p0 < 1) await tween(S, dur, t => { m.position[axis] = base + lerp(p0, 1, t) * (BL * 0.98); }, x => x);
    m.position[axis] = base + BL * 0.98;
    D.ctx.sfx.flip();
    if (v.finished && l.collapse) { await wait(S, 250); D.carry = null; startFall(S, v, l, [m]); return; }
    await wait(S, 350);
    frame(S, v, 'top', 0);
    D.cap(`${name} lifts it to the top…`);
    const a = m.position.clone(), b = hoverPos(v), r0 = m.rotation.y;
    const placeLayer = v.layers[v.layers.length - 1].filter(Boolean).length ? v.layers.length - 1 : v.layers.length;
    const r1 = placeLayer % 2 ? Math.PI / 2 : 0;
    await tween(S, 1100, t => { m.position.lerpVectors(a, b, t); m.position.y += Math.sin(t * Math.PI) * 0.25; m.rotation.y = lerp(r0, r1 + (Math.round((r0 - r1) / Math.PI) * Math.PI), t); });
    D.hover = m; D.carry = null;
    D.cap(`${name} is choosing where to put it…`);
  });
}
function playPlace(S, v, l, name) {
  const D = S.data, k = `${l.layer}:${l.slot}`;
  D.hold.add(k);
  S.queue.add(async () => {
    const m = D.hover || makeBlock(0, 1); D.hover = null;
    if (!m.parent) { m.position.copy(hoverPos(v)); D.tower.add(m); }
    const [x, z] = pos(l.layer, l.slot), y = l.layer * BH + BH / 2, a = m.position.clone(), r1 = l.layer % 2 ? Math.PI / 2 : 0, r0 = m.rotation.y;
    D.cap(`${name} places it…`);
    frame(S, v, 'top', 0);
    await tween(S, 650, t => { m.position.set(lerp(a.x, x, t), lerp(a.y, y + 0.22, t), lerp(a.z, z, t)); m.rotation.y = lerp(r0, r1 + Math.round((r0 - r1) / Math.PI) * Math.PI, t); });
    await tween(S, 330, t => { m.position.y = lerp(y + 0.22, y, t * t); }, x => x);
    m.rotation.y = r1; m.position.set(x, y, z);
    D.hold.delete(k); D.blocks.set(k, m);
    D.ctx.sfx.tick(); D.cam.shake(0.012, 250); D.bump = performance.now();
    if (v.finished && l.collapse) { await wait(S, 500); startFall(S, v, l, []); return; }
    await wait(S, 500);
    D.cap('');
    frame(S, v, 'all', 0);
  });
}

function hud(S, v, ctx) {
  const D = S.data, P = ctx.players, name = (id) => P.get(id)?.name || '?';
  morph(D.hud.side, el('h3', {}, v.solo ? 'Blocks pulled' : 'Players'), v.order.map(id => el('div', { class: `st-p${id === v.current ? ' on' : ''}` }, el('i', { style: { background: P.get(id)?.color || '#888' } }), el('span', { class: 'nm' }, name(id)), el('b', {}, String(v.pulls[id])))));
  const who = v.finished ? (v.loser ? `${name(v.loser)} toppled it!` : 'No safe blocks left') : name(v.current);
  const doing = v.finished ? `${v.total} block${v.total === 1 ? '' : 's'} pulled in all` : v.phase === 'place' ? 'Placing it on top' : v.sel ? 'Easing a block out…' : 'Choosing a block…';
  morph(D.hud.turn, el('div', { class: 'who' }, who), el('div', { class: 'do' }, doing));
  D.risk = clamp(1 - (v.margin - 0.1) / 1.3 + v.wobble * 0.25, 0, 1);
  morph(D.hud.meter, el('small', {}, v.finished ? 'Final tower' : D.risk > 0.7 ? 'Very wobbly!' : D.risk > 0.4 ? 'Getting shaky' : 'Steady'),
    el('div', { class: 'bar' }, el('i', { style: { width: `${Math.round(Math.max(0.06, D.risk) * 100)}%`, background: D.risk > 0.7 ? '#e0664a' : D.risk > 0.4 ? '#e6b85c' : '#5bb07a' } })));
  const c = new THREE.Color(P.get(v.current)?.color || '#ffffff'); D.ring.material.color.copy(c); D.ring.visible = !v.finished;
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'stacktower', build);
  if (!S) return;
  const D = S.data; D.v = v; D.ctx = ctx;
  const name = ctx.players.get(v.last?.by)?.name || 'Someone';
  ctx.onLive('st-tv', (d, msg) => {
    if (!d || d.k !== 'st' || msg?.tv) return;
    if (d.t === 'end') { D.live.p = 0; D.live.wob = 0; return; }
    D.live = { layer: d.layer, slot: d.slot, p: clamp(d.p || 0, 0, 1), wob: d.w || 0, at: performance.now() };
    if (d.t === 'sel') D.live.p = 0;
    ctx.live({ k: 'st', t: d.t, layer: d.layer, slot: d.slot, p: d.p, w: d.w, relay: 1 });   // so the other phones can watch too
  });
  hud(S, v, ctx);
  const l = v.last;
  if (!D.ready) {
    D.ready = true; D.seen = v.seq; sync(S, v);
    if (v.phase === 'place' && v.hand) { D.hover = makeBlock(v.layers.length - 1, 1); D.hover.position.copy(hoverPos(v)); D.tower.add(D.hover); frame(S, v, 'top', 0); }
    else frame(S, v, 'all', 0);
    if (v.finished && l?.collapse) startFall(S, v, l, []);
  } else if (l && v.seq !== D.seen) {
    D.seen = v.seq;
    if (l.kind === 'pull') { playPull(S, v, l, name); sync(S, v); }
    else if (l.kind === 'place') { playPlace(S, v, l, name); sync(S, v); }
  } else sync(S, v);
  if (!S.queue.busy && !D.fall) {
    if (!v.finished && v.phase === 'pick' && v.sel) { frame(S, v, 'pick', v.sel.layer); D.cap(`${ctx.players.get(v.current)?.name || '?'} is easing out a block…`); }
    else if (!v.finished && v.phase === 'pick') { frame(S, v, 'all', 0); D.cap(`${ctx.players.get(v.current)?.name || '?'} is choosing a block…`); }
    else if (!v.finished && v.phase === 'place') { frame(S, v, 'top', 0); D.cap(`${ctx.players.get(v.current)?.name || '?'} is choosing where to put it…`); }
  }
  S.frame = (dt, t) => {
    const vv = D.v, now = performance.now(), T = t / 1000;
    // mirror the phone's slide: the selected block creeps out as the finger moves
    const sel = vv.sel, lv = D.live, fresh = now - lv.at < 700;
    const target = sel && fresh && lv.layer === sel.layer && lv.slot === sel.slot ? lv.p : 0;
    D.shownP += (target - D.shownP) * Math.min(1, dt * 9);
    D.wobNow += (((fresh ? lv.wob : 0) + vv.wobble * 0.6) - D.wobNow) * Math.min(1, dt * 5);
    if (!D.fall) for (const [k, m] of D.blocks) {
      const isSel = sel && !vv.finished && k === `${sel.layer}:${sel.slot}`;
      setGlow(m, isSel);
      const ax = isSel && sel.layer % 2 === 0 ? 'x' : 'z', c0 = pos(...k.split(':').map(Number));
      if (isSel) { m.position.x = c0[0]; m.position.z = c0[1]; m.position[ax] += D.shownP * BL * 0.98; }
      else if (m !== D.hover) { m.position.x = c0[0]; m.position.z = c0[1]; }
    }
    // the standing tower sways with how hard it is being pushed (and a little thump when a block lands)
    const bump = Math.max(0, 1 - (now - (D.bump || 0)) / 600) * 0.006;
    const amp = vv.finished ? 0 : Math.min(0.045, D.wobNow * 0.02 + 0.0008) + bump;
    D.tower.rotation.z = Math.sin(T * 14) * amp; D.tower.rotation.x = Math.sin(T * 11 + 1) * amp * 0.7;
    if (D.hover) { D.hover.position.set(0.95, topY(vv) + 0.32 + Math.sin(T * 2.4) * 0.025, -0.65); }
    const F = D.fall;
    if (F && now >= F.t0) for (const b of F.list) {
      const m = b.m; if (b.rest) continue;
      if (m.parent !== D.tower) D.tower.add(m);
      b.vy -= 9 * dt; m.position.x += b.vx * dt; m.position.y += b.vy * dt; m.position.z += b.vz * dt;
      m.rotation.x += b.wx * dt; m.rotation.y += b.wy * dt; m.rotation.z += b.wz * dt;
      if (m.position.y < BH / 2) {
        m.position.y = BH / 2; b.vy = Math.abs(b.vy) > 0.8 ? -b.vy * 0.3 : 0; b.vx *= 0.82; b.vz *= 0.82; b.wx *= 0.6; b.wy *= 0.7; b.wz *= 0.6;
        m.rotation.x = lerp(m.rotation.x, Math.round(m.rotation.x / (Math.PI / 2)) * Math.PI / 2, 0.2); m.rotation.z = lerp(m.rotation.z, Math.round(m.rotation.z / (Math.PI / 2)) * Math.PI / 2, 0.2);
        if (Math.hypot(b.vx, b.vz) < 0.03 && Math.abs(b.vy) < 0.05) b.rest = true;
      }
    }
  };
}
export const resultsBehind = true;

// Let the tower crash and the TIMBER! banner play before the game-over card.
export const resultsDelay = 4000;
