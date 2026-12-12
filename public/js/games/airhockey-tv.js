// Air Hockey: TV. Runs the puck simulation at 60 fps (2 substeps a frame) from the phones' pad positions,
// draws the table in 3D and reports goals to the server (which keeps the score).
import * as THREE from '../../vendor/three.module.min.js';
import { el, put } from '../net.js';
import { stage, lights, canvasTex, lambert, phong, banner, addCss, move, collide, walls, clampSpeed, clamp } from './arcade3d-common.js';

addCss('ah-tv-css', `
.ah-score { top: 22px; min-width: 300px; display: flex; align-items: center; gap: 18px; font-size: 24px; font-weight: 700; }
.ah-score.L { left: 24px; } .ah-score.R { right: 24px; flex-direction: row-reverse; text-align: right; }
.ah-score b { font-family: var(--serif); font-size: 64px; line-height: 1; color: var(--gold); }
.ah-score i { width: 22px; height: 22px; border-radius: 50%; flex-shrink: 0; }
.ah-score small { display: block; font-size: 15px; color: var(--mint); font-weight: 600; }
.ah-to { left: 50%; top: 26px; transform: translateX(-50%); font-size: 18px; color: var(--mint); }
.ah-count { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); font-family: var(--serif); font-size: 140px; font-weight: 800; color: var(--cream); text-shadow: 0 8px 40px rgba(0,0,0,.8); }
`);

const HL = 1.0, HW = 0.5, GOAL = 0.16, PR = 0.04, MR = 0.06, MAX_MALLET = 6, MAX_PUCK = 7;
const AI_SPEED = { easy: 1.5, normal: 2.6, hard: 3.8 };

// Pad (u across, v from own goal to centre line) -> rink position for a side.
function padTarget(side, u, v) {
  const x = -HL + MR + 0.02 + v * (HL - 2 * MR - 0.02), y = (0.5 - u) * 2 * (HW - MR);
  return side === 'L' ? [x, y] : [-x, -y];
}

