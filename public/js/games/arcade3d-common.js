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
// the old LG TV needs) and pass THREE in.
//
// LOOK (2026-12 graphics overhaul). Two quality tiers, picked once per TV: QUALITY.high on WebGL 2 (PC, modern TVs),
// low on WebGL 1 (old LG). Add ?gfx=low or ?gfx=high to tv.html to force one. Build every scene with the helpers
// below and both tiers come for free:
//   - look(S, {...})        tone mapping, studio reflections (env map), soft key + rim + fill lights, fog, vignette
//   - mat(T, kind, color)   physically based materials ('wood', 'felt', 'plastic', 'gloss', 'metal', 'ceramic',
//                           'glass', 'rubber', 'paper', 'cloth'); falls back to Phong/Lambert on the low tier
//   - tex.wood/felt/noise/grain   procedural canvas textures (cached), roundedBox(), room() backdrop with a lamp
//   - director(S)           eased camera moves: S.cam.to({pos, look, ms}), S.cam.shake(), slow idle drift
//   - tween()/wait()/queue  readable pacing: run steps one after another on the TV (see PACING below)
// PACING. Turn-based games should feel like the real thing: show each step (aim, throw, flight, landing, result) at a
// speed people can follow. Use S.queue.add(async () => { ... await tween(S, 900, t => ...); await wait(S, 600); })
// so updates that arrive while an animation plays wait their turn instead of jumping ahead.
// LIVE LANE. ctx.live(data) (phones -> TV, TV -> all phones) relays small messages in ~1 network hop without
// touching game state; ctx.onLive(key, fn) listens (fn(data, {from, tv})). Use it for aim lines, mallets, pucks,
// replays. Scores and results still go through ctx.act so the server stays in charge.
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
.a3-wrap { position: absolute; inset: 0; border-radius: 22px; overflow: hidden; background: var(--deep); }
.a3-wrap canvas { position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: block; }
.a3-wrap.low::after { display: none; } /* one less full-screen layer to blend every frame on the TV */
.a3-wrap::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,.42) 100%); }
.a3-hud { z-index: 1; }
.a3-hud .a3-pill { box-shadow: 0 10px 30px rgba(0,0,0,.35); }
.a3-caption { position: absolute; left: 50%; bottom: 18px; transform: translateX(-50%); background: rgba(var(--shade-rgb), .78); border: 1px solid var(--line); border-radius: 999px; padding: 8px 24px; font-size: 24px; font-weight: 700; color: var(--cream); white-space: nowrap; opacity: 0; transition: opacity .35s, transform .35s; box-shadow: 0 10px 30px rgba(0,0,0,.4); }
.a3-caption.on { opacity: 1; transform: translateX(-50%) translateY(-6px); }
.a3-banner { transform: translate(-50%, -50%) scale(.9); transition: opacity .3s, transform .45s cubic-bezier(.2,1.4,.4,1); letter-spacing: 1px; }
.a3-banner.on { transform: translate(-50%, -50%) scale(1); }
/* phone mini views (top-down table drawn on a canvas) */
.a3-mini { position: relative; width: 100%; border-radius: 18px; overflow: hidden; background: var(--deep); box-shadow: inset 0 0 0 2px var(--line), 0 8px 24px rgba(0,0,0,.35); touch-action: none; }
.a3-mini canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.a3-nudge { display: flex; gap: 8px; }
.a3-nudge button { flex: 1; min-height: 52px; font-size: 20px; font-weight: 800; border-radius: 14px; border: 2px solid var(--line); background: rgba(255,255,255,.06); color: var(--cream); touch-action: manipulation; }
.a3-nudge button:active { background: rgba(var(--gold-rgb), .25); }
.a3-hud { position: absolute; inset: 0; pointer-events: none; color: var(--cream); font-family: var(--sans); }
.a3-hud .a3-pill { position: absolute; background: rgba(var(--shade-rgb), .78); border: 1px solid var(--line); border-radius: 18px; padding: 12px 20px; }
.a3-banner { position: absolute; left: 50%; top: 42%; transform: translate(-50%, -50%); font-family: var(--serif); font-size: 84px; font-weight: 800; color: var(--gold); text-shadow: 0 6px 30px rgba(0,0,0,.7); white-space: nowrap; opacity: 0; transition: opacity .25s; }
.a3-banner.on { opacity: 1; }
.a3-fallback { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 30px; color: var(--mint); text-align: center; padding: 80px; }
.a3-mini.fill { flex: 1 1 0; min-height: 0; }
.a3-hold { flex: 1 1 0; min-height: 0; min-width: 0; align-self: stretch; display: flex; align-items: center; justify-content: center; }
.a3-hold > .a3-mini { flex: none; }
/* one-screen phone column (keepScreen): the game's root fills it, nothing scrolls, swipes never move the page */
.a3-screen { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; touch-action: none; user-select: none; -webkit-user-select: none; }
.a3-screen > * { flex: 1 1 0; min-height: 0; width: 100%; max-width: 560px; margin: 0 auto; }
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
let frameAt = 0, drawnAt = 0, drew = false;

