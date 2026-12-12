// Air Hockey: phone. The whole pad is your half of the table (top edge = centre line); slide to move your mallet.
import { el, put } from '../net.js';
import { addCss, keepScreen, dragPad } from './arcade3d-common.js';

addCss('ah-play-css', `
.ahp { display: flex; flex-direction: column; gap: 10px; }
.ahp-score { display: flex; justify-content: center; align-items: center; gap: 16px; font-family: var(--serif); font-size: 30px; font-weight: 800; }
.ahp-score small { font-family: var(--sans); font-size: 13px; font-weight: 600; color: var(--mint); display: block; text-align: center; }
.ahp-st { text-align: center; font-size: 15px; color: var(--mint); min-height: 20px; }
.ahp .a3-pad { background: linear-gradient(180deg, rgba(217,87,59,.25) 0 3px, rgba(255,255,255,.05) 3px), #0c1a22; }
.ahp .a3-pad::after { content: ''; position: absolute; left: 50%; bottom: -60px; width: 160px; height: 120px; margin-left: -80px; border: 3px solid rgba(59,125,217,.4); border-radius: 50%; pointer-events: none; }
.ahp .a3-knob { width: 84px; height: 84px; margin: -42px 0 0 -42px; }
`);

export function render(app, v, ctx) {
  const P = ctx.players, me = ctx.pid, side = v.mySide;
  const other = side === 'L' ? 'R' : 'L';
  if (v.finished) {
    put(app, el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Air Hockey')),
      el('div', { class: 'ahp-score', style: { margin: '30px 0' } }, `${v.score.L} – ${v.score.R}`),
      el('div', { class: 'ahp-st', style: { fontSize: '22px', color: 'var(--cream)' } }, v.winner === me ? 'You won!' : `${P.get(v.winner)?.name || '?'} wins`),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'airhockey', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Air Hockey'), el('span', { class: 'muted', style: { fontSize: '13px' } }, side ? `First to ${v.to}` : 'Watching'));
  const K = keepScreen(app, 'airhockey', bar, (box) => {
    const score = el('div', { class: 'ahp-score' }), st = el('div', { class: 'ahp-st' });
    const pad = side ? dragPad({ height: 'calc(100vh - 230px)', at: [0.5, 0.2], onMove: (u, vv) => ctx.act({ type: 'pad', u, v: vv }).catch(() => {}) }) : null;
    if (pad) pad.el.querySelector('.a3-knob').style.background = P.get(me)?.color || 'var(--gold)';
    box.append(el('div', { class: 'ahp' }, score, st, pad ? pad.el : el('div', { class: 'ahp-st' }, 'Watch the TV!')));
    return { score, st, key: '' };
  });
  const key = `${v.score.L}-${v.score.R}`;
  if (K.key !== key) {
    if (K.key && v.last) { try { navigator.vibrate?.(v.last.scorer === side ? [30, 40, 30] : 120); } catch {} }
    K.key = key;
    const mine = side || 'L', theirs = side ? other : 'R';
    put(K.score, el('div', {}, String(v.score[mine]), el('small', {}, side ? 'You' : P.get(v.sides.L)?.name)), '–',
      el('div', {}, String(v.score[theirs]), el('small', {}, P.get(v.sides[theirs])?.name || '?')));
  }
  const wait = v.resumeAt - ctx.now();
  K.st.textContent = wait > 0 ? 'Get ready…' : 'Top edge = centre line. Slide to move.';
  if (wait > 0) { clearTimeout(K.t); K.t = setTimeout(() => ctx.rerender?.(), wait + 50); }
}
