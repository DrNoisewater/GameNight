// Marble Munchers: phone. Your creature and the marbles near it are drawn on your phone (positions come from the TV over the
// live lane, turned so YOUR creature is always at the bottom) above one giant CHOMP button. Pressing chomps at once on your
// phone and on the TV (live lane) and tells the server (which keeps the cooldown); the button then "recharges".
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen, miniCanvas, clamp } from './arcade3d-common.js';
import { colOf } from './hippos-common.js';

addCss('hp-play-css', `
.hpp { display: flex; flex-direction: column; gap: 8px; }
.hpp-top { display: flex; justify-content: space-between; align-items: baseline; font-size: 15px; color: var(--mint); flex-shrink: 0; }
.hpp .a3-hold { flex-grow: 1.4; }
.hpp-top b { font-family: var(--serif); font-size: 40px; color: var(--gold); line-height: 1; }
.hpp-btn { position: relative; width: 100%; flex: 1 1 0; min-height: 110px; max-height: 260px; margin-bottom: 8px; border: 0; border-radius: 30px; overflow: hidden; color: #10201a; font-family: var(--serif); font-size: 64px; font-weight: 800; letter-spacing: 2px; touch-action: manipulation; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; box-shadow: 0 10px 0 rgba(0,0,0,.35); transition: transform .05s, box-shadow .05s; }
.hpp-btn:active, .hpp-btn.hit { transform: translateY(8px); box-shadow: 0 2px 0 rgba(0,0,0,.35); }
.hpp-btn .cool { position: absolute; left: 0; right: 0; bottom: 0; height: 0; background: rgba(0,0,0,.45); pointer-events: none; }
.hpp-btn span { position: relative; z-index: 1; }
.hpp-btn.off { filter: grayscale(.6); opacity: .6; }
.hpp-chips { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; font-size: 13px; flex-shrink: 0; }
.hpp-chips span { background: var(--panel); border-radius: 999px; padding: 4px 10px; border: 2px solid transparent; }
.hpp-chips span.me { border-color: var(--gold); }
/* bubbly toy button: gloss highlight, bubbles, thick rim */
.hpp-btn { border: 6px solid rgba(255,255,255,.85) !important; box-shadow: 0 10px 0 rgba(6,74,82,.85), 0 18px 26px rgba(0,0,0,.35), inset 0 -10px 0 rgba(0,0,0,.14) !important; color: #fff !important; text-shadow: 0 4px 0 rgba(0,0,0,.28); }
.hpp-btn::before { content: ''; position: absolute; left: 8%; right: 8%; top: 5%; height: 34%; border-radius: 999px; background: linear-gradient(180deg, rgba(255,255,255,.6), rgba(255,255,255,.05)); pointer-events: none; }
.hpp-btn::after { content: ''; position: absolute; right: 9%; bottom: 14%; width: 34px; height: 34px; border-radius: 50%; border: 3px solid rgba(255,255,255,.6); box-shadow: -60px -26px 0 -9px rgba(255,255,255,.4), -150px 10px 0 -5px rgba(255,255,255,.35); pointer-events: none; }
.hpp-btn:active, .hpp-btn.hit { box-shadow: 0 2px 0 rgba(6,74,82,.85), inset 0 -10px 0 rgba(0,0,0,.14) !important; }
.hpp-chips span { border-radius: 999px; background: rgba(8,100,112,.7); border-width: 2px; }
.hpp-top b { text-shadow: 0 3px 0 rgba(6,74,82,.7); }
`);