function build(S, v, ctx) {
  const T = THREE, sc = S.scene;
  S.camera.position.set(0, 1.75, 1.22); S.camera.lookAt(0, 0, 0.08);
  lights(S, { size: 2.6, from: [0, 2.8, 0.8], key: 1.8, fill: 1.8 });
  const ice = canvasTex(T, 512, 256, (g, w, h) => {
    g.fillStyle = '#eef3f6'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,140,160,.12)'; for (let x = 8; x < w; x += 16) for (let y = 8; y < h; y += 16) g.fillRect(x, y, 2, 2); // air holes
    g.strokeStyle = '#d9573b'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 40, 0, 7); g.stroke();
    g.strokeStyle = '#3b7dd9'; g.lineWidth = 3;
    for (const s of [0, 1]) { g.beginPath(); g.arc(s * w, h / 2, 60, 0, 7); g.stroke(); }
  });
  const top = new T.Mesh(new T.BoxGeometry(2 * HL, 0.04, 2 * HW), lambert(THREE, 0xffffff, { map: ice })); top.position.y = -0.02; top.receiveShadow = true; sc.add(top);
  const frame = phong(THREE, 0x1f3550, { shininess: 50 }), rail = lambert(THREE, 0xc9d3dc), dark = new T.MeshBasicMaterial({ color: 0x050708 });
  for (const s of [1, -1]) { const w = new T.Mesh(new T.BoxGeometry(2 * HL + 0.16, 0.05, 0.06), rail); w.position.set(0, 0.025, s * (HW + 0.03)); sc.add(w); }
  for (const s of [1, -1]) for (const t of [1, -1]) { const w = new T.Mesh(new T.BoxGeometry(0.06, 0.05, HW - GOAL + 0.06), rail); w.position.set(s * (HL + 0.03), 0.025, t * (GOAL + (HW - GOAL) / 2 + 0.03)); sc.add(w); }
  for (const s of [1, -1]) { const g = new T.Mesh(new T.BoxGeometry(0.06, 0.02, 2 * GOAL), dark); g.position.set(s * (HL + 0.03), 0.002, 0); sc.add(g); }
  const body = new T.Mesh(new T.BoxGeometry(2 * HL + 0.3, 0.3, 2 * HW + 0.3), frame); body.position.y = -0.19; sc.add(body);
  const floor = new T.Mesh(new T.PlaneGeometry(10, 6), lambert(THREE, 0x0d1820)); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.7; sc.add(floor);
  const puck = new T.Mesh(new T.CylinderGeometry(PR, PR, 0.012, 20), phong(THREE, 0x1a1a1a)); puck.position.y = 0.006; puck.castShadow = true; sc.add(puck);
  const P = ctx.players;
  const mallet = (side) => {
    const col = new T.Color(P.get(v.sides[side])?.color || (side === 'L' ? '#3b7dd9' : '#e6b85c'));
    const g = new T.Group();
    const base = new T.Mesh(new T.CylinderGeometry(MR, MR * 1.02, 0.03, 20), phong(THREE, col)); base.position.y = 0.015;
    const knob = new T.Mesh(new T.CylinderGeometry(MR * 0.4, MR * 0.45, 0.06, 12), phong(THREE, col.clone().multiplyScalar(0.8))); knob.position.y = 0.06;
    const cap = new T.Mesh(new T.SphereGeometry(MR * 0.42, 12, 8), phong(THREE, col)); cap.position.y = 0.09;
    g.add(base, knob, cap); g.traverse(o => { o.castShadow = true; }); sc.add(g); return g;
  };
  const D = S.data;
  D.meshes = { puck, L: mallet('L'), R: mallet('R') };
  D.puck = { x: 0, y: 0, vx: 0, vy: 0, r: PR, m: 1 };
  D.m = { L: { x: -0.8, y: 0, vx: 0, vy: 0, r: MR, m: Infinity }, R: { x: 0.8, y: 0, vx: 0, vy: 0, r: MR, m: Infinity } };
  D.point = -1; D.live = false; D.say = banner(S);
  const card = (side) => el('div', { class: `a3-pill ah-score ${side}` });
  D.hud = { L: card('L'), R: card('R'), to: el('div', { class: 'a3-pill ah-to' }), count: el('div', { class: 'ah-count' }) };
  S.hud.append(D.hud.L, D.hud.R, D.hud.to, D.hud.count);
}

function serve(D, v) {
  D.puck.x = v.serve === 'L' ? -0.35 : 0.35; D.puck.y = 0; D.puck.vx = D.puck.vy = 0;
}

function ai(D, v, dt) {
  const m = D.m.R, p = D.puck, sp = AI_SPEED[v.level] || AI_SPEED.normal;
  let tx, ty;
  if (p.x > 0.05 && (p.vx > -0.4 || p.x > 0.45)) { // attack: get behind the puck and push it toward the left goal
    const dx = -HL - p.x, dy = -p.y, n = Math.hypot(dx, dy) || 1;
    tx = p.x - dx / n * (PR + MR) * 0.6; ty = p.y - dy / n * (PR + MR) * 0.6;
    if (m.x < p.x - 0.02) { tx = p.x + PR + MR + 0.02; ty = p.y + (p.y > m.y ? -0.12 : 0.12); } // got caught in front: go round
  } else { tx = HL - 0.18; ty = clamp(p.y * 0.6, -GOAL, GOAL); }
  return [clamp(tx, MR + 0.02, HL - MR), clamp(ty, -HW + MR, HW - MR), sp];
}

