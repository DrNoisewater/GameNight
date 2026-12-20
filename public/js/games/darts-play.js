// Darts: phone. A close-up of the board. Drag to move the cross-hair (a magnifier shows exactly what it sits on and the
// circle is the server's random wobble), then flick up to throw: the AIM decides where the dart goes, the flick only
// throws it. Your dart lands on this board; the line above says what you need.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen, flickPad, miniCanvas, throttle, easeOut, clamp } from './arcade3d-common.js';
import { drawBoard, drawStuck, labelAt, scoreText, needText, RING } from './darts-common.js';

addCss('darts-play-css', `
.dp { display: flex; flex-direction: column; gap: 8px; align-items: stretch; }
.dp-st { text-align: center; min-height: 52px; } .dp-st b { display: block; font-family: var(--serif); font-size: 22px; } .dp-st span { font-size: 14px; color: var(--mint); }
.dp .a3-mini { background: radial-gradient(circle at 50% 50%, #b98a58, #8a5f36); border-radius: 10px; box-shadow: inset 0 0 0 5px #6b4a2a, inset 0 0 0 7px #2a1a0c, 0 10px 24px rgba(0,0,0,.5); }
.dp-st { background: #1f2b26; border: 5px solid #6b4a2a; border-radius: 8px; padding: 8px 10px; box-shadow: inset 0 0 26px rgba(0,0,0,.5); color: #f0ecde; }
.dp-st b { color: #fff6c8; } .dp-st span { color: #c9c4b6; }
.dp .a3-pad { background: repeating-linear-gradient(90deg, #5a3a20 0 34px, #4a2e1a 34px 36px); border-radius: 10px; box-shadow: inset 0 0 0 3px #2a1a0c; }
.dp-how { text-align: center; font-size: 14px; font-weight: 700; min-height: 20px; } .dp-how.off { color: var(--mint); font-weight: 400; }
.dp .a3-pad { width: 100%; display: flex; align-items: flex-end; justify-content: center; }
.dp-dart { width: 34px; height: 100px; margin-bottom: 10px; pointer-events: none; }
.dp-hint { position: absolute; top: 50%; left: 12px; width: calc(50% - 44px); transform: translateY(-50%); text-align: center; font-size: 15px; line-height: 1.25; color: var(--mint); pointer-events: none; }
.dp-off { opacity: .4; }
.dp-scores { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; font-size: 13px; }
.dp-scores span { background: #1f2b26; color: #f0ecde; border-radius: 6px; padding: 4px 10px; border: 2px dashed rgba(240,236,222,.3); }
.dp-scores span.on { border: 2px solid #f0ecde; background: #2a3a33; }
`);

const DART_SVG = '<svg viewBox="0 0 34 120" class="dp-dart"><path d="M17 0v22" stroke="#d6d9dc" stroke-width="2.4"/><rect x="12" y="22" width="10" height="38" rx="4" fill="#8f979e"/><path d="M12 30h10M12 36h10M12 42h10M12 48h10" stroke="#5d646a" stroke-width="1.2"/><rect x="15" y="60" width="4" height="22" fill="#2b2f33"/><path d="M17 78l-15 36h30z" fill="#f4b942"/><path d="M17 78v36" stroke="rgba(0,0,0,.25)"/></svg>';
const HOW = 'Drag to move the cross-hair, then flick up to throw: it lands where you aim (inside the circle).';
const FLY = 420;
const WOB = 15;

let boardImg = null, boardSize = 0;
function boardCanvas(size) {
  if (boardImg && boardSize === size) return boardImg;
  boardImg = document.createElement('canvas'); boardImg.width = boardImg.height = size; boardSize = size;
  drawBoard(boardImg.getContext('2d'), size);
  return boardImg;
}

