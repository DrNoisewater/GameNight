// Tumble Tower: phone. Pick a block on the tower diagram, slide the handle across slowly to pull it out, then tap a free
// spot on top to place it. The slide is timed and its smoothness measured; the server turns that into wobble.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen, throttle, clamp } from './arcade3d-common.js';

addCss('st-play-css', `
.stp { display: flex; flex-direction: column; gap: 10px; }
.stp-st { text-align: center; } .stp-st b { display: block; font-family: var(--serif); font-size: 23px; } .stp-st span { font-size: 14px; color: var(--mint); }
.stp-tower { max-height: 52vh; overflow-y: auto; -webkit-overflow-scrolling: touch; border-radius: 16px; box-shadow: inset 0 0 0 2px var(--line); padding: 6px; background: rgba(0,0,0,.18); }
.stp-row { display: flex; gap: 4px; align-items: center; margin-bottom: 4px; }
.stp-row i { width: 28px; text-align: right; font-style: normal; font-size: 11px; color: var(--mint); flex-shrink: 0; }
.stp-b { flex: 1; height: 44px; border-radius: 8px; border: 2px solid rgba(60,35,10,.55); background: #d9b27c; color: #4a2c0e; font-weight: 800; font-size: 13px; padding: 0; }
.stp-row.odd .stp-b { background: #c99a62; }
.stp-b.gone { background: transparent; border: 2px dashed rgba(255,255,255,.14); color: transparent; }
.stp-b.lock { opacity: .4; }
.stp-b.sel { outline: 4px solid var(--gold); background: #f4d98c; }
.stp-b.free { border-style: dashed; border-color: var(--mint); background: rgba(95,200,150,.12); color: var(--mint); }
.stp-slide { position: relative; height: 76px; border-radius: 38px; background: rgba(255,255,255,.08); box-shadow: inset 0 0 0 2px var(--line); touch-action: none; user-select: none; -webkit-user-select: none; overflow: hidden; }
.stp-slide .fill { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: rgba(91,176,122,.35); }
.stp-slide .grip { position: absolute; top: 6px; left: 6px; width: 64px; height: 64px; border-radius: 50%; background: var(--gold); box-shadow: 0 6px 14px rgba(0,0,0,.45); }
.stp-slide .lbl { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 15px; color: var(--mint); pointer-events: none; padding-left: 70px; }
.stp-slide.off { opacity: .35; }
.stp-speed { text-align: center; font-size: 15px; min-height: 20px; font-weight: 700; }
.stp-place { display: flex; gap: 8px; }
.stp-place button { flex: 1; min-height: 72px; font-size: 18px; }
`);

const SLOW = 1800;
const pad = (n) => String(n);