export const QUALITY = { high: false, tier: 'low' };
function stageScale() { try { return Math.min(innerWidth / 1600, innerHeight / 900) * (devicePixelRatio || 1); } catch { return 1; } }
// SMOOTHNESS FIRST. The old LG TV's GPU can't fill a 1600x900 canvas with multisampling and soft shadows at 60 fps,
// and a stutter reads as lag. So the low tier skips multisampling, and a governor in loop() watches the frame time
// and lowers the drawing resolution (the picture is scaled up by the browser) until frames are steady again; when a
// scene is light it creeps back up. Shadows are refreshed every other frame at the lowest step.
const GOV = { base: 1, ratio: 1, min: 0.55, ema: 16.7, slowFor: 0, fastFor: 0, lastStep: 0, frame: 0, shadowSkip: false };
function hasWebGL2() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } }
// Smart TVs (the LG CX runs webOS 5 / Chromium 68) can report WebGL 2 yet have a phone-class GPU: never give them
// the PC tier. Same for any browser that needed the old-TV compatibility build.
export const IS_TV = typeof navigator !== 'undefined' && (/Web0S|webOS|SmartTV|SMART-TV|NetCast|Tizen|HbbTV|BRAVIA|CrKey|AFT[A-Z]/i.test(navigator.userAgent || '') || !!window.GN_LEGACY);
function renderer(THREE) {
  if (shared) return shared;
  try {
    const force = (typeof location !== 'undefined' && new URLSearchParams(location.search).get('gfx')) || '';
    const high = force ? force === 'high' : !IS_TV && hasWebGL2();
    // Low tier: no multisampling, the cheapest shadows, and it starts at 80% resolution; the governor raises it if there is room.
    const r = new THREE.WebGLRenderer({ antialias: high, powerPreference: 'high-performance', stencil: false });
    QUALITY.high = high && (!!r.capabilities.isWebGL2 || force === 'high');
    QUALITY.tier = QUALITY.high ? 'high' : 'low';
    // High tier renders at the TV's real resolution (up to 2x the stage) so edges and text on balls stay crisp.
    GOV.base = QUALITY.high ? clamp(stageScale(), 1, 2) : 1;
    GOV.ratio = QUALITY.high ? GOV.base : 0.8;
    GOV.min = QUALITY.high ? 0.75 : 0.5;
    r.setPixelRatio(GOV.ratio);
    r.setSize(STAGE_W, STAGE_H, false);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = QUALITY.high ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap; // one shadow lookup per pixel on TVs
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
  if (!S.wrap.isConnected) { dispose(S); live = null; document.documentElement.classList.remove('a3-live'); return; } // the game ended or another screen took over
  const dt = Math.min(0.05, lastT ? (t - lastT) / 1000 : 0.016); lastT = t;
  try {
    if (S.tweens.length) { const now = performance.now(); S.tweens = S.tweens.filter(tw => tw(now)); }
    S.cam?.update(dt, t);
    S.frame?.(dt, t);
  } catch (e) { console.error(e); }
  if (drew) govern(S.renderer, t - frameAt, t); // only time a frame that followed a real draw
  frameAt = t;
  const idle = !S.quality.high && !S.smooth && !S.tweens.length && !S.queue.busy && !S.cam?.moving;
  drew = !idle || t - drawnAt >= 30;
  if (drew) { drawnAt = t; S.renderer.render(S.scene, S.camera); }
  raf = requestAnimationFrame(loop);
}
const SHOW_FPS = typeof location !== 'undefined' && /[?&]fps=1/.test(location.search);
let fpsEl = null, fpsAt = 0;
function govern(r, ms, t) {
  if (ms <= 0 || ms > 200) return; // first frame, or the tab was hidden
  GOV.ema += (ms - GOV.ema) * 0.08;
  GOV.frame++;
  if (SHOW_FPS && t - fpsAt > 500) { // tv.html?fps=1: frames per second, drawing scale and tier, top left
    fpsAt = t;
    if (!fpsEl || !fpsEl.isConnected) { fpsEl = el('div', { style: { position: 'fixed', left: '8px', top: '8px', zIndex: 99, font: '700 14px monospace', background: 'rgba(0,0,0,.7)', color: '#7f7', padding: '4px 8px', borderRadius: '6px', pointerEvents: 'none' } }); document.body.append(fpsEl); }
    fpsEl.textContent = `${Math.round(1000 / GOV.ema)} fps · ${Math.round(GOV.ratio * 100)}% · ${QUALITY.tier}${GOV.shadowSkip ? ' · shadows ½' : ''}${IS_TV ? ' · TV' : ''}`;
  }
  if (GOV.shadowSkip) r.shadowMap.autoUpdate = GOV.frame % 2 === 0;
  if (t - GOV.lastStep < 1200) return;
  if (GOV.ema > 21) { GOV.slowFor += ms; GOV.fastFor = 0; } else if (GOV.ema < 15.5) { GOV.fastFor += ms; GOV.slowFor = 0; } else { GOV.slowFor = GOV.fastFor = 0; }
  if (GOV.slowFor > 800) {
    GOV.slowFor = 0; GOV.lastStep = t;
    if (!GOV.shadowSkip && !QUALITY.high) GOV.shadowSkip = true;
    else if (GOV.ratio > GOV.min + 0.01) { GOV.ratio = Math.max(GOV.min, GOV.ratio * 0.84); r.setPixelRatio(GOV.ratio); }
    else GOV.shadowSkip = true;
  } else if (GOV.fastFor > 6000 && (GOV.ratio < GOV.base || GOV.shadowSkip)) {
    GOV.fastFor = 0; GOV.lastStep = t;
    if (GOV.shadowSkip) { GOV.shadowSkip = false; r.shadowMap.autoUpdate = true; }
    else { GOV.ratio = Math.min(GOV.base, GOV.ratio * 1.08); r.setPixelRatio(GOV.ratio); }
  }
}

// Returns the live stage for `key` (e.g. 'pool'), building it the first time (S.fresh is true then; build your
// scene in `setup(S)`). Later calls with the same key reuse it, so render() can run 20+ times a second cheaply.
// S = { THREE, scene, camera, renderer, wrap, hud, data, frame(dt, t) (you set it), fresh }. Null if no WebGL.
export function stage(THREE, root, key, setup, { fov = 40, bg = 0x06110d } = {}) {
  if (live && live.key === key && live.wrap.parentNode === root && live.wrap.isConnected) { live.fresh = false; return live; }
  const R = renderer(THREE);
  if (live) { dispose(live); live = null; }
  const wrap = el('div', { class: `a3-wrap${QUALITY.high || !shared ? '' : ' low'}` }), hud = el('div', { class: 'a3-hud' });
  if (!R) { wrap.append(el('div', { class: 'a3-fallback' }, 'This screen can’t draw 3D graphics (WebGL is off or missing).')); root.replaceChildren(wrap); return null; }
  wrap.append(R.domElement, hud);
  root.replaceChildren(wrap);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  const camera = new THREE.PerspectiveCamera(fov, STAGE_W / STAGE_H, 0.05, 80);
  const S = { THREE, key, root, wrap, hud, scene, camera, renderer: R, data: {}, frame: null, fresh: true, tweens: [], quality: QUALITY };
  S.queue = makeQueue();
  R.toneMappingExposure = 1.0;
  live = S;
  document.documentElement.classList.add('a3-live'); // tv.html hides the theme backdrop under the opaque 3D canvas
  setup?.(S);
  lastT = 0; drawnAt = 0; drew = false;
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
export function powerBar({ onChange, onShoot, enabled = () => true, label = 'Pull' } = {}) {
  const fill = el('div', { class: 'fill' }), grip = el('div', { class: 'grip' }, label);
  const bar = el('div', { class: 'a3-power' }, fill, grip, el('div', { class: 'lbl' }, 'Release'));
  let down = false, y0 = 0, p = 0;
  const show = (v) => { fill.style.height = `${v * 100}%`; grip.style.top = `calc(${(15 - 30 * v).toFixed(1)}px + ${(v * 100).toFixed(1)}%)`; grip.textContent = v > 0.02 ? `${Math.round(v * 100)}%` : label; };
  show(0);
  bar.addEventListener('pointerdown', (e) => { if (!enabled()) return; down = true; y0 = e.clientY; p = 0; capture(bar, e); e.preventDefault(); });
  bar.addEventListener('pointermove', (e) => { if (!down) return; p = clamp((e.clientY - y0) / Math.max(120, bar.clientHeight - 40), 0, 1); show(p); onChange?.(p); });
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
  let wrap = app.querySelector(':scope > .onescreen');
  let box = wrap && wrap.querySelector(':scope > .a3-screen');
  if (!box || box.dataset.key !== key) {
    box = el('div', { class: 'a3-screen', 'data-key': key });
    app.replaceChildren(el('div', { class: 'onescreen' }, bar, box));
    document.body.classList.add('one-screen'); // so sizes are already right while building
    box.state = build(box) || {};
    box.state.fresh = true;
  } else {
    const old = wrap.querySelector(':scope > .bar');
    if (old) old.replaceWith(bar); else wrap.prepend(bar);
    box.state.fresh = false;
  }
  return box.state;
}

// =============================================================================================================
// LOOK: lighting, reflections, materials, textures, backdrop (2026-12 overhaul). See the header for the overview.
// =============================================================================================================
let envTex = null;
// A small procedural "studio": a dim room with a few big soft light panels. Prefiltered once (PMREM) and reused by
// every game, so shiny balls, pucks and glasses get believable reflections. High tier only.
function studioEnv(S) {
  if (envTex !== null) return envTex;
  const T = S.THREE;
  try {
    const sc = new T.Scene();
    const room = new T.Mesh(new T.BoxGeometry(12, 6, 12), new T.MeshBasicMaterial({ color: 0x2a2622, side: T.BackSide }));
    room.position.y = 2; sc.add(room);
    const panel = (w, h, x, y, z, ry, rx, k, col = 0xfff1dc) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(k), side: T.DoubleSide }));
      m.position.set(x, y, z); m.rotation.set(rx, ry, 0); sc.add(m);
    };
    panel(4, 1.2, 0, 4.9, 0, 0, Math.PI / 2, 9);           // overhead softbox
    panel(2.5, 2.5, -5.9, 2.4, -1, Math.PI / 2, 0, 3.5);     // window left
    panel(2.2, 1.6, 5.9, 2.2, 1.5, -Math.PI / 2, 0, 2.2, 0xdfe8ff); // cool fill right
    panel(6, 0.5, 0, 1.2, -5.9, 0, 0, 1.4, 0xffd9a8);      // warm strip at the back
    const pm = new T.PMREMGenerator(S.renderer);
    envTex = pm.fromScene(sc, 0.03).texture;
    pm.dispose();
    sc.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  } catch (e) { console.warn('env map failed', e); envTex = false; }
  return envTex;
}

