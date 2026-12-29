// Twist & Tap: TV. A 3D gadget with a button, a slider, a dial and a bobble on a spring. The active part lights up and
// moves, a voice calls the command, and the player badges show who is still in.
import * as THREE from '../../vendor/three.module.min.js';
import { el, morph } from '../net.js';
import { stage, look, room, mat, roundedBox, director, caption, banner, addCss, canvasTex, lerp, clamp, QUALITY } from './arcade3d-common.js';
import { CMD_COL, CMD_TEXT, speak } from './reflex-common.js';

addCss('rx-tv-css', `
.rx-call { position: absolute; left: 0; right: 0; top: 40px; text-align: center; font-family: var(--serif); font-size: 150px; font-weight: 800; line-height: 1; text-shadow: 0 8px 36px rgba(0,0,0,.8); }
.rx-sub { position: absolute; left: 50%; transform: translateX(-50%); top: 212px; padding: 2px 22px; border-radius: 999px; background: rgba(26,6,54,.8); text-align: center; font-size: 24px; font-weight: 800; color: var(--mint); }
.rx-sub:empty { display: none; }
.rx-bar { position: absolute; left: 280px; right: 280px; top: 262px; height: 22px; border-radius: 12px; background: rgba(255,255,255,.12); overflow: hidden; }
.rx-bar i { display: block; height: 100%; width: 100%; border-radius: 12px; }
.rx-call { -webkit-text-stroke: 6px rgba(26,6,54,.95); paint-order: stroke fill; text-shadow: 0 8px 0 rgba(26,6,54,.9), 0 14px 36px rgba(0,0,0,.7); letter-spacing: 2px; }
.rx-bar { height: 26px; border: 4px solid #fff; background: rgba(26,6,54,.7); box-shadow: 0 5px 0 rgba(26,6,54,.9); }
.rx-round { border-radius: 22px !important; border: 4px solid #fff !important; background: #e23fc4 !important; transform: rotate(-3deg); box-shadow: 0 6px 0 #1a0636; }
.rx-round b { color: #ffe628 !important; }
.rx-round { left: 24px; top: 24px; font-size: 22px; }
.rx-round b { font-family: var(--serif); font-size: 44px; color: var(--gold); display: block; line-height: 1; }
.rx-players { position: absolute; left: 24px; right: 55%; bottom: 96px; display: flex; gap: 14px; justify-content: flex-start; flex-wrap: wrap-reverse; }
.rx-p { min-width: 170px; max-width: 250px; padding: 12px 16px; border-radius: 26px; background: rgba(var(--shade-rgb), .88); border: 5px solid var(--line); box-shadow: 0 6px 0 rgba(0,0,0,.45); text-align: center; }
.rx-p .n { font-size: 24px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rx-p .s { font-family: var(--serif); font-size: 40px; font-weight: 800; color: var(--gold); line-height: 1.1; }
.rx-p .t { font-size: 17px; color: var(--mint); height: 22px; }
.rx-p.done { border-color: #5bb07a; }
.rx-p.out { opacity: .45; filter: grayscale(.8); }
.rx-p.out .t { color: #e0664a; }
`);

