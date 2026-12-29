// Tumble Tower: phone. You see the tower (same viewpoint as the TV), drawn on a canvas.
// 1. Touch the tower and slide your finger to choose a block end (gold glow); the arrows fine-tune it.
// 2. Drag the big handle across SLOWLY: the block slides out of the tower right on your phone and on the TV. The tower
//    shakes and the bar turns amber/red when you are rushing or jerking. (Server decides the real wobble from the timing.)
// 3. Tap a free glowing spot on top to place the block.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen, throttle, clamp, miniCanvas, nudgeRow } from './arcade3d-common.js';

addCss('st-play-css', `
.stp { display: flex; flex-direction: column; gap: 8px; }
.stp-st { text-align: center; flex-shrink: 0; } .stp-st b { display: block; font-family: var(--serif); font-size: 21px; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .stp-st span { display: block; font-size: 14px; line-height: 18px; color: var(--mint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.stp-foot { flex-shrink: 0; height: 180px; display: flex; flex-direction: column; justify-content: flex-end; gap: 8px; padding-bottom: 4px; }
.stp .a3-nudge button { min-height: 44px; }
.stp-hint { text-align: center; font-size: 16px; font-weight: 700; color: var(--cream); line-height: 20px; height: 20px; }
.stp-slide { position: relative; height: 68px; flex-shrink: 0; border-radius: 34px; background: rgba(255,255,255,.08); box-shadow: inset 0 0 0 2px var(--line); touch-action: none; user-select: none; -webkit-user-select: none; overflow: hidden; }
.stp-slide .fill { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: #5bb07a; opacity: .55; }
.stp-slide .grip { position: absolute; top: 3px; left: 7px; width: 56px; height: 56px; border-radius: 50%; background: var(--gold); box-shadow: 0 6px 14px rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; font-size: 30px; color: #4a2c0e; font-weight: 900; }
.stp-slide .lbl { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 16px; font-weight: 700; color: var(--cream); pointer-events: none; padding-left: 80px; }
.stp-slide.off { opacity: .35; }
.stp-place { display: flex; gap: 8px; }
.stp-place button { flex: 1; min-height: 76px; font-size: 20px; font-weight: 800; }
.stp-wob { height: 12px; border-radius: 8px; background: rgba(255,255,255,.12); overflow: hidden; }
.stp-wob i { display: block; height: 100%; width: 4%; border-radius: 8px; background: #5bb07a; }
/* wooden den styling: plank track, turned-wood grip, block buttons */
.stp-slide { background: repeating-linear-gradient(90deg, rgba(0,0,0,.06) 0 3px, transparent 3px 11px), linear-gradient(180deg, #7a4d27, #5a3718); box-shadow: inset 0 4px 10px rgba(0,0,0,.5), 0 4px 0 rgba(20,10,3,.7); border: 3px solid #3a230f; }
.stp-slide .grip { background: radial-gradient(circle at 36% 30%, #ffe0ab, var(--gold) 55%, #8a5520); border: 2px solid #5a3412; box-shadow: 0 5px 0 #3a230f, 0 8px 14px rgba(0,0,0,.45); }
.stp-slide .fill { background: linear-gradient(180deg, #e8b568, #c58a4c); opacity: .6; }
.stp-wob { height: 14px; background: #2a190c; border: 2px solid #6b4426; box-shadow: inset 0 2px 4px rgba(0,0,0,.5); }
.stp-place button, .a3-nudge button { background: linear-gradient(180deg, #e3b97c, #b98a54) !important; color: #3a230f !important; border: 2px solid #6b4426 !important; box-shadow: 0 5px 0 #4a2d14, inset 0 2px 0 rgba(255,255,255,.4); text-shadow: 0 1px 0 rgba(255,255,255,.35); }
.stp-place button:active, .a3-nudge button:active { transform: translateY(4px); box-shadow: 0 1px 0 #4a2d14; background: linear-gradient(180deg, #d4a869, #a97a44) !important; }
.stp-place button:disabled { opacity: .45; }
.stp-st b { text-shadow: 0 3px 0 rgba(30,16,6,.7); }
`);

const SLOW = 1800;
const BHU = 0.62;                 // block height in block widths
const C = { top: '#f1d8a8', top2: '#e3c28a', long: '#c99a62', long2: '#b98a54', end: '#a9783e', end2: '#98693a', hole: '#2a190c', line: 'rgba(60,35,10,.55)' };
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map(x => Math.round(clamp(x * f, 0, 255))); return `rgb(${c})`; };