// One call sets up the whole look of a scene. Options:
//   bg: background colour; fog: [near, far] (metres) or false; exposure; env: reflections on/off;
//   key: { from: [x,y,z] relative to target, intensity, size (shadow box, m), color }; target: [x,y,z];
//   rim: rim light strength (0 = off); fill: sky/ground fill strength; warm: 0..1 tints the key light warmer.
// Returns { key, rim, hemi } lights so a game can animate them.
export function look(S, { bg = 0x0a1410, fog = [6, 22], exposure = 1.05, env = true, target = [0, 0, 0], key = {}, rim = 1.2, fill = 0.9, warm = 0.5 } = {}) {
  const T = S.THREE;
  S.scene.background = new T.Color(bg);
  if (fog) S.scene.fog = new T.Fog(bg, fog[0], fog[1]);
  S.renderer.toneMappingExposure = exposure;
  if (env && QUALITY.high) { const e = studioEnv(S); if (e) S.scene.environment = e; }
  const k = { from: [1.2, 3.6, 1.6], intensity: QUALITY.high ? 2.6 : 2.2, size: 3, color: new T.Color(0xffffff).lerp(new T.Color(0xffd7a0), warm), ...key };
  const hemi = new T.HemisphereLight(0xfff3e2, 0x14201b, QUALITY.high ? fill * 0.7 : fill * 1.6);
  const d = new T.DirectionalLight(k.color, k.intensity);
  d.position.set(target[0] + k.from[0], target[1] + k.from[1], target[2] + k.from[2]);
  d.target.position.set(...target);
  d.castShadow = true;
  const ms = QUALITY.high ? 2048 : 1024;
  d.shadow.mapSize.set(ms, ms);
  const c = d.shadow.camera, h = k.size / 2; c.left = -h; c.right = h; c.top = h; c.bottom = -h; c.near = 0.2; c.far = Math.hypot(...k.from) + k.size * 2;
  d.shadow.bias = -0.0005; d.shadow.normalBias = 0.02;
  if (QUALITY.high) d.shadow.radius = 4;
  S.scene.add(hemi, d, d.target);
  let r = null;
  if (rim) {
    r = new T.DirectionalLight(0xbfd8ff, rim * (QUALITY.high ? 1 : 0.8));
    r.position.set(target[0] - k.from[0] * 1.2, target[1] + k.from[1] * 0.6, target[2] - k.from[2] * 2.2 - 2);
    r.target.position.set(...target);
    S.scene.add(r, r.target);
  }
  return { key: d, rim: r, hemi };
}