// confetti rug: pink felt with scattered yellow / cyan / lime confetti and a stripe border
function rugTex(T) {
  return canvasTex(T, 512, 512, (g, w, h) => {
    g.fillStyle = '#3a1466'; g.fillRect(0, 0, w, h);
    const cols = ['#ffe628', '#ff4fc8', '#35e0ff', '#7dff6a', '#ff8a2a'];
    let sd = 11; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) { g.save(); g.translate(R() * w, R() * h); g.rotate(R() * 6.28); g.fillStyle = cols[i % 5]; g.globalAlpha = 0.85; g.fillRect(-9, -3, 18, 6); g.restore(); }
    g.globalAlpha = 1;
    for (let r = 0; r < 4; r++) { g.strokeStyle = cols[r]; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, h / 2, 250 - r * 14, 0, 6.283); g.stroke(); }
  });
}
// glossy sticker decal: a starburst with a word
function stickerTex(T, word, bg, fg) {
  return canvasTex(T, 256, 256, (g, w, h) => {
    g.translate(w / 2, h / 2); g.fillStyle = bg; g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath();
    for (let i = 0; i < 28; i++) { const a = i * Math.PI / 14, r = i % 2 ? 100 : 124; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = fg; g.font = '900 54px Bungee, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.rotate(-0.15); g.fillText(word, 0, 4);
  });
}

const POSE = {   // where the camera goes for each call: [position, look-at]
  idle: [[0, 2.5, 5.6], [0, 1.0, 0]],
  tap: [[0.2, 2.0, 3.6], [0, 1.0, 0.05]],
  swipe: [[0, 1.3, 3.7], [0, 0.6, 0.7]],
  twist: [[-1.5, 2.1, 3.3], [-0.43, 1.0, -0.2]],
  shake: [[1.6, 2.0, 3.4], [0.43, 1.15, -0.2]],
};

function build(S) {
  const T = THREE, sc = S.scene, hi = QUALITY.high;
  S.camera.fov = 36; S.camera.updateProjectionMatrix();
  look(S, { bg: 0x2a0d4a, fog: [10, 26], exposure: 1.15, target: [0, 0.4, 0], key: { from: [1.6, 4, 2.6], size: 5, intensity: 2.8 }, rim: 1.1, fill: 0.9, warm: 0.3 });
  const rm = room(S, { floorY: -0.1, size: 20, floor: 'carpet', wall: 0x3b1470, lamp: null });
  rm.floor.material.map = null; rm.floor.material.color.set(0x5a1f8a); rm.floor.material.needsUpdate = true;
  const floor = new T.Mesh(new T.CylinderGeometry(1.7, 1.8, 0.1, hi ? 64 : 36), mat(T, 'cloth', 0xffffff, { map: rugTex(T) })); floor.position.y = -0.05; floor.receiveShadow = true; sc.add(floor);
  const ring = new T.Mesh(new T.TorusGeometry(1.72, 0.03, 8, 72), new T.MeshBasicMaterial({ color: 0xffffff })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.01; sc.add(ring);
  const G = new T.Group(); sc.add(G);
  const shell = mat(T, 'gloss', 0xffe628);
  const body = new T.Mesh(new T.CylinderGeometry(0.72, 0.86, 0.62, hi ? 48 : 32), shell); body.position.y = 0.31; body.castShadow = true; body.receiveShadow = true; G.add(body);
  const top = new T.Mesh(new T.CylinderGeometry(0.67, 0.72, 0.16, hi ? 48 : 32), mat(T, 'gloss', 0xe23fc4)); top.position.y = 0.7; top.castShadow = true; G.add(top);
  const trim = new T.Mesh(new T.TorusGeometry(0.72, 0.025, 8, 48), mat(T, 'metal', 0xd9dde2)); trim.rotation.x = Math.PI / 2; trim.position.y = 0.78; G.add(trim);
  // chunky sticker decals on the shell (two quads, shared material setup)
  const stk = (word, bg, fg, x, y, ry, sz) => { const m = new T.Mesh(new T.PlaneGeometry(sz, sz), new T.MeshBasicMaterial({ map: stickerTex(T, word, bg, fg), transparent: true })); const rr = 0.83; m.position.set(Math.sin(ry) * rr, y, Math.cos(ry) * rr); m.rotation.y = ry; m.position.x += x * Math.cos(ry); G.add(m); };
  stk('ZAP!', '#35e0ff', '#3a1466', 0, 0.2, 0.9, 0.34); stk('POW', '#ff8a2a', '#fff', 0, 0.22, -0.9, 0.34);
  if (hi) for (const a of [2.2, -2.2, 3.14]) stk(a > 3 ? 'WOW' : 'GO!', '#7dff6a', '#3a1466', 0, 0.22, a, 0.3);
  // tap: a big dome button in a ring
  const bmat = mat(T, 'gloss', 0xe6b85c), btn = new T.Group(); btn.position.set(0, 0.8, 0.08);
  const bring = new T.Mesh(new T.TorusGeometry(0.34, 0.04, 10, 36), mat(T, 'metal', 0xbfc5cc)); bring.rotation.x = Math.PI / 2; btn.add(bring);
  const dome = new T.Mesh(new T.SphereGeometry(0.3, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), bmat); dome.castShadow = true; btn.add(dome); G.add(btn);
  // swipe: a slot on the front with a sliding handle
  const slot = new T.Mesh(new T.BoxGeometry(1.05, 0.05, 0.16), mat(T, 'matte', 0x0c1216)); slot.position.set(0, 0.34, 0.8); slot.rotation.x = -0.18; G.add(slot);
  const smat = mat(T, 'gloss', 0x5bb07a), slider = new T.Mesh(roundedBox(T, 0.22, 0.12, 0.16, 0.04), smat); slider.position.set(0, 0.38, 0.8); slider.rotation.x = -0.18; slider.castShadow = true; G.add(slider);
  // twist: a dial with a pointer
  const dmat = mat(T, 'gloss', 0xb27bd9), dial = new T.Group(), dk = new T.Mesh(new T.CylinderGeometry(0.22, 0.24, 0.12, 36), dmat), ptr = new T.Mesh(roundedBox(T, 0.06, 0.04, 0.2, 0.015), mat(T, 'plastic', 0xffffff));
  ptr.position.set(0, 0.08, -0.06); dk.castShadow = true; dk.add(ptr); dial.add(dk); dial.position.set(-0.43, 0.8, -0.28); G.add(dial);
  // shake: a bobble on a coil spring
  const xmat = mat(T, 'gloss', 0xe0664a), spring = new T.Group(), bob = new T.Mesh(new T.SphereGeometry(0.15, 24, 18), xmat);
  const pts = []; for (let i = 0; i <= 60; i++) { const a = i * 0.7; pts.push(new T.Vector3(Math.cos(a) * 0.05, i * 0.0085, Math.sin(a) * 0.05)); }
  const coil = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 90, 0.012, 6), mat(T, 'metal', 0xb9c2ca));
  bob.position.y = 0.62; bob.castShadow = true; spring.add(coil, bob); spring.position.set(0.43, 0.78, -0.28); G.add(spring);
  const D = S.data;
  D.G = G; D.ring = ring; D.parts = { tap: { m: bmat, o: btn }, swipe: { m: smat, o: slider }, twist: { m: dmat, o: dial }, shake: { m: xmat, o: spring } };
  D.cam = director(S, { pos: POSE.idle[0], look: POSE.idle[1], drift: 0.02 }); D.pose = 'idle'; D.early = {};
  D.say = banner(S); D.cap = caption(S); D.seq = -1; D.outKey = ''; D.sig = '';
  D.call = el('div', { class: 'rx-call' }), D.sub = el('div', { class: 'rx-sub' }), D.bar = el('div', { class: 'rx-bar' }, el('i')), D.round = el('div', { class: 'a3-pill rx-round' }), D.pl = el('div', { class: 'rx-players' });
  S.hud.append(D.call, D.sub, D.bar, D.round, D.pl);
}