let fallSeq = null;
export function render(app, v, ctx) {
  const P = ctx.players, me = ctx.pid, playing = v.order.includes(me);
  if (v.finished) {
    if (v.loser != null && v.seq !== fallSeq) { fallSeq = v.seq; sfx.boom(); }
    put(app, el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Tumble Tower')),
      el('div', { class: 'stp-st', style: { margin: '30px 0' } },
        el('b', {}, v.loser == null ? 'No safe blocks left' : v.solo ? `${v.pulls[me] || 0} block${v.pulls[me] === 1 ? '' : 's'} pulled` : v.loser === me ? 'You toppled it!' : `${P.get(v.loser)?.name || '?'} toppled it`), el('span', {}, v.resultNote || '')),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'stacktower', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Tumble Tower'), el('span', { class: 'muted', style: { fontSize: '13px' } }, playing ? `Pulled: ${v.pulls[me]}` : 'Watching'));
  const K = keepScreen(app, 'stacktower', bar, (box) => {
    const K = { sel: null, p: 0, wob: 0, wobShown: 0, other: { layer: -1, slot: -1, p: 0, w: 0, at: 0 }, v: null, ctx };
    const st = el('div', { class: 'stp-st' }), hint = el('div', { class: 'stp-hint' }), place = el('div', { class: 'stp-place' });
    const wob = el('div', { class: 'stp-wob' }, el('i'));
    const grip = el('div', { class: 'grip' }, '→'), fill = el('div', { class: 'fill' }), lbl = el('div', { class: 'lbl' }, '');
    const slide = el('div', { class: 'stp-slide off' }, fill, grip, lbl);
    const sendSel = throttle(() => K.sel && K.ctx.act({ type: 'select', layer: K.sel.layer, slot: K.sel.slot }).catch(() => {}), 150);
    const sendLive = throttle((d) => K.ctx.live?.({ k: 'st', ...d }), 50);
    K.sendLive = sendLive;

    // ---- the picture of the tower ---------------------------------------------------------------------------
    const mc = miniCanvas({ aspect: 0.8, fit: true, draw: (g, w, h, now) => draw(K, g, w, h, now) });
    K.mc = mc;
    const legalAt = (L, s) => { const v = K.v; return v && L < v.layers.length - (v.layers[v.layers.length - 1].filter(Boolean).length >= 3 ? 1 : 2) && v.layers[L][s] && v.layers[L].filter(Boolean).length >= 2; };
    K.legalAt = legalAt;
    K.choose = (layer, slot, quiet) => {
      if (K.sel && K.sel.layer === layer && K.sel.slot === slot) return;
      K.sel = { layer, slot }; if (!quiet) sfx.tick(); K.reset(); sendLive({ t: 'sel', layer, slot, p: 0, w: 0 });
    };
    const pick = (e) => {
      const v = K.v; if (!K.mine || v.phase !== 'pick' || K.busy || K.dragging) return;
      const [x, y] = mc.toLocal(e); let best = null, bd = 1e9;
      for (let L = 0; L < v.layers.length; L++) for (let s = 0; s < 3; s++) if (legalAt(L, s)) {
        const c = K.geo.endCenter(L, s), d = Math.hypot(c[0] - x, (c[1] - y) * 1.3);
        if (d < bd) { bd = d; best = [L, s]; }
      }
      if (best && bd < 70) K.choose(best[0], best[1]);
    };
    let touch = false;
    mc.canvas.addEventListener('pointerdown', (e) => {
      const v = K.v; if (!v || !K.mine) return;
      if (v.phase === 'place') {
        const [x, y] = mc.toLocal(e); let best = null, bd = 1e9;
        for (const s of v.free) { const c = K.geo.topCenter(K.v.layers.length - 1, s), d = Math.hypot(c[0] - x, c[1] - y); if (d < bd) { bd = d; best = s; } }
        if (best != null && bd < 80) K.place(best);
        return;
      }
      touch = true; try { mc.canvas.setPointerCapture(e.pointerId); } catch {} pick(e);
    });
    mc.canvas.addEventListener('pointermove', (e) => { if (touch) pick(e); });
    const endTouch = () => { if (touch) { touch = false; sendSel(); } };
    mc.canvas.addEventListener('pointerup', endTouch); mc.canvas.addEventListener('pointercancel', endTouch);
    K.place = (s) => { sfx.tick(); K.ctx.act({ type: 'place', slot: s }).catch(() => {}); };

    // ---- the slide --------------------------------------------------------------------------------------------
    let drag = null;
    const w = () => slide.clientWidth - 76;
    K.reset = () => { drag = null; K.dragging = false; K.p = 0; K.wob = 0; grip.style.left = '7px'; fill.style.width = '0'; };
    const paintWob = (x) => { const wi = wob.firstChild; wi.style.width = `${Math.round(clamp(x / 1.3, 0.04, 1) * 100)}%`; const col = x > 0.8 ? '#e0664a' : x > 0.35 ? '#e6b85c' : '#5bb07a'; wi.style.background = col; fill.style.background = col; return col; };
    K.paintWob = paintWob;
    slide.addEventListener('pointerdown', (e) => {
      if (!K.canPull || !K.sel) return;
      try { slide.setPointerCapture(e.pointerId); } catch {}
      drag = { x0: e.clientX, y0: e.clientY, t0: 0, last: null, speeds: [], wander: 0, jit: 0 }; K.dragging = true;
      e.preventDefault();
    });
    slide.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const now = performance.now(), p = clamp((e.clientX - drag.x0 - 8) / w(), 0, 1);
      if (!drag.t0 && p > 0.02) { drag.t0 = now; drag.last = { t: now, p }; }
      K.p = p; grip.style.left = `${7 + p * w()}px`; fill.style.width = `${7 + p * w() + 28}px`;
      drag.wander = Math.max(drag.wander, Math.abs(e.clientY - drag.y0));
      if (drag.last && now - drag.last.t >= 40) {
        const sp = (p - drag.last.p) / (now - drag.last.t); drag.speeds.push(Math.max(0, sp)); drag.last = { t: now, p };
        const mean = drag.speeds.reduce((a, b) => a + b, 0) / Math.max(1, drag.speeds.length) || 1e-6;
        const cv = Math.sqrt(drag.speeds.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, drag.speeds.length)) / mean;
        const eta = (now - drag.t0) / Math.max(p, 0.02);               // how long the whole slide would take at this pace
        const haste = clamp((SLOW - eta) / (SLOW - 300), 0, 1), jit = clamp(cv / 1.5, 0, 1) * 0.6 + clamp(drag.wander / 60, 0, 1) * 0.4;
        K.wob = haste + jit * 0.6 * (drag.speeds.length > 4 ? 1 : 0.3) + (K.load || 0);
        K.hint = eta < 900 ? 'Too fast! Slow down' : eta < SLOW ? 'A bit quick…' : 'Nice and slow';
        hint.textContent = K.hint; hint.style.color = paintWob(K.wob);
        sendLive({ t: 'pull', layer: K.sel.layer, slot: K.sel.slot, p: Math.round(p * 100) / 100, w: Math.round(K.wob * 100) / 100 });
      }
      if (p >= 0.995) {
        const ms = now - drag.t0, sp = drag.speeds, mean = sp.reduce((a, b) => a + b, 0) / Math.max(1, sp.length) || 1;
        const cv = Math.sqrt(sp.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, sp.length)) / mean;
        const jitter = clamp(0.6 * clamp(cv / 1.5, 0, 1) + 0.4 * clamp(drag.wander / 60, 0, 1), 0, 1);
        drag = null; K.canPull = false; K.dragging = false; K.done = true;
        sfx.flip();
        sendLive({ t: 'pull', layer: K.sel.layer, slot: K.sel.slot, p: 1, w: K.wob });
        K.ctx.act({ type: 'pull', layer: K.sel.layer, slot: K.sel.slot, ms: Math.round(ms), jitter: Math.round(jitter * 100) / 100 }).catch(() => { K.done = false; K.canPull = true; K.reset(); sendLive({ t: 'end' }); });
      }
    });
    const up = () => { if (drag) { K.reset(); hint.textContent = ''; sendLive({ t: 'end' }); } };
    slide.addEventListener('pointerup', up); slide.addEventListener('pointercancel', up);
    K.nudge = nudgeRow([{ label: '▲', step: 'up', aria: 'Higher block' }, { label: '▼', step: 'down', aria: 'Lower block' }, { label: '◀', step: 'left', aria: 'Block to the left' }, { label: '▶', step: 'right', aria: 'Block to the right' }], (step) => K.step(step));
    K.step = (step) => {
      const v = K.v; if (!K.mine || v.phase !== 'pick' || K.busy) return;
      const cur = K.sel || { layer: Math.max(0, v.layers.length - 4), slot: 1 }, vis = (L) => (L % 2 === 0 ? [2, 1, 0] : [0, 1, 2]);
      let L = cur.layer, order = vis(L), i = order.indexOf(cur.slot);
      const near = (L2) => { const o = vis(L2), want = i; const c = o.map((s, j) => [Math.abs(j - want), s]).filter(([, s]) => legalAt(L2, s)).sort((a, b) => a[0] - b[0]); return c.length ? c[0][1] : null; };
      if (step === 'up' || step === 'down') {
        for (let L2 = L + (step === 'up' ? 1 : -1); L2 >= 0 && L2 < v.layers.length; L2 += step === 'up' ? 1 : -1) { const s = near(L2); if (s != null) { K.choose(L2, s); sendSel(); return; } }
      } else {
        const dir = step === 'left' ? -1 : 1;
        for (let j = i + dir; j >= 0 && j < 3; j += dir) if (legalAt(L, order[j])) { K.choose(L, order[j]); sendSel(); return; }
      }
      if (!K.sel) { for (let L2 = cur.layer; L2 >= 0; L2--) { const s = near(L2); if (s != null) { K.choose(L2, s); sendSel(); return; } } }
    };
    // what other players do on their phones (relayed by the TV)
    ctx.onLive('st-ph', (d, msg) => {
      if (!d || d.k !== 'st' || K.mine || !msg?.tv) return;
      if (d.t === 'end') K.other = { ...K.other, p: 0, w: 0, at: performance.now() };
      else K.other = { layer: d.layer, slot: d.slot, p: d.p || 0, w: d.w || 0, at: performance.now() };
    });
    Object.assign(K, { st, hint, slide, place, lbl, wobEl: wob, grip });
    box.append(el('div', { class: 'stp' }, st, mc.node, el('div', { class: 'stp-foot' }, K.nudge, wob, hint, slide, place)));
    return K;
  });
  K.ctx = ctx; K.v = v; K.mine = !v.finished && v.current === me;
  if (K.mine && !K.sel && v.sel && v.phase === 'pick') K.sel = { ...v.sel };
  K.busy = ctx.now() < v.busyUntil;
  K.load = K.sel ? Math.min(0.5, v.layers.slice(K.sel.layer + 1).reduce((a, l) => a + l.filter(Boolean).length, 0) * 0.01) * 0.5 : 0;
  K.canPull = K.mine && v.phase === 'pick' && !K.busy && !K.done;
  if (!K.mine || v.phase !== 'pick') { K.sel = null; if (!K.mine) K.done = false; }
  if (v.phase === 'place') { K.done = false; K.p = 0; }
  if (v.phase === 'pick' && K.mine && K.done && !K.busy && v.seq !== K.seqDone) K.seqDone = v.seq;
  K.risk = clamp(1 - (v.margin - 0.1) / 1.3 + v.wobble * 0.25, 0, 1);
  K.slide.classList.toggle('off', !(K.canPull && K.sel));
  K.nudge.style.display = K.mine && v.phase === 'pick' ? '' : 'none';
  K.slide.style.display = K.mine && v.phase === 'pick' ? '' : 'none';
  K.wobEl.style.display = K.mine && v.phase === 'pick' ? '' : 'none';
  K.lbl.textContent = K.busy ? 'The tower is settling…' : !K.sel ? 'Pick a block on the tower first' : 'Drag slowly to pull it out';
  K.grip.style.display = K.canPull && K.sel ? '' : 'none';
  K.lbl.style.paddingLeft = K.canPull && K.sel ? '' : '0';
  const cur = P.get(v.current)?.name || '?';
  put(K.st, el('b', {}, !playing ? `Watching ${cur}` : K.busy && K.mine ? 'Tower is settling…' : K.mine ? (v.phase === 'place' ? 'Now place it on top' : K.sel ? 'Pull the block out slowly' : 'Your turn: pick a block') : `${cur} is playing`),
    el('span', {}, v.last && v.last.kind === 'pull' && !K.mine ? `${P.get(v.last.by)?.name}'s pull took ${(v.last.ms / 1000).toFixed(1)}s` : 'Slow and steady wins.'));
  if (K.mine && v.phase === 'pick') K.hint.textContent = K.busy ? '' : !K.sel ? 'Touch the tower to choose a block' : K.hint.textContent && K.dragging ? K.hint.textContent : 'Drag the handle slowly. Smooth and steady!';
  else if (K.mine) K.hint.textContent = 'Tap a glowing spot on top';
  else K.hint.textContent = playing ? 'Watch the tower…' : '';
  if (K.mine && v.phase === 'place') {
    const top = v.layers.length - 1, ord = top % 2 === 0 ? [2, 1, 0] : [0, 1, 2], names = ['Left', 'Middle', 'Right'];
    put(K.place, ord.map((s, j) => el('button', { class: `btn${v.free.includes(s) ? '' : ' ghost'}`, disabled: !v.free.includes(s) || undefined, onclick: () => K.place(s) }, names[j])));
  } else put(K.place, []);
  if (K.busy) { clearTimeout(K.t); K.t = setTimeout(() => ctx.rerender?.(), v.busyUntil - ctx.now() + 50); }
  if (K.mine && !K.was) { try { navigator.vibrate?.(30); } catch {} }
  K.was = K.mine;
  if (!K.mine || v.phase !== 'pick') K.reset?.();
  K.mc.kick();
}