// ---- Procedural textures (drawn once, cached by name) ----
const texCache = new Map();
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function cached(T, name, w, h, draw, repeat) {
  const k = `${name}|${w}x${h}`;
  let t = texCache.get(k);
  if (!t || !t.image) {
    t = canvasTex(T, w, h, draw);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = QUALITY.high ? 8 : 2;
    texCache.set(k, t);
  }
  if (repeat) { t = t.clone(); t.needsUpdate = true; t.repeat.set(...repeat); }
  return t;
}
export const tex = {
  // Wood planks / grain. a and b are the light and dark wood colours (CSS).
  wood(T, { a = '#8a5a34', b = '#5a3518', planks = 0, seed = 7, repeat } = {}) {
    return cached(T, `wood${a}${b}${planks}${seed}`, 512, 512, (g, w, h) => {
      const R = rng(seed);
      g.fillStyle = a; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        const y = R() * h, amp = 2 + R() * 6, f = 0.004 + R() * 0.01, ph = R() * 6;
        g.strokeStyle = b; g.globalAlpha = 0.05 + R() * 0.18; g.lineWidth = 0.6 + R() * 2.2;
        g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * f + ph) * amp); g.stroke();
      }
      g.globalAlpha = 1;
      if (planks) { g.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 1; i < planks; i++) g.fillRect(0, (i * h) / planks - 1, w, 2); }
    }, repeat);
  },
  // Felt / cloth: fine speckle so big flat areas don't look like plastic.
  felt(T, { color = '#1d6b4a', seed = 3, repeat } = {}) {
    return cached(T, `felt${color}${seed}`, 256, 256, (g, w, h) => {
      const R = rng(seed);
      g.fillStyle = color; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.07)'; g.fillRect(R() * w, R() * h, 1, 1 + R() * 1.5); }
    }, repeat);
  },
  // Soft grey noise: use as roughnessMap / bumpMap to break up perfect surfaces.
  noise(T, { seed = 11, scale = 1, repeat } = {}) {
    return cached(T, `noise${seed}${scale}`, 256, 256, (g, w, h) => {
      const R = rng(seed); g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600 * scale; i++) { const v = Math.floor(90 + R() * 90); g.fillStyle = `rgba(${v},${v},${v},.35)`; const r = 1 + R() * 3; g.beginPath(); g.arc(R() * w, R() * h, r, 0, 7); g.fill(); }
    }, repeat);
  },
  // Carpet / rug with a subtle pattern, for the floor under a table.
  carpet(T, { a = '#3a1f22', b = '#2a1517', repeat = [6, 6] } = {}) {
    return cached(T, `carpet${a}${b}`, 256, 256, (g, w, h) => {
      const R = rng(5); g.fillStyle = a; g.fillRect(0, 0, w, h);
      g.strokeStyle = b; g.lineWidth = 6; g.strokeRect(16, 16, w - 32, h - 32);
      g.beginPath(); g.moveTo(w / 2, 40); g.lineTo(w - 40, h / 2); g.lineTo(w / 2, h - 40); g.lineTo(40, h / 2); g.closePath(); g.stroke();
      for (let i = 0; i < 7000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.08)'; g.fillRect(R() * w, R() * h, 1, 1); }
    }, repeat);
  },
};

