// Memory Match — TV: the shared grid, scores and whose turn it is.
import { el, morph } from '../net.js';
import { CSS, cellNode, THEME_NAME } from './memory-common.js';

const css = CSS + `
.mmt { display: flex; flex-direction: column; gap: 14px; height: 100%; min-height: 0; }
.mmt-top { display: flex; align-items: center; gap: 16px; }
.mmt-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.mmt-body { flex: 1; display: flex; gap: 36px; min-height: 0; align-items: center; justify-content: center; }
.mmt-board { display: flex; align-items: center; justify-content: center; flex: 1; }
.mmt-side { width: 420px; display: flex; flex-direction: column; gap: 12px; flex-shrink: 0; }
.mmt-status { font-family: var(--serif); font-size: 36px; font-weight: 700; line-height: 1.15; min-height: 84px; }
.mmt-status small { display: block; font-family: var(--sans); font-size: 20px; color: var(--mint); font-weight: 600; margin-top: 6px; }
.mmt-p { display: flex; align-items: center; gap: 14px; background: var(--panel); border-radius: 18px; padding: 12px 18px; box-shadow: inset 0 0 0 3px transparent; }
.mmt-p.on { box-shadow: inset 0 0 0 3px var(--gold); background: rgba(var(--gold-rgb), .14); }
.mmt-p .nm { font-weight: 700; font-size: 26px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mmt-p .sc { font-family: var(--serif); font-size: 44px; font-weight: 800; color: var(--gold); line-height: 1; min-width: 44px; text-align: right; }
.mmt-p .tr { font-size: 18px; color: var(--mint); text-align: right; }
.mmt-p .sw { width: 22px; height: 22px; border-radius: 50%; flex-shrink: 0; }

.mmt-title { text-shadow: 0 3px 0 rgba(60,20,120,.6); }
.mmt-board { background: rgba(255,255,255,.1); border: 5px dashed rgba(255,255,255,.35); border-radius: 36px; padding: 18px; flex: 0 0 auto; }
.mmt-p { background: #f4eeff; color: #3a1d7a; border-radius: 30px; box-shadow: 0 5px 0 rgba(0,0,0,.25); }
.mmt-p.on { background: #ffe27a; box-shadow: 0 0 0 5px #fff, 0 5px 0 5px rgba(0,0,0,.2); }
.mmt-p .tr { color: #7a5ac8; }
.mmt-p .sc { color: #c2467f; }
.mmt-status { color: #fff; text-shadow: 0 3px 0 rgba(60,20,120,.5); }
.mmt-status small { color: #e8dcff; text-shadow: none; }
.mmt-p .sw { border: 3px solid #fff; box-shadow: 0 1px 4px rgba(0,0,0,.3); }
`;
function ensureCss() { if (!document.getElementById('mm-tv-css')) document.head.append(el('style', { id: 'mm-tv-css' }, css)); }

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const prev = ctx.prev && ctx.prev.game === 'memory' ? ctx.prev : null;
  const ev = v.lastEvent;
  if (prev && prev.seq !== v.seq && ev) {
    if (ev.kind === 'flip') ctx.sfx.flip();
    else if (ev.kind === 'match') ctx.sfx.chime();
    else if (ev.kind === 'miss') ctx.sfx.tick();
  }
  const gap = 12;
  const size = Math.floor(Math.min((722 - (v.rows - 1) * gap) / v.rows, (1000 - (v.cols - 1) * gap) / v.cols));
  const grid = el('div', { class: 'mm-grid', style: { gridTemplateColumns: `repeat(${v.cols}, ${size}px)`, gridAutoRows: `${size}px`, gap: `${gap}px` } },
    v.cells.map((val, i) => {
      const isNew = prev && prev.cells[i] == null && val != null && !(prev.owner[i] != null);
      const hit = prev && prev.owner[i] == null && v.owner[i] != null;
      return cellNode(v, i, { size, isNew, hit, ownerColor: v.owner[i] != null ? P.get(v.owner[i])?.color : null, mineFlip: v.flipped.includes(i) });
    }));
  const cur = v.current;
  let status;
  if (v.finished) status = el('div', { class: 'mmt-status' }, 'All pairs found!');
  else if (v.phase === 'show' && ev && (ev.kind === 'flip')) {
    const hit = v.cells[v.flipped[0]] === v.cells[v.flipped[1]];
    status = el('div', { class: 'mmt-status' }, hit ? `${name(cur)} found a pair!` : 'No match…', el('small', {}, hit ? 'They go again.' : 'Remember where they are.'));
  } else status = el('div', { class: 'mmt-status' }, `${name(cur)}'s turn`, el('small', {}, v.flipped.length ? 'Now find its twin.' : 'Flip a card on your phone.'));
  const side = el('div', { class: 'mmt-side' }, status,
    v.order.map(id => el('div', { class: `mmt-p${id === cur ? ' on' : ''}` },
      el('span', { class: 'sw', style: { background: P.get(id)?.color } }), el('span', { class: 'nm' }, name(id)),
      el('div', {}, el('div', { class: 'sc' }, String(v.scores[id])), el('div', { class: 'tr' }, `${v.tries[id]} ${v.tries[id] === 1 ? "try" : "tries"}`)))),
    el('div', { class: 'muted', style: { fontSize: '18px' } }, `${v.pairsLeft} pair${v.pairsLeft === 1 ? '' : 's'} left`));
  morph(root, el('div', { class: 'mmt' },
    el('div', { class: 'mmt-top' }, el('span', { class: 'mmt-title' }, 'Memory Match'), el('span', { class: 'chip' }, `${v.cols} × ${v.rows} · ${THEME_NAME[v.theme]}`),
      el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause')),
    el('div', { class: 'mmt-body' }, el('div', { class: 'mmt-board' }, grid), side)));
}
export const resultsBehind = true;
