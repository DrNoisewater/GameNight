// Cheese Chase: phone. The whole track is drawn on your phone (the same oval as the TV): tap ROLL, the die tumbles in the
// middle, your mouse hops tile by tile and you see what you landed on. On your turn the next six spaces are numbered, so you
// can see what each roll would do. When you spring the trap you pick the rival to catch.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen, miniCanvas, clamp } from './arcade3d-common.js';
import { endScreen, nameOf, colorOf, pillRow, vibrate, S as snd } from './suspense-common.js';
import { N, drawTile, drawDie, PART_LABEL } from './mousetrap-common.js';

addCss('mtp-css', `
.mt-targets { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; width: 100%; }
.mt-targets .btn { min-height: 48px; margin: 0; padding: 6px 8px; font-size: 17px; white-space: nowrap; overflow: hidden; display: flex; align-items: center; justify-content: center; gap: 12px; }
.mt-targets i { width: 22px; height: 22px; border-radius: 50%; display: inline-block; }
.sp .mt-roll { width: 100%; min-height: clamp(64px, 12vh, 96px); margin: 0 0 6px; font-size: 30px; font-family: var(--serif); letter-spacing: 1px; }
.mt-line { text-align: center; font-size: 16px; font-weight: 700; line-height: 20px; height: 40px; overflow: hidden; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
`);
const SPACE = { plain: 'A quiet space', cheese: 'Cheese!', build: 'A build space', trap: 'A trap space', wheel: 'The cheese wheel' };
const PARTS = ['crank', 'boot', 'bucket', 'ball', 'slide', 'cage'];
const A = 5.4, B = 3.3;
const slotXY = (k) => { const th = Math.PI / 2 - (((k % N) + N) % N) * 2 * Math.PI / N; return [Math.cos(th) * A, Math.sin(th) * B]; };

export function render(app, v, ctx) {
  const me = ctx.pid, turn = !v.finished && v.current === me, busy = ctx.now() < v.busyUntil, mine = turn && !busy;
  if (v.finished && ctx.now() > v.busyUntil) return endScreen(app, v, ctx, 'Cheese Chase', 'mousetrap');
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Cheese Chase'), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.cheese[me] != null ? `Cheese: ${v.cheese[me]}${v.caged[me] ? ' · caged' : ''}` : 'Watching'));
  const K = keepScreen(app, 'mousetrap', bar, (box) => {
    const K = { anim: null, seen: null, rolling: 0, ctx, mice: {} };
    K.st = el('div', { class: 'sp-st' }); K.line = el('div', { class: 'mt-line' }); K.main = el('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', width: '100%', flexShrink: '0' } }); K.pills = el('div');
    K.mc = miniCanvas({ aspect: 1.45, fit: true, draw: (g, w, h, now) => draw(K, g, w, h, now) });
    box.append(el('div', { class: 'sp gt-cheese' }, K.st, K.mc.node, K.line, K.main, K.pills)); return K;
  });
  if (v.finished) { clearTimeout(K.tf); K.tf = setTimeout(() => ctx.rerender && ctx.rerender(), Math.max(50, v.busyUntil - ctx.now() + 60)); }
  K.ctx = ctx; K.v = v; K.me = me; K.mine = mine; K.busy = busy;
  const ev = v.event, T = v.timing || { roll: 1750, hop: 400, land: 1500 };
  // a new move: start the same show the TV plays (die tumbles, then the mouse hops tile by tile)
  if (K.seen === null) K.seen = ev ? ev.seq : 0;
  if (ev && ev.seq !== K.seen) {
    if (ev.type === 'move') { K.anim = { ...ev, t0: performance.now() }; K.rolling = 0; if (ev.by !== me) sfx.tick(); else if (ev.space === 'cheese') setTimeout(snd.ding, T.roll + ev.roll * T.hop); }
    if (ev.type === 'trap') { snd.boing(); if (ev.target === me) vibrate([100, 60, 200]); }
    K.seen = ev.seq;
  }
  K.T = T;
  const last = ev && ev.type === 'move' ? `${nameOf(ctx, ev.by)} rolled ${ev.roll}: ${SPACE[ev.space] || ''}${ev.note && ev.note !== SPACE[ev.space] && !String(SPACE[ev.space] || '').startsWith(ev.note.replace('!', '')) ? ' · ' + ev.note : ''}` : ev && ev.type === 'trap' ? `${nameOf(ctx, ev.by)} caught ${nameOf(ctx, ev.target)}!` : 'Collect cheese, build the contraption.';
  const showing = K.anim && performance.now() - K.anim.t0 < T.roll + K.anim.roll * T.hop + T.land;
  put(K.line, showing ? '…' : last);
  if (showing) { clearTimeout(K.tl); K.tl = setTimeout(() => ctx.rerender && ctx.rerender(), T.roll + K.anim.roll * T.hop + T.land - (performance.now() - K.anim.t0) + 60); }
  if (v.phase === 'trap' && turn && !busy) {
    put(K.st, el('b', {}, 'Spring the trap!'), el('span', {}, 'Pick who gets caught'));
    put(K.main, el('div', { class: 'mt-targets' }, v.canTrap.map(id => el('button', { class: 'btn wide', onclick: () => { snd.alarm(); vibrate(60); ctx.act({ type: 'trigger', target: id }).catch(() => {}); } }, el('i', { style: { background: colorOf(ctx, id) } }), nameOf(ctx, id))),
      el('button', { class: 'btn ghost wide', onclick: () => ctx.act({ type: 'pass' }).catch(() => {}) }, 'Not now')));
  } else {
    put(K.st, el('b', {}, mine ? 'Your turn: roll!' : turn ? 'Watch your mouse…' : v.finished ? 'And that is the game!' : `${nameOf(ctx, v.current)} is up`), el('span', {}, mine ? 'The numbers show where each roll would land' : v.finished ? 'Results coming up on the TV' : 'Follow the action on the TV'));
    const btn = el('button', { class: 'btn wide mt-roll', onclick: () => { if (!K.mine || K.rolling) return; K.rolling = performance.now(); sfx.rattle(); vibrate(40); ctx.act({ type: 'roll' }).catch(() => { K.rolling = 0; }); } }, 'ROLL THE DIE');
    btn.disabled = !mine; btn.classList.toggle('sp-off', !mine);
    put(K.main, btn);
  }
  put(K.pills, pillRow(v, ctx, id => v.cheese[id]));
  if (mine && !K.was) vibrate(30);
  K.was = mine;
  clearTimeout(K.t); if (turn && busy) K.t = setTimeout(() => ctx.rerender && ctx.rerender(), Math.max(50, v.busyUntil - ctx.now() + 50));
  K.mc.kick();
}

