// Goo Grab: phone. Your own view of the giant's goo: touch a strand and drag it down slowly; it stretches and thins under
// your finger. When it is fully stretched, hold it (a ring fills), then let go. That is the pull: the TV reveals the result.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen, miniCanvas, throttle } from './arcade3d-common.js';
import { endScreen, nameOf, colorOf, vibrate, S as snd } from './suspense-common.js';

addCss('ggp-css', `
.gg-wrap { width: 100%; max-width: 560px; flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; gap: 6px; }
.gg-how { text-align: center; font-size: 16px; font-weight: 800; height: 22px; flex-shrink: 0; color: var(--cream); }
.gg-odds { text-align: center; font-size: 15px; color: var(--mint); height: 20px; flex-shrink: 0; }
`);
const HOLD_MS = 800;
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
// strand geometry on the canvas: 2 rows of 5
const cellOf = (i, w, h) => { const r = Math.floor(i / 5), c = i % 5; return { x: w * (0.1 + c * 0.2), ay: h * (0.3 + r * 0.3), rest: h * 0.12, r }; };

function strand(g, c, p, col, num, now, i, hot) {
  const wob = p > 0.55 ? Math.sin(now / 55 + i) * (p - 0.55) * 14 : Math.sin(now / 600 + i) * 1.5;
  const len = c.rest + p * c.rest * 2.1, bx = c.x + wob, by = c.ay + len, wd = Math.max(3, 15 * (1 - 0.8 * p));
  g.lineCap = 'round';
  g.strokeStyle = col; g.lineWidth = wd; g.beginPath(); g.moveTo(c.x, c.ay - 2); g.bezierCurveTo(c.x, c.ay + len * 0.4, bx, c.ay + len * 0.6, bx, by); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = Math.max(1.5, wd * 0.22); g.beginPath(); g.moveTo(c.x - wd * 0.2, c.ay); g.bezierCurveTo(c.x - wd * 0.2, c.ay + len * 0.4, bx - wd * 0.2, c.ay + len * 0.6, bx - wd * 0.2, by - 4); g.stroke();
  const r = 17 - p * 4; g.fillStyle = col; g.beginPath(); g.ellipse(bx, by + r * 0.5, r, r * 1.25, 0, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(bx - r * 0.35, by + r * 0.1, r * 0.25, r * 0.38, 0, 0, 7); g.fill();
  g.fillStyle = 'rgba(0,0,0,.6)'; g.font = '800 15px sans-serif'; g.textAlign = 'center'; g.fillText(String(num), bx + 1, by + r * 0.5 + 6);
  if (hot) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.ellipse(bx, by + r * 0.5, r + 6, r * 1.25 + 6, 0, 0, 7); g.stroke(); }
}