export function render(app, v, ctx) {
  const P = ctx.players, me = ctx.pid;
  const busy = ctx.now() < v.busyUntil;
  if (v.finished) {
    put(app, el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Darts')),
      el('div', { class: 'dp-st', style: { margin: '30px 0' } }, el('b', {}, v.winner === me ? 'You won!' : `${P.get(v.winner)?.name || '?'} wins`), el('span', {}, v.resultNote || '')),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'darts', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Darts'), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.order.includes(me) ? `You: ${scoreText(v, me)}` : 'Watching'));
  const K = keepScreen(app, 'darts', bar, (box) => {
    const K = { aim: [0, 0], rem: null, anim: null, seen: -1, v: null, drag: null };
    const st = el('div', { class: 'dp-st' }), scores = el('div', { class: 'dp-scores' }), how = el('div', { class: 'dp-how' }, HOW);
    const sendLive = throttle((d) => ctx.live?.(d, { echo: true }), 50);
    const live = (on) => sendLive({ k: 'dtaim', who: me, on, x: K.aim[0], y: K.aim[1] });
    K.mc = miniCanvas({ aspect: 1, maxHeight: '41vh', draw: (g, w, h) => K.draw(g, w, h) });
    const dartList = () => { const v = K.v; return v.turnDarts.length ? v.turnDarts : (v.lastTurn && ctx.now() < v.busyUntil ? v.lastTurn.darts : []); };
    K.draw = (g, w, h) => {
      const v = K.v; if (!v) return;
      const now = performance.now(), s = Math.min(w, h), ox = (w - s) / 2, oy = (h - s) / 2, k = s / 2 / RING.board;
      const bc = boardCanvas(Math.min(1024, Math.round(s * (devicePixelRatio || 1) * 1.5 / 64) * 64 || 512));
      g.drawImage(bc, ox, oy, s, s);
      const toX = (mm) => ox + s / 2 + mm * k, toY = (mm) => oy + s / 2 - mm * k;
      const an = K.anim && now - K.anim.t0 < FLY + 1000 ? K.anim : null;
      const list = dartList();
      const col = (id) => P.get(id)?.color || '#f4b942';
      for (const d of list) {
        if (an && d.seq === an.d.seq) {
          const t = (now - an.t0) / FLY;
          if (t < 1) { const e = easeOut(clamp(t, 0, 1)), x = toX(d.x), y = toY(d.y), r = 9 * k / 0.5;
            drawStuck(g, x + (1 - e) * 0, y + (1 - e) * s * 0.55, Math.max(7, 8 * (1 + (1 - e) * 1.8)), col(d.by)); continue; }
        }
        drawStuck(g, toX(d.x), toY(d.y), 8, col(d.by), an && d.seq === an.d.seq && now - an.t0 < FLY + 700);
      }
      // result pop
      if (an && now - an.t0 > FLY) {
        const d = an.d, t = clamp((now - an.t0 - FLY) / 250, 0, 1), txt = d.label === 'Miss' ? 'Miss' : `${d.label}${d.pts ? ' · ' + d.pts : ''}`;
        g.save(); g.globalAlpha = Math.min(1, t * (1.2 - clamp((now - an.t0 - FLY - 900) / 600, 0, 1)));
        g.font = '800 22px sans-serif'; const tw = g.measureText(txt).width + 30, cx = w / 2, cy = oy + s * 0.5;
        g.fillStyle = 'rgba(31,43,38,.94)'; g.beginPath(); g.roundRect ? g.roundRect(cx - tw / 2, cy - 22, tw, 44, 22) : g.rect(cx - tw / 2, cy - 22, tw, 44); g.fill();
        g.fillStyle = d.bust ? '#ff9a8a' : '#fff6c8'; g.textAlign = 'center'; g.fillText(d.bust ? 'Bust!' : txt, cx, cy + 8); g.restore();
      }
      // reticle: mine, or the thrower's relayed one
      let aim = null;
      if (K.mine) aim = K.aim; else if (K.rem && K.rem.on && now - K.rem.at < 1500) aim = [K.rem.x, K.rem.y];
      if (aim && !an) {
        const x = toX(aim[0]), y = toY(aim[1]), wr = WOB * k;
        g.strokeStyle = '#f4b942'; g.fillStyle = 'rgba(244,185,66,.2)'; g.lineWidth = 2;
        g.beginPath(); g.arc(x, y, wr, 0, 7); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(x - wr - 8, y); g.lineTo(x + wr + 8, y); g.moveTo(x, y - wr - 8); g.lineTo(x, y + wr + 8); g.lineWidth = 1.5; g.stroke();
        // magnifier in the corner farthest from the reticle
        const R = s * 0.2, corners = [[R + 4, R + 4], [w - R - 4, R + 4], [R + 4, h - R - 4], [w - R - 4, h - R - 4]];
        const cc = corners.reduce((b, c) => Math.hypot(c[0] - x, c[1] - y) > Math.hypot(b[0] - x, b[1] - y) ? c : b);
        const kb = bc.width / 2 / RING.board, span = 42;
        g.save(); g.beginPath(); g.arc(cc[0], cc[1], R, 0, 7); g.clip();
        g.fillStyle = '#000'; g.fillRect(cc[0] - R, cc[1] - R, 2 * R, 2 * R);
        g.drawImage(bc, bc.width / 2 + aim[0] * kb - span * kb, bc.width / 2 - aim[1] * kb - span * kb, 2 * span * kb, 2 * span * kb, cc[0] - R, cc[1] - R, 2 * R, 2 * R);
        const z = R / span;
        for (const d of list) drawStuck(g, cc[0] + (d.x - aim[0]) * z, cc[1] - (d.y - aim[1]) * z, 8 * z * 0.7, col(d.by));
        g.strokeStyle = '#f4b942'; g.lineWidth = 2; g.beginPath(); g.arc(cc[0], cc[1], WOB * z, 0, 7); g.stroke();
        g.lineWidth = 1; g.beginPath(); g.moveTo(cc[0] - R, cc[1]); g.lineTo(cc[0] + R, cc[1]); g.moveTo(cc[0], cc[1] - R); g.lineTo(cc[0], cc[1] + R); g.stroke();
        g.restore();
        g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(cc[0], cc[1], R, 0, 7); g.stroke();
        const lab = labelAt(aim[0], aim[1]); g.fillStyle = 'rgba(6,17,13,.85)'; g.fillRect(cc[0] - 34, cc[1] + R - 6, 68, 24); g.fillStyle = '#fff'; g.font = '800 16px sans-serif'; g.textAlign = 'center'; g.fillText(lab.label, cc[0], cc[1] + R + 12);
      }
    };
    const down = (e) => {
      if (!K.mine) return;
      K.drag = { x0: e.clientX, y0: e.clientY, a0: K.aim.slice() };
      try { K.mc.el.setPointerCapture(e.pointerId); } catch {}
      live(true); e.preventDefault();
    };
    const move = (e) => {
      const d = K.drag; if (!d) return;
      const r = K.mc.el.getBoundingClientRect(), s = Math.min(r.width, r.height), k = s / 2 / RING.board;
      let x = d.a0[0] + (e.clientX - d.x0) / k * 0.85, y = d.a0[1] - (e.clientY - d.y0) / k * 0.85; const m = Math.hypot(x, y);
      if (m > 200) { x *= 200 / m; y *= 200 / m; }
      K.aim = [Math.round(x), Math.round(y)]; live(true);
    };
    const up = () => { K.drag = null; sendLive.cancel(); ctx.live?.({ k: 'dtaim', who: me, on: K.mine, x: K.aim[0], y: K.aim[1] }, { echo: true }); };
    K.mc.el.addEventListener('pointerdown', down); K.mc.el.addEventListener('pointermove', move);
    K.mc.el.addEventListener('pointerup', up); K.mc.el.addEventListener('pointercancel', up);
    ctx.onLive?.('darts', (d, m) => { if (m?.tv && d?.k === 'dtaim' && d.who !== me) K.rem = { ...d, at: performance.now() }; });
    const dart = el('div', { style: { pointerEvents: 'none' } }); dart.innerHTML = DART_SVG;
    const hint = el('div', { class: 'dp-hint' }, 'Flick up to throw');
    const pad = flickPad({ height: '15vh', enabled: () => K.mine, children: [hint, dart],
      onDrag: (dx, dy) => { dart.firstChild.style.transform = `translate(${dx * 0.4}px, ${Math.min(0, dy) * 0.5}px)`; },
      onFlick: ({ vx, vy }) => {
        sfx.flip(); K.mine = false; pad.classList.add('dp-off'); ctx.live?.({ k: 'dtaim', who: me, on: false }, { echo: true });
        ctx.act({ type: 'throw', x: K.aim[0], y: K.aim[1], vx, vy }).catch(() => { K.mine = true; pad.classList.remove('dp-off'); });
      } });
    Object.assign(K, { st, scores, pad, how });
    box.append(el('div', { class: 'dp' }, st, K.mc.el, how, pad, scores));
    return K;
  });
  const prev = K.v; K.v = v;
  if (K.fresh) K.seen = v.seq;
  else if (v.last && v.seq !== K.seen) { K.seen = v.seq; if (prev) { K.anim = { t0: performance.now(), d: v.last }; K.mc.kick(); } }
  const nowMs = performance.now(), animating = !!K.anim && nowMs - K.anim.t0 < FLY + 600;
  const mine = !v.finished && v.current === me && !busy && !animating;
  if (mine && !K.was) K.aim = [Math.round(K.aim[0]), Math.round(K.aim[1])];
  K.mine = mine;
  K.pad.classList.toggle('dp-off', !mine);
  const cur = P.get(v.current)?.name || '?', l = v.last;
  const lastTxt = l ? `${P.get(l.by)?.name}: ${l.label}${l.pts ? ' (' + l.pts + ')' : ''}${l.note ? ' · ' + l.note : ''}` : 'Aim at a number, then flick.';
  const need = v.order.includes(me) ? needText(v, me) : '';
  put(K.st, el('b', {}, busy || animating ? 'Dart on its way…' : mine ? `Your throw: dart ${v.dart + 1} of 3` : `${cur} is throwing`), el('span', {}, mine ? need : lastTxt), mine && l ? el('span', { style: { display: 'block', opacity: .7 } }, `Last: ${lastTxt}`) : null);
  K.how.textContent = mine ? HOW : `${cur} is aiming…`; K.how.classList.toggle('off', !mine);
  put(K.scores, v.order.map(id => el('span', { class: id === v.current ? 'on' : '' }, `${P.get(id)?.name || '?'} ${scoreText(v, id)}`)));
  K.mc.kick();
  if (busy || animating) { clearTimeout(K.t); K.t = setTimeout(() => ctx.rerender?.(), Math.max(80, v.busyUntil - ctx.now() + 50, animating ? FLY + 650 - (nowMs - K.anim.t0) : 0)); }
  if (mine && !K.was) { try { navigator.vibrate?.(30); } catch {} }
  K.was = mine;
}
