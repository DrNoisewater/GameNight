// Mini golf in 3D (TV only). Shows one hole's pre-built world, plays shots back, and films them.
// All lighting is baked into the files by tools/golf/build.py, so a frame costs little: no live lights, no shadow maps,
// a handful of draw calls. A television's own browser gets a lighter version of the same picture (LITE), and one with only
// WebGL 1 (GL1, old LG) decodes picture colours in the shader, because there it can't shrink sRGB pictures smoothly. Obstacles and balls are both placed from the server's clock, so they always agree.
import * as T from '../../vendor/three.module.min.js';
import './physics.js';
import { serverNow } from '../net.js';

const P = globalThis.GolfPhysics;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
const toLin = (h) => new T.Color(h); // three converts '#hex' to linear for us
const MAXB = 4, MAXS = 8, MAXL = 3;

// TVs and streaming sticks run this page on a phone-class chip, so they get the light version. ?golf=full or ?golf=lite overrides.
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const asked = new URLSearchParams(location.search).get('golf') || { low: 'lite', high: 'full' }[new URLSearchParams(location.search).get('gfx')] || store.get('gn.golf.look');
const isTv = /Tizen|Web0S|webOS|SMART-?TV|HbbTV|VIDAA|Viera|NetCast|BRAVIA|AFT[A-Z]|CrKey|Android TV|Google ?TV|Roku|AppleTV|Hisense|Philips|Sharp|Vizio|DTV/i.test(navigator.userAgent) || !!window.GN_LEGACY;
const LITE = asked === 'lite' || (asked !== 'full' && (isTv || (navigator.hardwareConcurrency || 8) <= 4));

