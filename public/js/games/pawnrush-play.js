// Pawn Rush — phone.
import { el, put, sfx } from '../net.js';
import { CSS, makeBoard, sectorColors, cardEl, describe, moveLabel, CARD_INFO } from './pawnrush-common.js';
import { playQueue } from './kidsboard-common.js';

const css = CSS + `
.prp-status { font-family: var(--serif); font-size: 22px; font-weight: 700; line-height: 25px; max-height: 50px; overflow: hidden; color: #fff6e0; text-shadow: 2px 2px 0 #5a0a10; }
.prp-sub { font-size: 13px; line-height: 17px; max-height: 34px; overflow: hidden; color: var(--mint); margin-top: 2px; }
.prp-top { display: flex; gap: 12px; align-items: center; flex-shrink: 0; height: 74px; }
.prp-top > div:last-child { min-width: 0; flex: 1; }
.prp-board { flex: 1 1 0; min-height: 0; width: 100%; max-width: 560px; margin: 0 auto; position: relative; }
.prp-board > svg { position: absolute; left: 0; top: 0; }
.prp-ps { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; flex-shrink: 0; }
.prp-ps > span { display: flex; flex-direction: column; align-items: center; min-width: 0; background: #f6e7bf; color: #4a0a0d; border-radius: 8px; padding: 2px 4px 3px; font-size: 13px; line-height: 16px; font-weight: 600; border: 2px solid transparent; border-top: 5px solid; }
.prp-ps > span b { max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.prp-ps > span.on { background: #fff; box-shadow: 0 0 0 3px #ffd45a; }
.prp-act { height: 152px; flex-shrink: 0; display: flex; flex-direction: column; gap: 6px; }
.prp-draw { min-height: 88px; font-size: 32px; letter-spacing: 3px; text-transform: uppercase; margin: 0; }
.prp-list { flex: 1 1 0; min-height: 0; overflow-y: auto; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: minmax(44px, auto); align-content: start; gap: 7px; padding: 2px 4px 4px 2px; }
.prp-list > .prp-note, .prp-list > .btn { grid-column: 1 / -1; margin: 0; }
.prp-mv { display: flex; flex-direction: column; justify-content: center; text-align: left; padding: 3px 8px; border-radius: 10px; border: 3px solid #8a1a20; background: #f6e7bf; color: #4a0a0d; box-shadow: 2px 2px 0 rgba(0,0,0,.35); font: inherit; font-weight: 700; font-size: 14px; line-height: 17px; cursor: pointer; min-width: 0; }
.prp-mv small { font-weight: 600; font-size: 13px; color: #8a1a20; }
.prp-mv.sel { border-color: #ffd45a; background: #fff; box-shadow: 0 0 0 3px #ffd45a; }
.prp-ok { min-height: 42px; margin: 0; padding: 4px 10px; font-size: 16px; flex-shrink: 0; line-height: 1.2; }
.prp-note { font-size: 14px; color: var(--mint); text-align: center; align-self: center; }
`;
function ensureCss() { if (!document.getElementById('pr-play-css')) document.head.append(el('style', { id: 'pr-play-css' }, css)); }
const S = { seq: null, sel: null, pawn: null, split: null, turnKey: null };
let board = null, host = null, last = null;
const redraw = () => last && draw(last.app, last.v, last.ctx, false);

// every view goes through the queue: a draw or a move is shown to the end (card flip, hops) before the next one starts
export function render(app, v, ctx) { playQueue('pr-play', v, ctx, (view, before, animate) => draw(app, view, ctx, animate)); }

