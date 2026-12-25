// Air Hockey: phone. Shows the WHOLE rink in portrait with YOUR goal at the bottom. Drag anywhere: your mallet is drawn
// straight from your finger (no lag) a little above it, and its position goes to the TV over the live lane (~40/s).
// The TV streams the puck and the other mallet back (~30/s, sequence numbered); the puck is drawn with smoother().
import { el, put, sfx } from '../net.js';
import { keepScreen, miniCanvas, smoother, throttle } from './arcade3d-common.js';

const HL = 1, HW = 0.5, GOAL = 0.16, PR = 0.04, MR = 0.06, OFF = 38; // metres; OFF = px the mallet sits above the finger
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const CYAN = '#7fe9ff';

// Rink metres <-> phone rink coordinates (u across 0..1, w down 0..2 in metres-ish: w is 0..1 along the length).
// Each side sees its own goal at the bottom: L rotates the TV view one way, R the other (a half turn apart).
function toUW(side, x, y) { return side === 'R' ? [(HW + y) / (2 * HW), (HL + x) / (2 * HL)] : [(HW - y) / (2 * HW), (HL - x) / (2 * HL)]; }
const MIN_W = (1 + MR) / 2, MAX_W = (2 - MR) / 2; // own half only (w = 1 is my goal line, 0.5 the centre line)

let holes = null;
function holePattern(g) {
  if (holes) return holes;
  const c = document.createElement('canvas'); c.width = c.height = 12;
  const k = c.getContext('2d'); k.fillStyle = 'rgba(120,210,255,.16)'; k.beginPath(); k.arc(6, 6, 1.1, 0, 7); k.fill();
  return (holes = g.createPattern(c, 'repeat'));
}