// Physically based materials with a sensible low-tier fallback. kind sets roughness/metalness/clearcoat;
// o is passed through (map, roughnessMap, transparent, opacity, emissive...).
const KINDS = {
  wood: { roughness: 0.55, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.4, shin: 40 },
  felt: { roughness: 0.95, metalness: 0, shin: 4 },
  cloth: { roughness: 0.9, metalness: 0, sheen: 0.5, shin: 6 },
  plastic: { roughness: 0.38, metalness: 0, shin: 70 },
  gloss: { roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, shin: 140 },
  metal: { roughness: 0.28, metalness: 1, shin: 120 },
  brass: { roughness: 0.3, metalness: 1, shin: 110 },
  ceramic: { roughness: 0.22, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.1, shin: 110 },
  rubber: { roughness: 0.75, metalness: 0, shin: 12 },
  paper: { roughness: 0.85, metalness: 0, shin: 6 },
  glass: { roughness: 0.05, metalness: 0, transmission: 0, transparent: true, opacity: 0.35, clearcoat: 1, shin: 160 },
  ice: { roughness: 0.08, metalness: 0, transparent: true, opacity: 0.78, clearcoat: 1, clearcoatRoughness: 0.05, shin: 160 },
  matte: { roughness: 0.7, metalness: 0, shin: 15 },
};
export function mat(T, kind, color = 0xffffff, o = {}) {
  const k = KINDS[kind] || KINDS.plastic;
  const { shin, transmission, sheen, ...pbr } = k;
  if (QUALITY.high) {
    const phys = pbr.clearcoat || sheen;
    const M = phys ? T.MeshPhysicalMaterial : T.MeshStandardMaterial;
    const m = new M({ color, ...pbr, ...o });
    if (sheen && phys) { m.sheen = sheen; m.sheenColor = new T.Color(color).lerp(new T.Color(0xffffff), 0.4); }
    return m;
  }
  const { roughness, metalness, clearcoat, clearcoatRoughness, roughnessMap, metalnessMap, ...rest } = { ...pbr, ...o };
  if (kind === 'felt' || kind === 'cloth' || kind === 'paper' || kind === 'rubber' || kind === 'matte') return new T.MeshLambertMaterial({ color, ...rest });
  return new T.MeshPhongMaterial({ color, shininess: shin, specular: metalness ? new T.Color(color).multiplyScalar(0.8) : 0x3a3a3a, ...rest });
}