function draw(app, v, ctx, animate) {
  ensureCss();
  last = { app, v, ctx };
  if (!board) { board = makeBoard({ numbers: true }); host = el('div', { class: 'prp-board' }, board.node); }
  const P = ctx.players, me = ctx.pid;
  const name = id => P.get(id)?.name || '?';
  const { sectorColor, colorOf } = sectorColors(v, P);
  if (S.seq !== v.seq) { S.seq = v.seq; S.sel = null; S.pawn = null; S.split = null; }
  const mine = v.current === me && !v.finished;
  const sector = v.sector[me];
  const moves = mine && v.phase === 'move' && v.moves ? v.moves : [];
  const turnKey = mine ? `${v.seq}` : null;
  if (turnKey && S.turnKey !== turnKey && v.phase === 'draw') { try { navigator.vibrate?.(60); } catch {} }
  S.turnKey = turnKey;

  const involves = (m, p) => m.k === 'split' ? (m.a.p === p || m.b.p === p) : m.p === p;
  const pawnSet = new Set();
  const sel = S.sel != null ? moves[S.sel] : null;
  if (sel) { if (sel.k === 'split') { pawnSet.add(`${me}:${sel.a.p}`); pawnSet.add(`${me}:${sel.b.p}`); } else pawnSet.add(`${me}:${sel.p}`); }
  else for (const m of moves) { if (m.k === 'split') { pawnSet.add(`${me}:${m.a.p}`); pawnSet.add(`${me}:${m.b.p}`); } else pawnSet.add(`${me}:${m.p}`); }
  const ghosts = [];
  if (sel) {
    if (sel.k === 'split') ghosts.push({ sector, pos: sel.a.to, i: sel.a.p }, { sector, pos: sel.b.to, i: sel.b.p });
    else ghosts.push({ sector, pos: sel.k === 'swap' ? sel.tto : sel.to, i: sel.p });
  }
  const onPawn = mine && v.phase === 'move' ? (id, i) => {
    if (id !== me) return;
    sfx.tick();
    const own = moves.map((m, k) => [m, k]).filter(([m]) => involves(m, i));
    if (own.length === 1) { S.sel = own[0][1]; S.pawn = null; } else { S.pawn = i; S.sel = null; S.split = null; }
    redraw();
  } : null;
  board.update(v, { sectorColor, colorOf, animate: !!animate, highlight: mine && v.phase === 'move' ? pawnSet : null, ghosts, onPawn });

  // status
  let status, sub = '';
  if (v.finished) status = v.winner === me ? 'You won!' : `${name(v.winner)} wins`;
  else if (mine && v.phase === 'draw') { status = 'Your turn'; sub = 'Draw a card'; }
  else if (mine && v.phase === 'move') { status = `You drew ${v.card === 'B' ? 'Bump' : v.card}`; sub = CARD_INFO[v.card][1]; }
  else if (mine && v.phase === 'pass') { status = `You drew ${v.card === 'B' ? 'Bump' : v.card}`; sub = 'No move possible. Passing…'; }
  else if (v.phase === 'draw') status = v.thinking ? `${name(v.current)} is drawing…` : `Waiting for ${name(v.current)}`;
  else status = `${name(v.current)} drew ${v.card === 'B' ? 'Bump' : v.card}`;
  if (!mine && !v.finished && v.phase !== 'draw') sub = v.phase === 'pass' ? 'No move possible' : 'Choosing a move…';

  if (!mine && !v.finished && v.phase === 'draw' && v.last) sub = describe(v.last, name);

  // actions
  const act = (a) => { ctx.act(a).catch(() => {}); };
  let actions = [];
  if (v.finished) {
    actions = [
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'pawnrush', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games')];
  } else if (mine && v.phase === 'draw') {
    actions = [el('button', { class: 'btn wide prp-draw', disabled: !!animate, onclick: () => { sfx.flip(); act({ type: 'draw' }); } }, 'Draw')];
  } else if (mine && v.phase === 'move') {
    const splits = moves.map((m, k) => [m, k]).filter(([m]) => m.k === 'split');
    let list;
    if (S.split) {
      const pairs = [...new Map(splits.map(([m]) => [`${m.a.p}-${m.b.p}`, m])).values()];
      if (S.split.pair == null) {
        list = [el('div', { class: 'prp-note' }, 'Split the 7: which two pawns?'), ...pairs.map(m => el('button', { class: 'prp-mv', onclick: () => { S.split = { pair: `${m.a.p}-${m.b.p}` }; redraw(); } }, `Pawn ${m.a.p + 1} + Pawn ${m.b.p + 1}`)),
          el('button', { class: 'btn ghost wide', onclick: () => { S.split = null; redraw(); } }, 'Back')];
      } else {
        list = [el('div', { class: 'prp-note' }, 'How many steps each?'), ...splits.filter(([m]) => `${m.a.p}-${m.b.p}` === S.split.pair).map(([m, k]) => {
          const l = moveLabel(m, name);
          return el('button', { class: `prp-mv${S.sel === k ? ' sel' : ''}`, onclick: () => { S.sel = k; redraw(); } }, l.title, l.sub ? el('small', {}, l.sub) : null);
        }), el('button', { class: 'btn ghost wide', onclick: () => { S.split = { pair: null }; S.sel = null; redraw(); } }, 'Back')];
      }
    } else {
      const shown = moves.map((m, k) => [m, k]).filter(([m]) => m.k !== 'split' && (S.pawn == null || involves(m, S.pawn)));
      list = shown.map(([m, k]) => { const l = moveLabel(m, name); return el('button', { class: `prp-mv${S.sel === k ? ' sel' : ''}`, onclick: () => { sfx.tick(); S.sel = S.sel === k ? null : k; redraw(); } }, l.title, l.sub ? el('small', {}, l.sub) : null); });
      if (splits.length && S.pawn == null) list.push(el('button', { class: 'prp-mv', onclick: () => { S.split = { pair: null }; S.sel = null; redraw(); } }, 'Split the 7 between two pawns', el('small', {}, 'Pick two pawns and how far each goes')));
      if (S.pawn != null) list.push(el('button', { class: 'btn ghost wide', onclick: () => { S.pawn = null; S.sel = null; redraw(); } }, 'Show all moves'));
    }
    actions = [el('div', { class: 'prp-list' }, list)];
    if (sel) actions.push(el('button', { class: 'btn wide prp-ok', onclick: () => { sfx.play('pawnStep'); act({ type: 'move', i: S.sel }); } }, `Move it: ${moveLabel(sel, name).title}`));
    else actions.push(el('div', { class: 'prp-note' }, 'Tap a move or a glowing pawn'));
  } else if (!v.finished) {
    actions = [el('div', { class: 'prp-note' }, v.phase === 'pass' ? 'No move possible. The turn passes.' : 'Waiting for your turn…')];
  }

  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Pawn Rush'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `${v.deckLeft} cards left`));
  const top = el('div', { class: 'prp-top' }, cardEl(v.card, { fresh: !!animate && v.last && v.last.seq === v.seq && (v.last.drew || v.last.none), style: { '--pr-cw': '52px', flexShrink: '0' } }), el('div', {}, el('div', { class: 'prp-status' }, status), el('div', { class: 'prp-sub' }, sub)));
  const chips = el('div', { class: 'prp-ps' }, v.order.map(id => el('span', { class: id === v.current ? 'on' : '', style: { borderTopColor: colorOf(id) } }, el('b', {}, name(id)), `${v.home[id]}/4 home`)));
  if (v.finished) { host.style.flex = 'none'; host.style.aspectRatio = '1'; put(app, header, top, actions, host, chips); }
  else { host.style.flex = ''; host.style.aspectRatio = ''; put(app, el('div', { class: 'onescreen' }, header, top, host, el('div', { class: 'prp-act' }, mine && v.phase === 'move' ? actions : [chips, ...actions]))); }
  ctx.shell?.(); // keeps the ? and menu buttons when we redraw on our own
  return animate && v.last && v.last.anim ? v.last.anim : 0;
}
