// Pool Hall: TV. A low-poly 3D table; shots are replayed from the server's recorded frames.
import * as THREE from '../../vendor/three.module.min.js';
import { el, put } from '../net.js';
import { stage, lights, canvasTex, lambert, phong, banner, addCss, clamp, lerp } from './arcade3d-common.js';
import { ballColor, isStripe, teamName, groupLabel, aimGuide } from './pool-common.js';

addCss('pool-tv-css', `
.pl-team { top: 22px; width: 380px; font-size: 20px; transition: background .2s, border-color .2s; }
.pl-team.a { left: 24px; } .pl-team.b { right: 24px; text-align: right; }
.pl-team.on { border-color: var(--gold); background: rgba(40,32,10,.85); }
.pl-team .nm { font-family: var(--serif); font-size: 30px; font-weight: 800; line-height: 1.1; }
.pl-team .gr { color: var(--mint); margin-top: 4px; }
.pl-team .balls { display: flex; gap: 6px; margin-top: 10px; flex-wrap: wrap; }
.pl-team.b .balls { justify-content: flex-end; }
.pl-team .balls i { width: 26px; height: 26px; border-radius: 50%; font-style: normal; font-size: 13px; font-weight: 800; display: flex; align-items: center; justify-content: center; color: #111; box-shadow: inset 0 -3px 0 rgba(0,0,0,.25); }
.pl-team .balls i.gone { opacity: .18; }
.pl-msg { left: 50%; bottom: 22px; transform: translateX(-50%); text-align: center; min-width: 560px; max-width: 1100px; }
.pl-msg .st { font-family: var(--serif); font-size: 36px; font-weight: 800; }
.pl-msg .sb { font-size: 20px; color: var(--mint); margin-top: 4px; }
.pl-msg .sb.foul { color: #ff9b7a; }
.pl-title { left: 50%; top: 22px; transform: translateX(-50%); font-family: var(--serif); color: var(--gold); font-size: 24px; font-weight: 800; letter-spacing: .5px; }
`);

const BALL_Y = (R) => R;
// (table x, table y) -> three (x, z): the far cushion on screen is +y.
const P3 = (x, y) => [x, -y];

function ballTexture(i) {
  return canvasTex(THREE, 256, 128, (g, w, h) => {
    const col = ballColor(i);
    g.fillStyle = isStripe(i) ? '#f4f1e6' : col; g.fillRect(0, 0, w, h);
    if (isStripe(i)) { g.fillStyle = col; g.fillRect(0, h * 0.27, w, h * 0.46); }
    if (i === 0) { g.fillStyle = '#c33'; for (const u of [0.25, 0.75]) { g.beginPath(); g.arc(w * u, h / 2, 5, 0, 7); g.fill(); } return; }
    for (const u of [0.25, 0.75]) {
      g.fillStyle = '#f8f6ee'; g.beginPath(); g.ellipse(w * u, h / 2, 17, 22, 0, 0, 7); g.fill();
      g.fillStyle = '#111'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i), w * u, h / 2 + 1);
    }
  });
}

