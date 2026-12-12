// Tumble Tower: TV. The wooden tower in 3D. The server decides pulls, placements and collapses; the TV animates the
// block sliding out, hovering, dropping on top, the wobble, and (seeded by the server) the tumble when it falls.
import * as THREE from '../../vendor/three.module.min.js';
import { el, put } from '../net.js';
import { stage, lights, canvasTex, lambert, banner, addCss, lerp, clamp, ease } from './arcade3d-common.js';

addCss('st-tv-css', `
.st-side { left: 24px; top: 24px; width: 400px; }
.st-side h3 { margin: 0 0 8px; font-family: var(--serif); font-size: 28px; color: var(--gold); }
.st-p { display: flex; align-items: center; gap: 12px; padding: 8px 12px; border-radius: 14px; border: 2px solid transparent; font-size: 24px; font-weight: 700; }
.st-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.st-p i { width: 18px; height: 18px; border-radius: 50%; flex-shrink: 0; }
.st-p .nm { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.st-p b { font-family: var(--serif); font-size: 32px; }
.st-turn { right: 24px; top: 24px; width: 380px; text-align: center; }
.st-turn .who { font-family: var(--serif); font-size: 30px; font-weight: 800; }
.st-turn .do { font-size: 21px; color: var(--mint); margin-top: 4px; }
.st-meter { right: 24px; bottom: 24px; width: 380px; }
.st-meter small { display: block; font-size: 16px; color: var(--mint); margin-bottom: 6px; }
.st-meter .bar { height: 18px; border-radius: 10px; background: rgba(255,255,255,.12); overflow: hidden; }
.st-meter .bar i { display: block; height: 100%; border-radius: 10px; }
`);

const U = 0.25, BL = 0.75, BH = 0.15;   // block width, length, height (world units)
const pos = (i, s) => { const c = s - 1; return i % 2 === 0 ? [0, c * U] : [c * U, 0]; };
function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

let mats = null;
function palette() {
  if (mats) return mats;
  const grain = canvasTex(THREE, 128, 64, (g, w, h) => {
    g.fillStyle = '#d9b27c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(110,70,30,${0.08 + (i % 5) * 0.04})`; g.lineWidth = 1 + (i % 3) * 0.6; g.beginPath(); const y = (i * 7 + 3) % h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 3, w * 0.6, y - 3, w, y + 1); g.stroke(); }
    g.strokeStyle = 'rgba(70,40,15,.45)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  });
  mats = [0xffffff, 0xf0dcc0, 0xe6c79a, 0xfbe9cf, 0xd9c09a].map(c => new THREE.MeshLambertMaterial({ color: c, map: grain, emissive: 0x000000 }));
  return mats;
}
function makeBlock(i, s) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(BL, BH * 0.98, U * 0.98), palette()[(i * 3 + s) % 5].clone());
  m.castShadow = m.receiveShadow = true;
  if (i % 2 === 1) m.rotation.y = Math.PI / 2;
  const [x, z] = pos(i, s); m.position.set(x, i * BH + BH / 2, z);
  return m;
}

function build(S) {
  const T = THREE, sc = S.scene;
  S.camera.fov = 40; S.camera.updateProjectionMatrix();
  lights(S, { size: 6, target: [0, 1, 0], from: [2.2, 5, 2.4], key: 2.2, fill: 1.5 });
  const table = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, 0.12, 40), lambert(THREE, 0x2c4a3d)); table.position.y = -0.06; table.receiveShadow = true; sc.add(table);
  const floor = new T.Mesh(new T.PlaneGeometry(30, 30), lambert(THREE, 0x0d1713)); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.12; floor.receiveShadow = true; sc.add(floor);
  const D = S.data;
  D.tower = new T.Group(); sc.add(D.tower);
  D.blocks = new Map(); D.say = banner(S); D.seen = -1; D.ready = false; D.fall = null; D.pull = null; D.hover = null; D.drop = null;
  D.hud = { side: el('div', { class: 'a3-pill st-side' }), turn: el('div', { class: 'a3-pill st-turn' }), meter: el('div', { class: 'a3-pill st-meter' }) };
  S.hud.append(D.hud.side, D.hud.turn, D.hud.meter);
}