// ---- Shaders -------------------------------------------------------------------------------------
const TEX = `
vec3 lin(vec3 c) {
  #ifdef GL1
    return c * (c * (c * .305306011 + .682171111) + .012522878);
  #else
    return c;
  #endif
}
`;
const FOG = `
uniform vec3 fogC; uniform vec2 fogR; uniform float time; uniform sampler2D nz; uniform vec4 mist; uniform vec3 mistC;
vec3 air(vec3 c, vec3 w, float d) {
  #ifdef MIST
    float m = mist.w * smoothstep(mist.x + mist.y, mist.x - .25, w.y) * smoothstep(1.5, 9., d);
    #ifdef LITE
      if (m > .003) m *= .2 + 1.7 * texture2D(nz, w.xz * .06 + vec2(time * .006, time * .004)).r;
    #else
      m *= .35 + 1.3 * texture2D(nz, w.xz * .045 + vec2(time * .006, time * .004)).r * texture2D(nz, w.xz * .11 - vec2(time * .01, 0.)).g * 2.;
    #endif
    #ifdef CLEAR
      m *= .3;
    #endif
    c = mix(c, mistC, clamp(m, 0., .8));
  #endif
  return mix(c, fogC, smoothstep(fogR.x, fogR.y, d));
}`;
const worldVS = `
attribute vec4 acol; uniform float uvMax; varying vec2 vUv; varying vec3 vCol; varying vec3 vW; varying float vD; uniform float range; uniform float time; uniform float wind;
void main() {
  vUv = uv * uvMax;
  #ifdef FLOW
    vUv.x -= fract(time * FLOW); // creeping carpets
  #endif
  vCol = acol.rgb * acol.rgb * range;
  vec4 w = modelMatrix * vec4(position, 1.);
  if (acol.a > .003) { float s = acol.a * wind; w.x += s * (sin(time * 1.3 + w.x * .7 + w.z * .5) * .22 + sin(time * 3.1 + w.x * 2.) * .05); w.z += s * cos(time * 1.1 + w.z * .6) * .14; }
  vW = w.xyz; vec4 mv = viewMatrix * w; vD = length(mv.xyz); gl_Position = projectionMatrix * mv;
}`;
const worldFS = `
varying vec2 vUv; varying vec3 vCol; varying vec3 vW; varying float vD; uniform sampler2D map; uniform float alpha;
#ifdef LM
uniform sampler2D lm; uniform vec4 lmap; uniform vec4 balls[NB]; uniform vec4 shA[NS]; uniform vec4 shB[NS];
#endif
#ifdef NL
uniform vec4 dl[NL]; uniform vec3 dlc[NL];
#endif
${TEX}${FOG}
void main() {
  vec3 base = vCol;
  #ifdef TEX
    base *= lin(texture2D(map, vUv).rgb);
  #endif
  vec3 c = base;
  #ifdef LM
    vec3 L = lin(texture2D(lm, (vW.xz - lmap.xy) / lmap.z).rgb) * lmap.w;
    float s = 1.;
    for (int i = 0; i < NB; i++) { float h = balls[i].y - vW.y; if (h > -.05) s *= 1. - .62 * balls[i].w * smoothstep(.17 + h * .25, .03, distance(balls[i].xz, vW.xz)) / (1. + h * 2.5); }
    for (int i = 0; i < NS; i++) { if (shB[i].z <= 0.) continue; vec2 p = vW.xz - shA[i].xy; p = vec2(p.x * shA[i].z - p.y * shA[i].w, p.x * shA[i].w + p.y * shA[i].z); vec2 q = abs(p) - shB[i].xy; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.); s *= 1. - .55 * shB[i].z * smoothstep(shB[i].w, -shB[i].w, d); }
    c *= L * s;
  #endif
  #ifdef NL
    for (int i = 0; i < NL; i++) { vec3 d = vW - dl[i].xyz; c += base * dlc[i] * dl[i].w / (1. + dot(d, d) * 2.2); }
  #endif
  gl_FragColor = vec4(air(c, vW, vD), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const skyVS = `varying vec3 vP; void main() { vP = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`;
const skyFS = `
varying vec3 vP; uniform vec3 top, mid, low, glow, orbC, cloudC; uniform vec4 orb; uniform float stars, time, clouds; uniform sampler2D nz;
float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
  vec3 d = normalize(vP); float y = d.y; vec3 c = mix(low, mid, smoothstep(-.02, .22, y)); c = mix(c, top, smoothstep(.15, .75, y));
  float o = dot(d, orb.xyz); c += glow * (pow(max(o, 0.), 6.) * .35 + pow(max(o, 0.), 60.) * .6);
  if (stars > 0. && y > 0.) { vec3 g = floor(d * 150.); float s = h(g), many = step(2., stars); if (s > .9965 - .006 * many) c += stars * smoothstep(.55, .1, length(fract(d * 150.) - .5)) * (.5 + .5 * sin(time * 2. + s * 9000.)) * smoothstep(0., .25 - .19 * many, y); }
  float cl = 0.;
  if (clouds > 0. && y > .01) { vec2 u = d.xz / (y + .18); 
    #ifdef LITE
      float n = texture2D(nz, u * .08 + time * .0013).r * .92 + .03;
    #else
      float n = texture2D(nz, u * .07 + time * .0011).r * .6 + texture2D(nz, u * .19 - time * .0016).g * .4;
    #endif
     cl = clouds * smoothstep(.47, .72, n) * smoothstep(.01, .2, y); c = mix(c, cloudC + glow * pow(max(o, 0.), 4.) * .9, cl * .85); }
  float e = orb.w; c = mix(c, orbC, smoothstep(cos(e), cos(e * .93), o) * (1. - cl * .7));
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const waterVS = `varying vec3 vW; varying float vD; uniform float time; void main() { vec4 w = modelMatrix * vec4(position, 1.); float f = smoothstep(60., 5., length(w.xz - cameraPosition.xz)); w.y += f * (sin(w.x * .55 + time * .9) * .05 + sin(w.z * .8 + time * 1.2) * .04); vW = w.xyz; vec4 mv = viewMatrix * w; vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }`;
const waterFS = `
varying vec3 vW; varying float vD; uniform vec3 deep, shallow, low, mid, top, glow, foamC; uniform vec4 orb; uniform vec4 lmap; uniform sampler2D lm; uniform vec4 rings[4]; uniform float ringsOn;
${FOG}
void main() {
  vec2 p = vW.xz; float k = smoothstep(80., 4., vD);
  vec3 a = texture2D(nz, p * .16 + vec2(time * .016, time * .011)).rgb, b = texture2D(nz, p * .47 - vec2(time * .031, -time * .021)).rgb;
  vec2 s = (a.rg - .5) * .5 + (b.gb - .5) * .7; vec3 v = normalize(cameraPosition - vW), n = normalize(vec3(s.x * (.05 + .16 * k), 1., s.y * (.05 + .16 * k))), n2 = n;
  #ifndef LITE
    n2 = normalize(vec3(s.x * .75, 1., s.y * .75));
  #else
    n2.xz *= 4.; n2 = normalize(n2);
  #endif
 
  float fr = .03 + .75 * pow(1. - max(dot(n, v), 0.), 3.5); vec3 r = reflect(-v, n); r.y = abs(r.y); float o = max(dot(r, orb.xyz), 0.), o2 = max(dot(reflect(-v, n2), orb.xyz), 0.);
  vec3 sky = mix(mix(low, mid, smoothstep(-.02, .22, r.y)), top, smoothstep(.15, .75, r.y)) + glow * pow(o, 7.) * .45;
  vec4 g = texture2D(lm, (p - lmap.xy) / lmap.z); float near = (p.x > lmap.x && p.y > lmap.y && p.x < lmap.x + lmap.z && p.y < lmap.y + lmap.z) ? g.a : 0.;
  vec3 c = mix(deep, shallow, clamp(near * .9 + (b.r - .5) * .5, 0., 1.)); c *= .86 + .3 * a.b; c = mix(c, sky, clamp(fr, 0., 1.)); c += glow * (pow(o2, 260.) * 7. + pow(o2, 40.) * .5);
  float edge = near * (.55 + .45 * sin(near * 16. - time * 1.6)); c = mix(c, foamC, smoothstep(.62, .95, edge * (.55 + b.r * .9)) * .75);
  if (ringsOn > 0.) for (int i = 0; i < 4; i++) { float q = distance(p, rings[i].xy), t = rings[i].z; c += foamC * rings[i].w * smoothstep(.16, .0, abs(q - t)) * .8; }
  gl_FragColor = vec4(air(c, vW, vD), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const ballVS = `varying vec3 vN, vO, vW; void main() { vO = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const ballFS = `
varying vec3 vN, vO, vW; uniform vec3 col, lit, key, skyc; uniform vec3 kd; uniform float alpha;
void main() {
  vec3 o = normalize(vO), n = normalize(vN), v = normalize(cameraPosition - vW); float band = smoothstep(.3, .26, abs(o.y)), dim = .97 + .03 * sin(o.x * 40.) * sin(o.y * 40.) * sin(o.z * 40.);
  vec3 a = mix(vec3(.93), col, band) * dim; float d = max(dot(n, -kd), 0.), f = pow(1. - max(dot(n, v), 0.), 3.);
  vec3 c = a * (lit * (.75 + .45 * n.y) + key * d * .5) + skyc * f * .55 + key * pow(max(dot(reflect(kd, n), v), 0.), 50.) * 1.6 + a * .035;
  gl_FragColor = vec4(c, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const haloVS = `attribute vec3 hc; attribute vec3 hp; varying vec3 vC; uniform float time, px; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.); float t = time * 5. + hp.z; vC = hc * (1. - hp.y * (.5 + .5 * sin(t) * sin(t * 1.7 + 2.))) * smoothstep(.4, 2.2, -mv.z); mv.xyz += normalize(-mv.xyz) * .12; gl_Position = projectionMatrix * mv; gl_PointSize = min(700., hp.x * px / -mv.z); }`;
const haloFS = `varying vec3 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; float g = max(0., 1. - d); gl_FragColor = vec4(vC * (g * g * g * .7 + smoothstep(.16, .0, d) * .5), 1.); }`;
// Particles live entirely on the graphics chip: each one works out where it is from its seed and the time.
const partVS = `
attribute vec4 seed; attribute vec4 org; varying vec4 vC; uniform float time, px, size, life, rise, spread, drift, grow, blink; uniform vec3 c0, c1;
void main() {
  float t = fract(time / life + seed.w), a = time * (.3 + seed.y * .5) + seed.x * 40.;
  vec3 p = org.xyz + (seed.xyz - .5) * vec3(1., 1., 1.) * spread * vec3(1., org.w, 1.) + vec3(sin(a) * drift, t * rise, cos(a * 1.3) * drift);
  vec4 mv = modelViewMatrix * vec4(p, 1.); float f = blink > 0. ? pow(max(0., sin(time * (1. + seed.z) + seed.x * 30.)), 3.) : smoothstep(0., .15, t) * smoothstep(1., .45, t);
  vC = vec4(mix(c0, c1, t), f); gl_Position = projectionMatrix * mv; gl_PointSize = min(300., size * (1. + grow * t) * (.6 + seed.z * .8) * px / -mv.z);
}`;
const partFS = `varying vec4 vC; uniform float alpha; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .0, d) * vC.a * alpha; if (a < .004) discard; gl_FragColor = vec4(vC.rgb, a);
  #include <colorspace_fragment>
}`;
const PART = {
  fireflies: { size: .1, life: 9, rise: .5, drift: .7, blink: 1, add: 1, c0: '#c8ff9a', c1: '#a8ff70', n: 24, spread: 14 },
  embers: { size: .05, life: 2.6, rise: 1.7, drift: .12, add: 1, c0: '#ffd27a', c1: '#ff4a10', n: 18, spread: .3 },
  smoke: { size: .5, life: 5, rise: 1.8, drift: .2, grow: 2.6, alpha: .16, c0: '#8a8f9c', c1: '#50566a', n: 14, spread: .2 },
  dust: { size: .035, life: 14, rise: .8, drift: .6, alpha: .5, add: 1, c0: '#ffe6b8', c1: '#ffd890', n: 60, spread: 16 },
  spray: { size: .16, life: 1.8, rise: .9, drift: .1, grow: 1.4, alpha: .5, c0: '#ffffff', c1: '#dff2ff', n: 14, spread: .5 },
  wisps: { size: .5, life: 7, rise: 1.2, drift: .5, grow: 1.5, alpha: .12, add: 1, c0: '#8fb4ff', c1: '#6a7cff', n: 12, spread: 3 },
};

let noiseTex;
function noise() { // small tiling cloud texture, made once
  if (noiseTex) return noiseTex;
  const n = 128, d = new Uint8Array(n * n * 4), f = new Float32Array(n * n);
  let sd = 9; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  for (let ch = 0; ch < 3; ch++) {
    f.fill(0); let amp = 1;
    for (let c = 4; c <= 64; c *= 2, amp *= .55) {
      const g = Float32Array.from({ length: c * c }, rnd);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * c, v = y / n * c, i = u | 0, j = v | 0, a = ease(u - i), b = ease(v - j), G = (p, q) => g[(q % c) * c + p % c]; f[y * n + x] += amp * lerp(lerp(G(i, j), G(i + 1, j), a), lerp(G(i, j + 1), G(i + 1, j + 1), a), b); }
    }
    let lo = 1e9, hi = -1e9; for (const v of f) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    for (let i = 0; i < n * n; i++) d[i * 4 + ch] = 255 * (f[i] - lo) / (hi - lo);
  }
  noiseTex = new T.DataTexture(d, n, n); noiseTex.wrapS = noiseTex.wrapT = T.RepeatWrapping; noiseTex.magFilter = T.LinearFilter; noiseTex.minFilter = T.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.needsUpdate = true;
  return noiseTex;
}

// ---- Files --------------------------------------------------------------------------------------------
async function getBin(url) { // the server marks these as packed, so the browser normally unpacks them by itself
  const r = await fetch(url); if (!r.ok) throw new Error('This hole has not been built yet');
  let buf = await r.arrayBuffer(); const b = new Uint8Array(buf, 0, 6);
  if (!(b[4] === 0x7b && b[5] === 0x22)) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  const n = new DataView(buf).getUint32(0, true); return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), buf, at: 4 + n };
}
const texCache = new Map();
let GL1 = false; // set when the renderer is made
function loadTex(url, repeat, aniso) {
  if (texCache.has(url)) return texCache.get(url);
  const p = new T.TextureLoader().loadAsync(url).then(t => { t.colorSpace = GL1 ? T.NoColorSpace : T.SRGBColorSpace; t.flipY = false; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = aniso; return t; });
  if (repeat) texCache.set(url, p);
  return p;
}

export async function createStage(host) {
  const canvas = document.createElement('canvas'); canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block'; host.append(canvas);
  let pace = Number(store.get('gn.golf.pace')) === 2 ? 2 : 1; // 2 = draw every second screen refresh: a steady 30 beats a wobbly 45
  const glOpts = { alpha: false, depth: true, stencil: false, antialias: !(LITE && pace === 2), powerPreference: 'high-performance', preserveDrawingBuffer: false };
  const gl = (new URLSearchParams(location.search).get('webgl') !== '1' && canvas.getContext('webgl2', glOpts)) || canvas.getContext('webgl', glOpts); // ?webgl=1 tries the old way
  if (!gl) { canvas.remove(); throw new Error("This screen's browser can't show 3D (it has no WebGL)"); }
  const R = new T.WebGLRenderer({ canvas, context: gl }); GL1 = !R.capabilities.isWebGL2;
  R.toneMapping = T.NeutralToneMapping; R.autoClear = false; R.info.autoReset = true;
  const aniso = Math.min(LITE ? 2 : 8, R.capabilities.getMaxAnisotropy());
  const cam = new T.PerspectiveCamera(48, 16 / 9, 0.1, 400), scene = new T.Scene();
  const U = { // shared by every material
    time: { value: 0 }, nz: { value: noise() }, fogC: { value: new T.Color() }, fogR: { value: new T.Vector2(20, 90) }, mist: { value: new T.Vector4(0, .3, 0, 0) }, mistC: { value: new T.Color() }, wind: { value: 1 }, px: { value: 800 },
    lm: { value: null }, lmap: { value: new T.Vector4(0, 0, 1, 1) }, balls: { value: Array.from({ length: MAXB }, () => new T.Vector4(0, -99, 0, 0)) },
    shA: { value: Array.from({ length: MAXS }, () => new T.Vector4()) }, shB: { value: Array.from({ length: MAXS }, () => new T.Vector4()) },
    dl: { value: Array.from({ length: MAXL }, () => new T.Vector4()) }, dlc: { value: Array.from({ length: MAXL }, () => new T.Color(0, 0, 0)) },
    top: { value: new T.Color() }, mid: { value: new T.Color() }, low: { value: new T.Color() }, glow: { value: new T.Color() }, orbC: { value: new T.Color() }, cloudC: { value: new T.Color() }, orb: { value: new T.Vector4(0, 1, 0, .05) }, stars: { value: 0 }, clouds: { value: 0 },
    deep: { value: new T.Color() }, shallow: { value: new T.Color() }, foamC: { value: new T.Color('#fff') }, rings: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, -1, 0)) }, ringsOn: { value: 0 },
  };
  const shader = (vs, fs, defines, extra = {}, opts = {}) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, defines: { ...(LITE && { LITE: 1 }), ...(GL1 && { GL1: 1 }), ...defines }, uniforms: { ...U, ...extra }, ...opts });
  let W = null, view = null, players = new Map(), loading = 0, dead = false, raf = 0, aimState = { a: 0, p: 0, top: false, live: false };

  // ---- Quality: sharpness, then frame pacing, adapt to what this screen can manage, and are remembered ----------
  const FULL = LITE ? 1600 * 900 : 3840 * 2160, QMIN = LITE ? .5 : .3; // most pixels to draw, and how far below that to go
  let q = clamp(Number(store.get('gn.golf.q')) || (LITE ? .8 : .67), QMIN, 1), top = 1, frames = 0, sum = 0, late = 0, bad = 0, good = 0, beat = 1000 / 60;
  function size() {
    const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight, dpr = Math.min(devicePixelRatio || 1, 2), s = Math.min(1, Math.sqrt(FULL / (w * h * dpr * dpr))) * dpr * q;
    R.setPixelRatio(1); R.setSize(Math.round(w * s), Math.round(h * s), false); cam.aspect = w / h; cam.fov = cam.aspect < 1.5 ? 56 : 46; cam.updateProjectionMatrix(); U.px.value = R.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360));
  }
  function setQ(v, p = pace) { q = clamp(v, QMIN, 1); pace = p; store.set('gn.golf.q', q.toFixed(2)); store.set('gn.golf.pace', pace); size(); frames = -30; sum = late = bad = good = 0; }
  function govern(ms) { // looks at one second at a time
    if (document.hidden || ms > 400) { frames = -30; sum = late = 0; return; }
    if (++frames <= 0) return; // let things settle first
    sum += ms; if (ms > beat * pace * 1.4) late++;
    if (frames < 60 / pace) return;
    const avg = sum / frames; if (pace === 1 && avg > 7 && avg < beat * .9) beat = avg; if (pace === 1 && avg > 19.2 && avg < 20.8 && late < 3) beat = 20; // faster panels, and 50 Hz ones
    const slow = avg > beat * pace * 1.13 || late > frames * .16; frames = sum = late = 0;
    if (slow) { good = 0; bad++; } else { good++; bad = Math.max(0, bad - .34); }
    if (bad >= 2) { top = Math.max(QMIN, q * .93); if (q > (pace === 1 ? .62 : QMIN) + .01) setQ(q * .85); else if (pace === 1) setQ(LITE ? .75 : .7, 2); else bad = 0; }
    else if (good > (LITE ? 40 : 6) && q < Math.min(top, pace === 1 ? 1 : .9) - .01) setQ(Math.min(top, q * 1.1)); // never climb back to where it stuttered
  }

  // ---- Loading a hole ------------------------------------------------------------------------------------
  async function load(w) {
    const my = ++loading, v = `?v=${w.v}`;
    const [bin, hole, lm] = await Promise.all([getBin(`${w.dir}${w.id}.bin${v}`), fetch(`/api/game/minigolf/${w.dir.split('/')[2]}/${w.i}`).then(r => r.json()), loadTex(`${w.dir}${w.id}.webp${v}`, false, aniso)]);
    const { head: h, buf, at } = bin, names = [...new Set(Object.values(h.materials).map(m => m.tex).filter(Boolean))];
    const tex = Object.fromEntries(await Promise.all(names.map(async n => [n, await loadTex(`${w.dir}tex-${n}.webp${v}`, true, aniso)])));
    if (my !== loading || dead) { lm.dispose(); return; }
    unload();
    const H = P.prepare(hole), root = new T.Group(), movers = {}; scene.add(root);
    const L = h.live || {}, S = h.sky || {}, col = (u, c, k = 1) => { if (c) u.value.copy(toLin(c)).multiplyScalar(k); };
    lm.generateMipmaps = false; lm.minFilter = T.LinearFilter; U.lm.value = lm; U.lmap.value.set(h.map.x, h.map.z, h.map.size, h.map.range);
    col(U.fogC, h.fog?.color || '#223'); U.fogR.value.set(h.fog?.near ?? 20, h.fog?.far ?? 90);
    col(U.top, S.top); col(U.mid, S.mid); col(U.low, S.low); col(U.glow, S.glow, S.glowPower ?? 1); col(U.cloudC, S.cloudColor || '#888'); U.stars.value = S.stars || 0; U.clouds.value = S.clouds || 0;
    const orb = S.moon || S.sun || { dir: [0, 1, 0], size: 0, color: '#fff' }, od = V(...orb.dir).normalize(); U.orb.value.set(od.x, od.y, od.z, Math.max(.0001, orb.size)); col(U.orbC, orb.color, orb.power || 1.6);
    if (L.mist) { U.mist.value.set(L.mist.y, L.mist.height || .5, 0, L.mist.amount); col(U.mistC, L.mist.color); }
    U.wind.value = L.wind ?? 1; R.toneMappingExposure = L.exposure ?? 1;
    const arr = (C, off, n) => new C(buf, at + off, n), mats = new Map(), nb = clamp(view?.order?.length || MAXB, 1, MAXB), ns = clamp(H.movers.reduce((n, m) => n + (m.parts || []).length, 0), 1, MAXS), nl = 1 + Math.min(MAXL - 1, Object.values(h.moverFx || {}).filter(f => f.halos?.length).length);
    for (const g of h.groups) {
      const m = h.materials[g.mat], geo = new T.BufferGeometry(); // packed numbers go to the graphics chip as they are; the mesh's scale unpacks them
      geo.setAttribute('position', new T.BufferAttribute(arr(Uint16Array, g.pos, g.n * 3), 3, true)); geo.setAttribute('uv', new T.BufferAttribute(arr(Uint16Array, g.uv, g.n * 2), 2, true)); geo.setAttribute('acol', new T.BufferAttribute(arr(Uint8Array, g.col, g.n * 4), 4, true)); geo.setIndex(new T.BufferAttribute(arr(g.wide ? Uint32Array : Uint16Array, g.idx, g.t * 3), 1));
      const key = `${g.mat}|${g.lm}|${g.range}|${g.uvMax}|${!!g.mover}`; let mat = mats.get(key);
      if (!mat) {
        const d = {}; if (m.tex) d.TEX = 1; if (g.lm) { d.LM = 1; d.NB = nb; d.NS = ns; } if (!m.glow && (!LITE || g.lm || g.mover)) d.NL = g.lm || !LITE ? nl : 1; if (L.mist) d.MIST = 1; if (m.clear) d.CLEAR = 1; if (m.flow) d.FLOW = m.flow.toFixed(3);
        mat = shader(worldVS, worldFS, d, { map: { value: m.tex ? tex[m.tex] : null }, range: { value: g.range }, uvMax: { value: g.uvMax }, alpha: { value: m.alpha ?? 1 } }, { side: m.double ? T.DoubleSide : T.FrontSide, transparent: m.alpha != null, depthWrite: m.alpha == null }); mats.set(key, mat);
      }
      const mesh = new T.Mesh(geo, mat); mesh.renderOrder = m.alpha != null ? 5 : g.lm ? 1 : 0; mesh.position.set(...g.lo); mesh.scale.set(...g.hi.map((v, i) => Math.max(1e-6, v - g.lo[i]))); mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
      if (g.mover) { const o = movers[g.mover] || (movers[g.mover] = new T.Group()); if (!o.parent) root.add(o); o.add(mesh); } else root.add(mesh);
    }
    const sky = new T.Mesh(new T.IcosahedronGeometry(100, 3), shader(skyVS, skyFS, {}, {}, { side: T.BackSide, depthWrite: false })); sky.frustumCulled = false; sky.renderOrder = 3; root.add(sky);
    if (h.water) { const a = h.water; col(U.deep, a.deep); col(U.shallow, a.shallow); col(U.foamC, a.foam || '#ffffff', a.foamPower ?? .9); const g = new T.PlaneGeometry(320, 320, ...(LITE ? [44, 44] : [90, 90])).rotateX(-Math.PI / 2), m = new T.Mesh(g, shader(waterVS, waterFS, L.mist ? { MIST: 1 } : {})); m.position.set((H.tee[0] + H.cup[0]) / 2, a.y, (H.tee[1] + H.cup[1]) / 2); m.renderOrder = 2; root.add(m); }
    addHalos(root, h.halos); for (const [id, fx] of Object.entries(h.moverFx || {})) if (movers[id]) { addHalos(movers[id], fx.halos); for (const e of fx.emitters || []) addParticles(movers[id], e.kind, [e.pos], e); }
    const by = {}; for (const e of h.emitters || []) (by[e.kind] = by[e.kind] || []).push(e); for (const [k, list] of Object.entries(by)) addParticles(root, k, list.map(e => e.pos), list[0]);
    const mid = V((H.tee[0] + H.cup[0]) / 2, 0, (H.tee[1] + H.cup[1]) / 2);
    for (const k of ['fireflies', 'dust', 'wisps']) if (L[k]) addParticles(root, k, [[mid.x, (L[k].y?.[0] ?? .3), mid.z]], { ...L[k], squash: ((L[k].y?.[1] ?? 2) - (L[k].y?.[0] ?? .3)) / (L[k].spread || PART[k].spread) });
    const xs = H.surfaces.flatMap(s => s.poly), box = [Math.min(...xs.map(p => p[0])), Math.min(...xs.map(p => p[1])), Math.max(...xs.map(p => p[0])), Math.max(...xs.map(p => p[1]))];
    W = { key: `${w.dir}${w.id}${w.v}`, H, h, root, movers, lm, box, shadowKey: V(...(h.sun?.dir || [0, -1, 0])).normalize(), keyC: toLin(h.sun?.color || '#fff').multiplyScalar(Math.min(1.6, (h.sun?.power || 1) * .5)) };
    W.glowMovers = Object.entries(h.moverFx || {}).filter(([id, f]) => movers[id] && f.halos?.length).slice(0, MAXL - 1).map(([id, f]) => ({ id, halo: f.halos[0] }));
    makeFlag(); placeCam(true); size(); frames = -90;
    if (R.compileAsync) await Promise.race([R.compileAsync(scene, cam), new Promise(r => setTimeout(r, 6000))]); // get every shader ready behind the loading screen, so nothing hitches mid-shot
    if (my === loading && W) { W.ready = true; api.on('ready', {}); }
  }
  function unload() {
    if (!W) return;
    scene.remove(W.root); W.root.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); W.lm.dispose(); W = null;
  }
  function addHalos(parent, list) {
    if (!list?.length) return;
    const g = new T.BufferGeometry(), f = (k) => new T.Float32BufferAttribute(list.flatMap(k), 3);
    g.setAttribute('position', f(x => x.pos)); g.setAttribute('hc', f(x => x.color)); g.setAttribute('hp', f((x, i) => [x.size, x.flicker || 0, i * 7.3]));
    const p = new T.Points(g, shader(haloVS, haloFS, {}, {}, { transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); p.renderOrder = 8; p.frustumCulled = false; parent.add(p);
  }
  function addParticles(parent, kind, points, opt = {}) {
    const d = { ...PART[kind], ...opt }; if (!PART[kind]) return;
    const n = d.n * points.length, seed = new Float32Array(n * 4).map(() => Math.random()), org = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const p = points[i % points.length]; org.set([p[0], p[1], p[2], d.squash ?? 1], i * 4); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new T.BufferAttribute(seed, 4)); g.setAttribute('org', new T.BufferAttribute(org, 4));
    const v = (x) => ({ value: x }), p = new T.Points(g, shader(partVS, partFS, {}, { size: v(d.size), life: v(d.life), rise: v(d.rise), spread: v(d.spread), drift: v(d.drift), grow: v(d.grow || 0), blink: v(d.blink || 0), alpha: v(d.alpha ?? 1), c0: v(toLin(d.color || d.c0)), c1: v(toLin(d.color2 || d.color || d.c1)) }, { transparent: true, depthWrite: false, blending: d.add ? T.AdditiveBlending : T.NormalBlending, toneMapped: false }));
    p.frustumCulled = false; p.renderOrder = 9; parent.add(p);
  }

  // ---- Balls, flag, aim line --------------------------------------------------------------------------------
  const ballGeo = new T.SphereGeometry(P.K.r, 24, 16), balls = new Map();
  function ballFor(id) {
    let b = balls.get(id);
    if (!b) { const mat = shader(ballVS, ballFS, {}, { col: { value: new T.Color() }, lit: { value: new T.Color(1, 1, 1) }, key: { value: new T.Color() }, skyc: { value: new T.Color() }, kd: { value: V() }, alpha: { value: 1 } }); b = { mesh: new T.Mesh(ballGeo, mat), pos: V(), last: V(), show: false }; b.mesh.renderOrder = 4; scene.add(b.mesh); balls.set(id, b); }
    return b;
  }
  function lightAt(x, z, out) { const { h } = W, n = h.probe.length, i = clamp(Math.round((z - h.map.z) / h.map.size * n - .5), 0, n - 1), j = clamp(Math.round((x - h.map.x) / h.map.size * n - .5), 0, n - 1), c = h.probe[i][j]; return out.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, T.SRGBColorSpace).multiplyScalar(h.map.range); }
  let flag = null;
  function makeFlag() {
    const H = W.H, g = new T.Group(), light = lightAt(H.cup[0], H.cup[1], new T.Color()), pole = new T.CylinderGeometry(.018, .022, 1.7, 8).translate(0, .75, 0), cloth = new T.PlaneGeometry(.62, .4, 10, 3).translate(.32, 1.38, 0);
    const paint = (geo, r, gg, b, sway) => { const n = geo.attributes.position.count, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a.set([r, gg, b, sway ? clamp((geo.attributes.position.getX(i)) * 255 / .62, 0, 255) : 0], i * 4); geo.setAttribute('acol', new T.BufferAttribute(a, 4, true)); };
    paint(pole, 245, 240, 228); paint(cloth, 238, 70, 48, true);
    const m = shader(worldVS, worldFS, {}, { map: { value: null }, uvMax: { value: 1 }, range: { value: Math.min(.95, Math.max(.48, (light.r + light.g) * .75 * R.toneMappingExposure)) / R.toneMappingExposure }, alpha: { value: 1 } }, { side: T.DoubleSide });
    g.add(new T.Mesh(pole, m), new T.Mesh(cloth, m)); g.position.set(H.cup[0], H.cupY, H.cup[1]); W.root.add(g); flag = g;
  }
  const DOTS = 26, dotGeo = new T.CircleGeometry(.055, 12).rotateX(-Math.PI / 2), dots = new T.InstancedMesh(dotGeo, new T.MeshBasicMaterial({ transparent: true, opacity: .92, depthWrite: false, toneMapped: false }), DOTS); dots.frustumCulled = false; dots.renderOrder = 6; dots.visible = false; scene.add(dots);
  const M4 = new T.Matrix4(), C1 = new T.Color();
  const prof = { key: '', y: new Float32Array(33), len: 0 }; // the line's ground heights and where a wall stops it, worked out only when the aim changes
  function aimProfile(b, sx, sz) {
    const key = `${b.x.toFixed(3)},${b.z.toFixed(3)},${aimState.a.toFixed(4)}`; if (prof.key === key) return; prof.key = key;
    const H = W.H, L = 8; let end = L;
    for (const w of H.segs) { // where does the line cross a wall?
      if (b.y > Math.max(w.ya, w.yb) + w.h) continue;
      const ex = w.bx - w.ax, ez = w.bz - w.az, den = sx * ez - sz * ex; if (Math.abs(den) < 1e-6) continue;
      const qx = w.ax - b.x, qz = w.az - b.z, d = (qx * ez - qz * ex) / den, k = (qx * sz - qz * sx) / den; if (d > .05 && d < end + .12 && k > -.02 && k < 1.02) end = d - .12;
    }
    let y = b.y; for (let i = 0; i <= 32; i++) { const d = i * L / 32, g = d <= end && P.groundAt(H, b.x + sx * d, b.z + sz * d, y + .25); if (g) y = g.y; else end = Math.min(end, d); prof.y[i] = y; }
    prof.len = end;
  }
  function drawAim(b, t) {
    const sx = Math.sin(aimState.a), sz = -Math.cos(aimState.a), p = aimState.p, step = .27; aimProfile(b, sx, sz); const len = Math.min(prof.len, 1.6 + p * 5.5), full = 1.6 + p * 5.5;
    if (p > .02) C1.setHSL(.33 - .33 * clamp(p * 1.05, 0, 1), .95, .55); else C1.set('#ffffff');
    dots.material.color.copy(C1);
    for (let i = 0; i < DOTS; i++) {
      const d = .3 + i * step + (t * .35 % step), k = d < len ? 1 - .55 * d / full : 0, f = Math.min(31.99, d * 4), j = f | 0;
      M4.makeScale(k, 1, k).setPosition(b.x + sx * d, lerp(prof.y[j], prof.y[j + 1], f - j) + .022, b.z + sz * d); dots.setMatrixAt(i, M4);
    }
    dots.instanceMatrix.needsUpdate = true;
  }

  // ---- Shot playback -----------------------------------------------------------------------------------------
  let shot = null; // { seq, path, events, t0, ei, hidden }
  function pathAt(s, ms, out) {
    const p = s.path; let i = s.i || 0; while (i + 4 < p.length && p[i + 4] <= ms) i += 4; s.i = i;
    if (i + 4 >= p.length) return out.set(p[i + 1] / 1000, p[i + 2] / 1000, p[i + 3] / 1000);
    const k = clamp((ms - p[i]) / (p[i + 4] - p[i] || 1), 0, 1); return out.set(lerp(p[i + 1], p[i + 5], k) / 1000, lerp(p[i + 2], p[i + 6], k) / 1000, lerp(p[i + 3], p[i + 7], k) / 1000);
  }
  const TMP = V(), AX = V(), Q = new T.Quaternion();
  function moveBalls(now) {
    let bi = 0; for (const b of balls.values()) b.show = false;
    if (view) for (const id of view.order) {
      const s = view.balls[id], b = ballFor(id), playing = shot && shot.by === id && view.phase === 'roll', cur = view.current === id, hex = players.get(id)?.color || '#ffffff'; if (b.hex !== hex) { b.hex = hex; b.mesh.material.uniforms.col.value.copy(toLin(hex)).multiplyScalar(1.05); }
      b.show = playing || (cur && view.phase !== 'card') || (s.started && !s.done && (Math.hypot(s.x - W.H.tee[0], s.z - W.H.tee[1]) > .05)); TMP.set(s.x, s.y, s.z);
      if (playing) {
        const ms = now - shot.t0; pathAt(shot, Math.max(0, ms), TMP);
        while (shot.ei < shot.events.length && shot.events[shot.ei][0] <= ms) { const [, type, k] = shot.events[shot.ei++]; const rail = type.match(/^(rail|exit):(.*)/); if (rail) { const q = W.H.rails.find(x => x.id === rail[2]); shot.hidden = rail[1] === 'rail' && q?.hidden; shot.tunnel = shot.hidden && q.path.length > 4 ? q : null; } if (type === 'water') ripple(TMP); if (type === 'cup') sparkle(TMP); if (type === 'exit:cannon') puff(TMP); api.on(type, { k }); }
        if (shot.hidden) b.show = false; if (ms > shot.dur && (shot.result === 'water' || shot.result === 'cup')) b.show = false;
        if (ms >= 0 && !shot.begun) { shot.begun = true; api.on('putt', { k: shot.p }); }
      }
      TMP.y += P.K.r; const d = AX.copy(TMP).sub(b.pos), len = d.length();
      if (len > 1e-5 && len < .8) { AX.set(d.z, 0, -d.x); if (AX.lengthSq() > 1e-10) { AX.normalize(); b.mesh.quaternion.premultiply(Q.setFromAxisAngle(AX, len / P.K.r)); } }
      b.pos.copy(TMP); b.mesh.position.copy(TMP); b.mesh.visible = b.show;
      if (b.show) { const u = b.mesh.material.uniforms; lightAt(TMP.x, TMP.z, C1); u.lit.value.lerp(C1, .2); u.key.value.copy(W.keyC); u.skyc.value.copy(U.mid.value).multiplyScalar(.6); u.kd.value.copy(W.shadowKey); if (bi < MAXB) U.balls.value[bi++].set(TMP.x, TMP.y - P.K.r, TMP.z, 1); }
    }
    while (bi < MAXB) U.balls.value[bi++].set(0, -99, 0, 0);
  }
  // short-lived effects
  let ringAt = 0;
  function ripple(p) { U.rings.value[ringAt++ % 4].set(p.x, p.z, 0, 1); spray(p, '#ffffff', 26, 2.6, 7); }
  function sparkle(p) { spray(V(p.x, p.y + .15, p.z), '#ffe08a', 44, 3.4, 5, true); }
  function puff(p) { spray(p, '#d8d4cc', 34, 2.2, .6); }
  const DOT = (() => { const n = 32, d = new Uint8Array(n * n * 4).fill(255); for (let i = 0; i < n * n; i++) { const r = Math.hypot(i % n - 15.5, (i / n | 0) - 15.5) / 15.5, a = Math.max(0, 1 - r); d[i * 4 + 3] = Math.min(1, a * a * 2.2) * 255; } const t = new T.DataTexture(d, n, n); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; })(); // soft round puffs, not squares
  const POOL = [false, true, false, true].map(add => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(44 * 3), 3)); const m = new T.Points(g, new T.PointsMaterial({ map: DOT, size: .07, transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, toneMapped: false })); m.frustumCulled = false; m.renderOrder = 9; m.visible = false; scene.add(m); return { m, add, vel: new Float32Array(44 * 3), t: 9, g: 0 }; });
  function spray(p, color, n, v, g, add) {
    const s = POOL.filter(x => x.add === !!add).sort((a, b) => b.t - a.t)[0], pos = s.m.geometry.attributes.position; s.t = 0; s.g = g;
    for (let i = 0; i < 44; i++) { const a = Math.random() * 6.28, k = (.25 + Math.random() * .75) * v; pos.setXYZ(i, p.x, p.y, p.z); s.vel[i * 3] = Math.cos(a) * k * .5; s.vel[i * 3 + 1] = k * (.6 + Math.random() * .6); s.vel[i * 3 + 2] = Math.sin(a) * k * .5; }
    pos.needsUpdate = true; s.m.geometry.setDrawRange(0, Math.min(44, n)); s.m.material.color.set(color); s.m.material.size = g < 1 ? .62 : .1; s.m.visible = true;
  }
  function runBursts(dt) {
    for (const s of POOL) { if (!s.m.visible) continue; s.t += dt; if (s.t > 1.2) { s.m.visible = false; continue; }
      const p = s.m.geometry.attributes.position, a = p.array, v = s.vel; for (let i = 0; i < a.length; i += 3) { v[i + 1] -= s.g * dt; a[i] += v[i] * dt; a[i + 1] += v[i + 1] * dt; a[i + 2] += v[i + 2] * dt; } p.needsUpdate = true; s.m.material.opacity = 1 - s.t / 1.2; }
    let on = 0; for (const r of U.rings.value) if (r.w > 0) { r.z += dt * 1.5; r.w = Math.max(0, 1 - r.z / 2.4); on = 1; } U.ringsOn.value = on;
  }

  // ---- Obstacles ------------------------------------------------------------------------------------------------
  const E = new T.Euler(), PC = V();
  function moveMovers(t) {
    let si = 0, li = 1;
    for (const m of W.H.movers) {
      const o = W.movers[m.id]; if (!o) continue;
      const p = P.moverPose(m, t); o.position.set(...p.p); o.quaternion.set(...p.q); m._p = p.p;
      for (const part of m.parts || []) {
        if (si >= MAXS || (!m.motion && si > MAXS - 3)) break;
        const at = part.at, c = PC.set(at ? at[0] : 0, at ? at[1] : 0, at ? at[2] : 0).applyQuaternion(o.quaternion).add(o.position), g = P.groundAt(W.H, c.x, c.z, c.y + .3), lift = c.y - (g ? g.y : 0);
        E.setFromQuaternion(o.quaternion, 'YXZ'); const hx = part.box ? part.box[0] : part.cyl ? part.cyl[0] : part.sph, hy = part.box ? part.box[1] : hx, hz = part.box ? part.box[2] : hx, a = E.y + (part.rotY || 0), sph = part.sph;
        U.shA.value[si].set(c.x - W.shadowKey.x * lift * .25, c.z - W.shadowKey.z * lift * -.25, Math.cos(a), Math.sin(a)); // soft contact shadow under each part
        U.shB.value[si].set(sph ? sph * .6 : hx * Math.abs(Math.cos(E.z)) + hy * Math.abs(Math.sin(E.z)), sph ? sph * .6 : hz * Math.abs(Math.cos(E.x)) + hy * Math.abs(Math.sin(E.x)), clamp(1.15 - Math.max(0, lift - hy) * .5, 0, 1), .1 + lift * .2); si++;
      }
    }
    while (si < MAXS) U.shB.value[si++].z = 0;
    for (const g of W.glowMovers) { const o = W.movers[g.id].position; U.dl.value[li].set(o.x + g.halo.pos[0], o.y + g.halo.pos[1], o.z + g.halo.pos[2], .5); U.dlc.value[li].setRGB(...g.halo.color); li++; }
    while (li < MAXL) U.dl.value[li++].w = 0;
  }

  // ---- Camera ------------------------------------------------------------------------------------------------------
  const cp = V(0, 3, 5), ct = V(), want = V(), look = V(); let camAng = 0, camCut = true, introT = 0, orbitT = 0, speed = 0;
  function placeCam(cut) { camCut = cut; introT = 0; }
  function film(dt, now, t) {
    const H = W.H, id = view.current || shot?.by, b = id && balls.get(id), [x0, z0, x1, z1] = W.box, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, span = Math.max(x1 - x0, (z1 - z0)); let k = 3.2;
    if (view.phase === 'intro') { // sweep in from behind the cup down to the tee
      introT = clamp(1 - (view.wakeAt - now) / 6500, 0, 1); const u = ease(clamp(introT * 1.12, 0, 1)), a0 = P.guideAngle(H, H.tee[0], H.tee[1]), A = V(H.cup[0] + (H.cup[0] - cx) * .55 + 1.5, H.cupY + 2.2, H.cup[1] + (H.cup[1] - cz) * .4 - .5), B = V(cx, span * .5 + 2.5, cz + span * .35), C = V(H.tee[0] - Math.sin(a0) * 3, H.teeY + 1.6, H.tee[1] + Math.cos(a0) * 3);
      want.set(0, 0, 0).addScaledVector(A, (1 - u) ** 2).addScaledVector(B, 2 * u * (1 - u)).addScaledVector(C, u * u); look.set(lerp(H.cup[0], H.tee[0] + Math.sin(a0) * 2.6, u), lerp(H.cupY, H.teeY + .1, u), lerp(H.cup[1], H.tee[1] - Math.cos(a0) * 2.6, u)); camAng = a0; k = 30;
    } else if (view.phase === 'card' || view.finished) {
      orbitT += dt * .12; want.set(cx + Math.sin(orbitT) * span * .75, span * .42 + 2, cz + Math.cos(orbitT) * span * .75); look.set(cx, 0, cz); k = 1;
    } else if (aimState.top && view.phase === 'aim') {
      want.set(cx, span * 1.12 + 3, cz + .5); look.set(cx, 0, cz); k = 3;
    } else if (view.phase === 'roll' && shot?.tunnel) { // the ball is out of sight in a long tunnel: glide ahead and wait where it will come out
      const e = shot.tunnel.path[shot.tunnel.path.length - 1], G = H.guide?.length ? H.guide[H.guide.length - 1] : H.tee, a = Math.atan2(H.cup[0] - G[0], G[1] - H.cup[1]), x = (e[0] + H.cup[0]) / 2, z = (e[2] + H.cup[1]) / 2; let d = a - camAng; d = Math.atan2(Math.sin(d), Math.cos(d));
      camAng += d * (1 - Math.exp(-dt * 2.4)); want.set(x - Math.sin(a) * 4.4, H.cupY + 2.7, z + Math.cos(a) * 4.4); look.set(x, H.cupY + .3, z); k = 2.6; speed = 1; if (b) b.last.copy(b.pos);
    } else if (b) {
      if (view.phase === 'roll' && shot) {
        const p = b.pos; TMP.copy(p); const far = Math.hypot(p.x - H.cup[0], p.z - H.cup[1]), vx = p.x - b.last.x, vz = p.z - b.last.z, s = Math.hypot(vx, vz) / Math.max(dt, .001); speed = lerp(speed, s, 1 - Math.exp(-dt * 4));
        if (s > .7 && s < 60) { let d = Math.atan2(vx, -vz) - camAng; d = Math.atan2(Math.sin(d), Math.cos(d)); camAng += d * (1 - Math.exp(-dt * (far < 2.5 ? .5 : 1.1))); }
        const hi = clamp(p.y - .6, 0, 4), back = 3.3 + speed * .12 + hi * .7; want.set(p.x - Math.sin(camAng) * back, p.y * .6 + 1.75 + speed * .05 + hi * .25, p.z + Math.cos(camAng) * back); look.set(p.x + Math.sin(camAng) * .9, p.y, p.z - Math.cos(camAng) * .9); k = 4.5;
      } else {
        const p = b.pos; let d = aimState.a - camAng; d = Math.atan2(Math.sin(d), Math.cos(d)); camAng += d * (1 - Math.exp(-dt * 7)); speed = 0;
        want.set(p.x - Math.sin(camAng) * 2.9, p.y + 1.5, p.z + Math.cos(camAng) * 2.9); look.set(p.x + Math.sin(camAng) * 2.4, p.y + .05, p.z - Math.cos(camAng) * 2.4); k = 5;
      }
      b.last.copy(b.pos);
    }
    if (camCut) { cp.copy(want); ct.copy(look); camCut = false; } else { const e = 1 - Math.exp(-dt * k); cp.lerp(want, e); ct.lerp(look, Math.min(1, e * 1.25)); }
    cam.position.copy(cp); cam.up.set(0, 1, 0); cam.lookAt(ct);
  }

  // ---- Every frame ---------------------------------------------------------------------------------------------------
  let last = 0, off = null;
  function clock(dt) { // the server clock, with small network wobbles smoothed away
    const o = serverNow() - performance.now(); if (off === null || Math.abs(o - off) > 400) off = o; else off += clamp(o - off, -dt * 20, dt * 20); return performance.now() + off;
  }
  let odd = false;
  function frame(ts) {
    raf = requestAnimationFrame(frame); if (pace === 2 && (odd = !odd) && ts - last < 30) return;
    const ms = ts - last; last = ts; if (!W?.ready || !view) return; draw(Math.min(.1, ms / 1000 || .016)); govern(ms);
  }
  function draw(dt) {
    if (!W || !view) return;
    const now = clock(dt), t = (now - view.epoch) / 1000; U.time.value = (U.time.value + dt) % 3600;
    moveMovers(t); moveBalls(now); film(dt, now, t); runBursts(dt);
    const b = view.current && balls.get(view.current); dots.visible = !!(b && view.phase === 'aim'); if (dots.visible) drawAim({ x: b.pos.x, y: b.pos.y - P.K.r, z: b.pos.z }, U.time.value);
    if (flag) { let near = 9; for (const x of balls.values()) if (x.show) near = Math.min(near, Math.hypot(x.pos.x - W.H.cup[0], x.pos.z - W.H.cup[1])); flag.position.y = lerp(flag.position.y, W.H.cupY + (near < 1.1 ? 1.1 : 0), 1 - Math.exp(-dt * 5)); }
    const pb = b || (shot && balls.get(shot.by)); if (pb?.show) { U.dl.value[0].set(pb.pos.x, pb.pos.y + .25, pb.pos.z, (W.h.live.ballLight ?? .12)); U.dlc.value[0].set('#fff2dc'); } else U.dl.value[0].w = 0;
    R.clear(); R.render(scene, cam);
  }

  const api = {
    on: () => {},
    update(v, ctx) {
      const turn = view && (view.current !== v.current || view.phase !== v.phase || view.hole.id !== v.hole.id); view = v; if (ctx?.players) players = ctx.players;
      if (v.world && W?.key !== `${v.world.dir}${v.world.id}${v.world.v}` && api._want !== v.world.id + v.world.v) { api._want = v.world.id + v.world.v; load(v.world).catch(e => { api._want = null; api.on('error', { message: e.message }); }); }
      if (v.shot && v.phase === 'roll' && shot?.seq !== v.shot.seq) shot = { ...v.shot, ei: 0 }; else if (!v.shot) shot = null;
      if (turn && v.phase !== 'roll') aimState = { a: v.aim, p: 0, top: false }; if (turn && v.phase === 'card') orbitT = camAng;
      if (v.nextWorld && api._pre !== v.nextWorld.id) { api._pre = v.nextWorld.id; setTimeout(() => { for (const e of ['bin', 'webp']) fetch(`${v.nextWorld.dir}${v.nextWorld.id}.${e}?v=${v.nextWorld.v}`).catch(() => {}); }, 4000); } // have the next hole ready
    },
    aim(d) { aimState = { ...aimState, ...d }; },
    get stats() { return { calls: R.info.render.calls, triangles: R.info.render.triangles, q, w: R.domElement.width, h: R.domElement.height, lite: LITE, gl1: GL1, pace, ready: !!W?.ready }; },
    _debug: { cam, draw, get W() { return W; }, finish() { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }, setCam(p, l) { cancelAnimationFrame(raf); draw(.016); cam.position.set(...p); cam.lookAt(...l); R.clear(); R.render(scene, cam); } },
    dispose() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', size); unload(); for (const p of texCache.values()) p.then(t => t.dispose()); texCache.clear(); R.dispose(); R.forceContextLoss(); canvas.remove(); },
  };
  addEventListener('resize', size); size(); raf = requestAnimationFrame(frame);
  return api;
}