function build(S, v) {
  const { L, W, R, pockets, cornerMouth: cm, sideMouth: sm } = v.table;
  const sc = S.scene;
  S.camera.position.set(0, 2.05, 1.38); S.camera.lookAt(0, 0, 0.12);
  lights(S, { size: 2.8, from: [0.3, 2.6, 0.6], key: 2.2, fill: 1.5 });
  // the lamp glow on the floor and the room
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), lambert(THREE, 0x14100c)); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.76; sc.add(floor);
  // felt bed with head string and foot spot printed in
  const felt = canvasTex(THREE, 512, 256, (g, w, h) => {
    g.fillStyle = '#1c6b4a'; g.fillRect(0, 0, w, h);
    const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.6); gr.addColorStop(0, 'rgba(255,255,255,.08)'); gr.addColorStop(1, 'rgba(0,0,0,.22)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 4, 0); g.lineTo(w / 4, h); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(w * 0.75, h / 2, 3, 0, 7); g.fill();
  });
  const bed = new THREE.Mesh(new THREE.BoxGeometry(L + 0.1, 0.04, W + 0.1), lambert(THREE, 0xffffff, { map: felt }));
  bed.position.y = -0.02; bed.receiveShadow = true; sc.add(bed);
  // cushions (green) between pockets, wooden rails outside, legs below
  const cushion = lambert(THREE, 0x175a3d), wood = phong(THREE, 0x5a2f17, { shininess: 30 }), CH = 0.036, CW = 0.05;
  const rail = (x0, x1, y, alongX) => {
    const len = Math.abs(x1 - x0), m = new THREE.Mesh(new THREE.BoxGeometry(alongX ? len : CW, CH, alongX ? CW : len), cushion);
    const [px, pz] = alongX ? P3((x0 + x1) / 2, y) : P3(y, (x0 + x1) / 2);
    m.position.set(px, CH / 2, pz); m.receiveShadow = true; m.castShadow = false; sc.add(m);
  };
  for (const s of [1, -1]) {
    rail(-L / 2 + cm, -sm, s * (W / 2 + CW / 2), true); rail(sm, L / 2 - cm, s * (W / 2 + CW / 2), true);
    rail(-W / 2 + cm, W / 2 - cm, s * (L / 2 + CW / 2), false);
  }
  const RW = 0.14, outerL = L + 2 * (CW + RW), outerW = W + 2 * (CW + RW);
  for (const s of [1, -1]) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(outerL, 0.06, RW), wood); a.position.set(0, 0.012, s * (W / 2 + CW + RW / 2)); a.castShadow = true; sc.add(a);
    const b = new THREE.Mesh(new THREE.BoxGeometry(RW, 0.06, outerW - 2 * RW), wood); b.position.set(s * (L / 2 + CW + RW / 2), 0.012, 0); sc.add(b);
  }
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(outerL, 0.2, outerW), wood); skirt.position.y = -0.14; sc.add(skirt);
  for (const sx of [1, -1]) for (const sz of [1, -1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.6, 0.16), wood); leg.position.set(sx * (L / 2 - 0.1), -0.5, sz * (W / 2 - 0.05)); sc.add(leg); }
  // sights (diamonds) on the rails
  const dia = lambert(THREE, 0xe9dfc4);
  for (let k = 1; k < 8; k++) if (k !== 4) for (const s of [1, -1]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.009, 6), dia); d.rotation.x = -Math.PI / 2; d.position.set(-L / 2 + k * L / 8, 0.043, s * (W / 2 + CW + RW / 2)); sc.add(d); }
  // pockets: black holes cut over the cushion corners, with leather drops
  const hole = new THREE.MeshBasicMaterial({ color: 0x030303 });
  for (const p of pockets) {
    const [x, z] = P3(p.x, p.y);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(p.r + 0.012, p.r + 0.012, 0.05, 16), hole); m.position.set(x, 0.02, z); sc.add(m);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(p.r + 0.016, 0.008, 4, 16), lambert(THREE, 0x2a1a10)); lip.rotation.x = Math.PI / 2; lip.position.set(x, 0.046, z); sc.add(lip);
  }
  // balls
  const geo = new THREE.SphereGeometry(R, 20, 14);
  S.data.balls = Array.from({ length: 16 }, (_, i) => {
    const m = new THREE.Mesh(geo, phong(THREE, 0xffffff, { map: ballTexture(i), shininess: 90, specular: 0x666666 }));
    m.castShadow = true; m.position.y = BALL_Y(R); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    sc.add(m); return m;
  });
  // cue stick (pivoted at its tip), aim guide and ghost ball
  const cue = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.015, 1.45, 10), phong(THREE, 0xd8b27a, { shininess: 40 }));
  shaft.rotation.z = Math.PI / 2; shaft.position.x = -0.725; cue.add(shaft);
  const butt = new THREE.Mesh(new THREE.CylinderGeometry(0.0152, 0.016, 0.45, 10), phong(THREE, 0x261510)); butt.rotation.z = Math.PI / 2; butt.position.x = -1.23; cue.add(butt);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0066, 0.0066, 0.012, 8), lambert(THREE, 0x3b6fb3)); tip.rotation.z = Math.PI / 2; tip.position.x = -0.004; cue.add(tip);
  cue.traverse(o => { o.castShadow = true; });
  sc.add(cue); S.data.cue = cue;
  const guideMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });
  const line = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.004), guideMat); m.rotation.x = -Math.PI / 2; const g = new THREE.Group(); g.add(m); m.position.x = 0.5; g.position.y = 0.002; sc.add(g); return g; };
  S.data.guide = line(); S.data.objLine = line();
  const ghost = new THREE.Mesh(new THREE.RingGeometry(R - 0.003, R, 24), guideMat); ghost.rotation.x = -Math.PI / 2; ghost.position.y = 0.003; sc.add(ghost); S.data.ghost = ghost;
  // HUD
  const team = (cls) => el('div', { class: `a3-pill pl-team ${cls}` });
  S.data.hud = { a: team('a'), b: team('b'), msg: el('div', { class: 'a3-pill pl-msg' }), title: el('div', { class: 'pl-title' }, 'Pool Hall') };
  S.hud.append(S.data.hud.a, S.data.hud.b, S.data.hud.msg, S.data.hud.title);
  S.data.say = banner(S);
  S.data.pos = Array(16).fill(null);
  S.data.aimAngle = 0; S.data.aimPower = 0;
}

