// Shh! Grandpa's Napping: phone. Your own little bedroom view: Grandpa on his pillow (his eyelids twitch as he gets
// restless) and your mouse's trip along the hall. Tap the wheel to spin; on a space, tap the alarm button the number of
// times shown, one slow press at a time. Each press is held for a breath before the result.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen, miniCanvas } from './arcade3d-common.js';
import { endScreen, nameOf, colorOf, vibrate, S as snd } from './suspense-common.js';

const COL = { red: '#e5484d', blue: '#3e7bfa', green: '#3fb868', yellow: '#f5c542' }, CENTER = { red: 45, blue: 135, green: 225, yellow: 315 };
addCss('sdp-css', `
.sd-top { width: 100%; max-width: 560px; flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; gap: 8px; }
.sd-mood { text-align: center; font-size: 16px; font-weight: 700; color: var(--cream); height: 22px; flex-shrink: 0; }
.sd-meter { display: flex; gap: 5px; justify-content: center; flex-shrink: 0; }
.sd-meter i { width: 38px; height: 10px; border-radius: 6px; background: rgba(255,255,255,.14); }
.sd-meter i.on { background: #6fcf8a; } .sd-meter i.on.hot { background: #f0a53a; } .sd-meter i.on.max { background: #e5484d; }
.sd-ctl { width: 100%; flex-shrink: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; height: clamp(170px, 30vh, 240px); }
.sd-spinner { position: relative; width: min(42vw, 21vh, 180px); height: min(42vw, 21vh, 180px); margin-top: 16px; touch-action: manipulation; }
.sd-spinner::after { content: ''; position: absolute; left: 50%; top: -18px; margin-left: -13px; border: 13px solid transparent; border-top: 30px solid var(--cream); }
.sd-wheel { width: 100%; height: 100%; box-sizing: border-box; border-radius: 50%; border: 6px solid #ffe2a8; box-shadow: 0 8px 24px rgba(0,0,0,.5); outline: 3px dashed rgba(255,226,168,.55); outline-offset: 5px; }
.sd-wheel svg { display: block; width: 100%; height: 100%; border-radius: 50%; }
.sd-wheel-hub { position: absolute; left: 33%; top: 33%; width: 34%; height: 34%; border-radius: 50%; background: var(--cream); color: var(--ink); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 15px; }
.sd-spinner.go .sd-wheel-hub { animation: sdpulse 1s ease-in-out infinite; }
@keyframes sdpulse { 50% { transform: scale(1.18); } }
.sd-alarm { width: min(46vw, 19vh, 180px); height: min(46vw, 19vh, 180px); flex-shrink: 0; border-radius: 50%; border: 0; background: radial-gradient(circle at 40% 30%, #ff7a73, #d9534f 60%, #a32a27); color: #fff; font-size: 28px; font-weight: 800; box-shadow: 0 10px 0 #7b1f1c, 0 16px 30px rgba(0,0,0,.5); touch-action: manipulation; transition: transform .08s, box-shadow .08s, filter .2s; }
.sd-alarm:active, .sd-alarm.down { transform: translateY(8px); box-shadow: 0 2px 0 #7b1f1c; }
.sd-alarm:disabled { filter: grayscale(.7) brightness(.7); }
.sd-need { display: flex; gap: 12px; align-items: center; }
.sd-need i { width: 28px; height: 28px; border-radius: 50%; background: rgba(255,255,255,.18); border: 3px solid rgba(255,255,255,.35); }
.sd-need i.on { background: var(--gold); border-color: #fff; }
.sd-flash { animation: sdflash .9s; } @keyframes sdflash { 0% { background: rgba(229,72,77,.7); } 100% { background: transparent; } }
`);

// the four colour quarters, drawn as SVG (old browsers know no conic gradients)
const WHEEL = `<svg viewBox="-1 -1 2 2"><path fill="${COL.red}" d="M0 0V-1A1 1 0 0 1 1 0Z"/><path fill="${COL.blue}" d="M0 0H1A1 1 0 0 1 0 1Z"/><path fill="${COL.green}" d="M0 0V1A1 1 0 0 1 -1 0Z"/><path fill="${COL.yellow}" d="M0 0H-1A1 1 0 0 1 0 -1Z"/></svg>`;
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const MOOD = ['Grandpa is fast asleep.', 'Grandpa is snoring softly.', 'Grandpa is stirring...', 'His eyelids are twitching!', 'He is about to wake up!'];

