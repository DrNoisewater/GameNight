// Arcade 3D kit: shared pieces for the 3D "action" games (Pool Hall, Air Hockey, Darts, and later ones).
//
// WHERE THE PHYSICS RUNS (pick per game):
// - Turn-based shots where fairness matters (pool, darts): the SERVER simulates or decides the result
//   (lib/pool-physics.js, games/darts.js). Phones send one compact action per shot; the TV only replays the
//   result (recorded frames or a landing spot). Randomness (dart wobble) comes from crypto on the server.
// - Real-time games (air hockey): the TV runs the simulation at 60 fps with the helpers below. Phones stream
//   their input (a pad position) through the server at most 20 times a second (throttle()); the TV smooths it.
//   The TV reports outcomes (goals) back with a key that only appears in the TV's view, and the server counts
//   each point number once, so phones can't fake a goal and two TV tabs can't double count.
//
// THREE.JS: this file never imports three, so phone renderers stay small. TV renderers do
//   import * as THREE from '../../vendor/three.module.min.js';   (r162: the last release with WebGL 1, which
// the old LG TV needs) and pass THREE in. Keep scenes low poly, use Lambert/Phong materials, bake detail into
// small canvas textures, and let only one light cast shadows (or use blob() shadows, which are cheaper still).
import { el } from '../net.js';

export const SEND_MS = 50; // phones send at most 20 inputs a second

// Calls fn at most once every `ms`; the latest arguments always get through (trailing call). .flush() sends now.
export function throttle(fn, ms = SEND_MS) {
  let last = 0, timer = null, args = null;
  const run = () => { timer = null; last = Date.now(); const a = args; args = null; fn(...a); };
  const t = (...a) => { args = a; if (timer) return; const wait = ms - (Date.now() - last); if (wait <= 0) run(); else timer = setTimeout(run, wait); };
  t.flush = () => { if (timer) { clearTimeout(timer); run(); } };
  t.cancel = () => { clearTimeout(timer); timer = null; args = null; };
  return t;
}
export function addCss(id, text) { if (!document.getElementById(id)) document.head.append(el('style', { id }, text)); }

addCss('a3-css', `
.a3-wrap { position: absolute; inset: 0; border-radius: 22px; overflow: hidden; background: #06110d; }
.a3-wrap canvas { position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: block; }
.a3-hud { position: absolute; inset: 0; pointer-events: none; color: var(--cream); font-family: var(--sans); }
.a3-hud .a3-pill { position: absolute; background: rgba(6,17,13,.78); border: 1px solid var(--line); border-radius: 18px; padding: 12px 20px; }
.a3-banner { position: absolute; left: 50%; top: 42%; transform: translate(-50%, -50%); font-family: var(--serif); font-size: 84px; font-weight: 800; color: var(--gold); text-shadow: 0 6px 30px rgba(0,0,0,.7); white-space: nowrap; opacity: 0; transition: opacity .25s; }
.a3-banner.on { opacity: 1; }
.a3-fallback { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 30px; color: var(--mint); text-align: center; padding: 80px; }
/* phone controls */
.a3-pad { position: relative; touch-action: none; user-select: none; -webkit-user-select: none; border-radius: 22px; background: radial-gradient(circle at 50% 100%, rgba(255,255,255,.06), rgba(255,255,255,.02)); box-shadow: inset 0 0 0 2px var(--line); overflow: hidden; }
.a3-knob { position: absolute; width: 64px; height: 64px; margin: -32px 0 0 -32px; border-radius: 50%; background: var(--gold); box-shadow: 0 6px 16px rgba(0,0,0,.45), inset 0 -6px 0 rgba(0,0,0,.2); pointer-events: none; }
.a3-power { position: relative; width: 74px; touch-action: none; border-radius: 20px; background: linear-gradient(180deg, rgba(255,255,255,.05), rgba(255,255,255,.1)); box-shadow: inset 0 0 0 2px var(--line); overflow: hidden; flex-shrink: 0; }
.a3-power .fill { position: absolute; left: 0; right: 0; top: 0; height: 0; background: linear-gradient(180deg, #5bb07a, #e6b85c 60%, #d9573b); opacity: .9; }
.a3-power .grip { position: absolute; left: 8px; right: 8px; height: 30px; margin-top: -15px; border-radius: 12px; background: var(--cream); color: var(--ink); font-size: 12px; font-weight: 800; display: flex; align-items: center; justify-content: center; pointer-events: none; }
.a3-power .lbl { position: absolute; left: 0; right: 0; bottom: 10px; text-align: center; font-size: 12px; font-weight: 700; color: var(--mint); letter-spacing: 1px; text-transform: uppercase; pointer-events: none; }
.a3-power.off { opacity: .35; }
.a3-spin { position: relative; width: 96px; height: 96px; border-radius: 50%; background: radial-gradient(circle at 38% 34%, #fff, #e8e4d8 55%, #b9b3a3); touch-action: none; flex-shrink: 0; }
.a3-spin i { position: absolute; width: 22px; height: 22px; margin: -11px 0 0 -11px; border-radius: 50%; background: #d9573b; box-shadow: 0 0 0 3px rgba(0,0,0,.25); pointer-events: none; }
.a3-spin::after { content: ''; position: absolute; inset: 47% 10%; border-top: 1px dashed rgba(0,0,0,.25); }
`);

