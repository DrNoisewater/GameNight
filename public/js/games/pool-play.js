// Pool Hall: phone. Drag on the little table to aim (or to place the cue ball when you have ball in hand),
// nudge for fine aim, pick spin on the ball face, then pull the power bar down and let go to shoot.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen, aimSurface, powerBar, spinPicker, throttle } from './arcade3d-common.js';
import { ballColor, isStripe, teamName, groupLabel, aimGuide } from './pool-common.js';

addCss('pool-play-css', `
.plp { display: flex; flex-direction: column; gap: 10px; }
.plp-st { text-align: center; } .plp-st b { display: block; font-family: var(--serif); font-size: 24px; }
.plp-st span { font-size: 14px; color: var(--mint); } .plp-st span.foul { color: #ff9b7a; }
.plp-table { width: 100%; display: block; border-radius: 14px; }
.plp-row { display: flex; gap: 10px; align-items: stretch; }
.plp-side { flex: 1; display: flex; flex-direction: column; gap: 10px; align-items: center; justify-content: space-between; }
.plp-nudge { display: flex; gap: 8px; width: 100%; }
.plp-nudge button { flex: 1; min-height: 48px; font-size: 20px; }
.plp-mode { width: 100%; min-height: 46px; }
.plp-hint { font-size: 12.5px; color: var(--mint); text-align: center; }
.plp-off { opacity: .45; pointer-events: none; }
`);

const S = { angle: 0, power: 0, sx: 0, sy: 0, placing: false, place: null, aimN: -1, busyTimer: null };

function draw(cv, v, mine) {
  const dpr = window.devicePixelRatio || 1, cw = cv.clientWidth || 360, { L, W, R } = v.table;
  const pad = 14, k = (cw - 2 * pad) / L, ch = Math.round(W * k + 2 * pad);
  if (cv.width !== Math.round(cw * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); cv.style.height = `${ch}px`; }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const X = (x) => pad + (x + L / 2) * k, Y = (y) => pad + (W / 2 - y) * k;
  g.fillStyle = '#4a2816'; g.fillRect(0, 0, cw, ch);
  g.fillStyle = '#1c6b4a'; g.fillRect(pad, pad, L * k, W * k);
  g.strokeStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.moveTo(X(v.table.headX), pad); g.lineTo(X(v.table.headX), pad + W * k); g.stroke();
  g.fillStyle = '#050505'; for (const p of v.table.pockets) { g.beginPath(); g.arc(X(p.x), Y(p.y), p.r * k * 0.9, 0, 7); g.fill(); }
  const balls = v.balls.slice();
  if (S.placing && S.place) balls[0] = S.place;
  const r = Math.max(4, R * k);
  if (balls[0] && mine && !S.placing) {
    const gd = aimGuide({ ...v, balls }, S.angle);
    if (gd) {
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.5; g.setLineDash([5, 4]);
      g.beginPath(); g.moveTo(X(balls[0][0]), Y(balls[0][1])); g.lineTo(X(gd.x), Y(gd.y)); g.stroke(); g.setLineDash([]);
      if (gd.kind === 'ball') {
        g.beginPath(); g.arc(X(gd.x), Y(gd.y), r, 0, 7); g.stroke();
        const b = balls[gd.id]; g.beginPath(); g.moveTo(X(b[0]), Y(b[1])); g.lineTo(X(b[0] + gd.ox * 0.3), Y(b[1] + gd.oy * 0.3)); g.stroke();
      }
    }
  }
  balls.forEach((b, i) => {
    if (!b) return;
    g.fillStyle = isStripe(i) ? '#f4f1e6' : ballColor(i); g.beginPath(); g.arc(X(b[0]), Y(b[1]), r, 0, 7); g.fill();
    if (isStripe(i)) { g.save(); g.beginPath(); g.arc(X(b[0]), Y(b[1]), r, 0, 7); g.clip(); g.fillStyle = ballColor(i); g.fillRect(X(b[0]) - r, Y(b[1]) - r * 0.5, 2 * r, r); g.restore(); }
    if (i === 0 && S.placing) { g.strokeStyle = '#f4b942'; g.lineWidth = 2; g.beginPath(); g.arc(X(b[0]), Y(b[1]), r + 4, 0, 7); g.stroke(); }
  });
  return { X, Y, k, pad };
}