export function render(app, v, ctx) {
  const P = ctx.players, me = ctx.pid, playing = v.order.includes(me);
  if (v.finished) {
    put(app, el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Tumble Tower')),
      el('div', { class: 'stp-st', style: { margin: '30px 0' } },
        el('b', {}, v.loser == null ? 'No safe blocks left' : v.solo ? `${v.pulls[me] || 0} blocks pulled` : v.loser === me ? 'You toppled it!' : `${P.get(v.loser)?.name || '?'} toppled it`), el('span', {}, v.resultNote || '')),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'stacktower', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Tumble Tower'), el('span', { class: 'muted', style: { fontSize: '13px' } }, playing ? `Pulled: ${v.pulls[me]}` : 'Watching'));
  const K = keepScreen(app, 'stacktower', bar, (box) => {
    const K = { sel: null };
    const st = el('div', { class: 'stp-st' }), tower = el('div', { class: 'stp-tower' }), speed = el('div', { class: 'stp-speed' });
    const grip = el('div', { class: 'grip' }), fill = el('div', { class: 'fill' }), lbl = el('div', { class: 'lbl' }, 'Pick a block first');
    const slide = el('div', { class: 'stp-slide off' }, fill, grip, lbl);
    const place = el('div', { class: 'stp-place' });
    const sendSel = throttle(() => K.sel && ctx.act({ type: 'select', layer: K.sel.layer, slot: K.sel.slot }).catch(() => {}), 150);
    K.choose = (layer, slot) => { K.sel = { layer, slot }; sfx.tick(); sendSel(); K.reset(); K.paint(); };
    // ---- the slide ------------------------------------------------------------------------------------------
    let drag = null;
    const w = () => slide.clientWidth - 76;
    K.reset = () => { drag = null; grip.style.left = '6px'; fill.style.width = '0'; speed.textContent = ''; };
    slide.addEventListener('pointerdown', (e) => {
      if (!K.canPull || !K.sel) return;
      try { slide.setPointerCapture(e.pointerId); } catch {}
      drag = { x0: e.clientX, y0: e.clientY, t0: 0, last: null, speeds: [], wander: 0 };
      e.preventDefault();
    });
    slide.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const now = performance.now(), p = clamp((e.clientX - drag.x0) / w(), 0, 1);
      if (!drag.t0 && p > 0.02) { drag.t0 = now; drag.last = { t: now, p }; }
      grip.style.left = `${6 + p * w()}px`; fill.style.width = `${6 + p * w() + 32}px`;
      drag.wander = Math.max(drag.wander, Math.abs(e.clientY - drag.y0));
      if (drag.last && now - drag.last.t >= 40) {
        const sp = (p - drag.last.p) / (now - drag.last.t); drag.speeds.push(Math.max(0, sp)); drag.last = { t: now, p };
        const avg = (p - 0.0) / Math.max(1, now - drag.t0), eta = 1 / Math.max(avg, 1e-6);
        speed.textContent = eta < 900 ? 'Too fast! Slow down' : eta < SLOW ? 'A bit quick…' : 'Nice and slow';
        speed.style.color = eta < 900 ? '#e0664a' : eta < SLOW ? '#e6b85c' : '#5bb07a';
      }
      if (p >= 0.995) {
        const ms = now - drag.t0, sp = drag.speeds, mean = sp.reduce((a, b) => a + b, 0) / Math.max(1, sp.length) || 1;
        const cv = Math.sqrt(sp.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, sp.length)) / mean;
        const jitter = clamp(0.6 * clamp(cv / 1.5, 0, 1) + 0.4 * clamp(drag.wander / 60, 0, 1), 0, 1);
        drag = null; K.canPull = false;
        sfx.flip();
        ctx.act({ type: 'pull', layer: K.sel.layer, slot: K.sel.slot, ms: Math.round(ms), jitter: Math.round(jitter * 100) / 100 }).catch(() => { K.canPull = true; K.reset(); });
      }
    });
    const up = () => { if (drag) { K.reset(); } };
    slide.addEventListener('pointerup', up); slide.addEventListener('pointercancel', up);
    Object.assign(K, { st, tower, speed, slide, place, lbl });
    box.append(el('div', { class: 'stp' }, st, tower, slide, speed, place));
    return K;
  });
  const mine = !v.finished && v.current === me;
  const busy = ctx.now() < v.busyUntil;
  const top = v.layers.length - 1;
  K.canPull = mine && v.phase === 'pick' && !busy;
  K.paint = () => {
    const rows = [];
    for (let i = top; i >= 0; i--) {
      const row = v.layers[i];
      const cells = [0, 1, 2].map(s => {
        const on = row[s], legal = on && i < top && row.filter(Boolean).length >= 2;
        const isSel = K.sel && K.sel.layer === i && K.sel.slot === s, theirs = !mine && v.sel && v.sel.layer === i && v.sel.slot === s;
        const free = mine && v.phase === 'place' && i === top && v.free.includes(s);
        const cls = `stp-b${on ? '' : ' gone'}${on && !legal ? ' lock' : ''}${(isSel && mine && v.phase === 'pick') || theirs ? ' sel' : ''}`;
        return el('button', { class: cls, disabled: !(mine && v.phase === 'pick' && legal) || undefined, 'aria-label': `Layer ${i + 1} block ${s + 1}`, onclick: () => K.choose(i, s) }, on ? '' : '');
      });
      rows.push(el('div', { class: `stp-row${i % 2 ? ' odd' : ''}` }, el('i', {}, pad(i + 1)), ...cells));
    }
    const sc = K.tower.scrollTop;
    put(K.tower, rows);
    K.tower.scrollTop = K.fresh2 ? sc : (K.fresh2 = true, K.tower.scrollHeight);
  };
  if (!mine || v.phase !== 'pick') K.sel = null;
  K.paint();
  K.slide.classList.toggle('off', !(K.canPull && K.sel));
  K.lbl.textContent = !mine ? 'Not your turn' : v.phase === 'place' ? 'Block pulled' : !K.sel ? 'Pick a block above' : 'Slide slowly to pull it out';
  const cur = P.get(v.current)?.name || '?';
  put(K.st, el('b', {}, !playing ? 'Watching' : busy && mine ? 'Tower is settling…' : mine ? (v.phase === 'place' ? 'Now place it on top' : 'Your turn: pick a block') : `${cur} is playing`),
    el('span', {}, v.last && v.last.kind === 'pull' ? `${P.get(v.last.by)?.name}'s pull took ${(v.last.ms / 1000).toFixed(1)}s` : 'Slow and steady wins.'));
  // placing
  if (mine && v.phase === 'place') {
    put(K.place, [0, 1, 2].map(s => el('button', { class: `btn${v.free.includes(s) ? '' : ' ghost'}`, disabled: !v.free.includes(s) || undefined, onclick: () => { sfx.tick(); ctx.act({ type: 'place', slot: s }).catch(() => {}); } }, ['Left', 'Middle', 'Right'][s])));
    K.speed.textContent = '';
  } else put(K.place, []);
  if (busy) { clearTimeout(K.t); K.t = setTimeout(() => ctx.rerender?.(), v.busyUntil - ctx.now() + 50); }
  if (mine && !K.was) { try { navigator.vibrate?.(30); } catch {} }
  K.was = mine;
  if (!mine || v.phase !== 'pick') K.reset?.();
}
