// Ice Breaker: phone. Tap a block to pick it, then press the big button to knock it out.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen } from './arcade3d-common.js';
import { endScreen, nameOf, pillRow, vibrate } from './suspense-common.js';

addCss('icep-css', `
.ib-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; width: 100%; max-width: 420px; padding: 8px; border-radius: 16px; background: #8a5a33; box-shadow: inset 0 0 0 3px #5c3a1f; }
.ib-b { aspect-ratio: 1; min-height: 44px; border: 0; border-radius: 9px; background: linear-gradient(135deg, #e3f7ff, #8fd0ee); box-shadow: 0 3px 0 #5ca6c8; padding: 0; position: relative; font-size: 0; }
.ib-b.gone { background: #14507a; box-shadow: none; opacity: .55; pointer-events: none; }
.ib-b.crit::after { content: ''; position: absolute; left: 30%; top: 24%; width: 40%; height: 52%; border-radius: 50% 50% 45% 45%; background: #24304a; box-shadow: inset 0 -6px 0 #f7f3e8; }
.ib-b.sel { outline: 4px solid var(--gold); transform: translateY(2px); }
.ib-b:disabled { cursor: default; }
`);

export function render(app, v, ctx) {
  const me = ctx.pid, mine = !v.finished && v.current === me && ctx.now() >= v.busyUntil;
  if (v.finished) return endScreen(app, v, ctx, 'Ice Breaker', 'icebreak');
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Ice Breaker'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `${v.left} blocks`));
  const K = keepScreen(app, 'icebreak', bar, (box) => {
    const K = { sel: -1 };
    K.st = el('div', { class: 'sp-st' }); K.pills = el('div'); K.grid = el('div', { class: 'ib-grid' });
    K.btns = Array.from({ length: 36 }, (_, i) => el('button', { class: 'ib-b', 'aria-label': `Block ${i + 1}`, onclick: () => { if (!K.mine) return; K.sel = K.sel === i ? -1 : i; sfx.tick(); K.paint(); } }));
    K.grid.append(...K.btns);
    K.go = el('button', { class: 'btn wide sp-big', onclick: () => {
      if (!K.mine || K.sel < 0) return; const i = K.sel; K.sel = -1; K.mine = false; K.paint(); vibrate(40);
      ctx.act({ type: 'knock', i }).catch(() => { K.mine = true; K.paint(); });
    } }, 'Knock it out!');
    K.paint = () => { K.btns.forEach((b, i) => { b.className = `ib-b${K.v.grid[i] ? '' : ' gone'}${K.v.critter.includes(i) && K.v.grid[i] ? ' crit' : ''}${K.sel === i ? ' sel' : ''}`; b.disabled = !K.mine || !K.v.grid[i]; });
      K.go.disabled = !K.mine || K.sel < 0; K.go.textContent = K.sel < 0 ? (K.mine ? 'Pick a block' : 'Wait for your turn') : 'Knock it out!'; K.go.classList.toggle('sp-off', K.go.disabled); };
    box.append(el('div', { class: 'sp' }, K.st, K.grid, K.go, K.pills));
    return K;
  });
  K.v = v; K.mine = mine;
  if (K.sel >= 0 && !v.grid[K.sel]) K.sel = -1;
  if (!mine) K.sel = -1;
  put(K.st, el('b', {}, mine ? 'Your turn!' : `${nameOf(ctx, v.current)}'s turn`), el('span', {}, mine ? 'Careful: keep the critter standing' : 'The penguin critter is nervous...'));
  put(K.pills, pillRow(v, ctx, () => ''));
  K.paint();
  if (mine && !K.was) vibrate(30);
  K.was = mine;
  clearTimeout(K.t); if (!mine && v.current === me) K.t = setTimeout(() => ctx.rerender && ctx.rerender(), Math.max(50, v.busyUntil - ctx.now() + 50));
}
