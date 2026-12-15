// Family suspense games (icebreak, sleepydad, snotgame, mousetrap): shared phone/TV bits. No three.js in here.
import { el, put } from '../net.js';
import { addCss } from './arcade3d-common.js';

addCss('sus-css', `
.sus-side { left: 24px; top: 24px; width: 390px; display: flex; flex-direction: column; gap: 8px; }
.sus-title { font-family: var(--serif); color: var(--gold); font-size: 28px; font-weight: 800; }
.sus-sub { font-size: 18px; color: var(--mint); margin-bottom: 4px; }
.sus-p { display: flex; align-items: center; gap: 12px; padding: 9px 14px; border-radius: 14px; border: 2px solid transparent; font-size: 24px; font-weight: 700; }
.sus-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.sus-p.out { opacity: .45; text-decoration: line-through; }
.sus-p i { width: 20px; height: 20px; border-radius: 50%; flex-shrink: 0; }
.sus-p .nm { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sus-p b { font-family: var(--serif); font-size: 30px; }
.sus-msg { right: 24px; bottom: 24px; width: 420px; text-align: center; font-size: 24px; font-weight: 800; font-family: var(--serif); }
.sus-msg small { display: block; font-family: var(--sans); font-size: 17px; font-weight: 600; color: var(--mint); margin-top: 4px; }
/* phone */
.sp { display: flex; flex-direction: column; align-items: center; gap: 12px; padding-bottom: 24px; }
.sp-st { text-align: center; } .sp-st b { display: block; font-family: var(--serif); font-size: 26px; } .sp-st span { font-size: 15px; color: var(--mint); }
.sp-big { width: 100%; min-height: 76px; font-size: 24px; }
.sp-pills { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; font-size: 13px; }
.sp-pills span { background: var(--panel); border-radius: 999px; padding: 4px 10px; border: 2px solid transparent; }
.sp-pills span.on { border-color: var(--gold); } .sp-pills span.out { opacity: .4; }
.sp-off { opacity: .4; pointer-events: none; }
`);

export const nameOf = (ctx, id) => ctx.players.get(id)?.name || '?';
export const colorOf = (ctx, id) => ctx.players.get(id)?.color || '#999';

// TV: the left player list. `score(id)` gives the big number (or text) on the right; `out(id)` greys a player.
export function sidePanel(node, v, ctx, { title, sub, score = () => '', out = () => false }) {
  put(node, el('div', { class: 'sus-title' }, title), sub ? el('div', { class: 'sus-sub' }, sub) : null,
    v.order.map(id => el('div', { class: `sus-p${id === v.current ? ' on' : ''}${out(id) ? ' out' : ''}` }, el('i', { style: { background: colorOf(ctx, id) } }), el('span', { class: 'nm' }, nameOf(ctx, id)), el('b', {}, score(id)))));
}
export const msgPanel = (node, head, small) => put(node, head, small ? el('small', {}, small) : null);

// Phone: whole game-over screen.
export function endScreen(app, v, ctx, name, gameId) {
  const me = ctx.pid, w = v.winner;
  const headline = v.loser ? (v.loser === me ? 'Oh no, you dropped it!' : `${nameOf(ctx, v.loser)} dropped it`) : (w === me ? 'You won!' : `${nameOf(ctx, w)} wins`);
  // When someone else dropped it, also say plainly how it went for you.
  const mine = (v.results || []).find(r => r.id === me);
  const verdict = v.loser && v.loser !== me && mine ? (mine.win ? 'You win!' : 'Better luck next time') : null;
  put(app, el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, name)),
    el('div', { class: 'sp-st', style: { margin: '30px 0' } }, el('b', {}, headline), verdict ? el('b', { style: { color: 'var(--gold)' } }, verdict) : null, el('span', {}, v.resultNote || '')),
    el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: gameId, seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
    el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
}
export const pillRow = (v, ctx, text) => el('div', { class: 'sp-pills' }, v.order.map(id => el('span', { class: `${id === v.current ? 'on' : ''}${v.out && v.out[id] || v.caged && v.caged[id] ? ' out' : ''}` }, `${nameOf(ctx, id)} ${text(id)}`)));
export const vibrate = (ms = 30) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* no vibration */ } };

// Little synthesised sounds (own audio context; the TV and phones resume it on the first tap or key).
let ac = null;
function ctxA() {
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; } catch (e) { return null; }
}
// notes: [startFreq, endFreq, startSec, lenSec, type, gain]
export function tones(notes) {
  const a = ctxA(); if (!a) return;
  const now = a.currentTime;
  for (const [f0, f1, at, len, type = 'sine', gain = 0.2] of notes) {
    try {
      const o = a.createOscillator(), g = a.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, now + at); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + at + len);
      g.gain.setValueAtTime(0.0001, now + at); g.gain.exponentialRampToValueAtTime(gain, now + at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, now + at + len);
      o.connect(g).connect(a.destination); o.start(now + at); o.stop(now + at + len + 0.05);
    } catch (e) { /* ignore */ }
  }
}
export const S = {
  pop: () => tones([[300, 900, 0, 0.12, 'sine', 0.3], [1200, 200, 0.1, 0.25, 'triangle', 0.2]]),
  boing: () => tones([[180, 520, 0, 0.12, 'sine', 0.3], [520, 140, 0.12, 0.5, 'sine', 0.25]]),
  crack: () => tones([[900, 200, 0, 0.08, 'square', 0.15], [300, 80, 0.05, 0.2, 'sawtooth', 0.12]]),
  splash: () => tones([[600, 120, 0, 0.35, 'sawtooth', 0.1], [300, 60, 0.05, 0.4, 'triangle', 0.15]]),
  squelch: () => tones([[220, 90, 0, 0.3, 'sawtooth', 0.15], [140, 300, 0.1, 0.25, 'sine', 0.15]]),
  clack: () => tones([[1400, 600, 0, 0.05, 'square', 0.12]]),
  alarm: () => tones([[1500, 1500, 0, 0.1, 'square', 0.12], [1500, 1500, 0.15, 0.1, 'square', 0.12], [1500, 1500, 0.3, 0.1, 'square', 0.12]]),
  wake: () => tones([[500, 1000, 0, 0.2, 'sawtooth', 0.2], [1000, 300, 0.2, 0.5, 'sawtooth', 0.2]]),
  yay: () => tones([[523, 523, 0, 0.12, 'triangle', 0.2], [659, 659, 0.12, 0.12, 'triangle', 0.2], [784, 784, 0.24, 0.12, 'triangle', 0.2], [1047, 1047, 0.36, 0.3, 'triangle', 0.2]]),
  ding: () => tones([[1200, 1200, 0, 0.3, 'sine', 0.2]]),
  rumble: () => tones([[80, 50, 0, 0.8, 'sawtooth', 0.2]]),
  snore: () => tones([[110, 70, 0, 0.5, 'sawtooth', 0.05]]),
};
