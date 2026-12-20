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
/* ===== per-game looks. TV: .a3-wrap.gt-X (class added in each build). Phone: .sp.gt-X ===== */
/* Ice Breaker: frosted glass, snow, icy buttons */
.gt-ice .a3-pill { background: linear-gradient(180deg, rgba(20,86,138,.74), rgba(10,52,96,.8)); border: 2px solid rgba(255,255,255,.62); border-radius: 26px; box-shadow: inset 0 2px 0 rgba(255,255,255,.35), 0 10px 30px rgba(0,40,90,.4); }
.gt-ice .sus-title { color: #fff; text-shadow: 0 0 18px rgba(120,210,255,.9), 0 3px 0 rgba(0,60,110,.6); }
.gt-ice .sus-p.on { background: linear-gradient(180deg, #fff, #cdeeff); border-color: #7fd0ff; }
.gt-ice .a3-banner { color: #fff; text-shadow: 0 0 26px #5fc4ff, 0 5px 0 rgba(0,70,130,.8), 0 8px 30px rgba(0,40,90,.8); }
.gt-ice .a3-caption { background: rgba(10,60,110,.78); border: 2px solid rgba(255,255,255,.55); }
.sp.gt-ice .sp-st b { color: #fff; text-shadow: 0 0 16px rgba(120,210,255,.8); }
.sp.gt-ice .btn:not(.ghost) { background: linear-gradient(180deg, #fff 0%, #c9ecff 40%, #7cc6f0 100%); color: #06385a; border: 2px solid #fff; border-radius: 22px; box-shadow: inset 0 -4px 0 rgba(30,120,180,.3), 0 6px 0 #2f86b8, 0 14px 24px rgba(0,50,100,.4); }
.sp.gt-ice .btn:not(.ghost):active:not(:disabled) { transform: translateY(4px); box-shadow: inset 0 -4px 0 rgba(30,120,180,.3), 0 2px 0 #2f86b8; }
.sp.gt-ice .btn:disabled { background: linear-gradient(180deg, #cfe3ee, #8fb0c4); color: #3b5a70; box-shadow: 0 4px 0 #5e86a0; }
.sp.gt-ice .a3-mini { background: #cdeaff; box-shadow: inset 0 0 0 3px rgba(255,255,255,.8), 0 0 0 3px rgba(130,205,250,.55), 0 10px 26px rgba(0,40,90,.5); }
.sp.gt-ice .sp-pills span { background: rgba(20,86,138,.55); border-radius: 14px; }
/* Cheese Chase: workshop sign boards, cheese-wedge buttons */
.gt-cheese .a3-pill { background: linear-gradient(180deg, #7a4a22, #55300f); border: 3px dashed rgba(255,205,50,.8); border-radius: 12px; box-shadow: 0 0 0 3px #2f1a07, 0 12px 28px rgba(0,0,0,.45); }
.gt-cheese .sus-title, .gt-cheese .mt-parts h4 { color: #ffd84a; text-shadow: 0 3px 0 #2f1a07; letter-spacing: .5px; }
.gt-cheese .sus-p.on { background: linear-gradient(180deg, #ffe88a, #ffc928); border-color: #fff3c4; }
.gt-cheese .a3-banner { color: #ffd84a; text-shadow: 0 6px 0 #7a4a00, 0 10px 26px rgba(0,0,0,.7); }
.gt-cheese .a3-caption { background: #4a2a10; border: 3px dashed rgba(255,205,50,.7); border-radius: 14px; }
.sp.gt-cheese .sp-st b { color: #ffd84a; text-shadow: 0 3px 0 rgba(60,30,0,.7); }
.sp.gt-cheese .btn:not(.ghost), .sp.gt-cheese .mt-roll { background: radial-gradient(circle at 14% 40%, rgba(150,95,0,.5) 0 8px, transparent 9px), radial-gradient(circle at 80% 62%, rgba(150,95,0,.42) 0 11px, transparent 12px), radial-gradient(circle at 52% 22%, rgba(150,95,0,.38) 0 5px, transparent 6px), linear-gradient(180deg, #ffe680, #ffc928 60%, #f0a800); color: #4a2c00; border: 3px solid #c88a00; border-radius: 10px 30px 10px 30px; box-shadow: inset 0 3px 0 rgba(255,255,255,.55), 0 6px 0 #8a5a00, 0 14px 22px rgba(0,0,0,.4); }
.sp.gt-cheese .btn:not(.ghost):active:not(:disabled) { transform: translateY(4px); box-shadow: inset 0 3px 0 rgba(255,255,255,.55), 0 2px 0 #8a5a00; }
.sp.gt-cheese .btn:disabled { background: linear-gradient(180deg, #b9a36a, #8f7a45); color: #4a3a1a; border-color: #6e5a2c; box-shadow: 0 4px 0 #4e3d18; }
.sp.gt-cheese .a3-mini { background: #3a2410; box-shadow: inset 0 0 0 3px rgba(255,205,50,.6), 0 0 0 3px #4a2a10, 0 10px 26px rgba(0,0,0,.5); }
.sp.gt-cheese .sp-pills span { background: #4a2a10; border-radius: 8px; }
/* Grandpa: night-time indigo, warm lamp glow, quilted buttons */
.gt-sleepy .a3-pill { background: linear-gradient(180deg, rgba(36,32,100,.82), rgba(18,16,60,.86)); border: 1px solid rgba(255,200,110,.5); border-radius: 28px; box-shadow: 0 0 30px rgba(255,190,100,.2), 0 10px 30px rgba(0,0,0,.45); }
.gt-sleepy .sus-title { color: #ffd98e; text-shadow: 0 0 18px rgba(255,190,100,.7); }
.gt-sleepy .sus-p.on { background: linear-gradient(180deg, #fff1cf, #ffd98e); border-color: #ffb454; }
.gt-sleepy .a3-banner { color: #ffe2a8; text-shadow: 0 0 30px rgba(255,190,100,.8), 0 6px 30px rgba(0,0,10,.8); }
.gt-sleepy .a3-caption { background: rgba(24,20,76,.8); border: 1px solid rgba(255,200,110,.5); }
.sp.gt-sleepy .sp-st b { color: #ffe2a8; text-shadow: 0 0 18px rgba(255,190,100,.55); }
.sp.gt-sleepy .btn:not(.ghost) { background: linear-gradient(rgba(255,255,255,.14) 2px, transparent 2px) 0 0 / 22px 22px, linear-gradient(90deg, rgba(255,255,255,.14) 2px, transparent 2px) 0 0 / 22px 22px, linear-gradient(180deg, #4b52b8, #333a8c); color: #fff2d2; border: 2px dashed rgba(255,214,140,.8); border-radius: 18px; box-shadow: 0 6px 0 #1c2066, 0 0 22px rgba(255,190,100,.18), 0 14px 24px rgba(0,0,0,.4); }
.sp.gt-sleepy .btn:not(.ghost):active:not(:disabled) { transform: translateY(4px); box-shadow: 0 2px 0 #1c2066; }
.sp.gt-sleepy .btn:disabled { filter: saturate(.4) brightness(.7); box-shadow: 0 4px 0 #1c2066; }
.sp.gt-sleepy .a3-mini { box-shadow: inset 0 0 0 2px rgba(255,200,110,.5), 0 0 24px rgba(255,190,100,.18), 0 10px 26px rgba(0,0,0,.5); }
.sp.gt-sleepy .sp-pills span { background: rgba(36,32,100,.7); }
/* Goo Grab: purple playroom, slime-green drips */
.gt-goo .a3-pill { background: linear-gradient(180deg, rgba(74,30,120,.86), rgba(48,16,84,.9)); border: 3px solid rgba(var(--gold-rgb), .9); border-radius: 30px 30px 24px 24px; box-shadow: inset 0 3px 0 rgba(255,255,255,.2), 0 10px 30px rgba(0,0,0,.45); overflow: visible; }
.gt-goo .a3-pill::after { content: ''; position: absolute; left: 14px; right: 14px; bottom: -17px; height: 20px; pointer-events: none; background: radial-gradient(ellipse 7px 14px at 14% 0, rgba(var(--gold-rgb), 1) 66%, transparent 70%), radial-gradient(ellipse 5px 9px at 46% 0, rgba(var(--gold-rgb), 1) 66%, transparent 70%), radial-gradient(ellipse 8px 17px at 80% 0, rgba(var(--gold-rgb), 1) 66%, transparent 70%); }
.gt-goo .sus-title { color: var(--gold); text-shadow: 0 3px 0 rgba(30,0,60,.7), 0 0 18px rgba(var(--gold-rgb), .5); }
.gt-goo .sus-p.on { background: linear-gradient(180deg, #e9ffa6, #b6f23a); border-color: #fff; }
.gt-goo .a3-banner { color: var(--gold); text-shadow: 0 6px 0 #4b2a7a, 0 0 30px rgba(var(--gold-rgb), .7), 0 10px 30px rgba(0,0,0,.7); }
.gt-goo .a3-caption { background: rgba(58,20,96,.85); border: 2px solid rgba(var(--gold-rgb), .8); }
.sp.gt-goo .sp-st b { color: var(--gold); text-shadow: 0 3px 0 rgba(30,0,60,.7); }
.sp.gt-goo .btn:not(.ghost) { position: relative; background: linear-gradient(180deg, #e2ff7e, #b6f23a 52%, #78bf00); color: #173300; border-radius: 24px 24px 18px 18px; box-shadow: inset 0 4px 0 rgba(255,255,255,.55), inset 0 -5px 0 rgba(60,110,0,.3), 0 6px 0 #4b8200, 0 14px 24px rgba(0,0,0,.4); }
.sp.gt-goo .btn:not(.ghost)::after { content: ''; position: absolute; left: 14%; bottom: -13px; width: 16px; height: 22px; border-radius: 0 0 50% 50% / 0 0 70% 70%; background: #78bf00; }
.sp.gt-goo .btn:not(.ghost):active:not(:disabled) { transform: translateY(4px); }
.sp.gt-goo .btn:disabled { filter: saturate(.3) brightness(.7); }
.sp.gt-goo .a3-mini { box-shadow: inset 0 0 0 3px rgba(var(--gold-rgb), .75), 0 0 0 3px #4b2a7a, 0 10px 26px rgba(0,0,0,.5); }
.sp.gt-goo .sp-pills span { background: rgba(74,30,120,.7); }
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