// A box with rounded edges (table rails, dice, blocks, cabinets). w along x, h along y, d along z, centred.
export function roundedBox(T, w, h, d, r = 0.02, seg = QUALITY.high ? 4 : 2) {
  const hx = w / 2, hy = h / 2, hz = d / 2;
  r = Math.max(1e-4, Math.min(r, hx - 1e-4, hy - 1e-4, hz - 1e-4));
  const N = 2 * seg + 1, g = new T.BoxGeometry(w, h, d, N, N, N);
  const pos = g.attributes.position, nor = g.attributes.normal, v = new T.Vector3(), n = new T.Vector3();
  // Squeeze each axis so the outer `seg` grid steps cover the radius band, then bend that band into a quarter circle.
  const remap = (x, half) => {
    const i = Math.round(((x + half) / (2 * half)) * N);
    if (i <= seg) return -half + r * (i / seg);
    if (i >= N - seg) return half - r * ((N - i) / seg);
    return x;
  };
  for (let k = 0; k < pos.count; k++) {
    v.set(remap(pos.getX(k), hx), remap(pos.getY(k), hy), remap(pos.getZ(k), hz));
    const ix = clamp(v.x, -(hx - r), hx - r), iy = clamp(v.y, -(hy - r), hy - r), iz = clamp(v.z, -(hz - r), hz - r);
    n.set(v.x - ix, v.y - iy, v.z - iz);
    if (n.lengthSq() > 1e-12) { n.normalize(); v.set(ix + n.x * r, iy + n.y * r, iz + n.z * r); nor.setXYZ(k, n.x, n.y, n.z); }
    pos.setXYZ(k, v.x, v.y, v.z);
  }
  pos.needsUpdate = true; nor.needsUpdate = true;
  return g;
}

// A room around the play area so nothing floats in a void: a floor (carpet or wood), soft dark walls fading into
// fog, and optionally a hanging lamp with a warm cone of light (the "pool hall" look). Returns { floor, lamp, spot }.
export function room(S, { floorY = -0.8, size = 14, floor = 'carpet', wall = 0x141c18, lamp = null } = {}) {
  const T = S.THREE, g = new T.Group();
  const fmap = floor === 'wood' ? tex.wood(T, { a: '#5b3a22', b: '#2e1c0f', planks: 6, repeat: [4, 4] }) : tex.carpet(T);
  const fl = new T.Mesh(new T.PlaneGeometry(size, size), mat(T, floor === 'wood' ? 'wood' : 'cloth', 0x8a8a8a, { map: fmap }));
  fl.rotation.x = -Math.PI / 2; fl.position.y = floorY; fl.receiveShadow = true; g.add(fl);
  const wm = mat(T, 'matte', wall);
  for (const [x, z, ry] of [[0, -size / 2, 0], [-size / 2, 0, Math.PI / 2], [size / 2, 0, -Math.PI / 2]]) {
    const w = new T.Mesh(new T.PlaneGeometry(size, 6), wm); w.position.set(x, floorY + 3, z); w.rotation.y = ry; g.add(w);
  }
  let lampMesh = null, spot = null;
  if (lamp) {
    const { at = [0, 1.6, 0], color = 0x1f4a35, width = 1.2, power = 14, angle = 0.75 } = lamp;
    lampMesh = new T.Group();
    const shade = new T.Mesh(new T.CylinderGeometry(width * 0.12, width * 0.5, 0.22, 32, 1, true), mat(T, 'gloss', color, { side: T.DoubleSide }));
    const inner = new T.Mesh(new T.CylinderGeometry(width * 0.11, width * 0.48, 0.2, 32, 1, true), new T.MeshBasicMaterial({ color: 0xfff0c8, side: T.BackSide }));
    const bulb = new T.Mesh(new T.SphereGeometry(0.05, 16, 12), new T.MeshBasicMaterial({ color: 0xfff6dd }));
    bulb.position.y = -0.05;
    const cord = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 3, 6), mat(T, 'matte', 0x111111)); cord.position.y = 1.6;
    lampMesh.add(shade, inner, bulb, cord);
    lampMesh.position.set(...at);
    spot = new T.SpotLight(0xffe2b0, power, 8, angle, 0.6, 1.6);
    spot.position.set(at[0], at[1] - 0.06, at[2]); spot.target.position.set(at[0], floorY, at[2]);
    g.add(lampMesh, spot, spot.target);
  }
  S.scene.add(g);
  return { group: g, floor: fl, lamp: lampMesh, spot };
}