function sync(S, v) {
  const D = S.data, want = new Set();
  v.layers.forEach((l, i) => l.forEach((on, s) => {
    if (!on) return;
    const k = `${i}:${s}`; want.add(k);
    if (!D.blocks.has(k)) { const m = makeBlock(i, s); D.tower.add(m); D.blocks.set(k, m); if (D.dropKey === k) { D.drop = { m, t0: performance.now(), from: D.dropFrom, tgt: m.position.clone() }; m.position.copy(D.dropFrom); } }
  }));
  for (const [k, m] of D.blocks) if (!want.has(k) && !(D.pull && D.pull.m === m)) { D.tower.remove(m); D.blocks.delete(k); }
}

function startFall(S, v, l, delay) {
  const D = S.data, rnd = rng(l.collapse.seed), [dx, dz] = l.collapse.dir, from = Math.max(0, l.collapse.layer);
  const list = [];
  for (const [k, m] of D.blocks) {
    const i = +k.split(':')[0]; if (i <= from) continue;
    const h = (i - from) / Math.max(1, v.layers.length - from), sp = 0.5 + rnd() * 0.9 + h * 0.8;
    list.push({ m, vx: dx * sp + (rnd() - 0.5) * 0.9, vz: dz * sp + (rnd() - 0.5) * 0.9, vy: rnd() * 0.8, wx: (rnd() - 0.5) * 6, wy: (rnd() - 0.5) * 4, wz: (rnd() - 0.5) * 6, rest: false });
  }
  if (D.hover) list.push({ m: D.hover, vx: 1, vz: 0, vy: 0.3, wx: 2, wy: 1, wz: 2, rest: false });
  D.fall = { t0: performance.now() + delay, list };
  setTimeout(() => { if (S.wrap.isConnected) { D.ctx.sfx.rattle(); setTimeout(() => D.ctx.sfx.boom(), 500); D.say('TIMBER!', 2400); } }, delay);
}

