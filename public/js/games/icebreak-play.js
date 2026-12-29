// Ice Breaker: phone. The ice frame seen from above on your own phone: slide a finger over it to aim (the TV shows the
// same block lit up), then press SMASH. Cracks, a wobbling penguin and a water splash show what is going on.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen, miniCanvas, throttle } from './arcade3d-common.js';
import { endScreen, nameOf, vibrate, colorOf } from './suspense-common.js';

addCss('icep-css', `
.ib-wrap { width: 100%; max-width: 560px; flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; gap: 8px; align-items: stretch; }
.ib-how { text-align: center; font-size: 17px; font-weight: 700; color: var(--cream); height: 22px; flex-shrink: 0; }
.sp .ib-go { flex-shrink: 0; min-height: clamp(56px, 10vh, 78px); margin: 0 0 6px; font-size: 26px; font-weight: 800; letter-spacing: 1px; border-radius: 22px; }
.ib-go.ready { animation: ibpulse 1s ease-in-out infinite; }
@keyframes ibpulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.03); } }
.ib-mood { text-align: center; font-size: 15px; color: var(--mint); height: 20px; flex-shrink: 0; }
`);

const N = 6;
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
// a few fixed crack lines per block, so every block looks different but never changes between frames
const crackOf = (i) => { let s = i * 7919 + 13; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: 1 }, () => { const pts = [[0.15 + r() * 0.3, 0.1 + r() * 0.2]]; for (let k = 0; k < 3; k++) { const p = pts[k]; pts.push([Math.min(0.92, Math.max(0.08, p[0] + (r() - 0.3) * 0.4)), Math.min(0.92, p[1] + 0.12 + r() * 0.2)]); } return pts; }); };
const CRACKS = Array.from({ length: 36 }, (_, i) => crackOf(i));