function drawScene(g, w, h, now, K) {
  const v = K.v; if (!v) return;
  const left = v.left.length, scared = left <= 4, lidY = K.lid > 0 ? Math.sin((1 - K.lid) * Math.PI) * 30 : 0;
  if (K.lid > 0) K.lid = Math.max(0, K.lid - 0.02);
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#3b3170'); bg.addColorStop(1, '#241d4e'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(190,255,60,.12)'; for (let a = 0; a < 7; a++) for (let b = 0; b < 8; b++) { g.beginPath(); g.arc((a + (b % 2) * 0.5) * w / 6, b * h / 7.5, 6, 0, 7); g.fill(); } // polka-dot wallpaper
  for (let k = 0; k < 6; k++) { const ph = (now / (5200 + k * 700) + k * 0.31) % 1; g.strokeStyle = `rgba(200,255,90,${0.35 * (1 - ph)})`; g.lineWidth = 2; g.beginPath(); g.arc(((k * 61) % 100) / 100 * w, h * (1.02 - ph * 1.05), 5 + (k % 3) * 3, 0, 7); g.stroke(); } // slime bubbles
  // giant's face (top): eyes follow your finger, lid on his head
  g.fillStyle = '#f2b58a'; g.beginPath(); g.ellipse(w / 2, h * 0.02, w * 0.4, h * 0.2, 0, 0, 7); g.fill();
  for (const s of [-1, 1]) {
    const ex = w / 2 + s * w * 0.17, ey = h * 0.1, er = (scared ? 17 : 14) + K.bulge * 6;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, er, 0, 7); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(ex + (K.eye - 0.5) * 10, ey + (K.act ? 4 : 0), 6 + (scared ? 1 : 0), 0, 7); g.fill();
    g.strokeStyle = '#5c3a1f'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(ex - 16, ey - er - 6 + (scared ? -4 : 0)); g.lineTo(ex + 16, ey - er - 2 + s * (scared ? 4 : 0)); g.stroke();
  }
  g.fillStyle = '#ffcf33'; g.beginPath(); g.ellipse(w / 2, -4 - lidY, w * 0.3, h * 0.07, 0, 0, Math.PI); g.fill(); g.fillStyle = '#e5484d'; g.beginPath(); g.arc(w / 2, h * 0.065 - lidY, 5, 0, 7); g.fill();
  // the nose: two shelves the goo hangs from
  for (let r = 0; r < 2; r++) { const y = h * (0.3 + r * 0.3); g.fillStyle = r ? '#e68b73' : '#ee9a7d'; rr(g, w * 0.02, y - 12, w * 0.96, 14, 8); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,.12)'; rr(g, w * 0.04, h * 0.3 - 11, w * 0.92, 4, 2); g.fill();
  const mine = K.mine;
  // gone strands: fly down and fade
  for (const [i, a] of Object.entries(K.gone)) {
    const k = (now - a.t) / 900; if (k > 1) { delete K.gone[i]; continue; }
    const c = cellOf(+i, w, h); g.globalAlpha = 1 - k; strand(g, { ...c, ay: c.ay + k * 40 }, 1, v.cols[i], +i + 1, now, +i, false); g.globalAlpha = 1;
  }
  v.left.forEach(i => {
    const c = cellOf(i, w, h), pulled = K.sel === i ? K.p : (K.other && K.other.i === i ? K.other.p : 0);
    strand(g, c, pulled, v.cols[i], i + 1, now, i, mine && K.sel === -1 && false);
  });
  if (K.sel >= 0 && K.p >= 0.97) { // hold ring
    const c = cellOf(K.sel, w, h), k = Math.min(1, (now - K.fullAt) / HOLD_MS), by = c.ay + c.rest + 2.1 * c.rest;
    g.strokeStyle = k >= 1 ? '#6fe08a' : '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(c.x, by + 8, 28, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.stroke();
  }
  if (K.snap && now - K.snap.t < 500) { g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '800 22px sans-serif'; g.textAlign = 'center'; g.fillText(K.snap.text, w / 2, h * 0.92); }
  g.textAlign = 'left';
  K.bulge = Math.max(0, K.bulge - 0.015);
}