// ---- Camera director: smooth, eased camera moves -------------------------------------------------------------
// S.cam = director(S, { pos, look }). S.cam.to({ pos, look, ms }) glides there (returns a promise), S.cam.set()
// jumps, S.cam.shake(strength, ms) for impacts, S.cam.drift = 0.02 adds a slow "handheld" sway when idle.
export function director(S, { pos = [0, 3, 4], look = [0, 0, 0], drift = 0.015 } = {}) {
  const T = S.THREE, P = new T.Vector3(...pos), L = new T.Vector3(...look);
  let from = null, to = null, t0 = 0, dur = 0, done = null, shakeAmt = 0, shakeEnd = 0;
  const cam = {
    drift, pos: P, look: L,
    get moving() { return !!to || performance.now() < shakeEnd; },
    set(p, l) { if (p) P.set(...p); if (l) L.set(...l); from = to = null; const d = done; done = null; d?.(); }, // a pending to() resolves at once
    to({ pos: p, look: l, ms = 1200, curve = ease } = {}) {
      done?.(); from = { p: P.clone(), l: L.clone() }; to = { p: p ? new T.Vector3(...p) : P.clone(), l: l ? new T.Vector3(...l) : L.clone(), curve };
      t0 = performance.now(); dur = ms;
      return new Promise(res => { done = res; });
    },
    shake(strength = 0.02, ms = 300) { shakeAmt = strength; shakeEnd = performance.now() + ms; },
    update(dt, t) {
      if (to) {
        const k = clamp((performance.now() - t0) / Math.max(1, dur), 0, 1), e = to.curve(k);
        P.lerpVectors(from.p, to.p, e); L.lerpVectors(from.l, to.l, e);
        if (k >= 1) { to = null; const d = done; done = null; d?.(); }
      }
      S.camera.position.copy(P);
      if (cam.drift) { S.camera.position.x += Math.sin(t / 3100) * cam.drift; S.camera.position.y += Math.sin(t / 2300) * cam.drift * 0.6; }
      const now = performance.now();
      if (now < shakeEnd) { const s = shakeAmt * ((shakeEnd - now) / 300); S.camera.position.x += (Math.random() - 0.5) * s; S.camera.position.y += (Math.random() - 0.5) * s; }
      S.camera.lookAt(L);
    },
  };
  S.cam = cam;
  cam.update(0, 0);
  return cam;
}