function drawBoard(g, w, h, now, K) {
  const v = K.v; if (!v) return;
  const side = Math.min(w, h), ox = (w - side) / 2, oy = (h - side) / 2, pad = side * 0.045, cs = (side - pad * 2) / N, steady = v.steady;
  // wooden frame and the dark water showing through the holes
  g.fillStyle = '#a9d8f5'; rr(g, ox, oy, side, side, side * 0.05); g.fill();
  g.fillStyle = '#f2fbff'; rr(g, ox + 3, oy + 3, side - 6, side - 10, side * 0.045); g.fill();
  g.fillStyle = 'rgba(255,255,255,.95)'; for (let k = 0; k < 26; k++) { const a = (k * 2.399) % 6.28, rad = side * (0.47 + (k % 3) * 0.01); g.fillRect(ox + side / 2 + Math.cos(a) * rad - 1, oy + side / 2 + Math.sin(a) * rad - 1, 3, 3); }
  const wg = g.createLinearGradient(0, oy, 0, oy + side); wg.addColorStop(0, '#1f6a9c'); wg.addColorStop(1, '#0d3a5e');
  g.fillStyle = wg; rr(g, ox + pad * 0.6, oy + pad * 0.6, side - pad * 1.2, side - pad * 1.2, side * 0.03); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 2;
  for (let k = 0; k < 5; k++) { const yy = oy + pad + (k + 0.5) * (side - pad * 2) / 5 + Math.sin(now / 700 + k) * 3; g.beginPath(); g.moveTo(ox + pad, yy); g.quadraticCurveTo(ox + side / 2, yy + 6 * Math.sin(now / 900 + k), ox + side - pad, yy); g.stroke(); }
  const cell = (i) => { const r = Math.floor(i / N), c = i % N; return [ox + pad + c * cs, oy + pad + r * cs]; };
  // blocks that just left: shrink and sink
  for (const [i, a] of Object.entries(K.gone)) {
    const k = (now - a.t) / 700; if (k > 1) { delete K.gone[i]; continue; }
    const [x, y] = cell(+i), s = 1 - k * 0.5, m = cs * (1 - s) / 2;
    g.globalAlpha = 1 - k; g.fillStyle = a.hit ? '#fff' : '#bfe8f7'; rr(g, x + m + 2, y + m + 2, cs * s - 4, cs * s - 4, 8); g.fill(); g.globalAlpha = 1;
  }
  for (let i = 0; i < N * N; i++) {
    if (!v.grid[i]) continue;
    const [x, y] = cell(i), sel = K.sel === i, crit = v.critter.includes(i), lift = sel ? -4 : 0, shake = sel ? Math.sin(now / 45) * 1.2 : 0;
    g.fillStyle = 'rgba(0,20,40,.35)'; rr(g, x + 3, y + 6, cs - 4, cs - 4, 9); g.fill();
    const gr = g.createLinearGradient(x, y, x + cs, y + cs); gr.addColorStop(0, sel ? '#fff7d1' : '#f4fdff'); gr.addColorStop(1, sel ? '#ffd86a' : crit ? '#8fcdea' : '#a8dcf3');
    g.fillStyle = gr; rr(g, x + 2 + shake, y + 2 + lift, cs - 4, cs - 4, 9); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; rr(g, x + 7 + shake, y + 6 + lift, cs * 0.45, cs * 0.12, 5); g.fill();
    { const ph = (now / 900 + i * 0.37) % 3; if (ph < 1) { const a = Math.sin(ph * Math.PI), gx = x + cs * 0.74, gy = y + cs * 0.3 + lift; g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(gx - 1, gy - 6 * a, 2, 12 * a); g.fillRect(gx - 6 * a, gy - 1, 12 * a, 2); } } // a twinkle on the ice
    g.strokeStyle = 'rgba(40,110,150,.45)'; g.lineWidth = 1.4;
    for (const c of CRACKS[i]) { g.beginPath(); c.forEach((p, k) => k ? g.lineTo(x + p[0] * cs + shake, y + p[1] * cs + lift) : g.moveTo(x + p[0] * cs + shake, y + p[1] * cs + lift)); g.stroke(); }
    if (sel) { g.strokeStyle = colorOf(K.ctx, K.ctx.pid); g.lineWidth = 4 + Math.sin(now / 120) * 1.5; rr(g, x + 2 + shake, y + 2 + lift, cs - 4, cs - 4, 9); g.stroke(); }
  }
  // the penguin on the four middle blocks, wobbling more the fewer blocks hold it
  const cx = ox + side / 2, cy = oy + side / 2, amp = [0, 0.35, 0.2, 0.09, 0.025][Math.max(0, Math.min(4, steady))] * (v.finished || v.ending ? 1.4 : 1);
  g.save(); g.translate(cx, cy + cs * 0.55); g.rotate(Math.sin(now / (steady <= 2 ? 90 : 160)) * amp); g.scale(cs / 70, cs / 70);
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(0, 4, 30, 9, 0, 0, 7); g.fill();
  g.fillStyle = '#ff9d2e'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 13, 2, 11, 5, 0, 0, 7); g.fill(); }
  g.fillStyle = '#26324f'; g.beginPath(); g.ellipse(0, -30, 28, 36, 0, 0, 7); g.fill();
  g.fillStyle = '#f9f4e6'; g.beginPath(); g.ellipse(0, -24, 17, 26, 0, 0, 7); g.fill();
  g.fillStyle = '#1b2540'; for (const s of [-1, 1]) { g.save(); g.translate(s * 29, -32); g.rotate(s * (0.4 + (4 - steady) * 0.18 * Math.sin(now / 110))); g.beginPath(); g.ellipse(0, 0, 6, 17, 0, 0, 7); g.fill(); g.restore(); }
  g.fillStyle = '#fff'; const er = steady <= 2 ? 8 : 6; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 9, -52, er, 0, 7); g.fill(); }
  g.fillStyle = '#111'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 9, -52, steady <= 2 ? 2.6 : 3.4, 0, 7); g.fill(); }
  g.fillStyle = '#ff9d2e'; g.beginPath(); g.moveTo(-6, -45); g.lineTo(6, -45); g.lineTo(0, -37); g.closePath(); g.fill();
  g.fillStyle = '#e5484d'; g.beginPath(); g.moveTo(-9, -62); g.lineTo(9, -62); g.lineTo(2, -86); g.closePath(); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(2, -87, 4, 0, 7); g.fill();
  if (steady <= 2) { g.fillStyle = 'rgba(120,200,255,.9)'; g.beginPath(); g.ellipse(24, -62 + (now / 8) % 14, 3, 5, 0, 0, 7); g.fill(); } // a nervous sweat drop
  g.restore();
  if (K.smash && now - K.smash.t < 450) { // hammer flash on the block you hit
    const [x, y] = cell(K.smash.i), k = (now - K.smash.t) / 450;
    g.globalAlpha = 1 - k; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(x + cs / 2, y + cs / 2, cs * (0.3 + k * 0.9), 0, 7); g.stroke(); g.globalAlpha = 1;
  }
}

