// Darts: phone. Touch the board to aim, then flick up from the dart to throw.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen, flickPad, throttle } from './arcade3d-common.js';
import { drawBoard, scoreText, RING } from './darts-common.js';

addCss('darts-play-css', `
.dp { display: flex; flex-direction: column; gap: 8px; align-items: center; }
.dp-st { text-align: center; } .dp-st b { display: block; font-family: var(--serif); font-size: 24px; } .dp-st span { font-size: 14px; color: var(--mint); }
.dp-board { width: min(78vw, 36vh); height: min(78vw, 36vh); touch-action: none; border-radius: 50%; }
.dp .a3-pad { width: 100%; display: flex; align-items: flex-end; justify-content: center; }
.dp-dart { width: 34px; height: 120px; margin-bottom: 14px; pointer-events: none; transition: transform .08s; }
.dp-hint { position: absolute; top: 12px; left: 0; right: 0; text-align: center; font-size: 14px; color: var(--mint); pointer-events: none; }
.dp-off { opacity: .4; }
.dp-scores { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; font-size: 13px; }
.dp-scores span { background: var(--panel); border-radius: 999px; padding: 4px 10px; border: 2px solid transparent; }
.dp-scores span.on { border-color: var(--gold); }
`);

const DART_SVG = '<svg viewBox="0 0 34 120" class="dp-dart"><path d="M17 0v30" stroke="#ccc" stroke-width="2"/><rect x="12" y="30" width="10" height="34" rx="4" fill="#9aa0a6"/><rect x="15" y="64" width="4" height="22" fill="#333"/><path d="M17 84l-15 30h30z" fill="#f4b942"/></svg>';

export function render(app, v, ctx) {
  const P = ctx.players, me = ctx.pid;
  const busy = ctx.now() < v.busyUntil;
  const mine = !v.finished && v.current === me && !busy;
  if (v.finished) {
    put(app, el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Darts')),
      el('div', { class: 'dp-st', style: { margin: '30px 0' } }, el('b', {}, v.winner === me ? 'You won!' : `${P.get(v.winner)?.name || '?'} wins`), el('span', {}, v.resultNote || '')),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'darts', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Darts'), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.order.includes(me) ? `You: ${scoreText(v, me)}` : 'Watching'));
  const K = keepScreen(app, 'darts', bar, (box) => {
    const K = { aim: [0, 0] };
    const st = el('div', { class: 'dp-st' }), scores = el('div', { class: 'dp-scores' });
    const cv = el('canvas', { class: 'dp-board' });
    const sendAim = throttle(() => ctx.act({ type: 'aim', x: K.aim[0], y: K.aim[1] }).catch(() => {}), 100);
    K.draw = () => {
      const dpr = window.devicePixelRatio || 1, s = cv.clientWidth || 280;
      if (cv.width !== Math.round(s * dpr)) { cv.width = cv.height = Math.round(s * dpr); }
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, s, s);
      drawBoard(g, s);
      const k = s / 2 / RING.board, x = s / 2 + K.aim[0] * k, y = s / 2 - K.aim[1] * k;
      g.strokeStyle = '#f4b942'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 12, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(x - 18, y); g.lineTo(x + 18, y); g.moveTo(x, y - 18); g.lineTo(x, y + 18); g.lineWidth = 1.5; g.stroke();
    };
    let down = false;
    const aimAt = (e) => { const r = cv.getBoundingClientRect(), k = r.width / 2 / RING.board;
      let x = (e.clientX - r.left - r.width / 2) / k, y = -(e.clientY - r.top - r.height / 2) / k; const m = Math.hypot(x, y); if (m > 200) { x *= 200 / m; y *= 200 / m; }
      K.aim = [Math.round(x), Math.round(y)]; K.draw(); sendAim(); };
    cv.addEventListener('pointerdown', (e) => { if (!K.mine) return; down = true; try { cv.setPointerCapture(e.pointerId); } catch {} aimAt(e); e.preventDefault(); });
    cv.addEventListener('pointermove', (e) => { if (down) aimAt(e); });
    cv.addEventListener('pointerup', () => { if (down) { down = false; sendAim.flush(); } });
    const dart = el('div', { style: { pointerEvents: 'none' } }); dart.innerHTML = DART_SVG;
    const hint = el('div', { class: 'dp-hint' }, 'Flick up from here to throw');
    const pad = flickPad({ height: '26vh', enabled: () => K.mine, children: [hint, dart],
      onDrag: (dx, dy) => { dart.firstChild.style.transform = `translate(${dx * 0.5}px, ${Math.min(0, dy) * 0.5}px)`; },
      onFlick: ({ vx, vy }) => { sfx.flip(); K.mine = false; pad.classList.add('dp-off'); ctx.act({ type: 'throw', x: K.aim[0], y: K.aim[1], vx, vy }).catch(() => { K.mine = true; pad.classList.remove('dp-off'); }); } });
    Object.assign(K, { st, scores, cv, pad });
    box.append(el('div', { class: 'dp' }, st, cv, pad, scores));
    return K;
  });
  if (K.fresh || (!mine && v.aim)) K.aim = v.aim.slice();
  K.mine = mine;
  K.pad.classList.toggle('dp-off', !mine);
  K.cv.classList.toggle('dp-off', !mine);
  const cur = P.get(v.current)?.name || '?';
  const last = v.last ? `${P.get(v.last.by)?.name}: ${v.last.label}${v.last.note ? ' · ' + v.last.note : ''}` : 'Medium flick = straight. Soft drops, hard flies high.';
  put(K.st, el('b', {}, busy ? 'Next player…' : mine ? `Your throw: dart ${v.dart + 1} of 3` : `${cur} is throwing`), el('span', {}, last));
  put(K.scores, v.order.map(id => el('span', { class: id === v.current ? 'on' : '' }, `${P.get(id)?.name || '?'} ${scoreText(v, id)}`)));
  K.draw();
  if (busy) { clearTimeout(K.t); K.t = setTimeout(() => ctx.rerender?.(), v.busyUntil - ctx.now() + 50); }
  if (mine && !K.was) { try { navigator.vibrate?.(30); } catch {} }
  K.was = mine;
}
