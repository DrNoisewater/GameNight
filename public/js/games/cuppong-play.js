// Beer Pong: phone. A slingshot: put your thumb on the ball, pull it back and let go. The picture is the far end of the
// table seen from behind your ball, with the predicted arc and the landing circle (the server's random wobble).
// After the throw this same picture plays the ball's flight and the splash / rim / miss, so you watch it here.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen, miniCanvas, throttle, easeOut } from './arcade3d-common.js';
import { TEAM_COL, TEAM_NAME, CUP_H, BALL_R, PHONE_FROM, drawScene, drawBall, drawPrediction, pullToAim, aimToPull, arcAt, clamp, teamOf } from './cuppong-common.js';

addCss('cp-play-css', `
.cpp { display: flex; flex-direction: column; gap: 8px; align-items: stretch; }
.cpp-st { text-align: center; height: 66px; flex-shrink: 0; overflow: hidden; } .cpp-st b { display: block; font-family: var(--serif); font-size: 20px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .cpp-st span { display: block; font-size: 14px; line-height: 18px; color: var(--mint); }
.cpp .a3-mini { touch-action: none; border-radius: 22px; box-shadow: inset 0 0 0 3px rgba(255,255,255,.7), 0 0 0 3px #d62a1f, 0 0 0 6px #1f5fd0, 0 12px 26px rgba(0,0,0,.5); }
.cpp-st b { text-shadow: 0 3px 0 rgba(0,0,0,.4); }
.cpp-how { text-align: center; font-size: 14px; font-weight: 700; color: var(--cream); line-height: 18px; height: 36px; flex-shrink: 0; }
.cpp-how.off { color: var(--mint); font-weight: 400; }
.cpp-teams { display: flex; gap: 6px; font-size: 13px; flex-wrap: wrap; justify-content: center; flex-shrink: 0; }
.cpp-teams span { background: rgba(14,12,40,.7); border-radius: 999px 999px 14px 14px; padding: 4px 12px; border: 2px solid transparent; font-weight: 700; }
.cpp-teams span.on { border-color: var(--gold); }
`);

const FLIGHT = 1150, RESULT = 1400;
const LABEL = { sunk: 'SPLASH! In the cup', rim: 'Rim: bounced out', miss: 'Miss' };
const LCOL = { sunk: '#7fe0a6', rim: '#f4b942', miss: '#c9c4b4' };
const HOW = 'Pull the ball back and let go: it flies the opposite way, a longer pull throws farther.';

function ballAt(g, V, L, ms) {
  // Where the ball is after the throw: its arc to the landing spot, then the splash / bounce / roll.
  const yEnd = L.result === 'miss' ? BALL_R : CUP_H, to = [L.x, yEnd, L.d];
  let p, fade = 1;
  if (ms < FLIGHT) p = arcAt(PHONE_FROM, to, ms / FLIGHT);
  else {
    const t = (ms - FLIGHT) / 1000;
    if (L.result === 'sunk') { p = [L.x, Math.max(0.03, CUP_H - t * 0.7), L.d]; fade = clamp(1 - (t - 0.1) * 3.5, 0, 1); }
    else if (L.result === 'rim') { const s = L.x >= 0 ? 1 : -1; p = [L.x + s * t * 0.16, BALL_R + Math.max(0, (CUP_H - BALL_R) + 0.5 * t - 3.2 * t * t) * 0.6, L.d + t * 0.09]; fade = clamp(1.4 - t, 0, 1); }
    else { const b = Math.abs(Math.sin(t * 7)) * 0.07 * Math.max(0, 1 - t * 1.3); p = [L.x + (L.x >= 0 ? 1 : -1) * t * 0.04, BALL_R + b, L.d + t * 0.22]; fade = clamp(1.2 - t, 0, 1); }
  }
  const s = V.proj(p[0], p[1], p[2]); if (!s) return;
  const sh = V.proj(p[0], 0, p[2]);
  if (sh && p[1] > 0.03) { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(sh[0], sh[1], BALL_R * sh[2] * 0.9, BALL_R * sh[2] * 0.25, 0, 0, 7); g.fill(); }
  drawBall(g, s[0], s[1], Math.max(4, BALL_R * 1.5 * s[2]), fade);
}