function draw(g, w, h, now, K) {
  const v = K.v; if (!v) return;
  const stir = v.stir, wake = K.wakeAt && now - K.wakeAt < 1600, wk = wake ? 1 - (now - K.wakeAt) / 1600 : 0;
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#1a1540'); sky.addColorStop(1, '#3d2d5c'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 14; k++) { const tw = 0.4 + 0.6 * Math.abs(Math.sin(now / 900 + k * 1.7)); g.fillStyle = `rgba(255,246,210,${tw * 0.85})`; const sx = (k * 97 % 100) / 100 * w, sy = (k * 53 % 40) / 100 * h; g.fillRect(sx, sy, 2.5, 2.5); g.fillRect(sx - 3, sy + 0.5, 8.5, 1.2); }
  const lg = g.createRadialGradient(w * 0.12, h * 0.34, 4, w * 0.12, h * 0.34, w * 0.38); lg.addColorStop(0, 'rgba(255,196,110,.5)'); lg.addColorStop(1, 'rgba(255,196,110,0)'); g.fillStyle = lg; g.fillRect(0, 0, w, h); // bedside lamp glow
  g.fillStyle = '#f7efc0'; g.beginPath(); g.arc(w * 0.84, h * 0.2, 16, 0, 7); g.fill(); g.fillStyle = '#2f2552'; g.beginPath(); g.arc(w * 0.84 + 7, h * 0.2 - 3, 14, 0, 7); g.fill();
  const bh = h * 0.78, cx = w * 0.5, cy = h * 0.38;
  // bed, pillow, blanket
  g.fillStyle = '#7a4a2a'; rr(g, w * 0.08, h * 0.2, w * 0.84, bh * 0.8, 16); g.fill();
  g.fillStyle = '#fffaf0'; rr(g, w * 0.22, h * 0.2, w * 0.56, h * 0.38, 22); g.fill();
  const sh = wake ? Math.sin(now / 30) * 3 * wk : 0;
  g.save(); g.translate(cx + sh, cy);
  g.fillStyle = '#f0b894'; g.beginPath(); g.ellipse(0, 0, w * 0.17, h * 0.17, 0, 0, 7); g.fill();
  g.fillStyle = '#f4f1e6'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * w * 0.17, -h * 0.03, w * 0.04, h * 0.065, s * 0.3, 0, 7); g.fill(); }
  g.fillStyle = '#e49b78'; g.beginPath(); g.ellipse(0, h * 0.015, w * 0.045, h * 0.05, 0, 0, 7); g.fill();
  g.fillStyle = '#ffd3d3'; for (const s of [-1, 1]) { g.globalAlpha = .6; g.beginPath(); g.arc(s * w * 0.11, h * 0.03, w * 0.025, 0, 7); g.fill(); g.globalAlpha = 1; }
  // eyes: closed, twitching, a crack open, wide awake
  const open = wake ? 1 : stir >= 4 ? 0.28 + 0.18 * Math.sin(now / 160) ** 2 : stir === 3 ? 0.1 * (Math.sin(now / 200) > 0.6 ? 1 : 0) : 0;
  for (const s of [-1, 1]) {
    const ex = s * w * 0.07, ey = -h * 0.035;
    if (open > 0.05) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, ey, w * 0.032, h * 0.04 * open + 1, 0, 0, 7); g.fill(); g.fillStyle = '#222'; g.beginPath(); g.arc(ex, ey, Math.max(1.5, w * 0.012 * open), 0, 7); g.fill(); }
    else { g.strokeStyle = '#4a3326'; g.lineWidth = 3; g.beginPath(); g.arc(ex, ey - 2, w * 0.03, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
    g.strokeStyle = '#f4f1e6'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(ex - w * 0.035, ey - h * 0.055 - (stir >= 3 ? 3 : 0) - wk * 6); g.lineTo(ex + w * 0.035, ey - h * 0.05 + (stir >= 3 ? s * 3 : 0)); g.stroke();
  }
  g.fillStyle = '#f4f1e6'; g.beginPath(); g.ellipse(-w * 0.045, h * 0.06, w * 0.06, h * 0.025, 0.2, 0, 7); g.ellipse(w * 0.045, h * 0.06, w * 0.06, h * 0.025, -0.2, 0, 7); g.fill();
  if (wake) { g.fillStyle = '#7a2a2a'; g.beginPath(); g.ellipse(0, h * 0.11, w * 0.035, h * 0.03 * (0.6 + wk), 0, 0, 7); g.fill(); }
  // night cap
  g.fillStyle = '#4a7bd0'; g.beginPath(); g.moveTo(-w * 0.15, -h * 0.1); g.quadraticCurveTo(0, -h * 0.34, w * 0.16, -h * 0.12); g.quadraticCurveTo(w * 0.22, -h * 0.2, w * 0.2, -h * 0.02); g.lineTo(-w * 0.15, -h * 0.07); g.closePath(); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(w * 0.2, -h * 0.02, 8, 0, 7); g.fill();
  g.restore();
  g.fillStyle = '#4a7bd0'; rr(g, w * 0.1, h * 0.5, w * 0.8, h * 0.28, 16); g.fill(); g.fillStyle = '#f5c542'; g.fillRect(w * 0.1, h * 0.54, w * 0.8, 8);
  g.save(); rr(g, w * 0.1, h * 0.5, w * 0.8, h * 0.28, 16); g.clip(); const qs = w * 0.1; for (let a = 0; a < 8; a++) for (let b = 0; b < 3; b++) { if ((a + b) % 2) continue; g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(w * 0.1 + a * qs, h * 0.6 + b * qs * 0.8, qs, qs * 0.8); } g.restore();
  g.save(); g.beginPath(); rr(g, w * 0.1, h * 0.5, w * 0.8, h * 0.28, 16); g.clip(); g.fillStyle = 'rgba(0,0,0,.14)'; g.beginPath(); g.ellipse(cx, h * 0.5 + Math.sin(now / 700) * 2, w * 0.42, 14 + Math.sin(now / 700) * 2, 0, 0, 7); g.fill(); g.restore();
  // snore Zs: bigger the more restless he is
  if (!wake) for (let k = 0; k < 3; k++) { const ph = ((now / (2200 - stir * 250)) + k / 3) % 1; g.globalAlpha = (1 - ph) * 0.9; g.fillStyle = '#fff'; g.font = `800 ${14 + ph * 14 + stir * 3}px sans-serif`; g.fillText('Z', w * 0.62 + ph * 26, h * 0.22 - ph * 36); }
  g.globalAlpha = 1;
  if (wake) { g.fillStyle = `rgba(229,72,77,${0.55 * wk})`; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '800 38px sans-serif'; g.textAlign = 'center'; g.fillText('HE WOKE UP!', cx, h * 0.12 + (1 - wk) * -6); g.textAlign = 'left'; }
  // the hall: tiny strip with every mouse
  const y0 = h * 0.83, x0 = w * 0.06, ww = w * 0.88;
  g.fillStyle = 'rgba(0,0,0,.35)'; rr(g, x0 - 6, y0 - 14, ww + 12, 30, 15); g.fill();
  v.path.forEach((p, i) => { g.fillStyle = COL[p.color]; g.globalAlpha = 0.75; g.fillRect(x0 + (i + 0.5) / 24 * ww - 2.5, y0 - 3, 5, 6); }); g.globalAlpha = 1;
  g.fillStyle = '#fff'; g.font = '700 11px sans-serif'; g.fillText('start', x0 - 2, y0 + 26); g.textAlign = 'right'; g.fillText('fridge', x0 + ww + 2, y0 + 26); g.textAlign = 'left';
  for (const id of v.order) { const k = K.shown[id] = K.shown[id] == null ? v.pos[id] : K.shown[id] + (v.pos[id] - K.shown[id]) * 0.08; g.fillStyle = colorOf(K.ctx, id); g.strokeStyle = '#fff'; g.lineWidth = id === K.ctx.pid ? 3 : 1.5; g.beginPath(); g.arc(x0 + k / 24 * ww, y0 - (id === K.ctx.pid ? 1 : 0), id === K.ctx.pid ? 9 : 6.5, 0, 7); g.fill(); g.stroke(); }
}

