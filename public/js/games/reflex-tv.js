// Twist & Tap: TV. A 3D gadget with a button, a slider, a dial and a bobble on a spring. The active part lights up and
// moves, a voice calls the command, and the player badges show who is still in.
import * as THREE from '../../vendor/three.module.min.js';
import { el, put } from '../net.js';
import { stage, lights, canvasTex, lambert, phong, banner, addCss, lerp, clamp } from './arcade3d-common.js';
import { CMD_COL, CMD_TEXT, speak } from './reflex-common.js';

addCss('rx-tv-css', `
.rx-call { position: absolute; left: 0; right: 0; top: 40px; text-align: center; font-family: var(--serif); font-size: 150px; font-weight: 800; line-height: 1; text-shadow: 0 8px 36px rgba(0,0,0,.8); }
.rx-sub { position: absolute; left: 0; right: 0; top: 215px; text-align: center; font-size: 26px; color: var(--mint); }
.rx-bar { position: absolute; left: 280px; right: 280px; top: 262px; height: 22px; border-radius: 12px; background: rgba(255,255,255,.12); overflow: hidden; }
.rx-bar i { display: block; height: 100%; width: 100%; border-radius: 12px; }
.rx-round { left: 24px; top: 24px; font-size: 22px; }
.rx-round b { font-family: var(--serif); font-size: 44px; color: var(--gold); display: block; line-height: 1; }
.rx-players { position: absolute; left: 24px; right: 24px; bottom: 22px; display: flex; gap: 14px; justify-content: center; flex-wrap: wrap; }
.rx-p { min-width: 170px; max-width: 250px; padding: 12px 16px; border-radius: 18px; background: rgba(6,17,13,.82); border: 3px solid var(--line); text-align: center; }
.rx-p .n { font-size: 24px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rx-p .s { font-family: var(--serif); font-size: 40px; font-weight: 800; color: var(--gold); line-height: 1.1; }
.rx-p .t { font-size: 17px; color: var(--mint); height: 22px; }
.rx-p.done { border-color: #5bb07a; }
.rx-p.out { opacity: .45; filter: grayscale(.8); }
.rx-p.out .t { color: #e0664a; }
`);

const GREY = 0x3b4650;

function build(S) {
  const T = THREE, sc = S.scene;
  S.camera.fov = 36; S.camera.updateProjectionMatrix();
  S.camera.position.set(0, 2.1, 5.4); S.camera.lookAt(0, 0.95, 0);
  lights(S, { size: 4, target: [0, 0.3, 0], from: [1.2, 3, 2], key: 2.0, fill: 1.8 });
  const floor = new T.Mesh(new T.CylinderGeometry(1.7, 1.8, 0.1, 40), lambert(THREE, 0x16251f)); floor.position.y = -0.05; floor.receiveShadow = true; sc.add(floor);
  const G = new T.Group(); sc.add(G);
  const shell = phong(THREE, 0xf1ead8, { shininess: 90 });
  const body = new T.Mesh(new T.CylinderGeometry(0.72, 0.84, 0.62, 36), shell); body.position.y = 0.31; body.castShadow = true; G.add(body);
  const top = new T.Mesh(new T.CylinderGeometry(0.66, 0.72, 0.16, 36), phong(THREE, 0x2b3a46)); top.position.y = 0.7; G.add(top);
  // tap: a big dome button
  const bmat = phong(THREE, 0xe6b85c, { emissive: 0x000000 });
  const btn = new T.Mesh(new T.CylinderGeometry(0.3, 0.33, 0.14, 28), bmat); btn.position.set(0, 0.84, 0.08); btn.castShadow = true;
  const dome = new T.Mesh(new T.SphereGeometry(0.3, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), bmat); dome.position.y = 0.07; btn.add(dome); G.add(btn);
  // swipe: a slot on the front with a sliding handle
  const slot = new T.Mesh(new T.BoxGeometry(1.0, 0.04, 0.12), lambert(THREE, 0x0c1216)); slot.position.set(0, 0.34, 0.78); slot.rotation.x = -0.18; G.add(slot);
  const smat = phong(THREE, 0x5bb07a), slider = new T.Mesh(new T.BoxGeometry(0.2, 0.1, 0.14), smat); slider.position.set(0, 0.37, 0.8); G.add(slider);
  // twist: a dial on the upper left
  const dmat = phong(THREE, 0xb27bd9), dial = new T.Group(), dk = new T.Mesh(new T.CylinderGeometry(0.2, 0.22, 0.1, 24), dmat), ptr = new T.Mesh(new T.BoxGeometry(0.05, 0.04, 0.2), lambert(THREE, 0xffffff));
  ptr.position.set(0, 0.07, -0.06); dk.add(ptr); dial.add(dk); dial.position.set(-0.43, 0.8, -0.28); dial.rotation.z = 0.0; G.add(dial);
  // shake: a bobble on a spring
  const xmat = phong(THREE, 0xe0664a), spring = new T.Group(), coil = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.5, 8), lambert(THREE, 0x9aa5ad)), bob = new T.Mesh(new T.SphereGeometry(0.14, 18, 14), xmat);
  coil.position.y = 0.25; bob.position.y = 0.58; spring.add(coil, bob); spring.position.set(0.43, 0.76, -0.28); G.add(spring);
  const D = S.data;
  D.G = G; D.parts = { tap: { m: bmat, o: btn }, swipe: { m: smat, o: slider }, twist: { m: dmat, o: dial }, shake: { m: xmat, o: spring } };
  D.say = banner(S); D.seq = -1; D.outKey = ''; D.sig = '';
  D.call = el('div', { class: 'rx-call' }), D.sub = el('div', { class: 'rx-sub' }), D.bar = el('div', { class: 'rx-bar' }, el('i')), D.round = el('div', { class: 'a3-pill rx-round' }), D.pl = el('div', { class: 'rx-players' });
  S.hud.append(D.call, D.sub, D.bar, D.round, D.pl);
}

