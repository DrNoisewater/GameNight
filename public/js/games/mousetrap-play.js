// Cheese Chase: phone. Roll the die; when you spring the trap, pick the rival to catch.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen } from './arcade3d-common.js';
import { endScreen, nameOf, colorOf, pillRow, vibrate, S as snd } from './suspense-common.js';

addCss('mtp-css', `
.mt-die { width: min(50vw, 200px); height: min(50vw, 200px); border-radius: 26px; background: var(--cream); color: var(--ink); font-family: var(--serif); font-size: 96px; font-weight: 800; display: flex; align-items: center; justify-content: center; box-shadow: 0 10px 0 rgba(0,0,0,.3); }
.mt-die.roll { animation: mtroll .6s linear infinite; }
@keyframes mtroll { to { transform: rotate(360deg) scale(1.05); } }
.mt-targets { display: flex; flex-direction: column; gap: 10px; width: 100%; }
.mt-targets .btn { min-height: 64px; font-size: 22px; display: flex; align-items: center; justify-content: center; gap: 12px; }
.mt-targets i { width: 22px; height: 22px; border-radius: 50%; display: inline-block; }
.mt-parts { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; font-size: 13px; }
.mt-parts span { padding: 3px 9px; border-radius: 999px; background: var(--panel); opacity: .5; } .mt-parts span.on { opacity: 1; color: var(--gold); }
`);
const SPACE = { plain: 'Quiet space', cheese: 'Cheese!', build: 'Build space', trap: 'Trap space', wheel: 'The cheese wheel' };

export function render(app, v, ctx) {
  const me = ctx.pid, turn = !v.finished && v.current === me, busy = ctx.now() < v.busyUntil, mine = turn && !busy;
  if (v.finished) return endScreen(app, v, ctx, 'Cheese Chase', 'mousetrap');
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Cheese Chase'), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.cheese[me] != null ? `Cheese: ${v.cheese[me]}${v.caged[me] ? ' · caged' : ''}` : 'Watching'));
  const K = keepScreen(app, 'mousetrap', bar, (box) => {
    const K = {}; K.st = el('div', { class: 'sp-st' }); K.main = el('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', width: '100%' } }); K.parts = el('div', { class: 'mt-parts' }); K.pills = el('div');
    box.append(el('div', { class: 'sp' }, K.st, K.main, K.parts, K.pills)); return K;
  });
  const ev = v.event;
  const last = ev && ev.type === 'move' ? `${nameOf(ctx, ev.by)} rolled ${ev.roll}: ${SPACE[ev.space] || ''}${ev.note ? ' · ' + ev.note : ''}` : ev && ev.type === 'trap' ? `${nameOf(ctx, ev.by)} caught ${nameOf(ctx, ev.target)}!` : 'Collect cheese, build the contraption.';
  if (v.phase === 'trap' && turn) {
    put(K.st, el('b', {}, 'Spring the trap!'), el('span', {}, 'Pick who gets caught'));
    put(K.main, el('div', { class: 'mt-targets' }, v.canTrap.map(id => el('button', { class: 'btn wide', onclick: () => { snd.alarm(); vibrate(60); ctx.act({ type: 'trigger', target: id }).catch(() => {}); } }, el('i', { style: { background: colorOf(ctx, id) } }), nameOf(ctx, id))),
      el('button', { class: 'btn ghost wide', onclick: () => ctx.act({ type: 'pass' }).catch(() => {}) }, 'Not now')));
  } else {
    put(K.st, el('b', {}, mine ? 'Your turn: roll!' : turn ? 'Hang on...' : `${nameOf(ctx, v.current)} is up`), el('span', {}, last));
    const die = el('div', { class: `mt-die${K.rolling ? ' roll' : ''}` }, v.roll || '?');
    const btn = el('button', { class: 'btn wide sp-big', onclick: () => { if (!K.mine || K.rolling) return; K.rolling = true; sfx.rattle(); vibrate(40); die.classList.add('roll'); ctx.act({ type: 'roll' }).catch(() => {}).then(() => { K.rolling = false; }); } }, 'Roll the die');
    btn.disabled = !mine; btn.classList.toggle('sp-off', !mine);
    put(K.main, die, btn);
  }
  K.mine = mine;
  put(K.parts, v.partNames.map(p => el('span', { class: v.parts.includes(p) ? 'on' : '' }, p)));
  put(K.pills, pillRow(v, ctx, id => v.cheese[id]));
  if (mine && !K.was) vibrate(30);
  K.was = mine;
  if (ev && ev.type === 'trap' && ev.seq !== K.trapSeen) { if (K.trapSeen != null) { snd.boing(); if (ev.target === me) vibrate([100, 60, 200]); } K.trapSeen = ev.seq; }
  clearTimeout(K.t); if (turn && !mine) K.t = setTimeout(() => ctx.rerender && ctx.rerender(), Math.max(50, v.busyUntil - ctx.now() + 50));
}
