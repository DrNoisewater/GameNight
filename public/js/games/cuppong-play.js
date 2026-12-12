// Cup Pong: phone. Tap the target cups to aim, then flick up from the ball to throw.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen, flickPad, throttle } from './arcade3d-common.js';
import { TEAM_COL, TEAM_NAME, drawTarget, pointToAim, teamOf } from './cuppong-common.js';

addCss('cp-play-css', `
.cpp { display: flex; flex-direction: column; gap: 8px; align-items: center; }
.cpp-st { text-align: center; min-height: 48px; } .cpp-st b { display: block; font-family: var(--serif); font-size: 23px; } .cpp-st span { font-size: 14px; color: var(--mint); }
.cpp-cv { width: min(88vw, 40vh); height: min(84vw, 38vh); touch-action: none; border-radius: 16px; box-shadow: inset 0 0 0 2px var(--line); }
.cpp .a3-pad { width: 100%; display: flex; align-items: flex-end; justify-content: center; height: 24vh; }
.cpp-ball { width: 54px; height: 54px; border-radius: 50%; margin-bottom: 14px; background: radial-gradient(circle at 35% 30%, #fff, #e9e3d2 60%, #b9b19a); box-shadow: 0 6px 14px rgba(0,0,0,.45); pointer-events: none; }
.cpp-hint { position: absolute; top: 10px; left: 0; right: 0; text-align: center; font-size: 14px; color: var(--mint); pointer-events: none; }
.cpp-off { opacity: .4; }
.cpp-teams { display: flex; gap: 6px; font-size: 13px; flex-wrap: wrap; justify-content: center; }
.cpp-teams span { background: var(--panel); border-radius: 999px; padding: 4px 10px; border: 2px solid transparent; }
.cpp-teams span.on { border-color: var(--gold); }
`);

const NOTE = { sunk: 'In the cup!', rim: 'Off the rim', miss: 'Missed' };

export function render(app, v, ctx) {
  const P = ctx.players, me = ctx.pid, mt = teamOf(v, me);
  const busy = ctx.now() < v.busyUntil;
  const mine = !v.finished && v.current === me && !busy;
  if (v.finished) {
    put(app, el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Cup Pong')),
      el('div', { class: 'cpp-st', style: { margin: '30px 0' } }, el('b', {}, mt === v.winnerTeam ? 'Your team won!' : mt < 0 ? `${TEAM_NAME[v.winnerTeam]} cups win` : 'Not this time'), el('span', {}, v.resultNote || '')),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'cuppong', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Cup Pong'), el('span', { class: 'muted', style: { fontSize: '13px' } }, mt >= 0 ? `${TEAM_NAME[mt]} team` : 'Watching'));
  const K = keepScreen(app, 'cuppong', bar, (box) => {
    const K = { aim: { x: 0, d: 2.03 } };
    const st = el('div', { class: 'cpp-st' }), teams = el('div', { class: 'cpp-teams' });
    const cv = el('canvas', { class: 'cpp-cv' });
    const sendAim = throttle(() => ctx.act({ type: 'aim', x: K.aim.x, d: K.aim.d }).catch(() => {}), 100);
    K.draw = () => {
      const dpr = window.devicePixelRatio || 1, w = cv.clientWidth || 300, h = cv.clientHeight || 280;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const v = K.v; if (!v) return;
      const foe = 1 - v.turn.team;
      drawTarget(g, w, h, v.teams[foe].cups, K.mine ? K.aim : v.aim, TEAM_COL[foe], null);
    };
    let down = false;
    const aimAt = (e) => { const r = cv.getBoundingClientRect(); K.aim = pointToAim(e.clientX - r.left, e.clientY - r.top, r.width, r.height); K.draw(); sendAim(); };
    cv.addEventListener('pointerdown', (e) => { if (!K.mine) return; down = true; try { cv.setPointerCapture(e.pointerId); } catch {} aimAt(e); e.preventDefault(); });
    cv.addEventListener('pointermove', (e) => { if (down) aimAt(e); });
    cv.addEventListener('pointerup', () => { if (down) { down = false; sendAim.flush(); } });
    const ball = el('div', { class: 'cpp-ball' });
    const hint = el('div', { class: 'cpp-hint' }, 'Flick up from the ball to throw');
    const pad = flickPad({ enabled: () => K.mine, children: [hint, ball],
      onDrag: (dx, dy) => { ball.style.transform = `translate(${dx * 0.5}px, ${Math.min(0, dy) * 0.5}px)`; },
      onFlick: ({ vx, vy }) => { sfx.flip(); K.mine = false; pad.classList.add('cpp-off'); ctx.act({ type: 'throw', x: K.aim.x, d: K.aim.d, vx, vy }).catch(() => { K.mine = true; pad.classList.remove('cpp-off'); }); } });
    Object.assign(K, { st, teams, cv, pad });
    box.append(el('div', { class: 'cpp' }, st, cv, pad, teams));
    return K;
  });
  K.v = v;
  if (K.fresh || !K.mine) K.aim = { ...v.aim };
  K.mine = mine;
  K.pad.classList.toggle('cpp-off', !mine);
  K.cv.classList.toggle('cpp-off', !mine && !!v.current);
  const cur = P.get(v.current)?.name || '?', l = v.last;
  const lastTxt = l ? `${P.get(l.by)?.name}: ${NOTE[l.result]}${l.note ? ' · ' + l.note : ''}` : 'Tap a cup to aim. A medium flick reaches the middle.';
  put(K.st, el('b', {}, busy ? 'Ball in the air…' : mine ? `Your throw: ball ${v.turn.ball} of 2${v.turn.back ? ' (balls back!)' : ''}` : `${cur} is throwing`), el('span', {}, lastTxt));
  put(K.teams, [0, 1].map(t => el('span', { class: v.turn.team === t ? 'on' : '', style: { color: TEAM_COL[t] } }, `${TEAM_NAME[t]}: ${v.teams[t].cups.length} cups`)));
  K.draw();
  if (busy) { clearTimeout(K.t); K.t = setTimeout(() => ctx.rerender?.(), v.busyUntil - ctx.now() + 50); }
  if (mine && !K.was) { try { navigator.vibrate?.(30); } catch {} }
  K.was = mine;
}