function splash(g, V, L, ms) {
  const t = (ms - FLIGHT) / 1000; if (t < 0 || t > 0.9) return;
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, sp = 0.25 + (i % 5) * 0.08, vy = 1.3 + (i % 4) * 0.3;
    const p = V.proj(L.x + Math.cos(a) * sp * t * 0.25, CUP_H + vy * t - 4.5 * t * t, L.d + Math.sin(a) * sp * t * 0.25); if (!p) continue;
    g.fillStyle = `rgba(160,225,245,${clamp(1 - t * 1.2, 0, 1)})`; g.beginPath(); g.arc(p[0], p[1], Math.max(1.5, 0.011 * p[2]), 0, 7); g.fill();
  }
}

export function render(app, v, ctx) {
  const P = ctx.players, me = ctx.pid, mt = teamOf(v, me);
  const busy = ctx.now() < v.busyUntil;
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Beer Pong'), el('span', { class: 'muted', style: { fontSize: '13px' } }, mt >= 0 ? `${TEAM_NAME[mt]} team` : 'Watching'));
  const K = keepScreen(app, 'cuppong', bar, (box) => {
    const K = { aim: null, pull: null, rem: null, anim: null, seen: -1, v: null, cupsBefore: null };
    const st = el('div', { class: 'cpp-st' }), teams = el('div', { class: 'cpp-teams' }), how = el('div', { class: 'cpp-how' }, HOW);
    const sendLive = throttle((d) => ctx.live?.(d), 50);
    const geom = (w, h) => ({ ax: w / 2, ay: h * 0.78, maxPull: h * 0.2 });
    K.mc = miniCanvas({ aspect: 0.64, fit: true, draw: (g, w, h, t) => K.draw(g, w, h, t) });
    K.draw = (g, w, h) => {
      const v = K.v; if (!v) return;
      const now = performance.now(), an = K.anim && now - K.anim.t0 < FLIGHT + RESULT ? K.anim : null;
      const foe = an ? 1 - an.last.team : 1 - v.turn.team;
      let cups = an ? an.before : v.teams[foe].cups;
      const L = an?.last, ms = an ? now - an.t0 : 0;
      const lift = {};
      if (an && L.result === 'sunk' && ms > FLIGHT + 120) lift[L.cup] = easeOut(clamp((ms - FLIGHT - 120) / 700, 0, 1));
      const V = drawScene(g, w, h, cups, TEAM_COL[foe], { lift });
      const { ax, ay, maxPull } = geom(w, h), u = V.u, wob = v.wobble || 0.027;
      // pull to show: my own finger, or the thrower's relayed pull
      let pull = null, aim = null;
      if (K.mine && K.pull) { pull = [K.pull.dx, K.pull.dy]; aim = K.aim; }
      else if (!K.mine && K.rem && K.rem.on && now - K.rem.at < 1500) { aim = K.rem; pull = aimToPull(K.rem, maxPull); }
      if (aim && !an) drawPrediction(g, V, aim, wob);
      // slingshot fork + bands + ball
      const bx = ax + (pull ? pull[0] : 0), by = ay + (pull ? pull[1] : 0);
      const arms = [[ax - u * 0.17, ay - h * 0.012], [ax + u * 0.17, ay - h * 0.012]];
      g.lineCap = 'round';
      g.strokeStyle = '#6b4426'; g.lineWidth = u * 0.035;
      for (const a of arms) { g.beginPath(); g.moveTo(ax + (a[0] - ax) * 0.25, h * 1.01); g.lineTo(a[0], a[1]); g.stroke(); }
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = u * 0.012;
      for (const a of arms) { g.beginPath(); g.moveTo(ax + (a[0] - ax) * 0.25 - 2, h * 1.01); g.lineTo(a[0] - 2, a[1]); g.stroke(); }
      const showBall = !an;
      if (showBall) {
        g.strokeStyle = '#e8dcc0'; g.lineWidth = Math.max(2, u * 0.012);
        for (const a of arms) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(bx, by); g.stroke(); }
        drawBall(g, bx, by, u * 0.055);
        if (K.mine && !K.pull) { // idle hint: the ball wants to be pulled down
          const k = (Math.sin(now / 380) + 1) / 2;
          g.fillStyle = `rgba(244,185,66,${0.35 + 0.5 * k})`; const y0 = ay + u * 0.09 + k * 10;
          g.beginPath(); g.moveTo(ax - 14, y0); g.lineTo(ax + 14, y0); g.lineTo(ax, y0 + 20); g.closePath(); g.fill();
          g.fillStyle = '#fff'; g.font = '700 13px sans-serif'; g.textAlign = 'center'; g.fillText('PULL BACK', ax, y0 + 38);
        } else if (K.mine && K.pull && !K.aim) { g.fillStyle = '#fff'; g.font = '700 13px sans-serif'; g.textAlign = 'center'; g.fillText('keep pulling down…', ax, h * 0.2); }
      }
      if (an) {
        ballAt(g, V, L, ms);
        if (L.result === 'sunk') splash(g, V, L, ms);
        if (ms > FLIGHT + 80) {
          const k = easeOut(clamp((ms - FLIGHT - 80) / 260, 0, 1));
          g.save(); g.globalAlpha = k; g.textAlign = 'center';
          const txt = LABEL[L.result], tw = g.measureText(txt).width;
          g.font = '800 22px sans-serif'; const w2 = g.measureText(txt).width + 36;
          g.fillStyle = 'rgba(14,12,40,.88)'; g.beginPath(); g.roundRect ? g.roundRect(w / 2 - w2 / 2, h * 0.08 - 24, w2, 44, 22) : g.rect(w / 2 - w2 / 2, h * 0.08 - 24, w2, 44); g.fill();
          g.fillStyle = LCOL[L.result]; g.fillText(txt, w / 2, h * 0.08 + 7);
          if (L.note) { g.font = '700 15px sans-serif'; g.fillStyle = '#f4b942'; g.fillText(L.note, w / 2, h * 0.08 + 38); }
          g.restore();
        }
      }
    };
    const down = (e) => {
      if (!K.mine) return;
      const [px, py, w, h] = K.mc.toLocal(e); if (py < h * 0.4) return;
      K.pull = { x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, w, h }; K.aim = null;
      try { K.mc.el.setPointerCapture(e.pointerId); } catch {}
      e.preventDefault();
    };
    const move = (e) => {
      const p = K.pull; if (!p) return;
      const { maxPull } = geom(p.w, p.h);
      let dx = e.clientX - p.x0, dy = e.clientY - p.y0; const len = Math.hypot(dx, dy), lim = maxPull * 1.1;
      if (len > lim) { dx *= lim / len; dy *= lim / len; }
      p.dx = dx; p.dy = dy;
      K.aim = pullToAim(dx, dy, maxPull);
      sendLive(K.aim ? { k: 'cpaim', who: me, on: true, ...K.aim } : { k: 'cpaim', who: me, on: false });
    };
    const up = () => {
      const p = K.pull; if (!p) return; K.pull = null;
      const a = K.aim; K.aim = null; sendLive.cancel(); ctx.live?.({ k: 'cpaim', who: me, on: false });
      if (!a) return; // too short or the wrong way: nothing thrown
      sfx.flip(); K.mine = false; K.sent = a;
      ctx.act({ type: 'throw', x: a.x, d: a.d, pw: a.pw }).catch(() => { K.mine = true; K.sent = null; });
    };
    K.mc.el.addEventListener('pointerdown', down); K.mc.el.addEventListener('pointermove', move);
    K.mc.el.addEventListener('pointerup', up); K.mc.el.addEventListener('pointercancel', () => { K.pull = null; K.aim = null; ctx.live?.({ k: 'cpaim', who: me, on: false }); });
    ctx.onLive?.('cuppong', (d, m) => { if (m?.tv && d?.k === 'cpaim' && d.who !== me) K.rem = { ...d, at: performance.now() }; });
    Object.assign(K, { st, teams, how });
    box.append(el('div', { class: 'cpp' }, st, K.mc.node, how, teams));
    return K;
  });
  const prev = K.v; K.v = v;
  const nowMs = performance.now();
  if (K.fresh) K.seen = v.seq;
  else if (v.last && v.seq !== K.seen) {
    K.seen = v.seq;
    if (prev) { K.anim = { t0: nowMs, last: v.last, before: prev.teams[1 - v.last.team].cups }; K.sent = null; K.mc.kick(); setTimeout(() => ctx.rerender?.(), FLIGHT + RESULT + 60); const l = v.last; if (l.by === me) setTimeout(() => { if (l.result === 'sunk') sfx.splash(); else if (l.result === 'rim') sfx.tick(); else sfx.play('thunk'); }, FLIGHT); }
  }
  const animating = !!K.anim && nowMs - K.anim.t0 < FLIGHT + RESULT;
  if (v.finished && !animating) {
    put(app, el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Beer Pong')),
      el('div', { class: 'cpp-st', style: { margin: '30px 0' } }, el('b', {}, mt === v.winnerTeam ? 'Your team won!' : mt < 0 ? `${TEAM_NAME[v.winnerTeam]} cups win` : 'Not this time'), el('span', {}, v.resultNote || '')),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'cuppong', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }
  if (v.finished) { setTimeout(() => ctx.rerender?.(), FLIGHT + RESULT + 80); }
  const mine = !v.finished && v.current === me && !busy && !animating && !K.sent;
  K.mine = mine;
  if (!mine) K.pull = null;
  const cur = P.get(v.current)?.name || '?', l = v.last;
  const red = v.redeem ? ' · Redemption: keep going until you miss' : '';
  const head = animating ? 'Ball in the air…' : v.finished ? 'Game over' : mine ? (v.redeem ? 'Redemption throw!' : `Your throw: ball ${v.turn.ball} of 2${v.turn.back ? ' (balls back!)' : ''}`) : busy ? 'Next thrower…' : `${cur} is lining up a throw`;
  const lastTxt = l && !animating ? `${P.get(l.by)?.name}: ${{ sunk: 'in the cup!', rim: 'off the rim', miss: 'missed' }[l.result]}${l.note ? ' · ' + l.note : ''}` : v.redeem ? `Redemption: ${TEAM_NAME[v.turn.team]} keeps throwing until a miss` : (v.overtime ? 'Overtime: 3 cups each' : 'Sink all of the other team’s cups.');
  put(K.st, el('b', {}, head), el('span', {}, lastTxt + (l || !v.redeem ? '' : red)));
  K.how.textContent = mine ? HOW : animating || busy ? 'Watch the TV or this picture: the ball is on its way.' : `${cur} is pulling the ball back…`;
  K.how.classList.toggle('off', !mine);
  put(K.teams, [0, 1].map(t => el('span', { class: v.turn.team === t ? 'on' : '', style: { color: TEAM_COL[t] } }, `${TEAM_NAME[t]}: ${v.teams[t].cups.length} cups`)));
  K.mc.kick();
  if (busy) { clearTimeout(K.t); K.t = setTimeout(() => ctx.rerender?.(), v.busyUntil - ctx.now() + 50); }
  if (mine && !K.was) { try { navigator.vibrate?.(30); } catch {} }
  K.was = mine;
}