function hud(S, v, ctx) {
  const D = S.data, P = ctx.players;
  put(D.hud.side, el('h3', {}, v.solo ? 'Blocks pulled' : 'Players'), v.order.map(id => el('div', { class: `st-p${id === v.current ? ' on' : ''}` }, el('i', { style: { background: P.get(id)?.color || '#888' } }), el('span', { class: 'nm' }, P.get(id)?.name || '?'), el('b', {}, String(v.pulls[id])))));
  const who = v.finished ? (v.loser ? `${P.get(v.loser)?.name} toppled it!` : 'No safe blocks left') : `${P.get(v.current)?.name || '?'}`;
  const doing = v.finished ? `${v.total} blocks pulled in all` : v.phase === 'place' ? 'Place it on top' : v.sel ? 'Sliding it out…' : 'Choosing a block…';
  put(D.hud.turn, el('div', { class: 'who' }, who), el('div', { class: 'do' }, doing));
  const risk = clamp(1 - (v.margin - 0.1) / 1.3 + v.wobble * 0.25, 0, 1);
  put(D.hud.meter, el('small', {}, v.finished ? 'Final tower' : risk > 0.7 ? 'Very wobbly!' : risk > 0.4 ? 'Getting shaky' : 'Steady'), el('div', { class: 'bar' }, el('i', { style: { width: `${Math.round(Math.max(0.06, risk) * 100)}%`, background: risk > 0.7 ? '#e0664a' : risk > 0.4 ? '#e6b85c' : '#5bb07a' } })));
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'stacktower', build);
  if (!S) return;
  const D = S.data; D.v = v; D.ctx = ctx;
  hud(S, v, ctx);
  const l = v.last;
  if (!D.ready) {
    D.ready = true; D.seen = v.seq; sync(S, v);
    if (v.phase === 'place' && v.hand) { D.hover = makeBlock(0, 1); D.tower.add(D.hover); }
    if (v.finished && l && l.collapse) startFall(S, v, l, 0);
  } else if (l && v.seq !== D.seen) {
    D.seen = v.seq;
    if (l.kind === 'pull') {
      const k = `${l.layer}:${l.slot}`, m = D.blocks.get(k);
      if (m) { m.material.emissive.setHex(0); D.pull = { m, t0: performance.now(), dur: clamp(l.ms, 700, 2600), layer: l.layer, axis: l.layer % 2 === 0 ? 'x' : 'z', x0: m.position.x, z0: m.position.z }; D.blocks.delete(k); }
      ctx.sfx.flip();
      sync(S, v);
      if (v.finished && l.collapse) startFall(S, v, l, (D.pull ? D.pull.dur : 800) + 100);
    } else if (l.kind === 'place') {
      if (D.hover) { D.dropFrom = D.hover.position.clone(); D.tower.remove(D.hover); D.hover = null; } else D.dropFrom = new THREE.Vector3(1, v.layers.length * BH + 0.8, 0);
      D.dropKey = `${l.layer}:${l.slot}`;
      sync(S, v); D.dropKey = null;
      ctx.sfx.tick();
      if (v.finished && l.collapse) startFall(S, v, l, 450);
    }
  } else sync(S, v);
  S.frame = (dt, t) => {
    const vv = D.v, now = performance.now(), T = t / 1000, n = vv.layers.length;
    // camera: frames the whole tower and drifts a little
    const dist = 2.7 + n * 0.17, a = 0.7 + Math.sin(T * 0.12) * 0.25, hgt = n * BH;
    S.camera.position.set(Math.sin(a) * dist, hgt * 0.62 + 0.7, Math.cos(a) * dist);
    S.camera.lookAt(0, hgt * 0.46, 0);
    // wobble sway of the standing tower
    const sway = vv.finished ? 0 : Math.sin(T * 17) * Math.min(0.03, vv.wobble * 0.012 + (vv.phase === 'pick' && vv.sel ? 0.002 : 0));
    D.tower.rotation.z = sway; D.tower.rotation.x = sway * 0.7;
    // highlight the chosen block
    for (const [k, m] of D.blocks) {
      const sel = vv.sel && !vv.finished && k === `${vv.sel.layer}:${vv.sel.slot}`;
      m.material.emissive.setHex(sel ? 0x8a5a00 : 0);
    }
    // the block being pulled out, then carried to hover beside the top
    const P = D.pull;
    if (P) {
      const k = (now - P.t0) / P.dur, out = ease(clamp(k, 0, 1)) * (BL + 0.1);
      if (k < 1) { P.m.position[P.axis] = (P.axis === 'x' ? P.x0 : P.z0) + out; }
      else if (vv.phase === 'place' && !vv.finished) { // carry it up beside the top, then it hovers there
        if (!P.end) P.end = P.m.position.clone();
        const k2 = ease(clamp((now - P.t0 - P.dur) / 600, 0, 1)), top = vv.layers.length * BH + 0.25;
        P.m.position.set(lerp(P.end.x, 1.15, k2), lerp(P.end.y, top, k2), lerp(P.end.z, 0.25, k2));
        if (k2 >= 1) { D.hover = P.m; D.pull = null; }
      }
    }
    if (D.hover) { const top = D.v.layers.length * BH + 0.25; D.hover.position.set(1.15, top + Math.sin(T * 2.5) * 0.03, 0.25); D.hover.rotation.y += dt * 0.6; }
    if (D.drop) {
      const k = clamp((now - D.drop.t0) / 450, 0, 1), { m, from, tgt } = D.drop;
      m.position.set(lerp(from.x, tgt.x, ease(k)), lerp(from.y, tgt.y, k * k), lerp(from.z, tgt.z, ease(k)));
      if (k >= 1) D.drop = null;
    }
    // collapse
    const F = D.fall;
    if (F && now >= F.t0) for (const b of F.list) {
      const m = b.m;
      if (b.rest) continue;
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
