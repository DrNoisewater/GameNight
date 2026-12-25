// Memory Match — phone: the grid is mirrored here; tap to flip on your turn.
import { el, morph, sfx } from '../net.js';
import { CSS, cellNode } from './memory-common.js';

const css = CSS + `
.mmp-status { border-radius: 16px; background: var(--cream); color: var(--ink); }
.mmp-status b { font-family: var(--serif); font-size: 22px; display: block; }
.mmp-status.mine { background: var(--gold); }
.mmp-board { display: flex; justify-content: center; }

.mmp-status { border-radius: 26px; background: #f4eeff; color: #3a1d7a; box-shadow: 0 4px 0 rgba(0,0,0,.25); }
.mmp-status.mine { background: #ffe27a; }
.mmp-board { background: rgba(255,255,255,.1); border: 3px dashed rgba(255,255,255,.35); border-radius: 24px; padding: 8px; }
.onescreen > * { flex-shrink: 0; }
.mmp-status { height: 58px; box-sizing: border-box; padding: 6px 16px; border-radius: 18px; font-size: 14px; line-height: 18px; overflow: hidden; }
.mmp-status b { font-size: 21px; line-height: 27px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mm-grid .mm-cell { min-height: 0; margin: 0; }
.onescreen .mmp-board { flex: 1 1 0; min-height: 0; align-items: center; border-radius: 16px; }
.mmp-sc { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; }
.mmp-sc div { display: flex; align-items: center; gap: 4px; background: rgba(0,0,0,.25); border-radius: 999px; padding: 2px 9px; font-size: 13px; line-height: 22px; font-weight: 700; min-width: 0; border: 2px solid var(--pc); }
.mmp-sc div.now { background: #ffe27a; color: #3a1d7a; }
.mmp-sc span { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mmp-sc b { font-size: 16px; }
`;
function ensureCss() { if (!document.getElementById('mm-play-css')) document.head.append(el('style', { id: 'mm-play-css' }, css)); }
const S = { seen: null, turnKey: '' };

export function render(app, v, ctx) {
  ensureCss();
  const P = ctx.players, name = id => P.get(id)?.name || '?', me = ctx.pid;
  const prev = ctx.prev && ctx.prev.game === 'memory' ? ctx.prev : null;
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Memory Match'), el('span', { class: 'muted', style: { fontSize: '14px' } }, `${v.pairsLeft} pair${v.pairsLeft === 1 ? '' : 's'} left`));
  if (!v.order.includes(me)) { morph(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    morph(app, header,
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
      if (ev.kind === 'match') sfx.chime();
    }
    S.seen = ev.seq;
  }
  const mine = v.current === me, canFlip = mine && v.phase === 'pick';
  const key = canFlip ? `${v.seq}` : '';
  if (key && key !== S.turnKey && !v.flipped.length) { try { navigator.vibrate?.(50); } catch {} }
  S.turnKey = key;

  // as big as fits both ways, so the whole board is on screen
  const gap = 6, avail = Math.min(window.innerWidth, 700) - 32 - 22;
  const scoreRows = Math.ceil(v.order.length / 3);
  const room = window.innerHeight - 178 - scoreRows * 33;
  const size = Math.floor(Math.min((avail - (v.cols - 1) * gap) / v.cols, (room - (v.rows - 1) * gap) / v.rows, window.innerWidth >= 700 ? 130 : 92));
  const grid = el('div', { class: 'mm-grid', style: { gridTemplateColumns: `repeat(${v.cols}, ${size}px)`, gap: `${gap}px` } },
    v.cells.map((val, i) => cellNode(v, i, {
      size, isNew: prev && prev.cells[i] == null && val != null && prev.owner[i] == null, hit: prev && prev.owner[i] == null && v.owner[i] != null,
      ownerColor: v.owner[i] != null ? P.get(v.owner[i])?.color : null, mineFlip: v.flipped.includes(i),
      onClick: canFlip && val == null ? () => (sfx.flip(), ctx.act({ type: 'flip', cell: i }).catch(() => {})) : null,
    })));

  let status;
  if (v.phase === 'show') {
    const hit = v.cells[v.flipped[0]] === v.cells[v.flipped[1]];
    status = el('div', { class: `mmp-status${mine ? ' mine' : ''}` }, el('b', {}, hit ? (mine ? 'A pair! Go again' : `${name(v.current)} found a pair`) : 'No match'), hit ? '' : 'Remember where they are.');
  } else if (mine) status = el('div', { class: 'mmp-status mine' }, el('b', {}, 'Your turn'), v.flipped.length ? 'Tap a second card.' : 'Tap a card to flip it.');
  else status = el('div', { class: 'mmp-status' }, el('b', {}, `${name(v.current)}'s turn`), 'Watch closely. Your turn is coming.');

  morph(app, el('div', { class: 'onescreen' }, header, status, el('div', { class: 'mmp-board' }, grid),
    el('div', { class: 'mmp-sc' }, v.order.map(id => el('div', { class: id === v.current ? 'now' : '', style: { '--pc': P.get(id)?.color || '#888' } },
      el('span', {}, id === me ? 'You' : name(id)), el('b', {}, String(v.scores[id])))))));
}
