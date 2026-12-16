// Memory Match — phone: the grid is mirrored here; tap to flip on your turn.
import { el, put, sfx } from '../net.js';
import { CSS, cellNode } from './memory-common.js';

const css = CSS + `
.mmp-status { border-radius: 16px; padding: 12px 16px; background: var(--cream); color: var(--ink); font-size: 15px; line-height: 1.35; }
.mmp-status b { font-family: var(--serif); font-size: 22px; display: block; }
.mmp-status.mine { background: var(--gold); }
.mmp-board { display: flex; justify-content: center; }
.mmp-sc .prow { font-size: 16px; } .mmp-sc .prow .c { margin-left: auto; font-weight: 800; color: var(--gold); font-size: 20px; }
.mmp-sc .prow.now { color: var(--gold); }

.mmp-status { border-radius: 26px; background: #f4eeff; color: #3a1d7a; box-shadow: 0 4px 0 rgba(0,0,0,.25); }
.mmp-status.mine { background: #ffe27a; }
.mmp-board { background: rgba(255,255,255,.1); border: 3px dashed rgba(255,255,255,.35); border-radius: 24px; padding: 8px; }
`;
function ensureCss() { if (!document.getElementById('mm-play-css')) document.head.append(el('style', { id: 'mm-play-css' }, css)); }
const S = { seen: null, turnKey: '' };

export function render(app, v, ctx) {
  ensureCss();
  const P = ctx.players, name = id => P.get(id)?.name || '?', me = ctx.pid;
  const prev = ctx.prev && ctx.prev.game === 'memory' ? ctx.prev : null;
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Memory Match'), el('span', { class: 'muted', style: { fontSize: '14px' } }, `${v.pairsLeft} pair${v.pairsLeft === 1 ? '' : 's'} left`));
  if (!v.order.includes(me)) { put(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    put(app, header,
      el('div', {}, el('h1', {}, r?.win ? 'You won!' : 'Game over'), el('div', { class: 'sub' }, `You found ${r?.label}.`)),
      el('div', { class: 'panel' }, v.results.map((x, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
        el('span', { class: 'swatch', style: { background: P.get(x.id)?.color } }), el('span', {}, name(x.id)), el('b', { style: { marginLeft: 'auto' } }, x.label)))),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'memory', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const ev = v.lastEvent;
  if (ev && S.seen !== ev.seq) {
    if (S.seen !== null) {
      if (ev.kind === 'match') sfx.chime(); else if (ev.kind === 'flip' && ev.pid !== me) sfx.flip();
    }
    S.seen = ev.seq;
  }
  const mine = v.current === me, canFlip = mine && v.phase === 'pick';
  const key = canFlip ? `${v.seq}` : '';
  if (key && key !== S.turnKey && !v.flipped.length) { try { navigator.vibrate?.(50); } catch {} }
  S.turnKey = key;

  const gap = 6, avail = Math.min(window.innerWidth, 520) - 32;
  const size = Math.floor(Math.min((avail - (v.cols - 1) * gap) / v.cols, 92));
  const grid = el('div', { class: 'mm-grid', style: { gridTemplateColumns: `repeat(${v.cols}, ${size}px)`, gap: `${gap}px` } },
    v.cells.map((val, i) => cellNode(v, i, {
      size, isNew: prev && prev.cells[i] == null && val != null && prev.owner[i] == null, hit: prev && prev.owner[i] == null && v.owner[i] != null,
      ownerColor: v.owner[i] != null ? P.get(v.owner[i])?.color : null, mineFlip: v.flipped.includes(i),
      onClick: canFlip && val == null ? () => ctx.act({ type: 'flip', cell: i }).catch(() => {}) : null,
    })));

  let status;
  if (v.phase === 'show') {
    const hit = v.cells[v.flipped[0]] === v.cells[v.flipped[1]];
    status = el('div', { class: `mmp-status${mine ? ' mine' : ''}` }, el('b', {}, hit ? (mine ? 'A pair! Go again' : `${name(v.current)} found a pair`) : 'No match'), hit ? '' : 'Remember where they are.');
  } else if (mine) status = el('div', { class: 'mmp-status mine' }, el('b', {}, 'Your turn'), v.flipped.length ? 'Tap a second card.' : 'Tap a card to flip it.');
  else status = el('div', { class: 'mmp-status' }, el('b', {}, `${name(v.current)}'s turn`), 'Watch closely. Your turn is coming.');

  put(app, header, status, el('div', { class: 'mmp-board' }, grid),
    el('div', { class: 'panel mmp-sc' }, v.order.map(id => el('div', { class: `prow${id === v.current ? ' now' : ''}` },
      el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), el('span', {}, id === me ? `${name(id)} (you)` : name(id)), el('span', { class: 'c' }, String(v.scores[id]))))));
}