function players(S, v, ctx) {
  const P = ctx.players;
  put(S.data.pl, v.order.map(id => {
    const out = !v.alive[id], done = v.phase === 'call' && id in v.done;
    return el('div', { class: `rx-p${out ? ' out' : ''}${done ? ' done' : ''}`, style: { borderColor: out ? '' : done ? '' : (P.get(id)?.color || '') } },
      el('div', { class: 'n' }, P.get(id)?.name || '?'), el('div', { class: 's' }, String(v.scores[id])), el('div', { class: 't' }, out ? 'Out' : done ? 'Got it!' : v.finished ? 'Still in' : ''));
  }));
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'reflex', build);
  if (!S) return;
  const D = S.data; D.v = v; D.ctx = ctx;
  const sig = `${v.seq}|${v.phase}|${Object.keys(v.done).join()}|${JSON.stringify(v.alive)}|${JSON.stringify(v.scores)}`;
  if (sig !== D.sig) { D.sig = sig; players(S, v, ctx); }
  if (v.phase === 'call' && v.seq !== D.seq) {
    D.seq = v.seq; D.t0 = performance.now();
    speak(v.text, 1 + Math.min(0.7, (v.round - 1) * 0.04));
    ctx.sfx.flip();
  }
  const outKey = `${v.seq}:${(v.outNow || []).map(o => o.id + o.why).join()}`;
  if (outKey !== D.outKey) {
    const fresh = (v.outNow || []).length && D.outKey !== '';
    D.outKey = outKey;
    if (fresh) { ctx.sfx.boom(); const P = ctx.players; D.say(`${(v.outNow || []).map(o => P.get(o.id)?.name || '?').join(' & ')} out!`, 1200); }
  }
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
    const T = t / 1000;
    for (const k of Object.keys(P)) { const on = k === cmd; P[k].m.emissive.setHex(on ? Math.floor(((Math.sin(T * 14) + 1) / 2) * 0x55) * 0x010101 : 0); }
    // idle pose, then the active part demonstrates its move
    P.tap.o.position.y = 0.84 - (cmd === 'tap' ? (Math.sin(T * 12) > 0 ? 0.07 : 0) : 0);
    P.swipe.o.position.x = cmd === 'swipe' ? Math.sin(T * 6) * 0.38 : lerp(P.swipe.o.position.x, 0, 0.2);
    P.twist.o.rotation.y = cmd === 'twist' ? T * 7 : P.twist.o.rotation.y * 0.9;
    P.shake.o.rotation.z = cmd === 'shake' ? Math.sin(T * 40) * 0.35 : P.shake.o.rotation.z * 0.8;
    D.G.position.x = cmd === 'shake' ? Math.sin(T * 50) * 0.03 : 0;
    D.G.rotation.y = lerp(D.G.rotation.y, Math.sin(T * 0.4) * 0.18, 0.05);
    D.G.scale.setScalar(vv.finished ? 0.92 : 1 + (cmd ? Math.max(0, 1 - (now - vv.startAt) / 200) * 0.06 : 0));
  };
}
export const resultsBehind = true;
