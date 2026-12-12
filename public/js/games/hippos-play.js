// Marble Munchers: phone. One giant CHOMP button. Pressing sends a chomp; the button then "recharges" for the cooldown
// (the server ignores presses inside it, so we don't even send them).
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen } from './arcade3d-common.js';
import { colOf } from './hippos-common.js';

addCss('hp-play-css', `
.hpp { display: flex; flex-direction: column; gap: 10px; }
.hpp-top { display: flex; justify-content: space-between; align-items: baseline; font-size: 15px; color: var(--mint); }
.hpp-top b { font-family: var(--serif); font-size: 40px; color: var(--gold); line-height: 1; }
.hpp-btn { position: relative; width: 100%; height: calc(100vh - 290px); min-height: 280px; border: 0; border-radius: 30px; overflow: hidden; color: #10201a; font-family: var(--serif); font-size: 64px; font-weight: 800; letter-spacing: 2px; touch-action: manipulation; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; box-shadow: 0 10px 0 rgba(0,0,0,.35); transition: transform .05s, box-shadow .05s; }
.hpp-btn:active, .hpp-btn.hit { transform: translateY(8px); box-shadow: 0 2px 0 rgba(0,0,0,.35); }
.hpp-btn .cool { position: absolute; left: 0; right: 0; bottom: 0; height: 0; background: rgba(0,0,0,.45); pointer-events: none; }
.hpp-btn span { position: relative; z-index: 1; }
.hpp-btn.off { filter: grayscale(.6); opacity: .6; }
.hpp-chips { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; font-size: 13px; }
.hpp-chips span { background: var(--panel); border-radius: 999px; padding: 4px 10px; border: 2px solid transparent; }
.hpp-chips span.me { border-color: var(--gold); }
`);

export function render(app, v, ctx) {
  const P = ctx.players, me = ctx.pid, idx = v.order.indexOf(me);
  if (v.finished) {
    const win = v.winners.includes(me);
    put(app, el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Marble Munchers')),
      el('div', { class: 'hpp-top', style: { margin: '30px 0', flexDirection: 'column', alignItems: 'center', gap: '8px' } },
        el('b', {}, idx < 0 ? 'Game over' : win ? 'You win!' : 'Full marks for effort'), el('span', {}, idx >= 0 ? `You ate ${v.eaten[me]} marbles` : v.resultNote || '')),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'hippos', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Marble Munchers'), el('span', { class: 'muted', style: { fontSize: '13px' } }, idx >= 0 ? v.names[idx] : 'Watching'));
  const K = keepScreen(app, 'hippos', bar, (box) => {
    const K = { until: 0 };
    const top = el('div', { class: 'hpp-top' }), chips = el('div', { class: 'hpp-chips' });
    const cool = el('div', { class: 'cool' }), label = el('span', {}, 'CHOMP!');
    const btn = el('button', { class: 'hpp-btn', 'aria-label': 'Chomp' }, cool, label);
    const press = (e) => {
      e.preventDefault();
      const now = performance.now();
      if (!K.v || K.idx < 0 || K.v.phase === 'over' || now < K.until) return;
      K.until = now + K.v.cooldownMs + 40;           // a little over the server's cooldown so presses are never wasted
      cool.style.transition = 'none'; cool.style.height = '100%'; void cool.offsetHeight;
      cool.style.transition = `height ${K.v.cooldownMs}ms linear`; cool.style.height = '0';
      btn.classList.add('hit'); setTimeout(() => btn.classList.remove('hit'), 90);
      sfx.flip(); try { navigator.vibrate?.(15); } catch {}
      ctx.act({ type: 'chomp' }).catch(() => {});
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    Object.assign(K, { top, chips, btn, label });
    box.append(el('div', { class: 'hpp' }, top, btn, chips));
    return K;
  });
  K.v = v; K.idx = idx;
  const col = idx >= 0 ? colOf(ctx, me, idx) : '#666';
  K.btn.style.background = col;
  K.btn.classList.toggle('off', idx < 0);
  K.label.textContent = idx < 0 ? 'Watch the TV' : v.phase === 'ready' ? 'Get ready!' : 'CHOMP!';
  put(K.top, el('span', {}, idx >= 0 ? 'You have eaten' : 'Marbles eaten'), el('b', {}, String(idx >= 0 ? v.eaten[me] : v.eatenCount)), el('span', {}, v.phase === 'ready' ? 'Starting…' : `Wave ${Math.max(1, v.wave + 1)}/${v.waves}`));
  put(K.chips, v.order.map((id, i) => el('span', { class: id === me ? 'me' : '' }, `${P.get(id)?.name || '?'} ${v.eaten[id]}`)));
}