// ---- drawing the tower (isometric: we look at the tower's +x / +z corner, as the TV does) ------------------------
function draw(K, g, w, h, now) {
  const v = K.v; if (!v) return;
  const n = v.layers.length, H = BHU * (n + 0.3), k = Math.min(w / 8.2, (h - 12) / (H + 4.4)), sx = 0.866 * k;
  const ox = w * 0.48, oy = 8 + (H + 1.5) * k;
  const P = (x, y, z) => [ox + (x - z) * sx, oy - y * k + (x + z) * 0.5 * k];
  const quad = (a, b, c, d, fill, stroke) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...d); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.stroke(); } };
  // geometry helpers for hit tests (centres in canvas px, un-swayed)
  const endQuad = (L, s) => { const y0 = L * BHU, y1 = y0 + BHU; if (L % 2 === 0) { const z0 = s - 1.5, z1 = z0 + 1; return [P(1.5, y0, z0), P(1.5, y0, z1), P(1.5, y1, z1), P(1.5, y1, z0)]; } const x0 = s - 1.5, x1 = x0 + 1; return [P(x0, y0, 1.5), P(x1, y0, 1.5), P(x1, y1, 1.5), P(x0, y1, 1.5)]; };
  K.geo = {
    endCenter: (L, s) => { const q = endQuad(L, s); return [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2]; },
    topCenter: (L, s) => { const y = (L + 1) * BHU; return L % 2 === 0 ? P(0, y, s - 1) : P(s - 1, y, 0); },
  };
  const t = now / 1000;
  const liveP = K.mine ? K.p : (now - K.other.at < 800 ? K.other.p : 0), liveW = K.mine ? K.wob : (now - K.other.at < 800 ? K.other.w : 0);
  K.wobShown += ((K.dragging || !K.mine ? liveW : 0) + v.wobble * 0.5 - K.wobShown) * 0.15;
  const amp = clamp(K.wobShown, 0, 1.4) * 0.03 + 0.0015;
  // table
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(ox, oy + 1.3 * k + 4, k * 4.1, k * 1.3, 0, 0, 7); g.fill();
  const tg = g.createLinearGradient(0, oy, 0, oy + 3 * k); tg.addColorStop(0, '#7a4a26'); tg.addColorStop(1, '#4a2a14');
  g.fillStyle = tg; g.beginPath(); g.ellipse(ox, oy + 1.3 * k, k * 3.8, k * 1.6, 0, 0, 7); g.fill();
  g.save(); g.translate(ox, oy + 1.5 * k); g.rotate(Math.sin(t * 15) * amp); g.translate(-ox, -(oy + 1.5 * k));
  const sel = K.mine ? K.sel : (v.sel || (K.other.layer >= 0 && now - K.other.at < 3000 ? K.other : null));
  const dragP = sel ? liveP : 0;
  for (let L = 0; L < n; L++) {
    const row = v.layers[L], y0 = L * BHU, y1 = y0 + BHU, even = L % 2 === 0, f = 0.9 + ((L * 37) % 5) * 0.025;
    // long face
    if (even) quad(P(-1.5, y0, 1.5), P(1.5, y0, 1.5), P(1.5, y1, 1.5), P(-1.5, y1, 1.5), shade(row[2] ? C.long : C.hole, f), C.line);
    else quad(P(1.5, y0, -1.5), P(1.5, y0, 1.5), P(1.5, y1, 1.5), P(1.5, y1, -1.5), shade(row[2] ? C.long2 : C.hole, f), C.line);
    for (let s = 0; s < 3; s++) {
      const q = endQuad(L, s), isSel = sel && sel.layer === L && sel.slot === s, legal = K.legalAt && K.legalAt(L, s);
      if (!row[s]) { quad(...q, C.hole, 'rgba(0,0,0,.6)'); continue; }
      const base = isSel ? '#ffd45a' : legal ? C.end : C.end2;
      quad(...q, shade(base, f), isSel ? '#fff3b8' : C.line);
      if (isSel) { g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke(); }
    }
    if (L === n - 1 || (L === n - 2 && !v.layers[n - 1].some(Boolean))) {
      for (let s = 0; s < 3; s++) {
        const free = v.phase === 'place' && v.free.includes(s) && L === n - 1;
        if (!row[s] && !free) continue;
        const a = even ? [P(-1.5, y1, s - 1.5), P(1.5, y1, s - 1.5), P(1.5, y1, s - 0.5), P(-1.5, y1, s - 0.5)] : [P(s - 1.5, y1, -1.5), P(s - 0.5, y1, -1.5), P(s - 0.5, y1, 1.5), P(s - 1.5, y1, 1.5)];
        if (row[s]) quad(...a, shade(C.top, f), C.line);
      }
    }
    if (L === n - 1 && v.phase === 'place' && K.mine) {
      for (const s of v.free) {
        const a = even ? [P(-1.5, y1, s - 1.5), P(1.5, y1, s - 1.5), P(1.5, y1, s - 0.5), P(-1.5, y1, s - 0.5)] : [P(s - 1.5, y1, -1.5), P(s - 0.5, y1, -1.5), P(s - 0.5, y1, 1.5), P(s - 1.5, y1, 1.5)];
        quad(...a, `rgba(255,212,90,${0.35 + 0.25 * Math.sin(t * 5)})`, '#ffd45a');
      }
    }
  }
  // the block sliding out toward you
  if (sel && v.phase === 'pick' && v.layers[sel.layer] && v.layers[sel.layer][sel.slot]) {
    const L = sel.layer, d = dragP * 3, y0 = L * BHU, y1 = y0 + BHU, s = sel.slot;
    if (d > 0.02) {
      if (L % 2 === 0) { const z0 = s - 1.5, z1 = z0 + 1, xa = -1.5 + d, xb = 1.5 + d; quad(P(xa, y1, z0), P(xb, y1, z0), P(xb, y1, z1), P(xa, y1, z1), C.top, C.line); quad(P(xa, y0, z1), P(xb, y0, z1), P(xb, y1, z1), P(xa, y1, z1), '#d6a86a', C.line); quad(P(xb, y0, z0), P(xb, y0, z1), P(xb, y1, z1), P(xb, y1, z0), '#ffd45a', '#fff'); }
      else { const x0 = s - 1.5, x1 = x0 + 1, za = -1.5 + d, zb = 1.5 + d; quad(P(x0, y1, za), P(x1, y1, za), P(x1, y1, zb), P(x0, y1, zb), C.top, C.line); quad(P(x1, y0, za), P(x1, y0, zb), P(x1, y1, zb), P(x1, y1, za), '#d6a86a', C.line); quad(P(x0, y0, zb), P(x1, y0, zb), P(x1, y1, zb), P(x0, y1, zb), '#ffd45a', '#fff'); }
    }
  }
  // the block you are holding, floating above the tower
  if (v.phase === 'place' && v.current) {
    const y = (n + 0.8 + Math.sin(t * 3) * 0.12) * BHU, a = P(0, y, 0), bw = k * 1.7, bh = k * 0.45;
    g.fillStyle = '#f1d8a8'; g.strokeStyle = C.line; g.beginPath(); g.moveTo(a[0] - bw, a[1]); g.lineTo(a[0], a[1] - bh); g.lineTo(a[0] + bw, a[1]); g.lineTo(a[0], a[1] + bh); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#c99a62'; g.beginPath(); g.moveTo(a[0] - bw, a[1]); g.lineTo(a[0], a[1] + bh); g.lineTo(a[0], a[1] + bh + k * 0.5); g.lineTo(a[0] - bw, a[1] + k * 0.5); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#a9783e'; g.beginPath(); g.moveTo(a[0] + bw, a[1]); g.lineTo(a[0], a[1] + bh); g.lineTo(a[0], a[1] + bh + k * 0.5); g.lineTo(a[0] + bw, a[1] + k * 0.5); g.closePath(); g.fill(); g.stroke();
  }
  g.restore();
}