export function render(app, v, ctx) {
  const P = ctx.players, me = ctx.pid, idx = v.order.indexOf(me);
  if (v.finished) {
    const win = v.winners.includes(me);
    put(app, el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Marble Munchers')),
      el('div', { class: 'hpp-top', style: { margin: '30px 0', flexDirection: 'column', alignItems: 'center', gap: '8px' } },
        el('b', {}, idx < 0 ? 'Game over' : win ? 'You win!' : 'Full marks for effort'), el('span', {}, idx >= 0 ? `You ate ${v.eaten[me]} marbles` : v.resultNote || '')),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'hippos', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Marble Munchers'), el('span', { class: 'muted', style: { fontSize: '13px' } }, idx >= 0 ? v.names[idx] : 'Watching'));
  const K = keepScreen(app, 'hippos', bar, (box) => {
    const K = { until: 0, ctx, marbles: new Map(), ext: [0, 0, 0, 0], ownT: -9999 };
    const top = el('div', { class: 'hpp-top' }), chips = el('div', { class: 'hpp-chips' });
    const cool = el('div', { class: 'cool' }), label = el('span', {}, 'CHOMP!');
    const btn = el('button', { class: 'hpp-btn', 'aria-label': 'Chomp' }, cool, label);
    const mc = miniCanvas({ aspect: 1.15, fit: true, draw: (g, w, h, now) => draw(K, g, w, h, now) });
    const press = (e) => {
      e.preventDefault();
      const now = performance.now();
      if (!K.v || K.idx < 0 || K.v.phase === 'over' || now < K.until) return;
      K.until = now + K.v.cooldownMs + 40;           // a little over the server's cooldown so presses are never wasted
      cool.style.transition = 'none'; cool.style.height = '100%'; void cool.offsetHeight;
      cool.style.transition = `height ${K.v.cooldownMs}ms linear`; cool.style.height = '0';
      btn.classList.add('hit'); setTimeout(() => btn.classList.remove('hit'), 90);
      sfx.flip(); try { navigator.vibrate?.(15); } catch {}
      K.ownT = now; K.ctx.live?.({ k: 'hp', t: 'c', i: K.idx });
      K.ctx.act({ type: 'chomp' }).catch(() => {});
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    ctx.onLive('hp-ph', (d, msg) => {
      if (!d || d.k !== 'hp' || !msg?.tv || !d.m) return;
      const seen = new Set();
      for (const [id, x, y, col] of d.m) { seen.add(id); const o = K.marbles.get(id); if (o) { o.tx = x / 100; o.ty = y / 100; } else K.marbles.set(id, { x: x / 100, y: y / 100, tx: x / 100, ty: y / 100, col }); }
      for (const id of K.marbles.keys()) if (!seen.has(id)) K.marbles.delete(id);
      K.ext = d.e.map(e => e / 10); K.gotAt = performance.now();
    });
    Object.assign(K, { top, chips, btn, label, mc });
    box.append(el('div', { class: 'hpp' }, top, mc.node, btn, chips));
    return K;
  });
  if (idx >= 0 && v.eaten[me] > K.ate) sfx.tick();
  K.ate = idx >= 0 ? v.eaten[me] : 0;
  K.v = v; K.idx = idx; K.ctx = ctx; K.cols = v.order.map((id, i) => colOf(ctx, id, i)); K.mc.kick();
  const col = idx >= 0 ? colOf(ctx, me, idx) : '#666';
  K.btn.style.background = col;
  K.btn.classList.toggle('off', idx < 0);
  K.label.textContent = idx < 0 ? 'Watch the TV' : v.phase === 'ready' ? 'Get ready!' : 'CHOMP!';
  if (v.phase === 'ready') K.marbles.clear();
  put(K.top, el('span', {}, idx >= 0 ? 'You have eaten' : 'Marbles eaten'), el('b', {}, String(idx >= 0 ? v.eaten[me] : v.eatenCount)), el('span', {}, v.phase === 'ready' ? 'Starting…' : `Wave ${Math.max(1, v.wave + 1)}/${v.waves}`));
  put(K.chips, v.order.map((id, i) => el('span', { class: id === me ? 'me' : '' }, `${P.get(id)?.name || '?'} ${v.eaten[id]}`)));
}

const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const MCOL = { [0xe0664a]: '#e0664a', [0x2f86d6]: '#2f86d6', [0xf4b942]: '#f4b942', [0x3fae5f]: '#3fae5f', [0xa45bc8]: '#a45bc8', [0xe86aa8]: '#e86aa8' };
function draw(K, g, w, h, now) {
  const v = K.v; if (!v) return;
  const me = Math.max(0, K.idx), d = DIRS[me], th = Math.PI / 2 - Math.atan2(d[1], d[0]), cs = Math.cos(th), sn = Math.sin(th);
  const R = Math.min(w * 0.3, h * 0.262), cx = w / 2, cy = h * 0.5;
  const P = (x, y) => [cx + (x * cs - y * sn) * R, cy + (x * sn + y * cs) * R];
  // board
  const bg = g.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.05); bg.addColorStop(0, '#8ff4ea'); bg.addColorStop(1, '#2fb4c0');
  g.fillStyle = '#ff8a1f'; g.beginPath(); g.arc(cx, cy, R * 1.1, 0, 7); g.fill();
  g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, R * 1.0, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; for (const r of [0.33, 0.66]) { g.beginPath(); g.arc(cx, cy, R * r, 0, 7); g.stroke(); }
  // creatures: neck + head, mine glows
  for (let i = 0; i < v.order.length; i++) {
    const dir = DIRS[i], e = i === K.idx ? clamp(1 - (now - K.ownT) / 400, 0, 1) > 0 ? ext(now - K.ownT) : 0 : (K.ext[i] || 0), col = K.cols[i];
    const rh = 1.12 - 0.64 * e, b = P(dir[0] * 1.5, dir[1] * 1.5), hd = P(dir[0] * rh, dir[1] * rh);
    g.lineCap = 'round'; g.strokeStyle = col; g.lineWidth = R * 0.2; g.beginPath(); g.moveTo(...b); g.lineTo(...hd); g.stroke();
    g.fillStyle = col; g.beginPath(); g.arc(b[0], b[1], R * 0.28, 0, 7); g.fill();
    const hr = R * 0.19; g.fillStyle = e > 0.55 ? '#3a0f18' : col; g.beginPath(); g.arc(hd[0], hd[1], hr * (1 + e * 0.25), 0, 7); g.fill();
    g.strokeStyle = i === K.idx ? '#fff' : 'rgba(0,0,0,.35)'; g.lineWidth = i === K.idx ? 4 : 2; g.beginPath(); g.arc(hd[0], hd[1], hr * (1 + e * 0.25), 0, 7); g.stroke();
    if (e <= 0.55) { g.fillStyle = '#fff'; for (const s of [-1, 1]) { const ex = hd[0] + (-dir[1] * cs - dir[0] * -sn) * 0, ey = 0; } }
  }
  // marbles
  for (const m of K.marbles.values()) {
    m.x += (m.tx - m.x) * 0.4; m.y += (m.ty - m.y) * 0.4;
    const p = P(m.x, m.y), r = R * 0.095, col = MCOL[m.col] || '#e0664a';
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(p[0] + 1.5, p[1] + 2, r, 0, 7); g.fill();
    g.fillStyle = col; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(p[0] - r * 0.3, p[1] - r * 0.3, r * 0.3, 0, 7); g.fill();
  }
  if (!K.marbles.size) { g.fillStyle = 'rgba(0,0,0,.55)'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.fillText(v.phase === 'ready' ? 'Marbles coming…' : 'Watch the TV', cx, cy + 5); }
  if (K.idx >= 0) { g.fillStyle = '#ffd45a'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText('▼ YOU', 40, h - 10); }
}
// extension of your own neck for a chomp that started `ms` ago (same shape as the TV animation)
function ext(ms) { const k = ms / 1000; if (k < 0.12) return k / 0.12; if (k < 0.2) return 1; if (k < 0.4) return 1 - (k - 0.2) / 0.2; return 0; }