export function render(app, v, ctx) {
  const me = ctx.pid, mine = !v.finished && !v.ending && v.current === me && !v.out[me] && ctx.now() >= v.busyUntil;
  if (v.finished) return endScreen(app, v, ctx, 'Goo Grab', 'snotgame');
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Goo Grab'), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.order.includes(me) ? `You: ${v.got[me]} strands${v.out[me] ? ' · out' : ''}` : 'Watching'));
  const K = keepScreen(app, 'snotgame', bar, (box) => {
    const K = { sel: -1, p: 0, gone: {}, lid: 0, bulge: 0, eye: 0.5, ctx, v: null, other: null };
    K.st = el('div', { class: 'sp-st' }); K.how = el('div', { class: 'gg-how' }); K.odds = el('div', { class: 'gg-odds' }); K.pills = el('div', { class: 'sp-pills' });
    K.send = throttle((d) => ctx.live && ctx.live({ k: 'gg', ...d }), 50);
    K.mini = miniCanvas({ aspect: 0.85, fit: true, draw: (g, w, h, now) => drawScene(g, w, h, now, K) });
    let down = null;
    const hit = (x, y, w, h) => { let best = -1, bd = 1e9; for (const i of K.v.left) { const c = cellOf(i, w, h), by = c.ay + c.rest + 8, d = Math.abs(x - c.x) * 1.6 + Math.abs(y - by) * 0.6; if (d < bd && Math.abs(x - c.x) < w * 0.1) { bd = d; best = i; } } return best; };
    K.mini.el.addEventListener('pointerdown', (e) => {
      if (!K.mine || down) return; const [x, y, w, h] = K.mini.toLocal(e), i = hit(x, y, w, h); if (i < 0) return;
      try { K.mini.el.setPointerCapture(e.pointerId); } catch (x2) { /* ok */ }
      down = { y0: y, h, id: e.pointerId }; K.sel = i; K.p = 0; K.fullAt = 0; K.act = true; sfx.tick(); vibrate(15); K.send({ i, p: 0 }); K.paint(); e.preventDefault();
    });
    K.mini.el.addEventListener('pointermove', (e) => {
      if (!down) return; const [, y] = K.mini.toLocal(e), need = down.h * 0.3, np = Math.max(0, Math.min(1, (y - down.y0) / need));
      if (np >= 0.97 && K.p < 0.97) { K.fullAt = performance.now(); vibrate(25); }
      if (np < 0.97) K.fullAt = 0;
      K.p = np; K.send({ i: K.sel, p: Math.round(np * 100) / 100 }); K.paint();
    });
    const end = () => {
      if (!down) return; down = null; const i = K.sel, held = K.p >= 0.97 && K.fullAt && performance.now() - K.fullAt >= HOLD_MS; K.act = false;
      if (held) { K.mine = false; K.p = 1; K.send.cancel(); ctx.live && ctx.live({ k: 'gg', i, p: 1, go: 1 }); snd.squelch(); vibrate(70); ctx.act({ type: 'pull', i }).catch(() => { K.mine = true; K.sel = -1; K.p = 0; K.paint(); }); setTimeout(() => { K.sel = -1; K.p = 0; }, 500); }
      else { if (K.p >= 0.97) K.snap = { t: performance.now(), text: 'Hold it a little longer!' }; else if (K.p > 0.1) K.snap = { t: performance.now(), text: 'It slipped back' }; K.send.cancel(); ctx.live && ctx.live({ k: 'gg', i, p: 0 }); K.sel = -1; K.p = 0; }
      K.paint();
    };
    K.mini.el.addEventListener('pointerup', end); K.mini.el.addEventListener('pointercancel', end);
    K.paint = () => {
      const p = K.p, f = K.v;
      put(K.how, !K.mine && K.sel < 0 ? '' : K.sel < 0 ? 'Touch a strand and pull it down slowly' : p < 0.97 ? 'Slowly... keep pulling down' : (performance.now() - K.fullAt >= HOLD_MS ? 'Now let go!' : 'Hold it... steady...'));
    };
    box.append(el('div', { class: 'sp gt-goo' }, K.st, el('div', { class: 'gg-wrap' }, K.mini.node, K.how, K.odds), K.pills));
    return K;
  });
  K.ctx = ctx;
  if (K.v && v.last && K.v.seq !== v.seq) { const l = v.last, now = performance.now(); if (K.v.left.includes(l.i)) K.gone[l.i] = { t: now, pop: l.pop }; if (l.pop) { K.lid = 1; K.bulge = 1; snd.pop(); if (l.by === me) vibrate([100, 50, 200]); } else if (l.by !== me) snd.squelch(); }
  K.v = v; K.mine = mine;
  if (!mine && K.sel >= 0 && !K.act) { K.sel = -1; K.p = 0; }
  if (K.sel >= 0 && !v.left.includes(K.sel)) { K.sel = -1; K.p = 0; }
  if (!K.live) { K.live = true; ctx.onLive && ctx.onLive('snotgame-play', (d) => { if (d && d.k === 'gg-v') { K.other = d.p > 0 ? { i: d.i, p: d.p } : null; K.eye = d.p || 0.5; } }); }
  const n = v.left.length;
  put(K.st, el('b', {}, v.ending ? 'Pop... or plop?' : v.out[me] ? 'You popped it: you are out' : mine ? 'Your turn!' : `${nameOf(ctx, v.current)} is pulling`), el('span', {}, v.out[me] ? 'Watch the rest of the game' : mine ? 'Drag one strand down, hold, let go' : 'Hold your breath...'));
  put(K.odds, `1 of the ${n} strands left pops his lid${n <= 3 ? ' (yikes!)' : ''}`);
  put(K.pills, v.order.map(id => el('span', { class: `${id === v.current ? 'on' : ''}${v.out[id] ? ' out' : ''}`, style: id === v.current ? { borderColor: colorOf(ctx, id) } : {} }, `${nameOf(ctx, id)} ${v.got[id]}${v.out[id] ? ' · out' : ''}`)));
  K.paint();
  K.mini.kick();
  if (mine && !K.was) vibrate([30, 40, 30]);
  K.was = mine;
  clearTimeout(K.t); const wait = v.busyUntil - ctx.now(); if (!v.finished && !v.ending && v.current === me && !mine && !v.out[me] && wait > 0) K.t = setTimeout(() => ctx.rerender && ctx.rerender(), wait + 50);
}