function setBall(S, i, p, R) {
  const m = S.data.balls[i], prev = S.data.pos[i];
  if (!p) { m.visible = false; S.data.pos[i] = null; return; }
  m.visible = true;
  const [x, z] = P3(p[0], p[1]);
  if (prev) { // roll: rotate about the axis perpendicular to the motion
    const dx = x - prev[0], dz = z - prev[1], d = Math.hypot(dx, dz);
    if (d > 1e-5 && d < 0.5) { m.rotateOnWorldAxis(new THREE.Vector3(dz / d, 0, -dx / d), d / R); }
  }
  m.position.x = x; m.position.z = z; S.data.pos[i] = [x, z];
}

function replayFrame(S, v, t) {
  const rp = S.data.replay, R = v.table.R, f = t * 30, i0 = Math.floor(f), k = f - i0;
  const F = rp.frames, a = F[Math.min(i0, F.length - 1)], b = F[Math.min(i0 + 1, F.length - 1)];
  for (let i = 0; i < 16; i++) {
    const pa = a[i], pb = b[i];
    if (!pa) { setBall(S, i, null, R); continue; }
    if (!pb) { // dropping into a pocket this frame: slide toward it
      const p = v.table.pockets[rp.pockets?.[i] ?? 0];
      setBall(S, i, [lerp(pa[0] / 1000, p.x, k), lerp(pa[1] / 1000, p.y, k)], R); continue;
    }
    setBall(S, i, [lerp(pa[0], pb[0], k) / 1000, lerp(pa[1], pb[1], k) / 1000], R);
  }
  while (rp.ev < rp.events.length && rp.events[rp.ev].t <= t) {
    const e = rp.events[rp.ev++];
    if (e.k === 'hit' && e.v > 0.15) rp.ctx.sfx.tick();
    else if (e.k === 'rail' && e.v > 0.6) rp.ctx.sfx.flip();
    else if (e.k === 'pot') rp.ctx.sfx.rattle();
  }
}

function placeCue(S, v, show) {
  const D = S.data, c = v.balls[0];
  const vis = !!(show && c);
  D.cue.visible = D.guide.visible = vis;
  D.ghost.visible = D.objLine.visible = false;
  if (!vis) return;
  const R = v.table.R, a = D.aimAngle, [x, z] = P3(c[0], c[1]);
  const back = 0.012 + D.aimPower * 0.22;
  D.cue.position.set(x - Math.cos(a) * (R + back), R + 0.03, z + Math.sin(a) * (R + back));
  D.cue.rotation.set(0, a, 0.05); // three's y rotation turns +x toward -z, matching table +y
  const g = aimGuide(v, a);
  if (!g) return;
  const len = Math.hypot(g.x - c[0], g.y - c[1]);
  D.guide.position.set(x, 0.002, z); D.guide.rotation.y = a; D.guide.scale.x = Math.max(0.001, len);
  if (g.kind === 'ball') {
    const [gx, gz] = P3(g.x, g.y);
    D.ghost.visible = true; D.ghost.position.set(gx, 0.003, gz);
    const [bx, bz] = P3(...v.balls[g.id]);
    D.objLine.visible = true; D.objLine.position.set(bx, 0.002, bz); D.objLine.rotation.y = Math.atan2(g.oy, g.ox); D.objLine.scale.x = 0.25;
  }
}