// ---- Pacing ---------------------------------------------------------------------------------------------------
// tween(S, ms, fn, curve) calls fn(k) every frame with k going 0 -> 1 (eased), resolves when done.
export function tween(S, ms, fn, curve = ease) {
  return new Promise(res => {
    const t0 = performance.now();
    S.tweens.push((now) => { const k = clamp((now - t0) / Math.max(1, ms), 0, 1); fn(curve(k)); if (k >= 1) { res(); return false; } return true; });
  });
}
export const wait = (S, ms) => tween(S, ms, () => {}, x => x);
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const easeIn = (t) => t * t * t;
export const easeOutBack = (t) => { const c = 1.70158; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
// A queue of async steps run one at a time. add(fn) appends; busy tells whether something is playing;
// clear() drops whatever hasn't started (e.g. when a new game begins). key lets you skip duplicates.
function makeQueue() {
  let chain = Promise.resolve(), n = 0; const seen = new Set();
  const q = {
    get busy() { return n > 0; },
    add(fn, key) {
      if (key != null) { if (seen.has(key)) return chain; seen.add(key); }
      n++; chain = chain.then(() => fn()).catch(e => console.error(e)).finally(() => { n--; }); return chain;
    },
    clear() { chain = Promise.resolve(); n = 0; },
  };
  return q;
}
// A caption strip at the bottom of the TV ("Sam is lining up a shot…"). show(text) / show('') to hide.
export function caption(S) {
  const c = el('div', { class: 'a3-caption' }); S.hud.append(c);
  let hide = 0; // fades out after a few seconds so it never sits on the action for long
  return (text) => { clearTimeout(hide); if (text) { c.textContent = text; c.classList.add('on'); hide = setTimeout(() => c.classList.remove('on'), 5000); } else c.classList.remove('on'); };
}

// =============================================================================================================
// PHONE: mini views and live smoothing
// =============================================================================================================
// A crisp 2D canvas. draw(g, w, h, now) runs every animation frame while the canvas is on screen (in CSS pixels; the
// DPR scaling is handled). Sizing: by default full width at `aspect`; fit: the biggest `aspect` box that fits the free
// space of a flex column; fill: all of that free space. Append .node; listen and style on .el.
export function miniCanvas({ aspect = 0.5, fit: fitIn = false, fill = false, draw } = {}) {
  const canvas = document.createElement('canvas');
  const box = el('div', { class: `a3-mini${fill ? ' fill' : ''}` }, canvas);
  const holder = fitIn ? el('div', { class: 'a3-hold' }, box) : null;
  const outer = holder || box;
  let size = '';
  const measure = () => `${outer.clientWidth}x${holder || fill ? outer.clientHeight : 0}`;
  const fit = () => {
    let w = outer.clientWidth, h;
    if (!w) return;
    size = measure();
    if (holder) {
      w -= 12; h = outer.clientHeight - 12; // room for the frame drawn round the picture
      if (h <= 0) return;
      w = Math.min(w, h * aspect); h = w / aspect;
      box.style.width = `${Math.floor(w)}px`; box.style.height = `${Math.floor(h)}px`;
    } else h = fill ? box.clientHeight : w / aspect;
    if (!holder && !fill) box.style.height = `${h}px`;
    const d = Math.min(3, devicePixelRatio || 1);
    canvas.width = Math.round(box.clientWidth * d); canvas.height = Math.round((h || box.clientHeight) * d);
  };
  let raf = 0;
  const loopFn = (now) => {
    raf = 0;
    if (!box.isConnected) return;
    if (!canvas.width || size !== measure()) fit();
    const g = canvas.getContext('2d'), d = canvas.width / Math.max(1, box.clientWidth);
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    drawing = true;
    try { draw?.(g, box.clientWidth, canvas.height / d, now); } catch (e) { console.error(e); }
    drawing = false;
    raf = requestAnimationFrame(loopFn);
  };
  let drawing = false; // kick() from inside draw() must not start a second loop
  const kick = () => { if (!raf && !drawing) raf = requestAnimationFrame(loopFn); };
  requestAnimationFrame(() => { fit(); kick(); });
  addEventListener('resize', () => { fit(); kick(); });
  return {
    el: box, node: outer, canvas, kick,
    // Pointer position in CSS px inside the canvas.
    toLocal(e) { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r.width, r.height]; },
  };
}

// Smooths positions that arrive over the network ~30 times a second: push(state, sentAt) with any numeric fields
// plus optional vx/vy-style velocities named in `vel` ({ x: 'vx', y: 'vy' }); at(now) extrapolates a little
// (at most maxAhead ms) and eases out corrections so the puck never jumps.
export function smoother({ vel = { x: 'vx', y: 'vy' }, maxAhead = 120, snap = 0.25 } = {}) {
  let last = null, shown = null, recvAt = 0;
  return {
    push(s) { last = s; recvAt = performance.now(); if (!shown) shown = { ...s }; },
    reset() { last = shown = null; },
    get latest() { return last; },
    at(now = performance.now()) {
      if (!last) return null;
      const ahead = Math.min(maxAhead, now - recvAt) / 1000, tgt = { ...last };
      for (const [k, vk] of Object.entries(vel)) if (last[vk] != null) tgt[k] = last[k] + last[vk] * ahead;
      for (const k in tgt) if (typeof tgt[k] === 'number') {
        const d = tgt[k] - (shown[k] ?? tgt[k]);
        shown[k] = Math.abs(d) > snap ? tgt[k] : (shown[k] ?? tgt[k]) + d * 0.5;
      } else shown[k] = tgt[k];
      return shown;
    },
  };
}

// Fine-tune buttons: [{ label: '◀', step: -1 }, ...]. Tap = one step, hold = repeat (speeding up). onStep(step).
export function nudgeRow(items, onStep) {
  return el('div', { class: 'a3-nudge' }, items.map(it => {
    let tm = null, n = 0;
    const stop = () => { clearTimeout(tm); tm = null; };
    const rep = () => { onStep(it.step, n++); tm = setTimeout(rep, n < 4 ? 220 : n < 12 ? 90 : 40); };
    return el('button', { type: 'button', 'aria-label': it.aria || it.label,
      onpointerdown: (e) => { e.preventDefault(); n = 0; stop(); rep(); },
      onpointerup: stop, onpointerleave: stop, onpointercancel: stop }, it.label);
  }));
}
