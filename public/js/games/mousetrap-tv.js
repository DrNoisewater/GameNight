// Cheese Chase: TV. Mice run round a track; build spaces add parts to a Rube-Goldberg contraption in the middle;
// the trap space sets the whole chain off (crank, boot, bucket, ball, slide, cage) on a rival.
import * as THREE from '../../vendor/three.module.min.js';
import { el, put } from '../net.js';
import { stage, lights, canvasTex, lambert, banner, addCss, lerp } from './arcade3d-common.js';
import { sidePanel, msgPanel, nameOf, colorOf, S as snd } from './suspense-common.js';

addCss('mt-css', `
.mt-parts { right: 24px; top: 24px; width: 250px; font-size: 20px; font-weight: 700; }
.mt-parts div { display: flex; justify-content: space-between; padding: 3px 0; opacity: .45; } .mt-parts div.on { opacity: 1; color: var(--gold); }
.mt-parts h4 { margin: 0 0 6px; font-family: var(--serif); font-size: 22px; color: var(--mint); }
`);
const CX = 2.0, A = 5.4, B = 3.3, N = 24, CHAIN_S = 9;
const slot = (k) => { const th = Math.PI / 2 - (k % N) * 2 * Math.PI / N; return [CX + A * Math.cos(th), 0, B * Math.sin(th)]; };
const WHEEL_POS = slot(12);
const PART_LABEL = { crank: 'Crank', boot: 'Boot', bucket: 'Bucket', ball: 'Ball', slide: 'Slide', cage: 'Cage' };

function tileTex(type) {
  return canvasTex(THREE, 128, 128, (g, w, h) => {
    const bg = { plain: '#e8dfc6', cheese: '#f6d453', build: '#5b8def', trap: '#e5484d', wheel: '#f6d453' }[type] || '#e8dfc6';
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#fff'; g.strokeStyle = '#fff';
    if (type === 'cheese') { g.fillStyle = '#b8860b'; g.beginPath(); g.moveTo(20, 90); g.lineTo(108, 90); g.lineTo(108, 50); g.closePath(); g.fill(); g.fillStyle = '#f6d453'; for (const [x, y] of [[80, 80], [55, 83], [94, 66]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } }
    else if (type === 'build') { g.lineWidth = 12; g.beginPath(); g.arc(64, 64, 26, 0, 7); g.stroke(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26); g.lineTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42); g.stroke(); } }
    else if (type === 'trap') { g.lineWidth = 10; g.beginPath(); g.moveTo(24, 90); g.lineTo(44, 40); g.lineTo(64, 90); g.lineTo(84, 40); g.lineTo(104, 90); g.stroke(); }
    else if (type === 'wheel') { g.fillStyle = '#b8860b'; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.fill(); g.fillStyle = '#f6d453'; g.beginPath(); g.arc(64, 64, 42, 0, 7); g.fill(); g.fillStyle = '#d9a62b'; for (const [x, y] of [[48, 50], [80, 70], [60, 86], [84, 44]]) { g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); } }
  });
}
function makeMouse(color) {
  const T = THREE, g = new T.Group(), m = lambert(T, new T.Color(color)), pink = lambert(T, 0xffb6c1);
  const body = new T.Mesh(new T.SphereGeometry(0.3, 14, 10), m); body.scale.set(1, 0.9, 1.3); body.position.y = 0.3; g.add(body);
  const head = new T.Mesh(new T.SphereGeometry(0.18, 12, 10), m); head.position.set(0, 0.38, 0.34); g.add(head);
  for (const s of [-1, 1]) { const e = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 0.04, 12), pink); e.rotation.x = Math.PI / 2; e.position.set(s * 0.15, 0.56, 0.3); g.add(e); const ey = new T.Mesh(new T.SphereGeometry(0.03, 6, 6), lambert(T, 0x111111)); ey.position.set(s * 0.07, 0.43, 0.5); g.add(ey); }
  const nose = new T.Mesh(new T.SphereGeometry(0.045, 6, 6), pink); nose.position.set(0, 0.36, 0.52); g.add(nose);
  const tail = new T.Mesh(new T.CylinderGeometry(0.02, 0.03, 0.5, 6), pink); tail.rotation.x = Math.PI / 2; tail.position.set(0, 0.18, -0.5); g.add(tail);
  return g;
}
function makeCageBox(T, r, h) {
  const g = new T.Group(), mat = lambert(T, 0x8a8f98);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rod = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, h, 6), mat); rod.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); g.add(rod); }
  const top = new T.Mesh(new T.CylinderGeometry(r + 0.05, r + 0.05, 0.08, 16), mat); top.position.y = h; g.add(top);
  const ring = new T.Mesh(new T.TorusGeometry(0.2, 0.04, 6, 12), mat); ring.rotation.x = Math.PI / 2; ring.position.y = h + 0.2; g.add(ring);
  return g;
}

