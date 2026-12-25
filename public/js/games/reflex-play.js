// Twist & Tap: phone. One big pad that reads taps, swipes and two-finger twists; tilt and shake come from the phone's
// sensors (asked for with a tap on iPhones). When shake is called, four quick taps count too, so it always works.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen } from './arcade3d-common.js';
import { CMD_COL, CMD_TEXT, CMD_HOW, CMD_ICON } from './reflex-common.js';

addCss('rx-play-css', `
.rxp { display: flex; flex-direction: column; gap: 8px; }
.rxp-pad { position: relative; flex: 1 1 0; min-height: 0; margin-bottom: 10px; overflow: hidden; border-radius: 26px; touch-action: none; user-select: none; -webkit-user-select: none; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 18px; border: 5px solid rgba(var(--gold-rgb), .9); background: radial-gradient(circle at 50% 30%, rgba(255,255,255,.2), rgba(255,255,255,.05) 55%), rgba(255,79,200,.22); box-shadow: 0 10px 0 rgba(var(--shade-rgb), .9), 0 18px 28px rgba(0,0,0,.4), inset 0 6px 0 rgba(255,255,255,.25); transition: background .12s, transform .08s, box-shadow .08s; }
.rxp-pad:active { transform: translateY(6px); box-shadow: 0 4px 0 rgba(var(--shade-rgb), .9), 0 8px 14px rgba(0,0,0,.4), inset 0 6px 0 rgba(255,255,255,.25); }
.rxp-pad b { font-family: var(--serif); font-size: 52px; line-height: 1.05; }
.rxp-pad span { margin-top: 10px; font-size: 16px; color: var(--mint); }
.rxp-pad.go { background: rgba(255,255,255,.22); }
.rxp-pad.ok { border-color: #5bb07a; }
.rxp-pad.bad { border-color: #e0664a; }
.rxp-pad.out { opacity: .5; }
.rxp-ico { text-shadow: 0 6px 0 rgba(var(--shade-rgb), .8); font-size: min(110px, 16vh); line-height: 1; margin-bottom: 8px; font-family: var(--serif); }
.rxp-ico.tap { animation: rxtap .7s ease-in-out infinite; } .rxp-ico.swipe { animation: rxswipe .8s ease-in-out infinite; } .rxp-ico.twist { animation: rxtwist 1.1s linear infinite; } .rxp-ico.shake { animation: rxshake .35s linear infinite; }
@keyframes rxtap { 50% { transform: scale(.7); } } @keyframes rxswipe { 0% { transform: translateX(-50px); opacity: .3; } 70% { transform: translateX(50px); opacity: 1; } 100% { transform: translateX(50px); opacity: 0; } }
@keyframes rxtwist { to { transform: rotate(360deg); } } @keyframes rxshake { 25% { transform: translateX(-12px) rotate(-8deg); } 75% { transform: translateX(12px) rotate(8deg); } }
.rxp-bar { flex-shrink: 0; height: 26px; border-radius: 14px; border: 4px solid var(--cream); background: rgba(var(--shade-rgb), .7); overflow: hidden; box-shadow: 0 4px 0 rgba(var(--shade-rgb), .9); }
.rxp-bar i { display: block; height: 100%; width: 100%; border-radius: 12px; transform-origin: left; }
.rxp-top { display: flex; justify-content: space-between; align-items: baseline; font-size: 15px; color: var(--mint); flex-shrink: 0; }
.rxp-top b { font-family: var(--serif); font-size: 30px; color: var(--gold); }
.rxp-sens { flex-shrink: 0; } .rxp-sens .btn { margin: 0; min-height: 44px; }
`);

const rot = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);