export function render(app, v, ctx) {
  const P = ctx.players, me = ctx.pid, mySide = v.teams.findIndex(t => t.includes(me));
  const rolling = ctx.now() < v.busyUntil;
  const mine = !v.finished && v.current === me && !rolling;
  if (rolling && !S.busyTimer) S.busyTimer = setTimeout(() => { S.busyTimer = null; ctx.rerender?.(); }, v.busyUntil - ctx.now() + 60);
  if (v.finished) {
    S.aimN = -1;
    const won = mySide === v.winner;
    put(app, el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Pool Hall')),
      el('div', { class: 'plp-st', style: { margin: '30px 0' } }, el('b', {}, mySide < 0 ? `${teamName(v, P, v.winner)} won` : won ? 'You won!' : `${teamName(v, P, v.winner)} won`), el('span', {}, v.last?.text || '')),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'pool', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }
  const g = mySide >= 0 ? v.groups?.[mySide] : null;
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Pool Hall'), el('span', { class: 'muted', style: { fontSize: '13px' } }, mySide < 0 ? 'Watching' : groupLabel(g)));
  const K = keepScreen(app, 'pool', bar, (box) => {
    const st = el('div', { class: 'plp-st' });
    const cv = el('canvas', { class: 'plp-table' });
    const sendAim = throttle((o) => ctx.act({ type: 'aim', angle: S.angle, sx: S.sx, sy: S.sy, ...o }).catch(() => {}));
    const K = { st, cv, sendAim, geo: null };
    const redraw = () => { K.geo = draw(cv, K.v, K.mine); };
    K.redraw = redraw;
    aimSurface(cv, {
      enabled: () => K.mine,
      origin: () => { const b = (S.placing ? S.place : null) || K.v.balls[0]; return b ? [K.geo.X(b[0]), K.geo.Y(b[1])] : [0, 0]; },
      onAim: (a, throttled) => { if (S.placing || !K.v.balls[0]) return; S.angle = a; if (!throttled) redraw(); else sendAim({ angle: a }); },
    });
    // ball in hand: drag the cue ball; it is sent on release
    let dragging = false;
    const placeAt = (e) => { const r = cv.getBoundingClientRect(), G = K.geo, { L, W, R } = K.v.table;
      const x = (e.clientX - r.left - G.pad) / G.k - L / 2, y = W / 2 - (e.clientY - r.top - G.pad) / G.k;
      S.place = [Math.max(-L / 2 + R, Math.min((K.v.ballInHand === 'kitchen' ? K.v.table.headX : L / 2 - R), x)), Math.max(-W / 2 + R, Math.min(W / 2 - R, y))]; redraw(); };
    cv.addEventListener('pointerdown', (e) => { if (K.mine && S.placing) { dragging = true; placeAt(e); } });
    cv.addEventListener('pointermove', (e) => { if (dragging) placeAt(e); });
    cv.addEventListener('pointerup', () => { if (!dragging) return; dragging = false;
      ctx.act({ type: 'place', x: S.place[0], y: S.place[1] }).then(() => { S.placing = false; sfx.tick(); }).catch(() => {}); });
    const nudge = (d) => el('button', { class: 'btn ghost', onclick: () => { S.angle += d; redraw(); sendAim({ angle: S.angle }); } }, d < 0 ? '↻' : '↺');
    const mode = el('button', { class: 'btn ghost plp-mode', onclick: () => { S.placing = !S.placing; if (S.placing) S.place = K.v.balls[0] || [K.v.table.headX - 0.2, 0]; redraw(); render(app, K.v, ctx); } });
    const spin = spinPicker({ onChange: (sx, sy) => { S.sx = sx; S.sy = sy; sendAim({}); } });
    const power = powerBar({ height: 230, enabled: () => K.mine && !S.placing && !!K.v.balls[0],
      onChange: (p) => { S.power = p; if (p > 0) sendAim({ power: p, pull: true }); },
      onShoot: (p) => { sendAim.cancel(); sfx.flip(); ctx.act({ type: 'shoot', angle: S.angle, power: p, sx: S.sx, sy: S.sy }).catch(() => {}); } });
    const ctrls = el('div', { class: 'plp-row' },
      el('div', { class: 'plp-side' }, el('div', { class: 'plp-nudge' }, nudge(-0.004), nudge(0.004)), spin, el('div', { class: 'plp-hint' }, 'Tap the ball for spin · centre = none'), mode),
      power);
    Object.assign(K, { ctrls, mode, power, spin });
    box.append(el('div', { class: 'plp' }, st, cv, el('div', { class: 'plp-hint' }, 'Drag on the table to aim'), ctrls));
    return K;
  });
  K.v = v; K.mine = mine;
  // follow the server's aim unless we're the one aiming (then our local angle wins)
  if (!mine || K.fresh || S.aimN < 0) { S.angle = v.aim.angle; }
  S.aimN = mine ? Math.max(S.aimN, 0) : -1;
  if (!v.ballInHand || !mine) S.placing = false;
  else if (!v.balls[0] && !S.placing) { S.placing = true; S.place = [v.table.headX - 0.2, 0]; }
  const shooter = P.get(v.current)?.name || '?';
  let line, sub = v.last?.text || '';
  if (rolling) { line = 'Balls rolling…'; sub = ''; }
  else if (mine) line = S.placing ? 'Ball in hand: drag the cue ball' : v.isBreak ? 'Your break!' : 'Your shot';
  else line = v.thinking ? `${shooter} is lining up…` : `${shooter} to shoot`;
  put(K.st, el('b', {}, line), sub ? el('span', { class: v.last?.foul ? 'foul' : '' }, sub) : null);
  K.ctrls.classList.toggle('plp-off', !mine);
  K.power.setEnabled(mine && !S.placing && !!v.balls[0]);
  K.mode.hidden = !(mine && v.ballInHand);
  K.mode.textContent = S.placing ? 'Done: aim now' : 'Move the cue ball';
  if (S.placing && !v.balls[0]) K.mode.hidden = true;
  K.redraw();
  if (v.current === me && !K.wasMine && !rolling) { try { navigator.vibrate?.(30); } catch {} }
  K.wasMine = mine;
}