function step(S, dt) {
  const D = S.data, v = D.v, ctx = D.ctx, p = D.puck;
  const bot = (side) => (v.bots || []).some(b => b.id === v.sides[side]);
  for (const side of ['L', 'R']) {
    const m = D.m[side];
    let tx, ty, sp = MAX_MALLET;
    if (bot(side)) [tx, ty, sp] = ai(D, v, dt);
    else { const pad = D.pads[side] || [0.5, 0.2]; [tx, ty] = padTarget(side, pad[0], pad[1]); }
    let dx = tx - m.x, dy = ty - m.y; const d = Math.hypot(dx, dy), max = sp * dt;
    if (d > max) { dx *= max / d; dy *= max / d; }
    m.vx = dx / dt; m.vy = dy / dt; m.x += dx; m.y += dy;
    // own half only
    m.x = side === 'L' ? clamp(m.x, -HL + MR, -MR) : clamp(m.x, MR, HL - MR); m.y = clamp(m.y, -HW + MR, HW - MR);
  }
  if (!D.live) return;
  move(p, dt, 0.12);
  let hit = 0;
  for (const side of ['L', 'R']) hit = Math.max(hit, collide(D.m[side], p, 0.92));
  clampSpeed(p, MAX_PUCK);
  const wall = walls(p, -HL, HL, -HW, HW, 0.88, 0.97, (b) => Math.abs(b.y) < GOAL - PR * 0.3);
  if (hit > 0.3) ctx.sfx.tick(); else if (wall > 0.5) ctx.sfx.flip();
  if (Math.abs(p.x) > HL + PR) { // goal
    const scorer = p.x > 0 ? 'L' : 'R';
    D.live = false; p.vx = p.vy = 0;
    D.goal = { scorer, point: v.point, at: 0 };
    ctx.sfx.boom(); D.say('GOAL!', 1600);
  }
}

function hud(S, v, ctx) {
  const D = S.data, P = ctx.players;
  for (const side of ['L', 'R']) {
    const id = v.sides[side], p = P.get(id);
    put(D.hud[side], el('i', { style: { background: p?.color || '#888' } }), el('div', {}, p?.name || '?', el('small', {}, side === 'L' ? 'Left goal' : 'Right goal')), el('b', {}, String(v.score[side])));
  }
  put(D.hud.to, v.finished ? 'Final score' : `First to ${v.to}`);
}

export function render(root, v, ctx) {
  const S = stage(THREE, root, 'airhockey', (S) => build(S, v, ctx));
  if (!S) return;
  const D = S.data;
  D.v = v; D.ctx = ctx; D.pads = v.pads || {};
  if (D.score !== `${v.score.L}-${v.score.R}-${v.finished}`) { D.score = `${v.score.L}-${v.score.R}-${v.finished}`; hud(S, v, ctx); }
  if (v.point !== D.point) { D.point = v.point; D.live = false; serve(D, v); if (v.finished) { ctx.sfx.chime(); } }
  S.frame = (dt) => {
    const vv = D.v, left = vv.resumeAt - D.ctx.now();
    if (!D.live && !vv.finished && D.point === vv.point && left <= 0 && Math.abs(D.puck.x) <= HL) D.live = true;
    const txt = !vv.finished && !D.live && left > 0 && left < 3000 ? String(Math.ceil(left / 1000)) : '';
    if (D.hud.count.textContent !== txt) D.hud.count.textContent = txt;
    step(S, dt / 2); step(S, dt / 2);
    const g = D.goal; // report the goal (and again every 3 s until the server has counted it)
    if (g && g.point === vv.point && !vv.finished && performance.now() - g.at > 3000) {
      g.at = performance.now();
      const human = vv.order.find(id => !(vv.bots || []).some(b => b.id === id));
      D.ctx.actAs(human, { type: 'goal', key: vv.simKey, point: g.point, scorer: g.scorer }).catch(() => {});
    }
    const M = D.meshes;
    M.puck.position.x = D.puck.x; M.puck.position.z = -D.puck.y;
    for (const s of ['L', 'R']) { M[s].position.x = D.m[s].x; M[s].position.z = -D.m[s].y; }
  };
}
export const resultsBehind = true;