function hud(S, v, ctx) {
  const P = ctx.players, H = S.data.hud;
  const team = (node, side) => {
    const g = v.groups?.[side];
    const ids = g === 'solids' ? [1, 2, 3, 4, 5, 6, 7] : g === 'stripes' ? [9, 10, 11, 12, 13, 14, 15] : [];
    node.classList.toggle('on', !v.finished && v.side === side);
    const shooter = v.side === side && v.current ? ` · ${P.get(v.current)?.name || ''} to shoot` : '';
    put(node, el('div', { class: 'nm' }, teamName(v, P, side)), el('div', { class: 'gr' }, groupLabel(g) + (v.teams[side].length > 1 ? shooter : '')),
      ids.length ? el('div', { class: 'balls' }, ids.map(i => el('i', { class: v.balls[i] ? '' : 'gone', style: { background: isStripe(i) ? `linear-gradient(180deg,#f4f1e6 28%,${ballColor(i)} 28% 72%,#f4f1e6 72%)` : ballColor(i), color: i === 8 || [2, 4, 7].includes(i) ? '#fff' : '#111' } }, String(i)))) : null);
  };
  team(H.a, 0); team(H.b, 1);
  const rolling = ctx.now() < v.busyUntil;
  let st, sb = v.last?.text || '';
  if (v.finished) st = `${teamName(v, P, v.winner)} win${v.teams[v.winner].length > 1 ? '' : 's'}!`;
  else if (rolling) { st = 'Rolling…'; sb = ''; }
  else if (v.ballInHand && !v.balls[0]) st = `${P.get(v.current)?.name}: ball in hand`, sb = (v.ballInHand === 'kitchen' ? 'Place the cue ball behind the line to break' : (v.last?.text || '') + ' · place the cue ball anywhere');
  else st = `${P.get(v.current)?.name || '?'} to ${v.isBreak ? 'break' : 'shoot'}`;
  put(H.msg, el('div', { class: 'st' }, st), sb ? el('div', { class: `sb${v.last?.foul && !rolling ? ' foul' : ''}` }, sb) : null);
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'pool', (S) => build(S, v));
  if (!S) return;
  const D = S.data;
  D.v = v; D.ctx = ctx;
  if (v.aim && (!D.replay || D.replay.done)) { D.aimAngle = v.aim.angle; D.aimPower = v.aim.power * (v.aim.pull ? 1 : 0); }
  // A new shot with frames: replay it. (Frames arrive once; later updates drop them, so keep our own copy.)
  if (v.shot && v.shot.frames && D.shotSeq !== v.shot.seq) {
    if (D.shotSeq !== undefined || !S.fresh) {
      D.replay = { frames: v.shot.frames, events: v.shot.events || [], pockets: v.shot.pockets, t0: performance.now(), dur: v.shot.dur, ev: 0, ctx, done: false };
      D.aimPower = 0; ctx.sfx.tick();
    }
    D.shotSeq = v.shot.seq;
  } else if (v.shot && D.shotSeq === undefined) D.shotSeq = v.shot.seq;
  if (v.last && D.lastSeq !== v.last.seq && D.lastSeq !== undefined && !v.finished) D.pendingSay = v.last.foul ? 'Foul!' : null;
  if (v.last) D.lastSeq = v.last.seq;
  if (S.fresh || !D.replay || D.replay.done) for (let i = 0; i < 16; i++) setBall(S, i, v.balls[i], v.table.R);
  hud(S, v, ctx);
  S.frame = () => {
    const vv = D.v, rp = D.replay;
    if (rp && !rp.done) {
      const t = (performance.now() - rp.t0) / 1000;
      replayFrame(S, vv, t);
      placeCue(S, vv, false);
      if (t > rp.dur + 0.1) {
        rp.done = true;
        for (let i = 0; i < 16; i++) setBall(S, i, vv.balls[i], vv.table.R);
        if (vv.finished) { D.ctx.sfx.chime(); D.say('8-ball!', 2000); }
        else if (D.pendingSay) D.say(D.pendingSay);
        D.pendingSay = null;
        hud(S, vv, D.ctx);
      }
      return;
    }
    if (D.v.busyUntil && D.ctx.now() > D.v.busyUntil && !D.hudSettled) { D.hudSettled = true; hud(S, vv, D.ctx); }
    if (D.ctx.now() < D.v.busyUntil) D.hudSettled = false;
    placeCue(S, vv, !vv.finished && !!vv.current);
  };
}
export const resultsBehind = true;