export function render(app, v, ctx) {
  const P = ctx.players, me = ctx.pid, playing = v.order.includes(me);
  if (v.finished) {
    const mine = v.results.find(r => r.id === me);
    put(app, el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Twist & Tap')),
      el('div', { class: 'rxp-top', style: { margin: '30px 0', flexDirection: 'column', alignItems: 'center', gap: '6px' } },
        el('b', {}, !playing ? 'Game over' : v.solo ? `${mine.score} in a row` : mine.win ? (v.results.filter(r => r.win).length > 1 ? 'It’s a tie!' : 'You win!') : 'You were out'), el('span', {}, v.resultNote || (mine ? `${mine.score} calls` : ''))),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'reflex', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Twist & Tap'), el('span', { class: 'muted', style: { fontSize: '13px' } }, playing ? (v.solo ? 'Solo run' : `${Object.values(v.alive).filter(Boolean).length} in`) : 'Watching'));
  const K = keepScreen(app, 'reflex', bar, (box) => {
    const K = { sent: -1, taps: [], pts: new Map(), motion: false };
    const top = el('div', { class: 'rxp-top' }), timer = el('i'), tbar = el('div', { class: 'rxp-bar' }, timer);
    const pad = el('div', { class: 'rxp-pad' }), sens = el('div', { class: 'rxp-sens' });
    const send = (gesture, why) => {
      const v = K.v;
      if (!playing || !v || v.phase !== 'call' || !v.alive[me] || me in v.done || K.sent === v.seq) return;
      K.sent = v.seq;
      const right = gesture === v.cmd;
      pad.classList.add(right ? 'ok' : 'bad'); sfx[right ? 'tick' : 'boom']();
      try { navigator.vibrate?.(right ? 25 : [60, 40, 60]); } catch {}
      ctx.live?.({ k: 'rx', t: 'did', seq: v.seq, ok: right ? 1 : 0 });
      ctx.act({ type: 'do', gesture, seq: v.seq }).catch(() => {});
    };
    K.send = send;
    // ---- touch: tap / swipe / two-finger twist -------------------------------------------------
    let g = null;
    pad.addEventListener('pointerdown', (e) => {
      try { pad.setPointerCapture(e.pointerId); } catch {}
      K.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (K.pts.size === 1) { const r = pad.getBoundingClientRect(); g = { x0: e.clientX, y0: e.clientY, t0: performance.now(), far: 0, multi: false, done: false, a0: null, cx: r.left + r.width / 2, cy: r.top + r.height / 2, circ: 0, ca: null }; }
      if (K.pts.size === 2 && g) { g.multi = true; const [a, b] = [...K.pts.values()]; g.a0 = rot(a, b); g.rot = 0; g.last = g.a0; }
      e.preventDefault();
    });
    pad.addEventListener('pointermove', (e) => {
      if (!K.pts.has(e.pointerId) || !g) return;
      K.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      g.far = Math.max(g.far, Math.hypot(e.clientX - g.x0, e.clientY - g.y0));
      if (K.pts.size === 1 && !g.done) {   // one finger drawing a circle (a straight swipe never turns more than half a circle)
        const dx = e.clientX - g.cx, dy = e.clientY - g.cy;
        if (Math.hypot(dx, dy) > 30) {
          const ang = Math.atan2(dy, dx);
          if (g.ca !== null) { let d = ang - g.ca; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(d) < 2.2) g.circ += d; }
          g.ca = ang;
          if (Math.abs(g.circ) > 3.6) { g.done = true; send('twist'); }
        }
      }
      if (K.pts.size >= 2 && g.a0 !== null && !g.done) {
        const [a, b] = [...K.pts.values()], ang = rot(a, b);
        let d = ang - g.last; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        g.rot += d; g.last = ang;
        if (Math.abs(g.rot) > 0.5) { g.done = true; send('twist'); }
      }
    });
    const up = (e) => {
      K.pts.delete(e.pointerId);
      if (K.pts.size || !g) return;
      const was = g; g = null;
      if (was.done || was.multi) return;
      if (was.far > 55) return send('swipe');
      if (performance.now() - was.t0 > 500) return;
      if (K.v && K.v.cmd === 'shake' && K.v.phase === 'call') { // rapid taps stand in for a shake
        const now = performance.now(); K.taps = K.taps.filter(t => now - t < 1300); K.taps.push(now); sfx.tick();
        pad.classList.add('go'); setTimeout(() => pad.classList.remove('go'), 90);
        if (K.taps.length >= 4) { K.taps = []; send('shake'); }
        return;
      }
      send('tap');
    };
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    // ---- sensors: shake and tilt only count when that is the call ---------------------------------
    const spikes = [];
    const onMotion = (e) => {
      const a = e.accelerationIncludingGravity || e.acceleration; if (!a) return;
      const m = Math.hypot(a.x || 0, a.y || 0, a.z || 0), now = performance.now();
      K.motion = true;
      if (Math.abs(m - 9.8) > 12) { spikes.push(now); while (spikes.length && now - spikes[0] > 800) spikes.shift(); }
      if (spikes.length >= 3 && K.v && K.v.cmd === 'shake') { spikes.length = 0; send('shake'); }
    };
    const tilts = [];
    const onTilt = (e) => {
      if (e.gamma == null) return;
      const now = performance.now(); tilts.push([now, e.gamma]);
      while (tilts.length && now - tilts[0][0] > 500) tilts.shift();
      const gs = tilts.map(t => t[1]);
      if (Math.max(...gs) - Math.min(...gs) > 38 && K.v && K.v.cmd === 'twist') { tilts.length = 0; send('twist'); }
    };
    const attach = () => { window.addEventListener('devicemotion', onMotion); window.addEventListener('deviceorientation', onTilt); K.attached = true; };
    const needAsk = typeof window.DeviceMotionEvent !== 'undefined' && typeof window.DeviceMotionEvent.requestPermission === 'function';
    if (!needAsk) attach();
    else {
      const b = el('button', { class: 'btn wide', onclick: async () => {
        try {
          const r = await window.DeviceMotionEvent.requestPermission();
          if (typeof window.DeviceOrientationEvent !== 'undefined' && typeof window.DeviceOrientationEvent.requestPermission === 'function') { try { await window.DeviceOrientationEvent.requestPermission(); } catch {} }
          if (r === 'granted') { attach(); b.remove(); } else { b.textContent = 'Shake is off: tap the pad 4 times for "Shake it!"'; b.disabled = true; }
        } catch { b.textContent = 'Shake is off: tap the pad 4 times for "Shake it!"'; b.disabled = true; }
      } }, 'Turn on shake & tilt');
      sens.append(b);
    }
    box.append(el('div', { class: 'rxp' }, tbar, top, pad, sens));
    Object.assign(K, { top, timer, pad, sens });
    return K;
  });
  K.v = v;
  const col = v.cmd ? CMD_COL[v.cmd] : 'var(--cream)';
  const alive = !!v.alive[me], done = me in v.done;
  put(K.top, el('span', {}, playing ? 'Your score' : 'Watching'), el('b', {}, String(v.scores[me] ?? 0)), el('span', {}, `Round ${v.round || '–'}`));
  K.pad.classList.remove('ok', 'bad');
  if (v.phase === 'call' && K.lastSeq !== v.seq) { K.lastSeq = v.seq; K.pad.className = 'rxp-pad'; try { if (alive) navigator.vibrate?.(15); } catch {} }
  K.pad.classList.toggle('out', playing && !alive);
  if (done && v.phase === 'call') K.pad.classList.add('ok');
  let head, sub;
  if (!playing) { head = 'Watch the TV'; sub = ''; }
  else if (!alive) { head = 'You\'re out'; sub = v.solo ? '' : 'Watch the others finish.'; }
  else if (v.phase === 'ready') { head = 'Get ready…'; sub = 'Hold your phone upright and wait for the call.'; }
  else if (v.phase === 'gap') { head = 'Wait for it…'; sub = 'Don\'t move yet.'; }
  else { head = CMD_TEXT[v.cmd]; sub = done ? 'Got it!' : CMD_HOW[v.cmd]; }
  put(K.pad, v.phase === 'call' && alive && !done ? el('div', { class: `rxp-ico ${v.cmd}`, style: { color: col } }, CMD_ICON[v.cmd]) : null, el('b', { style: { color: v.phase === 'call' && alive ? col : '' } }, head), el('span', {}, sub));
  // time bar: shrinks over the call's window (CSS animation, restarted for each call)
  const tm = K.timer;
  if (v.phase === 'call' && alive) {
    if (K.barSeq !== v.seq) {
      K.barSeq = v.seq; const left = Math.max(0, v.deadline - ctx.now());
      tm.style.transition = 'none'; tm.style.transform = `scaleX(${Math.min(1, left / v.windowMs)})`; tm.style.background = col;
      void tm.offsetWidth; tm.style.transition = `transform ${left}ms linear`; tm.style.transform = 'scaleX(0)';
    }
  } else { K.barSeq = -1; tm.style.transition = 'none'; tm.style.transform = 'scaleX(0)'; }
  if (v.phase === 'ready' || v.phase === 'gap') { clearTimeout(K.t); K.t = setTimeout(() => ctx.rerender?.(), Math.max(50, v.startAt - ctx.now() + 80)); }
  if (K.wasAlive && !alive && playing) { sfx.boom(); try { navigator.vibrate?.(200); } catch {} }
  K.wasAlive = alive;
}