export function render(app, v, ctx) {
  const me = ctx.pid, mine = !v.finished && !v.ending && v.current === me;
  if (v.finished) return endScreen(app, v, ctx, "Grandpa's Napping", 'sleepydad');
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, "Grandpa's Napping"), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.pos[me] != null ? `Space ${v.pos[me]} / ${v.fridge}` : 'Watching'));
  const K = keepScreen(app, 'sleepydad', bar, (box) => {
    const K = { rot: 0, last: 0, shown: {}, ctx, v: null };
    K.st = el('div', { class: 'sp-st' }); K.mood = el('div', { class: 'sd-mood' }); K.meter = el('div', { class: 'sd-meter' }, Array.from({ length: 5 }, () => el('i')));
    K.mini = miniCanvas({ aspect: 1.2, fit: true, draw: (g, w, h, now) => draw(g, w, h, now, K) });
    K.wheel = el('div', { class: 'sd-wheel', html: WHEEL }); K.hub = el('div', { class: 'sd-wheel-hub' }, 'TAP');
    K.spinner = el('div', { class: 'sd-spinner', onclick: () => {
      if (!K.canSpin) return; K.canSpin = false; K.paint(); vibrate(30); sfx.rattle();
      K.wheel.style.transition = 'transform .4s ease-in'; K.rot += 90; K.wheel.style.transform = `rotate(${K.rot}deg)`;
      ctx.act({ type: 'spin' }).catch(() => { K.canSpin = true; K.paint(); });
    } }, K.wheel, K.hub);
    K.dots = el('div', { class: 'sd-need' });
    K.alarm = el('button', { class: 'sd-alarm', onclick: () => {
      if (!K.canPress || K.pending) return; K.pending = true; K.paint();
      snd.alarm(); vibrate(25); ctx.live && ctx.live({ k: 'sd-press' });
      setTimeout(() => { ctx.act({ type: 'press' }).catch(() => {}).then(() => { K.pending = false; K.paint(); }); }, 800);
    } }, 'PRESS');
    K.spinBox = el('div', { class: 'sd-ctl' }, K.spinner); K.pressBox = el('div', { class: 'sd-ctl' }, K.dots, K.alarm);
    K.paint = () => {
      const v = K.v, spin = K.mine && v.phase === 'spin', press = K.mine && v.phase === 'press';
      K.spinBox.style.display = v.phase === 'spin' || !K.mine ? 'flex' : 'none'; K.pressBox.style.display = press ? 'flex' : 'none';
      K.spinner.classList.toggle('go', !!(spin && K.canSpin)); K.spinner.style.opacity = spin || K.animating ? 1 : 0.45;
      K.alarm.disabled = !K.canPress || K.pending; K.alarm.classList.toggle('down', !!K.pending);
      K.alarm.textContent = K.pending ? '...' : K.canPress ? 'PRESS' : 'Shhh';
      put(K.dots, Array.from({ length: v.need }, (_, i) => el('i', { class: i < v.done ? 'on' : '' })));
    };
    box.append(el('div', { class: 'sp gt-sleepy' }, K.st, el('div', { class: 'sd-top' }, K.mini.node, K.meter, K.mood), K.spinBox, K.pressBox));
    return K;
  });
  K.ctx = ctx; K.v = v; K.mine = mine;
  const phase = v.phase, now = ctx.now();
  K.canSpin = mine && phase === 'spin' && now >= v.busyUntil - 300 && !K.animating;
  K.canPress = mine && phase === 'press' && now >= v.busyUntil - 500;
  const ev = v.event;
  if (ev && ev.seq !== K.evSeen) {
    const first = K.evSeen == null; K.evSeen = ev.seq;
    if (!first && ev.type === 'move') { // the wheel lands on the colour the server picked
      const want = (360 - CENTER[ev.color]) % 360, d = ((want - K.rot) % 360 + 360) % 360;
      K.rot += 360 * 4 + d; K.wheel.style.transition = 'transform 2s cubic-bezier(.12,.7,.18,1)'; K.wheel.style.transform = `rotate(${K.rot}deg)`;
      K.hub.textContent = ev.color.toUpperCase(); K.animating = true; clearTimeout(K.at); K.at = setTimeout(() => { K.animating = false; if (K.v) K.paint(); }, 2100); snd.ding();
      if (ev.by === me) vibrate([30, 60, 30]);
    } else if (!first && ev.type === 'wake') { K.wakeAt = performance.now(); snd.wake(); if (ev.by === me) vibrate([120, 60, 220]); else vibrate(60); }
    else if (!first && ev.type === 'press' && ev.by === me) vibrate(15);
  }
  if (!K.animating) K.hub.textContent = mine && phase === 'spin' ? 'TAP' : 'SPIN';
  const col = v.current ? colorOf(ctx, v.current) : '#fff';
  put(K.st, el('b', {}, v.ending ? 'Made it to the fridge!' : mine ? (phase === 'spin' ? 'Your turn: tap the wheel' : `Press the alarm ${v.need - v.done} more time${v.need - v.done === 1 ? '' : 's'}`) : `${nameOf(ctx, v.current)} is ${phase === 'spin' ? 'spinning' : 'tiptoeing'}`),
    el('span', {}, mine ? (phase === 'spin' ? 'Its colour = the next space you tiptoe to' : 'One slow press at a time. Do not wake him!') : 'Shhh. Wait for your turn.'));
  K.st.style.color = mine ? '' : col; K.st.firstChild.style.color = mine ? '' : col;
  K.meter.childNodes.forEach((n, i) => { n.className = i <= v.stir ? `on${v.stir >= 4 ? ' max' : v.stir >= 3 ? ' hot' : ''}` : ''; });
  put(K.mood, MOOD[v.stir]);
  K.paint();
  K.mini.kick();
  if (mine && !K.was) vibrate([30, 40, 30]);
  K.was = mine;
  clearTimeout(K.t); const wait = v.busyUntil - ctx.now() - 480; if ((mine || v.current === me) && wait > 0) K.t = setTimeout(() => ctx.rerender && ctx.rerender(), wait + 20);
}