// ---- TV: one shared WebGL renderer, one live stage --------------------------------------------------------
// Old TVs allow few WebGL contexts, so every game reuses one renderer; its canvas moves into each new stage.
export const STAGE_W = 1580, STAGE_H = 880; // the #game screen inside the 1600x900 TV stage
let shared = null, live = null, raf = 0, lastT = 0;

function renderer(THREE) {
  if (shared) return shared;
  try {
    const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1);
    r.setSize(STAGE_W, STAGE_H, false);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    shared = r;
  } catch (e) { console.warn('WebGL unavailable', e); shared = false; }
  return shared;
}
function dispose(S) {
  S.scene.traverse(o => {
    o.geometry?.dispose?.();
    for (const m of [].concat(o.material || [])) { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); }
  });
  S.dispose?.();
}
function loop(t) {
  raf = 0;
  const S = live;
  if (!S) return;
  if (!S.wrap.isConnected) { dispose(S); live = null; return; } // the game ended or another screen took over
  const dt = Math.min(0.05, lastT ? (t - lastT) / 1000 : 0.016); lastT = t;
  try { S.frame?.(dt, t); } catch (e) { console.error(e); }
  S.renderer.render(S.scene, S.camera);
  raf = requestAnimationFrame(loop);
}

// Returns the live stage for `key` (e.g. 'pool'), building it the first time (S.fresh is true then; build your
// scene in `setup(S)`). Later calls with the same key reuse it, so render() can run 20+ times a second cheaply.
// S = { THREE, scene, camera, renderer, wrap, hud, data, frame(dt, t) (you set it), fresh }. Null if no WebGL.
export function stage(THREE, root, key, setup, { fov = 40, bg = 0x06110d } = {}) {
  if (live && live.key === key && live.wrap.parentNode === root && live.wrap.isConnected) { live.fresh = false; return live; }
  const R = renderer(THREE);
  if (live) { dispose(live); live = null; }
  const wrap = el('div', { class: 'a3-wrap' }), hud = el('div', { class: 'a3-hud' });
  if (!R) { wrap.append(el('div', { class: 'a3-fallback' }, 'This screen can’t draw 3D graphics (WebGL is off or missing).')); root.replaceChildren(wrap); return null; }
  wrap.append(R.domElement, hud);
  root.replaceChildren(wrap);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  const camera = new THREE.PerspectiveCamera(fov, STAGE_W / STAGE_H, 0.05, 60);
  const S = { THREE, key, root, wrap, hud, scene, camera, renderer: R, data: {}, frame: null, fresh: true };
  live = S;
  setup?.(S);
  lastT = 0;
  if (!raf) raf = requestAnimationFrame(loop);
  return S;
}

// Lighting preset: soft sky/ground fill + one warm key light. shadow: true gives that light a 1024 shadow map
// covering a square of `size` metres around `target` (only meshes with castShadow/receiveShadow take part).
export function lights(S, { shadow = true, size = 3, target = [0, 0, 0], from = [0.6, 3.2, 1.2], key = 2.4, fill = 1.6 } = {}) {
  const T = S.THREE;
  S.scene.add(new T.HemisphereLight(0xfff3dd, 0x1a2420, fill));
  const d = new T.DirectionalLight(0xfff1d6, key);
  d.position.set(target[0] + from[0], target[1] + from[1], target[2] + from[2]);
  d.target.position.set(...target);
  if (shadow) {
    d.castShadow = true;
    d.shadow.mapSize.set(1024, 1024);
    const c = d.shadow.camera; c.left = -size / 2; c.right = size / 2; c.top = size / 2; c.bottom = -size / 2; c.near = 0.5; c.far = 8;
    d.shadow.bias = -0.0008;
  }
  S.scene.add(d, d.target);
  return d;
}