function draw(K, g, w, h, now) {
  const v = K.v; if (!v) return;
  const T = K.T || { roll: 1750, hop: 400, land: 1500 };
  const sc = Math.min(w / (2 * A + 1.9), h / (2 * B + 1.9)), cx = w / 2, cy = h / 2, P = (k) => { const [x, z] = slotXY(k); return [cx + x * sc, cy + z * sc]; }, ts = sc * 1.05;
  // board
  g.fillStyle = '#7a4a22'; g.beginPath(); g.ellipse(cx, cy, (A + 1.0) * sc, (B + 1.0) * sc, 0, 0, 7); g.fill();
  g.save(); g.beginPath(); g.ellipse(cx, cy, (A + 0.85) * sc, (B + 0.85) * sc, 0, 0, 7); g.clip(); // red and cream gingham cloth
  const gs = sc * 0.5; g.fillStyle = '#fff4dc'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(214,64,58,.55)';
  for (let yy = 0; yy < h; yy += gs * 2) g.fillRect(0, yy, w, gs); for (let xx = 0; xx < w; xx += gs * 2) g.fillRect(xx, 0, gs, h); g.restore();
  g.fillStyle = '#244a78'; g.beginPath(); g.ellipse(cx, cy, (A - 0.9) * sc, (B - 0.9) * sc, 0, 0, 7); g.fill(); // blueprint
  g.strokeStyle = 'rgba(190,225,255,.2)'; g.lineWidth = 1; g.save(); g.beginPath(); g.ellipse(cx, cy, (A - 0.9) * sc, (B - 0.9) * sc, 0, 0, 7); g.clip();
  for (let xx = cx % gs; xx < w; xx += gs) { g.beginPath(); g.moveTo(xx, 0); g.lineTo(xx, h); g.stroke(); } for (let yy = cy % gs; yy < h; yy += gs) { g.beginPath(); g.moveTo(0, yy); g.lineTo(w, yy); g.stroke(); } g.restore();
  // spaces
  const an = K.anim, elapsed = an ? now - an.t0 : 1e9, d = an ? (an.to - an.from + N) % N : 0;
  const hopping = an && elapsed > T.roll && elapsed < T.roll + d * T.hop + T.land;
  for (let k = 0; k < N; k++) { const [x, y] = P(k), s = k === v.wheel ? ts * 1.45 : ts; g.save(); g.translate(x, y); g.beginPath(); g.rect(-s / 2, -s / 2, s, s); g.clip(); g.translate(-x, -y); drawTile(g, v.types[k], x, y, s); g.restore(); }
  // the numbers: where each roll would take you
  if (K.mine && v.phase === 'roll' && !an) {
    const from = v.pos[K.me];
    for (let n = 1; n <= 6; n++) { const [x, y] = P(from + n); g.fillStyle = 'rgba(26,42,34,.82)'; g.beginPath(); g.arc(x + ts * 0.3, y - ts * 0.3, ts * 0.22, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `bold ${Math.round(ts * 0.3)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), x + ts * 0.3, y - ts * 0.3 + 1); }
  }
  // mice
  const mice = v.order.map((id, i) => {
    let pos = v.pos[id];
    if (an && an.by === id && !v.caged[id]) pos = an.from + clamp((elapsed - T.roll) / T.hop, 0, d);
    return { id, i, pos };
  });
  for (const m of mice) {
    const [x0, y0] = P(Math.floor(m.pos)), [x1, y1] = P(Math.floor(m.pos) + 1), f = m.pos - Math.floor(m.pos);
    const off = [[-.28, -.22], [.28, -.22], [-.28, .22], [.28, .22]][m.i % 4];
    const hop = an && an.by === m.id && hopping && f > 0 && f < 1 ? Math.sin(f * Math.PI) * ts * 0.25 : 0;
    const x = x0 + (x1 - x0) * f + off[0] * ts, y = y0 + (y1 - y0) * f + off[1] * ts - hop, col = colorOf(K.ctx, m.id), r = ts * 0.26;
    if (v.caged[m.id] && !(an && an.type === 'trap')) { g.strokeStyle = '#8a8f98'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r * 1.5, 0, 7); g.stroke(); for (let a = 0; a < 4; a++) { g.beginPath(); g.moveTo(x - r * 1.5 + a * r, y - r * 1.5); g.lineTo(x - r * 1.5 + a * r, y + r * 1.5); g.stroke(); } }
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x, y + r * 0.9 + hop, r, r * 0.4, 0, 0, 7); g.fill();
    g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.beginPath(); g.arc(x - r * 0.7, y - r * 0.8, r * 0.45, 0, 7); g.arc(x + r * 0.7, y - r * 0.8, r * 0.45, 0, 7); g.fill();
    g.fillStyle = '#ffb6c1'; g.beginPath(); g.arc(x - r * 0.7, y - r * 0.8, r * 0.25, 0, 7); g.arc(x + r * 0.7, y - r * 0.8, r * 0.25, 0, 7); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.1, r * 0.12, 0, 7); g.arc(x + r * 0.3, y - r * 0.1, r * 0.12, 0, 7); g.fill();
    if (m.id === K.me) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r * 1.25, 0, 7); g.stroke(); }
  }
  // middle: contraption progress, and the die
  const parts = v.parts, py = cy + sc * 0.95;
  g.font = `700 ${Math.round(sc * 0.36)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  PARTS.forEach((p, i) => { const x = cx + ((i % 3) - 1) * sc * 2.1, y = py + Math.floor(i / 3) * sc * 0.78, on = parts.includes(p); g.fillStyle = on ? '#f4b942' : 'rgba(255,255,255,.14)'; g.beginPath(); g.roundRect ? g.roundRect(x - sc * 0.95, y - sc * 0.3, sc * 1.9, sc * 0.6, sc * 0.2) : g.rect(x - sc * 0.95, y - sc * 0.3, sc * 1.9, sc * 0.6); g.fill(); g.fillStyle = on ? '#1a2a22' : 'rgba(255,255,255,.55)'; g.fillText(PART_LABEL[p], x, y + 1); });
  const ds = sc * 1.6, dy = cy - sc * 0.85;
  const rollingNow = (an && elapsed < T.roll) || (K.rolling && now - K.rolling < 6000 && !an);
  let face = v.roll || null;
  if (an && elapsed < T.roll) face = elapsed > T.roll - 450 ? an.roll : 1 + Math.floor(now / 70) % 6;
  else if (K.rolling && !an) face = 1 + Math.floor(now / 70) % 6;
  if (face && (rollingNow || an || v.roll)) {
    g.save(); g.translate(cx, dy); if (rollingNow && face !== (an && an.roll)) g.rotate(Math.sin(now / 60) * 0.5); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 10;
    g.beginPath(); g.rect(-ds / 2, -ds / 2, ds, ds); g.clip(); drawDie(g, face, 0, 0, ds); g.restore();
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.strokeRect(cx - ds / 2, dy - ds / 2, ds, ds);
  }
}