function build(box, K, ctx) {
  const side = K.side, view = side || 'L';
  const P = (id) => K.ctx.players.get(id);
  const colMine = () => P(K.v.sides[view])?.color || '#3b7dd9';
  const colOpp = () => P(K.v.sides[view === 'L' ? 'R' : 'L'])?.color || '#e6b85c';
  K.puck = smoother({ maxAhead: 110 }); K.opp = smoother({ vel: {}, snap: 0.5 }); K.trail = [];
  K.me = { u: 0.5, w: 0.9 }; K.touch = null; K.touched = false; K.hit = 0; K.n = 0;

  const send = throttle(() => { K.ctx.live({ k: 'm', u: Math.round(K.me.u * 1000) / 1000, w: Math.round(K.me.w * 1000) / 1000 }); }, 25);
  const lay = (w, h) => { const s = Math.min((w - 28), (h - 76) / 2); return { s, ox: (w - s) / 2, oy: 28 + (h - 76 - 2 * s) / 2 }; };
  const toPx = (L, u, w) => [L.ox + u * L.s, L.oy + w * 2 * L.s];

  const mallet = (g, px, py, r, col, me) => {
    g.save();
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(px + 3, py + 5, r, r * 0.92, 0, 0, 7); g.fill();
    const gr = g.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.1, px, py, r);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.18, col); gr.addColorStop(1, '#00000066');
    g.fillStyle = col; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill();
    g.fillStyle = gr; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, r * 0.78, 0, 7); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.arc(px, py, r * 0.42, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(px - r * 0.14, py - r * 0.16, r * 0.14, 0, 7); g.fill();
    if (me) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2.5; g.beginPath(); g.arc(px, py, r + 3.5, 0, 7); g.stroke(); }
    g.restore();
  };

  // The rink itself only changes with the size, colours or score: painted once to an offscreen picture.
  const rink = document.createElement('canvas'); let rinkKey = '';
  const paintRink = (g, w, h, L, mine, opp) => {
    const v = K.v, s = L.s, { ox, oy } = L, rw = s, rh = 2 * s;
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0b0820'); bg.addColorStop(1, '#06182a');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    // surface
    g.save(); g.beginPath(); g.roundRect ? g.roundRect(ox, oy, rw, rh, 16) : g.rect(ox, oy, rw, rh); g.clip();
    const sf = g.createLinearGradient(0, oy, 0, oy + rh); sf.addColorStop(0, '#0a1024'); sf.addColorStop(0.5, '#121c3c'); sf.addColorStop(1, '#0a1024');
    g.fillStyle = sf; g.fillRect(ox, oy, rw, rh);
    g.fillStyle = holePattern(g); g.fillRect(ox, oy, rw, rh);
    g.strokeStyle = 'rgba(80,200,255,.09)'; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < 8; i++) { g.moveTo(ox + rw * i / 8, oy); g.lineTo(ox + rw * i / 8, oy + rh); } for (let i = 1; i < 16; i++) { g.moveTo(ox, oy + rh * i / 16); g.lineTo(ox + rw, oy + rh * i / 16); } g.stroke();
    g.globalAlpha = 0.2; g.fillStyle = opp; g.fillRect(ox, oy, rw, rh / 2); g.fillStyle = mine; g.fillRect(ox, oy + rh / 2, rw, rh / 2); g.globalAlpha = 1;
    // big faint scores
    const sm = v.score[view], so = v.score[view === 'L' ? 'R' : 'L'];
    g.font = `800 ${Math.round(s * 0.62)}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.globalAlpha = 0.2; g.fillStyle = opp; g.fillText(String(so), ox + rw / 2, oy + rh * 0.25); g.fillStyle = mine; g.fillText(String(sm), ox + rw / 2, oy + rh * 0.75); g.globalAlpha = 1;
    // markings
    g.shadowBlur = 10; g.shadowColor = '#ff3fd0'; g.strokeStyle = '#ff5fd8'; g.lineWidth = 3; g.beginPath(); g.moveTo(ox, oy + rh / 2); g.lineTo(ox + rw, oy + rh / 2); g.stroke();
    g.shadowColor = CYAN; g.strokeStyle = CYAN; g.beginPath(); g.arc(ox + rw / 2, oy + rh / 2, s * 0.17, 0, 7); g.stroke();
    g.shadowColor = '#4fd8ff'; g.strokeStyle = 'rgba(100,220,255,.6)'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(ox + rw / 2, oy, s * 0.3, 0, Math.PI); g.stroke(); g.beginPath(); g.arc(ox + rw / 2, oy + rh, s * 0.3, Math.PI, 0); g.stroke(); g.shadowBlur = 0;
    g.restore();
    // rails (glowing, in each player's colour) with goal gaps
    const gx0 = ox + rw / 2 - GOAL * s, gx1 = ox + rw / 2 + GOAL * s;
    g.save(); g.lineWidth = 7; g.lineCap = 'round'; g.shadowBlur = 12;
    const seg = (col, pts) => { g.strokeStyle = col; g.shadowColor = col; g.beginPath(); pts.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.stroke(); };
    seg(opp, [[gx0, oy - 3], [ox - 3, oy - 3], [ox - 3, oy + rh / 2]]); seg(opp, [[gx1, oy - 3], [ox + rw + 3, oy - 3], [ox + rw + 3, oy + rh / 2]]);
    seg(mine, [[gx0, oy + rh + 3], [ox - 3, oy + rh + 3], [ox - 3, oy + rh / 2]]); seg(mine, [[gx1, oy + rh + 3], [ox + rw + 3, oy + rh + 3], [ox + rw + 3, oy + rh / 2]]);
    g.restore();
    // goal slots
    for (const [y, col, dir] of [[oy - 3, opp, -1], [oy + rh + 3, mine, 1]]) {
      const gr = g.createLinearGradient(0, y, 0, y + dir * 16); gr.addColorStop(0, '#05080c'); gr.addColorStop(1, col);
      g.fillStyle = gr; g.fillRect(gx0, dir > 0 ? y : y - 10, gx1 - gx0, 10);
    }
  };
  const draw = (g, w, h, now) => {
    const v = K.v, L = lay(w, h), s = L.s, { ox, oy } = L, rh = 2 * s, mine = colMine(), opp = colOpp();
    const d = Math.min(3, window.devicePixelRatio || 1), key = `${w}x${h}|${mine}|${opp}|${v.score.L}-${v.score.R}`;
    if (key !== rinkKey) {
      rinkKey = key; rink.width = Math.round(w * d); rink.height = Math.round(h * d);
      const r = rink.getContext('2d'); r.setTransform(d, 0, 0, d, 0, 0); paintRink(r, w, h, L, mine, opp);
    }
    g.drawImage(rink, 0, 0, w, h);
    // puck + mallets
    const pk = K.puck.at(now), om = K.opp.at(now);
    if (pk) {
      let px = clamp(pk.x, -HL - PR, HL + PR), py = clamp(pk.y, -HW + PR, HW - PR);
      const [pu, pw] = toUW(view, px, py), [qx, qy] = toPx(L, pu, pw);
      const inGoal = Math.abs(pk.x) > HL + PR * 0.8;
      if (!inGoal) {
        K.trail.unshift([qx, qy]); if (K.trail.length > 9) K.trail.pop();
        const sp = Math.hypot(pk.vx || 0, pk.vy || 0);
        for (let i = K.trail.length - 1; i > 0; i--) {
          g.globalAlpha = (1 - i / K.trail.length) * 0.35 * Math.min(1, sp / 2.5);
          g.fillStyle = CYAN; g.beginPath(); g.arc(K.trail[i][0], K.trail[i][1], PR * s * (1 - i * 0.05), 0, 7); g.fill();
        }
        g.globalAlpha = 1;
        const r = PR * s, hg = g.createRadialGradient(qx, qy, r * 0.5, qx, qy, r * 2.6); hg.addColorStop(0, 'rgba(127,233,255,.5)'); hg.addColorStop(1, 'rgba(127,233,255,0)');
        g.fillStyle = hg; g.beginPath(); g.arc(qx, qy, r * 2.6, 0, 7); g.fill();
        g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(qx + 2, qy + 3, r, 0, 7); g.fill();
        g.fillStyle = '#12161d'; g.beginPath(); g.arc(qx, qy, r, 0, 7); g.fill();
        g.strokeStyle = CYAN; g.lineWidth = 2.5; g.beginPath(); g.arc(qx, qy, r * 0.68, 0, 7); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(qx - r * 0.3, qy - r * 0.35, r * 0.2, 0, 7); g.fill();
      } else K.trail.length = 0;
      // a tiny buzz when the puck touches my mallet
      if (side && !inGoal && now - K.hit > 140) {
        const [mx, my] = [K.me.u, K.me.w], dd = Math.hypot((pu - mx) * 1, (pw - my) * 2);
        if (dd < PR + MR + 0.012) { K.hit = now; sfx.tick(); try { navigator.vibrate?.(8); } catch {} }
      }
    }
    if (om) { const [u, w2] = toUW(view, om.x, om.y), [x, y] = toPx(L, u, w2); mallet(g, x, y, MR * s, opp, false); }
    if (side) { const [x, y] = toPx(L, K.me.u, K.me.w); mallet(g, x, y, MR * s, mine, true); if (K.touch) { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(K.touch[0], K.touch[1], 16, 0, 7); g.stroke(); } }
    // names and hints
    g.font = '600 13px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,.75)';
    g.fillText(P(v.sides[view === 'L' ? 'R' : 'L'])?.name || '?', w / 2, 9);
    g.fillText(side ? 'You' : (P(v.sides[view])?.name || '?'), w / 2, h - 14);
    if (side && !K.touched && !v.finished) { g.font = '700 15px system-ui, sans-serif'; g.fillStyle = 'rgba(200,235,255,.8)'; g.fillText('Drag anywhere to move', w / 2, oy + rh * 0.66); }
    if (performance.now() - (K.at || 0) > 2000) { g.font = '600 14px system-ui, sans-serif'; g.fillStyle = 'rgba(200,235,255,.85)'; g.fillText('Waiting for the TV…', w / 2, oy + rh / 2 - 24); }
    // serve countdown
    const left = v.resumeAt - K.ctx.now();
    if (!v.finished && left > 0 && left < 3000) {
      const n = Math.ceil(left / 1000), f = 1 - (left % 1000 || 1000) / 1000;
      g.save(); g.translate(w / 2, oy + rh / 2); g.scale(1 + (1 - f) * 0.5, 1 + (1 - f) * 0.5);
      g.globalAlpha = 0.35 + 0.65 * Math.min(1, f * 3); g.font = `800 ${Math.round(s * 0.7)}px Georgia, serif`;
      g.lineWidth = 8; g.strokeStyle = 'rgba(10,20,30,.7)'; g.strokeText(String(n), 0, 0); g.fillStyle = '#fff'; g.fillText(String(n), 0, 0); g.restore();
    }
    // goal flash
    if (K.flash) {
      const t = (now - K.flash.at) / 1100;
      if (t >= 1) K.flash = null; else {
        g.save(); g.globalAlpha = (1 - t) * 0.55; g.fillStyle = K.flash.mine ? '#7dffa8' : '#ff6a5a'; g.fillRect(0, 0, w, h);
        g.globalAlpha = Math.min(1, (1 - t) * 2.2); g.fillStyle = '#fff'; g.font = `800 ${Math.round(s * 0.34)}px Georgia, serif`; g.lineWidth = 7; g.strokeStyle = 'rgba(10,20,30,.7)';
        const txt = K.flash.mine ? 'GOAL!' : 'Ouch!'; g.translate(w / 2, oy + rh / 2 - t * 20); g.strokeText(txt, 0, 0); g.fillText(txt, 0, 0); g.restore();
      }
    }
  };

  const mini = miniCanvas({ fill: true, draw });
  const move = (e) => {
    const [x, y, w, h] = mini.toLocal(e), L = lay(w, h);
    K.touch = [x, y]; K.touched = true;
    K.me.u = clamp((x - L.ox) / L.s, MR, 1 - MR);
    K.me.w = clamp((y - OFF - L.oy) / (2 * L.s), MIN_W, MAX_W);
    send();
  };
  if (side) {
    mini.el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { mini.el.setPointerCapture(e.pointerId); } catch {} K.down = true; sfx.play('tap'); move(e); });
    mini.el.addEventListener('pointermove', (e) => { if (K.down) { e.preventDefault(); move(e); } });
    const up = () => { K.down = false; K.touch = null; send.flush(); };
    mini.el.addEventListener('pointerup', up); mini.el.addEventListener('pointercancel', up);
    mini.el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  box.append(mini.node);
  return K;
}

export function render(app, v, ctx) {
  const P = ctx.players, me = ctx.pid, side = v.mySide;
  if (v.finished) {
    put(app, el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Air Hockey')),
      el('div', { style: { textAlign: 'center', fontFamily: 'var(--serif)', fontSize: '56px', fontWeight: 800, margin: '30px 0' } }, `${v.score.L} – ${v.score.R}`),
      el('div', { style: { textAlign: 'center', fontSize: '22px', color: 'var(--cream)', marginBottom: '20px' } }, v.winner === me ? 'You won!' : `${P.get(v.winner)?.name || '?'} wins`),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'airhockey', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Air Hockey'), el('span', { class: 'muted', style: { fontSize: '13px' } }, side ? `First to ${v.to}` : 'Watching'));
  const K = keepScreen(app, 'airhockey', bar, (box) => build(box, { side, v, ctx }, ctx));
  K.v = v; K.ctx = ctx;
  const key = `${v.score.L}-${v.score.R}`;
  if (K.key !== key) {
    if (K.key) {
      const mine = v.last?.scorer === side;
      K.flash = { at: performance.now(), mine };
      try { navigator.vibrate?.(mine ? [30, 40, 30, 40, 60] : 160); } catch {}
      if (side) sfx[mine ? 'chime' : 'boom']();
    }
    K.key = key;
  }
  ctx.onLive('ah', (d, msg) => {
    if (!d || d.k !== 's' || !msg.tv) return;
    if (d.sid !== K.sid) { K.sid = d.sid; K.n = 0; K.puck.reset(); K.opp.reset(); }
    if (d.n <= K.n) return; // older than what we already drew
    K.n = d.n; K.at = performance.now();
    const view = side || 'L', o = d[view === 'L' ? 'R' : 'L'];
    K.puck.push({ x: d.p[0], y: d.p[1], vx: d.p[2], vy: d.p[3] });
    if (o) K.opp.push({ x: o[0], y: o[1] });
  });
}