// A small canvas drawn once and used as a texture (felt grain, ball numbers, board printing...).
export function canvasTex(T, w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 2;
  return t;
}
export const lambert = (T, color, o = {}) => new T.MeshLambertMaterial({ color, ...o });
export const phong = (T, color, o = {}) => new T.MeshPhongMaterial({ color, shininess: 60, specular: 0x444444, ...o });

// A soft round shadow on the floor/table: far cheaper than a shadow map for many small moving things.
let blobTex = null;
export function blob(T, radius, opacity = 0.45) {
  blobTex = blobTex && blobTex.image ? blobTex : canvasTex(T, 64, 64, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
  const m = new T.Mesh(new T.PlaneGeometry(radius * 2, radius * 2), new T.MeshBasicMaterial({ map: blobTex, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  return m;
}

// A big centred message on the TV ("GOAL!", "Bust!"). Returns show(text, ms).
export function banner(S) {
  const b = el('div', { class: 'a3-banner' }); S.hud.append(b);
  let tm = null;
  return (text, ms = 1400) => { b.textContent = text; b.classList.add('on'); clearTimeout(tm); tm = setTimeout(() => b.classList.remove('on'), ms); };
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
export const ease = (t) => t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;

// ---- 2D physics for real-time games (run on the TV) ------------------------------------------------------
// Bodies are plain objects { x, y, vx, vy, r, m }. m = Infinity for something driven by input (a mallet):
// it pushes but is never pushed. Units are yours (air hockey uses metres).
export function move(b, dt, drag = 0) {
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (drag) { const k = Math.max(0, 1 - drag * dt); b.vx *= k; b.vy *= k; }
}
export function clampSpeed(b, max) {
  const s = Math.hypot(b.vx, b.vy);
  if (s > max) { b.vx *= max / s; b.vy *= max / s; }
}
// Circle vs circle with restitution e. Returns the closing speed if they hit (0 otherwise), for sounds.
export function collide(a, b, e = 0.9) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
  if (d >= min || d === 0) return 0;
  const nx = dx / d, ny = dy / d, ia = a.m === Infinity ? 0 : 1 / (a.m || 1), ib = b.m === Infinity ? 0 : 1 / (b.m || 1);
  if (!ia && !ib) return 0;
  const over = min - d;
  a.x -= nx * over * ia / (ia + ib); a.y -= ny * over * ia / (ia + ib);
  b.x += nx * over * ib / (ia + ib); b.y += ny * over * ib / (ia + ib);
  const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (rel <= 0) return 0;
  const j = (1 + e) * rel / (ia + ib);
  a.vx -= j * ia * nx; a.vy -= j * ia * ny; b.vx += j * ib * nx; b.vy += j * ib * ny;
  return rel;
}
// Keeps a circle inside a box (cushions). friction scales the sliding speed along the wall on a hit.
// skip(b, side) may return true to let it through a wall (a goal mouth). Returns the hit speed (0 if none).
export function walls(b, x0, x1, y0, y1, e = 0.85, friction = 0.96, skip = null) {
  let hit = 0;
  if (b.x - b.r < x0 && !(skip && skip(b, 'x0'))) { b.x = x0 + b.r; if (b.vx < 0) { hit = Math.max(hit, -b.vx); b.vx = -b.vx * e; b.vy *= friction; } }
  if (b.x + b.r > x1 && !(skip && skip(b, 'x1'))) { b.x = x1 - b.r; if (b.vx > 0) { hit = Math.max(hit, b.vx); b.vx = -b.vx * e; b.vy *= friction; } }
  if (b.y - b.r < y0) { b.y = y0 + b.r; if (b.vy < 0) { hit = Math.max(hit, -b.vy); b.vy = -b.vy * e; b.vx *= friction; } }
  if (b.y + b.r > y1) { b.y = y1 - b.r; if (b.vy > 0) { hit = Math.max(hit, b.vy); b.vy = -b.vy * e; b.vx *= friction; } }
  return hit;
}
// Circle vs line segment (angled cushions, goal posts). Same return value as walls().
export function segment(b, ax, ay, bx, by, e = 0.85, friction = 0.96) {
  const ex = bx - ax, ey = by - ay;
  const u = clamp(((b.x - ax) * ex + (b.y - ay) * ey) / (ex * ex + ey * ey), 0, 1);
  const cx = ax + ex * u, cy = ay + ey * u, dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
  if (d >= b.r || d === 0) return 0;
  const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
  b.x = cx + nx * b.r; b.y = cy + ny * b.r;
  if (vn >= 0) return 0;
  const vt = (b.vx * -ny + b.vy * nx) * friction;
  b.vx = nx * -vn * e - ny * vt; b.vy = ny * -vn * e + nx * vt;
  return -vn;
}

// ---- Phone controls -----------------------------------------------------------------------------------
// Pointer position inside an element, 0..1 on both axes (v = 0 at the bottom, 1 at the top).
function rel(e, node) {
  const r = node.getBoundingClientRect();
  return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp(1 - (e.clientY - r.top) / r.height, 0, 1)];
}
function capture(node, e) { try { node.setPointerCapture(e.pointerId); } catch {} }

// Touch pad that follows your finger (a paddle / mallet). onMove(u, v) is throttled to <= 20/s, plus one final
// call on release. opts: { height, at: [u, v] start, onMove, onDown, onUp }.
export function dragPad({ height = '58vh', at = [0.5, 0.2], onMove, onDown, onUp, ms = SEND_MS } = {}) {
  const knob = el('div', { class: 'a3-knob' });
  const pad = el('div', { class: 'a3-pad', style: { height } }, knob);
  const send = throttle((u, v) => onMove(u, v), ms);
  const place = (u, v) => { knob.style.left = `${u * 100}%`; knob.style.top = `${(1 - v) * 100}%`; };
  place(...at);
  let down = false;
  const go = (e) => { const [u, v] = rel(e, pad); place(u, v); send(u, v); };
  pad.addEventListener('pointerdown', (e) => { down = true; capture(pad, e); go(e); onDown?.(); e.preventDefault(); });
  pad.addEventListener('pointermove', (e) => { if (down) go(e); });
  const up = () => { if (!down) return; down = false; send.flush(); onUp?.(); };
  pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  return { el: pad, place, send };
}

// Aiming on a picture of the table: drag anywhere and the angle from origin() (pixels in the element) to your
// finger is the aim. onAim(angle) fires live (throttled); y grows upward like the game's coordinates.
export function aimSurface(node, { origin, onAim, enabled = () => true, ms = SEND_MS }) {
  const send = throttle(a => onAim(a, true), ms);
  let down = false;
  const go = (e) => {
    const r = node.getBoundingClientRect(), [ox, oy] = origin(r);
    const x = e.clientX - r.left - ox, y = -(e.clientY - r.top - oy);
    if (Math.hypot(x, y) < 6) return;
    const a = Math.atan2(y, x); onAim(a, false); send(a);
  };
  node.style.touchAction = 'none';
  node.addEventListener('pointerdown', (e) => { if (!enabled()) return; down = true; capture(node, e); go(e); e.preventDefault(); });
  node.addEventListener('pointermove', (e) => { if (down) go(e); });
  const up = () => { if (down) { down = false; send.flush(); } };
  node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
}

// Pull-back power bar: drag the grip down to load power, let go to shoot. Sliding back to the top cancels, so a
// stray tap never fires. onChange(power) while pulling, onShoot(power) on release (power 0..1).
export function powerBar({ height = 300, onChange, onShoot, enabled = () => true, label = 'Pull' } = {}) {
  const fill = el('div', { class: 'fill' }), grip = el('div', { class: 'grip' }, label);
  const bar = el('div', { class: 'a3-power', style: { height: `${height}px` } }, fill, grip, el('div', { class: 'lbl' }, 'Release'));
  let down = false, y0 = 0, p = 0;
  const show = (v) => { fill.style.height = `${v * 100}%`; grip.style.top = `${15 + v * (height - 30)}px`; grip.textContent = v > 0.02 ? `${Math.round(v * 100)}%` : label; };
  show(0);
  bar.addEventListener('pointerdown', (e) => { if (!enabled()) return; down = true; y0 = e.clientY; p = 0; capture(bar, e); e.preventDefault(); });
  bar.addEventListener('pointermove', (e) => { if (!down) return; p = clamp((e.clientY - y0) / (height - 40), 0, 1); show(p); onChange?.(p); });
  const up = (fire) => { if (!down) return; down = false; const v = p; p = 0; show(0); onChange?.(0); if (fire && v >= 0.04) onShoot(v); };
  bar.addEventListener('pointerup', () => up(true)); bar.addEventListener('pointercancel', () => up(false));
  bar.setEnabled = (on) => bar.classList.toggle('off', !on);
  return bar;
}

// Spin picker: a ball face; tap where the cue should strike. onChange(sx, sy), each -1..1 (sy > 0 = top spin).
export function spinPicker({ at = [0, 0], onChange } = {}) {
  const dot = el('i'); const ball = el('div', { class: 'a3-spin', 'aria-label': 'Spin' }, dot);
  const set = (sx, sy) => { const m = Math.hypot(sx, sy); if (m > 0.8) { sx *= 0.8 / m; sy *= 0.8 / m; } dot.style.left = `${50 + sx * 50}%`; dot.style.top = `${50 - sy * 50}%`; return [sx, sy]; };
  set(...at);
  let down = false;
  const go = (e) => { const [u, v] = rel(e, ball); const s = set(u * 2 - 1, v * 2 - 1); if (Math.hypot(...s) < 0.12) { set(0, 0); onChange(0, 0); } else onChange(...s); };
  ball.addEventListener('pointerdown', (e) => { down = true; capture(ball, e); go(e); e.preventDefault(); });
  ball.addEventListener('pointermove', (e) => { if (down) go(e); });
  ball.addEventListener('pointerup', () => { down = false; });
  ball.set = set;
  return ball;
}

// Flick pad: put your thumb down and flick up. onFlick({ vx, vy, speed }) with the release velocity in CSS px per
// ms (vy < 0 = upward), measured over the last ~80 ms. Slow drags (< minSpeed) don't count. onDrag(dx, dy) while held.
export function flickPad({ height = '30vh', minSpeed = 0.5, onFlick, onDrag, enabled = () => true, children = [] } = {}) {
  const pad = el('div', { class: 'a3-pad', style: { height } }, ...children);
  let pts = [], down = false, start = null;
  pad.addEventListener('pointerdown', (e) => { if (!enabled()) return; down = true; capture(pad, e); start = [e.clientX, e.clientY]; pts = [[e.clientX, e.clientY, performance.now()]]; e.preventDefault(); });
  pad.addEventListener('pointermove', (e) => {
    if (!down) return;
    const now = performance.now(); pts.push([e.clientX, e.clientY, now]);
    while (pts.length > 2 && now - pts[0][2] > 90) pts.shift();
    onDrag?.(e.clientX - start[0], e.clientY - start[1]);
  });
  const up = (e, fire) => {
    if (!down) return; down = false;
    const now = performance.now(); pts.push([e.clientX, e.clientY, now]);
    while (pts.length > 2 && now - pts[0][2] > 90) pts.shift();
    const a = pts[0], b = pts[pts.length - 1], dt = Math.max(8, b[2] - a[2]);
    const vx = (b[0] - a[0]) / dt, vy = (b[1] - a[1]) / dt, speed = Math.hypot(vx, vy);
    onDrag?.(0, 0);
    if (fire && speed >= minSpeed && vy < 0) onFlick({ vx, vy, speed });
  };
  pad.addEventListener('pointerup', (e) => up(e, true)); pad.addEventListener('pointercancel', (e) => up(e, false));
  return pad;
}

// Keeps a phone screen's persistent controls between renders: the header bar is rebuilt every time (play.js
// adds its "?" button to it) but the interactive part is built once per `key` and kept, so a finger that is
// down on it is never interrupted by the 20-per-second updates.
export function keepScreen(app, key, bar, build) {
  let box = app.querySelector(':scope > .a3-screen');
  if (!box || box.dataset.key !== key) {
    box = el('div', { class: 'a3-screen', 'data-key': key });
    app.replaceChildren(bar, box);
    box.state = build(box) || {};
    box.state.fresh = true;
  } else {
    const old = app.querySelector(':scope > .bar');
    if (old) old.replaceWith(bar); else app.prepend(bar);
    box.state.fresh = false;
  }
  return box.state;
}
