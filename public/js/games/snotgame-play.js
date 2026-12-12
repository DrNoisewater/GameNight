// Goo Grab: phone. Press a strand of goo and drag down slowly to pull it out.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen } from './arcade3d-common.js';
import { endScreen, nameOf, pillRow, vibrate, S as snd } from './suspense-common.js';

addCss('ggp-css', `
.gg-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; width: 100%; max-width: 420px; }
.gg-s { position: relative; height: 150px; border-radius: 22px 22px 40px 40px; touch-action: none; user-select: none; -webkit-user-select: none; overflow: hidden; box-shadow: inset 0 -10px 0 rgba(0,0,0,.18); transition: transform .15s; }
.gg-s b { position: absolute; left: 0; right: 0; top: 10px; text-align: center; font-size: 22px; color: rgba(0,0,0,.6); font-family: var(--serif); }
.gg-s .fill { position: absolute; left: 0; right: 0; top: 0; height: 0; background: rgba(255,255,255,.55); }
.gg-s.gone { visibility: hidden; }
.gg-s.snap { animation: ggsnap .4s; }
@keyframes ggsnap { 0% { transform: translateY(40px); } 60% { transform: translateY(-8px); } 100% { transform: none; } }
`);
const NEED = 150, MIN_MS = 900; // px to drag, and the fastest allowed pull

export function render(app, v, ctx) {
  const me = ctx.pid, mine = !v.finished && v.current === me && !v.out[me] && ctx.now() >= v.busyUntil;
  if (v.finished) return endScreen(app, v, ctx, 'Goo Grab', 'snotgame');
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Goo Grab'), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.order.includes(me) ? `You: ${v.got[me]} strands${v.out[me] ? ' · out' : ''}` : 'Watching'));
  const K = keepScreen(app, 'snotgame', bar, (box) => {
    const K = {};
    K.st = el('div', { class: 'sp-st' }); K.pills = el('div'); K.grid = el('div', { class: 'gg-grid' });
    K.cells = v.cols.map((c, i) => {
      const fill = el('div', { class: 'fill' }), n = el('b', {}, String(i + 1)), cell = el('div', { class: 'gg-s', style: { background: c } }, n, fill);
      let down = null;
      cell.addEventListener('pointerdown', (e) => { if (!K.mine || !K.v.left.includes(i)) return; down = { y: e.clientY, t: performance.now() }; try { cell.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } sfx.tick(); ctx.act({ type: 'grab', i }).catch(() => {}); e.preventDefault(); });
      cell.addEventListener('pointermove', (e) => { if (!down) return; const d = Math.max(0, e.clientY - down.y); fill.style.height = Math.min(100, d / NEED * 100) + '%'; cell.style.transform = `translateY(${Math.min(d, NEED) * 0.4}px)`; });
      const end = (e) => {
        if (!down) return; const d = e.clientY - down.y, ms = performance.now() - down.t; down = null; fill.style.height = '0'; cell.style.transform = '';
        if (d >= NEED && ms >= MIN_MS) { K.mine = false; snd.squelch(); vibrate(60); ctx.act({ type: 'pull', i }).catch(() => { K.mine = true; }); }
        else { if (d >= NEED) K.st.querySelector('span').textContent = 'Too fast! Pull slowly.'; cell.classList.add('snap'); setTimeout(() => cell.classList.remove('snap'), 420); ctx.act({ type: 'grab', i: -1 }).catch(() => {}); }
      };
      cell.addEventListener('pointerup', end); cell.addEventListener('pointercancel', end);
      K.grid.append(cell); return cell;
    });
    box.append(el('div', { class: 'sp' }, K.st, K.grid, K.pills));
    return K;
  });
  K.v = v; K.mine = mine;
  K.cells.forEach((c, i) => c.classList.toggle('gone', !v.left.includes(i)));
  K.grid.classList.toggle('sp-off', !mine);
  put(K.st, el('b', {}, v.out[me] ? 'You popped it: you are out' : mine ? 'Your turn!' : `${nameOf(ctx, v.current)} is pulling`), el('span', {}, mine ? 'Press a strand and drag down SLOWLY' : v.out[me] ? 'Watch the rest of the game' : 'Hold your breath...'));
  put(K.pills, pillRow(v, ctx, id => v.got[id]));
  if (mine && !K.was) vibrate(30);
  K.was = mine;
  if (v.last && v.last.pop && v.last.seq !== K.popSeen) { if (K.popSeen != null) { snd.pop(); if (v.last.by === me) vibrate([100, 50, 200]); } }
  K.popSeen = v.last ? v.last.seq : K.popSeen;
  clearTimeout(K.t); if (v.current === me && !mine && !v.out[me]) K.t = setTimeout(() => ctx.rerender && ctx.rerender(), Math.max(50, v.busyUntil - ctx.now() + 50));
}