function build(S) {
  const T = THREE, sc = S.scene, D = S.data;
  S.camera.fov = 42; S.camera.position.set(CX - 0.2, 11.6, 8.6); S.camera.lookAt(CX, 0, -0.2);
  lights(S, { shadow: false, from: [3, 9, 4], key: 2.0, fill: 1.9 });
  const table = new T.Mesh(new T.PlaneGeometry(40, 26), lambert(T, 0x2f6b4f)); table.rotation.x = -Math.PI / 2; table.position.y = -0.1; sc.add(table);
  const board = new T.Mesh(new T.CylinderGeometry(1, 1, 0.1, 40), lambert(T, 0xc9a26b)); board.scale.set(A + 1.1, 1, B + 1.1); board.position.set(CX, -0.03, 0); sc.add(board);
  const inner = new T.Mesh(new T.CylinderGeometry(1, 1, 0.12, 40), lambert(T, 0x8fbf8f)); inner.scale.set(A - 1.0, 1, B - 1.0); inner.position.set(CX, -0.02, 0); sc.add(inner);
  D.tiles = [];
  const geos = {}; // one texture per type
  const tex = {}; for (const t of ['plain', 'cheese', 'build', 'trap', 'wheel']) tex[t] = tileTex(t);
  D.tileMat = {}; for (const t in tex) D.tileMat[t] = lambert(T, 0xffffff, { map: tex[t] });
  D.tileGeo = new T.BoxGeometry(1.12, 0.12, 1.12); D.tileGroup = new T.Group(); sc.add(D.tileGroup); D.tilesBuilt = false;
  // contraption parts
  D.parts = {};
  const grey = lambert(T, 0x9aa3ad), wood = lambert(T, 0xa0693a), red = lambert(T, 0xe5484d), blue = lambert(T, 0x3e7bfa), yellow = lambert(T, 0xf5c542);
  const part = (name, x, z) => { const g = new T.Group(); g.position.set(x, 0, z); g.visible = false; sc.add(g); D.parts[name] = g; return g; };
  { // crank: a wheel with a handle on a stand
    const g = part('crank', CX - 3.0, 0.9);
    const stand = new T.Mesh(new T.BoxGeometry(0.8, 0.6, 0.8), wood); stand.position.y = 0.3; g.add(stand);
    const wheel = new T.Group(); wheel.position.y = 1.05; g.add(wheel); D.crank = wheel;
    const disc = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 0.12, 20), red); disc.rotation.x = Math.PI / 2; wheel.add(disc);
    const h = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.5, 8), grey); h.rotation.x = Math.PI / 2; h.position.set(0.38, 0, 0.3); wheel.add(h);
    const knob = new T.Mesh(new T.SphereGeometry(0.14, 8, 6), yellow); knob.position.set(0.38, 0, 0.55); wheel.add(knob);
  }
  { // boot on a swinging arm
    const g = part('boot', CX - 1.5, 0.9);
    const post = new T.Mesh(new T.BoxGeometry(0.25, 1.4, 0.25), wood); post.position.y = 0.7; g.add(post);
    const arm = new T.Group(); arm.position.y = 1.3; g.add(arm); D.boot = arm;
    const rod = new T.Mesh(new T.BoxGeometry(1.2, 0.14, 0.14), grey); rod.position.x = 0.5; arm.add(rod);
    const leg = new T.Mesh(new T.BoxGeometry(0.34, 0.55, 0.34), blue); leg.position.set(1.1, -0.2, 0); arm.add(leg);
    const foot = new T.Mesh(new T.BoxGeometry(0.62, 0.22, 0.36), lambert(T, 0x5c3a1f)); foot.position.set(1.28, -0.55, 0); arm.add(foot);
    arm.rotation.z = 0.9;
  }
  { // bucket on a post: tips to pour the ball
    const g = part('bucket', CX + 0.1, 0.9);
    const post = new T.Mesh(new T.BoxGeometry(0.2, 1.9, 0.2), wood); post.position.y = 0.95; g.add(post);
    const piv = new T.Group(); piv.position.set(0, 1.8, 0); g.add(piv); D.bucket = piv;
    const bk = new T.Mesh(new T.CylinderGeometry(0.42, 0.3, 0.55, 14, 1, true), lambert(T, 0xd0d4da, { side: T.DoubleSide })); bk.position.set(0.55, -0.1, 0); piv.add(bk);
    const bot = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.05, 14), grey); bot.position.set(0.55, -0.37, 0); piv.add(bot);
    const arm = new T.Mesh(new T.BoxGeometry(0.7, 0.08, 0.08), grey); arm.position.set(0.25, 0.12, 0); piv.add(arm);
  }
  { // the ball (starts in the bucket)
    const g = part('ball', 0, 0); const b = new T.Mesh(new T.SphereGeometry(0.24, 14, 10), lambert(T, 0xe5484d)); g.add(b); D.ball = g;
  }
  { // slide: a ramp that runs back towards the cheese wheel
    const g = part('slide', CX + 0.9, 0);
    const p0 = new T.Vector3(0, 1.6, 0.5), p1 = new T.Vector3(0, 0.4, -2.0), len = p0.distanceTo(p1);
    const ramp = new T.Mesh(new T.BoxGeometry(0.7, 0.1, len), lambert(T, 0x4fa86a)); ramp.position.copy(p0).add(p1).multiplyScalar(0.5); ramp.rotation.x = Math.atan2(p0.y - p1.y, p0.z - p1.z) * -1; g.add(ramp);
    for (const s of [-1, 1]) { const rail = new T.Mesh(new T.BoxGeometry(0.08, 0.2, len), wood); rail.position.copy(ramp.position).add(new T.Vector3(s * 0.38, 0.12, 0)); rail.rotation.copy(ramp.rotation); g.add(rail); }
    const leg = new T.Mesh(new T.BoxGeometry(0.15, 1.6, 0.15), wood); leg.position.set(0, 0.8, 0.5); g.add(leg);
    D.slide = { p0: p0.clone().add(new T.Vector3(CX + 0.9, 0.25, 0)), p1: p1.clone().add(new T.Vector3(CX + 0.9, 0.25, 0)) };
  }
  { // the cage hangs above the cheese wheel
    const g = part('cage', WHEEL_POS[0], WHEEL_POS[2]); const c = makeCageBox(T, 0.62, 1.1); g.add(c); D.cageBig = g; D.cageY = 2.4; g.position.y = 2.4;
    const rope = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1.2, 6), grey); rope.position.y = 1.6 + 0.6; c.add(rope);
  }
  D.cages = {}; D.mice = {};
  D.say = banner(S); D.seen = -1; D.ready = false; D.chainT = -1; D.chainSeen = 0;
  D.hud = { side: el('div', { class: 'a3-pill sus-side' }), msg: el('div', { class: 'a3-pill sus-msg' }), parts: el('div', { class: 'a3-pill mt-parts' }) };
  S.hud.append(D.hud.side, D.hud.msg, D.hud.parts);
}
function ensureTiles(S, v) {
  const D = S.data; if (D.tilesBuilt) return; D.tilesBuilt = true;
  for (let k = 0; k < N; k++) {
    const type = v.types[k], p = slot(k);
    const m = new THREE.Mesh(D.tileGeo, D.tileMat[type]); m.position.set(p[0], 0.0, p[2]);
    m.rotation.y = Math.atan2(p[0] - CX, p[2]) * 0 + 0; D.tileGroup.add(m);
    if (type === 'wheel') m.scale.set(1.5, 1, 1.5);
  }
  const start = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.04, 0.35), lambert(THREE, 0x3fb868)); const s0 = slot(0); start.position.set(s0[0], 0.09, s0[2] + 0.65); D.tileGroup.add(start);
}
const OFFS = [[-0.3, -0.25], [0.3, -0.25], [-0.3, 0.25], [0.3, 0.25]];
function mouseFor(S, id, ctx, v) {
  const D = S.data; if (D.mice[id]) return D.mice[id];
  const g = makeMouse(colorOf(ctx, id)); S.scene.add(g);
  return (D.mice[id] = { g, cur: 0, target: 0, hop: 0, offs: OFFS[v.order.indexOf(id) % 4] });
}
const absTarget = (cur, pos) => cur + (((pos - cur) % N) + N) % N;

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'mousetrap', build, { bg: 0x16342a });
  if (!S) return;
  const D = S.data; D.v = v; ensureTiles(S, v);
  const reset = !D.ready || v.seq < D.seen;
  const ev = v.event, newEv = !reset && ev && ev.seq > D.seen;
  for (const id of v.order) {
    const m = mouseFor(S, id, ctx, v);
    if (reset) { m.cur = m.target = v.pos[id]; }
    else if (v.caged[id]) { m.cur = m.target = v.pos[id]; }
    else m.target = absTarget(m.cur % N, v.pos[id]) + Math.floor(m.cur / N) * N;
    if (v.caged[id] && !D.cages[id]) { const c = makeCageBox(THREE, 0.5, 0.95); D.cages[id] = c; S.scene.add(c); c.position.y = reset ? 0 : 3; c.userData.fall = reset ? 0 : 1; }
    if (!v.caged[id] && D.cages[id]) { S.scene.remove(D.cages[id]); delete D.cages[id]; }
  }
  if (reset) { D.chainSeen = v.chain ? v.chain.seq : 0; D.chainT = -1; }
  if (newEv && ev.type === 'move') {
    snd.clack(); if (ev.note) { D.say(ev.note, 1200); if (ev.space === 'cheese') snd.ding(); else snd.crack(); }
    else if (ev.space === 'trap') D.say('A trap space!', 900);
  }
  if (v.chain && v.chain.seq > D.chainSeen) { D.chainSeen = v.chain.seq; D.chainT = 0; D.chainBy = v.chain.by; D.chainTarget = v.chain.target; D.chainPlayed = {}; D.say(`${nameOf(ctx, v.chain.by)} springs the trap!`, 1800); snd.rumble(); }
  if (v.finished && !D.won) { D.won = true; setTimeout(() => { D.say(`${nameOf(ctx, v.winner)} wins!`, 3000); snd.yay(); }, D.chainT >= 0 ? 6000 : 0); }
  if (!v.finished) D.won = false;
  D.seen = v.seq; D.ready = true;
  sidePanel(D.hud.side, v, ctx, { title: 'Cheese Chase', sub: `Round ${Math.min(v.round, v.maxRounds)} of ${v.maxRounds}`, score: id => v.cheese[id], out: id => v.caged[id] });
  const cur = v.current;
  msgPanel(D.hud.msg, v.finished ? `${nameOf(ctx, v.winner)} wins!` : v.phase === 'trap' ? `${nameOf(ctx, cur)}: spring the trap?` : `${nameOf(ctx, cur)}: roll the die`,
    v.finished ? 'Last mouse free, or most cheese' : v.phase === 'trap' ? 'Choose a rival on the phone' : v.parts.length < 6 ? 'Land on a build space to add a part' : 'Contraption ready! Land on a trap space');
  put(D.hud.parts, el('h4', {}, 'Contraption'), v.partNames.map(p => el('div', { class: v.parts.includes(p) ? 'on' : '' }, el('span', {}, PART_LABEL[p]), el('span', {}, v.parts.includes(p) ? 'built' : '...'))));
  S.frame = (dt, t) => {
    const vv = D.v;
    // chain reaction timeline (seconds)
    const ct = D.chainT;
    if (ct >= 0) { D.chainT += dt; if (D.chainT > CHAIN_S + 0.6) D.chainT = -1; }
    const showAll = D.chainT >= 0;
    for (const name of vv.partNames) D.parts[name].visible = showAll || vv.parts.includes(name) || (vv.finished && false);
    const T = D.chainT, K = (a, b) => T < a ? 0 : T > b ? 1 : (T - a) / (b - a), mark = (k, f) => { if (T >= 0 && !D.chainPlayed[k]) { D.chainPlayed[k] = 1; f(); } };
    if (T >= 0) {
      D.crank.rotation.z = -K(0, 1.6) * Math.PI * 6;
      D.boot.rotation.z = lerp(0.9, -0.55, Math.pow(K(1.4, 2.0), 1)) ; mark('boot', () => setTimeout(snd.crack, 1450));
      D.bucket.rotation.z = lerp(0, 1.5, K(2.0, 3.0));
      const kb = K(3.0, 6.4), bp = new THREE.Vector3();
      const bucketPos = new THREE.Vector3(CX + 0.1 + 0.55, 1.65, 0.9);
      if (T < 3.0) bp.copy(bucketPos);
      else if (T < 3.8) { const k = K(3.0, 3.8); bp.set(lerp(bucketPos.x, D.slide.p0.x, k), lerp(bucketPos.y, D.slide.p0.y, k) - Math.sin(k * Math.PI) * -0.3, lerp(bucketPos.z, D.slide.p0.z, k)); }
      else { const k = K(3.8, 6.2); bp.lerpVectors(D.slide.p0, D.slide.p1, k * k * 0.5 + k * 0.5); }
      D.ball.position.copy(bp); D.ball.rotation.x = T * 6;
      mark('roll', () => setTimeout(snd.rumble, 3000));
      const kc = K(6.2, 6.9); D.cageBig.position.y = lerp(2.4, 0, kc * kc); mark('drop', () => setTimeout(() => { snd.crack(); snd.boing(); }, 6700));
      D.cageBig.position.x = WHEEL_POS[0];
      if (T > 6.9 && T < 7.4) D.cageBig.position.y = Math.abs(Math.sin((T - 6.9) * 12)) * 0.2 * (1 - K(6.9, 7.4));
      if (T > 8.0) D.cageBig.position.y = lerp(0, 2.4, K(8.0, 9.0));
    } else {
      D.crank.rotation.z = 0; D.boot.rotation.z = 0.9; D.bucket.rotation.z = 0; D.ball.position.set(CX + 0.65, 1.65, 0.9); D.cageBig.position.y = 2.4;
    }
    // mice
    for (const id of vv.order) {
      const m = D.mice[id]; if (!m) continue;
      const moving = m.cur < m.target - 1e-6;
      if (moving) { m.cur = Math.min(m.target, m.cur + dt * 7); m.hop = (m.hop + dt * 10) % (Math.PI * 2); } else m.hop = 0;
      const i0 = Math.floor(m.cur), f = m.cur - i0, a = slot(i0), b = slot(i0 + 1);
      const c = D.cages[id];
      const victim = c && D.chainT >= 0 && id === D.chainTarget && D.chainT < 6.9;
      m.g.position.set(lerp(a[0], b[0], f) + m.offs[0], Math.abs(Math.sin(m.hop)) * 0.35, lerp(a[2], b[2], f) + m.offs[1]);
      m.g.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
      if (c) {
        if (victim) { c.visible = false; m.g.rotation.y += Math.sin(t / 90) * 0.4; m.g.position.y = Math.abs(Math.sin(t / 150)) * 0.2; }
        else { c.visible = true; c.userData.fall = Math.max(0, (c.userData.fall || 0) - dt * 3); c.position.set(m.g.position.x, c.userData.fall * 3, m.g.position.z); }
      }
    }
    D.tileGroup.children.forEach((c, k) => { if (k < N && vv.types[k] === 'wheel') c.rotation.y = t / 3000; });
  };
}