function players(S, v, ctx) {
  const P = ctx.players;
  morph(S.data.pl, v.order.map(id => {
    const out = !v.alive[id], early = S.data.early[id] === v.seq && v.alive[id], done = v.phase === 'call' && (id in v.done || early);
    return el('div', { class: `rx-p${out ? ' out' : ''}${done ? ' done' : ''}`, style: { borderColor: out ? '' : done ? '' : (P.get(id)?.color || '') } },
      el('div', { class: 'n' }, P.get(id)?.name || '?'), el('div', { class: 's' }, String(v.scores[id])), el('div', { class: 't' }, out ? 'Out' : done ? 'Got it!' : v.finished ? 'Still in' : ''));
  }));
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'reflex', build);
  if (!S) return;
  const D = S.data; D.v = v; D.ctx = ctx;
  ctx.onLive('rx-tv', (d, msg) => { if (d && d.k === 'rx' && d.t === 'did' && d.ok && !msg?.tv) { D.early[msg.from] = d.seq; if (D.v) players(S, D.v, ctx); } });
  const sig = `${v.seq}|${v.phase}|${Object.keys(v.done).join()}|${JSON.stringify(v.alive)}|${JSON.stringify(v.scores)}`;
  if (sig !== D.sig) { D.sig = sig; players(S, v, ctx); }
  if (v.phase === 'call' && v.seq !== D.seq) {
    D.seq = v.seq; D.t0 = performance.now();
    D.cap('Do it on your phone!');
    speak(v.text, 1 + Math.min(0.7, (v.round - 1) * 0.04));
    ctx.sfx.flip();
  }
  const outKey = `${v.seq}:${(v.outNow || []).map(o => o.id + o.why).join()}`;
  if (outKey !== D.outKey) {
    const fresh = (v.outNow || []).length && D.outKey !== '';
    D.outKey = outKey;
    if (fresh) ctx.sfx.boom();
    if (fresh && !v.finished) { const P = ctx.players; const out = v.outNow || []; D.say(out.length > 2 ? `${out.length} players out!` : `${out.map(o => P.get(o.id)?.name || '?').join(' & ')} out!`, 1200); }
  }
  if (v.phase !== 'call') D.cap(v.finished || v.phase === 'ready' ? '' : 'Steady… wait for the call');
  if (v.finished && !D.over) { D.over = true; ctx.sfx.chime(); try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (_) {} }
  S.frame = (dt, t) => {
    const vv = D.v, now = D.ctx.now(), P = D.parts, cmd = vv.phase === 'call' ? vv.cmd : null;
    const left = vv.phase === 'call' ? Math.max(0, vv.deadline - now) : 0;
    let call = '', sub = '', col = '#f1efe8';
    if (vv.finished) { call = 'Game over'; sub = vv.resultNote || ''; }
    else if (vv.phase === 'ready') { call = 'Get ready!'; sub = `Starts in ${Math.max(0, Math.ceil((vv.startAt - now) / 1000))}`; }
    else if (vv.phase === 'gap') { call = 'Steady'; sub = 'wait for the next call'; }
    else { call = CMD_TEXT[cmd]; col = CMD_COL[cmd]; sub = `${Object.keys(vv.done).length} of ${vv.order.filter(id => vv.alive[id] || id in vv.done).length} done`; }
    if (D.call.textContent !== call) D.call.textContent = call;
    D.call.style.color = col;
    if (D.sub.textContent !== sub) D.sub.textContent = sub;
    const bar = D.bar.firstChild;
    D.bar.style.opacity = cmd ? 1 : 0;
    bar.style.width = `${cmd ? clamp(left / vv.windowMs, 0, 1) * 100 : 0}%`; bar.style.background = left < 600 ? '#e0664a' : col;
    const r = `Round<b>${vv.round || '–'}</b>`; if (D.round.dataset.r !== r) { D.round.dataset.r = r; D.round.innerHTML = r; }
    const T = t / 1000, pose = cmd || 'idle';
    if (pose !== D.pose) { D.pose = pose; D.cam.to({ pos: POSE[pose][0], look: POSE[pose][1], ms: 600 }); }
    D.ring.material.color.set(cmd ? CMD_COL[cmd] : '#555566');
    for (const k of Object.keys(P)) { const on = k === cmd; P[k].m.emissive && P[k].m.emissive.setHex(on ? Math.floor(((Math.sin(T * 14) + 1) / 2) * 0x55) * 0x010101 : 0); }
    // idle pose, then the active part demonstrates its move
    P.tap.o.position.y = 0.8 - (cmd === 'tap' ? (Math.sin(T * 7) > 0 ? 0.06 : 0) : 0);
    P.swipe.o.position.x = cmd === 'swipe' ? Math.sin(T * 3.5) * 0.38 : lerp(P.swipe.o.position.x, 0, 0.2);
    P.twist.o.rotation.y = cmd === 'twist' ? T * 4 : P.twist.o.rotation.y * 0.9;
    P.shake.o.rotation.z = cmd === 'shake' ? Math.sin(T * 24) * 0.3 : P.shake.o.rotation.z * 0.8;
    D.G.position.x = cmd === 'shake' ? Math.sin(T * 50) * 0.03 : 0;
    D.G.rotation.y = lerp(D.G.rotation.y, Math.sin(T * 0.4) * 0.18, 0.05);
    D.G.scale.setScalar(vv.finished ? 0.92 : 1 + (cmd ? Math.max(0, 1 - (now - vv.startAt) / 200) * 0.06 : 0));
  };
}
export const resultsBehind = true;