export function render(app, v, ctx) {
  const me = ctx.pid, mine = !v.finished && !v.ending && v.current === me && ctx.now() >= v.busyUntil;
  if (v.finished) return endScreen(app, v, ctx, 'Ice Breaker', 'icebreak');
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Ice Breaker'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `${v.left} blocks`));
  const K = keepScreen(app, 'icebreak', bar, (box) => {
    const K = { sel: -1, gone: {}, ctx, v: null, grid: null };
    K.st = el('div', { class: 'sp-st' }); K.how = el('div', { class: 'ib-how' }); K.mood = el('div', { class: 'ib-mood' });
    K.send = throttle((i) => ctx.live && ctx.live({ k: 'ib-aim', i }), 60);
    K.mini = miniCanvas({ aspect: 1, fit: true, draw: (g, w, h, now) => drawBoard(g, w, h, now, K) });
    const aim = (e) => {
      if (!K.mine) return;
      const [x, y, w, h] = K.mini.toLocal(e), side = Math.min(w, h), ox = (w - side) / 2, oy = (h - side) / 2, pad = side * 0.045, cs = (side - pad * 2) / N;
      const c = Math.floor((x - ox - pad) / cs), r = Math.floor((y - oy - pad) / cs);
      if (c < 0 || r < 0 || c >= N || r >= N) return;
      const i = r * N + c;
      if (!K.v.grid[i] || K.sel === i) return;
      K.sel = i; sfx.tick(); vibrate(12); K.send(i); K.paint();
    };
    K.mini.el.addEventListener('pointerdown', (e) => { try { K.mini.el.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } K.down = true; aim(e); e.preventDefault(); });
    K.mini.el.addEventListener('pointermove', (e) => { if (K.down) aim(e); });
    K.mini.el.addEventListener('pointerup', () => { K.down = false; }); K.mini.el.addEventListener('pointercancel', () => { K.down = false; });
    K.go = el('button', { class: 'btn wide ib-go', onclick: () => {
      if (!K.mine || K.sel < 0) return; const i = K.sel; K.sel = -1; K.mine = false; K.smash = { i, t: performance.now() }; K.paint(); vibrate(60); sfx.rattle();
      K.send.cancel(); ctx.live && ctx.live({ k: 'ib-aim', i, smash: 1 });
      ctx.act({ type: 'knock', i }).catch(() => { K.mine = true; K.paint(); });
    } }, 'Pick a block');
    K.paint = () => {
      K.go.disabled = !K.mine || K.sel < 0; K.go.classList.toggle('sp-off', K.go.disabled); K.go.classList.toggle('ready', !K.go.disabled);
      K.go.textContent = K.sel >= 0 && K.mine ? 'SMASH IT!' : K.mine ? 'Pick a block' : 'Wait for your turn';
    };
    box.append(el('div', { class: 'sp gt-ice' }, K.st, el('div', { class: 'ib-wrap' }, K.mini.node, K.how, K.go, K.mood)));
    return K;
  });
  K.ctx = ctx;
  // blocks that vanished since the last view: let them sink on the board
  if (K.v && K.v.seq !== v.seq && v.last) { const now = performance.now(); K.v.grid.forEach((b, i) => { if (b && !v.grid[i]) K.gone[i] = { t: now, hit: i === v.last.i }; }); }
  K.v = v; K.mine = mine;
  if (K.sel >= 0 && !v.grid[K.sel]) K.sel = -1;
  if (!mine) K.sel = -1;
  const steady = v.steady;
  put(K.st, el('b', {}, v.ending ? 'Splash!' : mine ? 'Your turn!' : `${nameOf(ctx, v.current)}'s turn`), el('span', {}, v.ending ? 'The penguin is falling...' : mine ? 'Do not drop the penguin' : 'Watch the TV: he is nervous'));
  put(K.how, mine ? (K.sel >= 0 ? 'Lit up? Now press SMASH.' : 'Slide a finger over the ice to aim.') : '');
  put(K.mood, steady >= 4 ? 'The penguin stands steady.' : steady === 3 ? 'The ice creaks a little...' : steady === 2 ? 'He wobbles! One more could be the last.' : 'He is hanging on!');
  K.paint();
  if (mine && !K.was) vibrate([30, 40, 30]);
  K.was = mine;
  K.mini.kick();
  clearTimeout(K.t); if (!v.finished && !mine && !v.ending && v.current === me) K.t = setTimeout(() => ctx.rerender && ctx.rerender(), Math.max(50, v.busyUntil - ctx.now() + 50));
}
