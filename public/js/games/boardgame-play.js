// Chess / Checkers — phone controller.
import { el, put, paintSides, sfx } from '../net.js';
import { CSS, boardNode, chessPiece, checker, targetsFor, movable, PIECE_NAME } from './board-common.js';

const css = CSS + `
.bgp-bar { display: flex; align-items: center; gap: 10px; background: var(--panel); border-radius: 14px; padding: 8px 12px; border: 2px solid transparent; }
.bgp-bar.on { border-color: var(--gold); background: rgba(230,184,92,.14); }
.bgp-bar .side { width: 30px; height: 30px; display: flex; } .bgp-bar .side .pc, .bgp-bar .side .ck { width: 100%; height: 100%; }
.bgp-bar .nm { font-weight: 700; font-size: 16px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bgp-caps { display: flex; flex-wrap: wrap; justify-content: flex-end; max-width: 55%; }
.bgp-caps .pc { width: 18px; height: 18px; margin-left: -4px; filter: none; }
.bgp-caps .ck { width: 14px; height: 14px; margin-left: -5px; box-shadow: none; } .bgp-caps .ck::before { display: none; }
.bgp-board { --bd-pad: 8px; --bd-r: 12px; --bd-cfs: 9px; --bd-sel: 4px; --bd-ring: 4px; }
.bgp-status { font-family: var(--serif); font-size: 24px; font-weight: 700; text-align: center; }
.bgp-sub { font-size: 14px; color: var(--mint); text-align: center; margin-top: 2px; min-height: 18px; }
.bgp-promo { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.bgp-promo button { aspect-ratio: 1; border-radius: 14px; border: 2px solid #d8c8a4; background: #fffaf0; display: flex; align-items: center; justify-content: center; }

.k-chess .bd-frame { background: linear-gradient(135deg, #5a3419, #3c2210); box-shadow: 0 16px 34px rgba(0,0,0,.5), inset 0 0 0 2px #8a5a32, inset 0 0 0 5px #2a170a, inset 0 0 0 7px #d6b672, inset 0 0 0 9px #2a170a; }
.k-chess .bd { box-shadow: 0 0 0 2px #1d0f05, 0 0 0 3px #d6b672; border-radius: 0; }
.k-chess .bd-sq.l { background: linear-gradient(135deg, #f2dfb6, #e3c994); } .k-chess .bd-sq.d { background: linear-gradient(135deg, #8a5430, #6e4122); }
.k-chess .bd-sq.last.l { background: #f3dc86; } .k-chess .bd-sq.last.d { background: #b88a3a; }
.k-chess .bd-sq .co { font-family: var(--serif); font-weight: 700; opacity: .9; }
.k-chess .bd-sq.l .co { color: #7a4a28; } .k-chess .bd-sq.d .co { color: #f0dcb0; }
.k-chess .pc { filter: drop-shadow(0 3px 2px rgba(0,0,0,.45)); }

.k-checkers .bd-frame { background: linear-gradient(#2a1a10, #170d07); box-shadow: 0 16px 0 #0d0704, 0 24px 30px rgba(0,0,0,.5), inset 0 0 0 3px #c4281c, inset 0 0 0 6px #111; }
.k-checkers .bd { box-shadow: 0 0 0 3px #f4efe2; border-radius: 0; }
.k-checkers .bd-sq.l { background: #c4281c; } .k-checkers .bd-sq.d { background: #151515; }
.k-checkers .bd-sq.last.l { background: #e0402e; } .k-checkers .bd-sq.last.d { background: #3a3a2a; }
.k-checkers .bd-sq .dot { background: rgba(255,230,120,.75); }
.k-checkers .bd-sq .ring { box-shadow: inset 0 0 0 var(--bd-ring, 5px) rgba(255,230,120,.8); }
.k-checkers .ck { box-shadow: 0 5px 0 rgba(0,0,0,.55), 0 0 0 2px rgba(255,255,255,.28), 0 8px 10px rgba(0,0,0,.4); }
.k-checkers .ck::before { inset: 9%; border: 4px dashed rgba(255,255,255,.28); }
.k-checkers .ck::after { content: ''; position: absolute; inset: 30%; border-radius: 50%; box-shadow: inset 0 2px 3px rgba(0,0,0,.4), 0 1px 0 rgba(255,255,255,.25); }
.k-checkers .ck svg { z-index: 1; filter: drop-shadow(0 1px 1px rgba(0,0,0,.6)); }
.k-checkers .ck:not(.r):not(.b)::after { display: none; }
.bgp-w.k-chess .bgp-bar { background: linear-gradient(180deg, #4a2c16, #321d0e); border: 2px solid #b8913d; border-radius: 6px; color: #f3e6c8; font-family: var(--serif); }
.bgp-w.k-chess .bgp-bar.on { background: linear-gradient(180deg, #f6e8c4, #e3cc98); color: #2a170a; border-color: #fff; }
.bgp-w.k-chess .bgp-status { letter-spacing: 1px; }
.bgp-w.k-checkers .bgp-bar { background: #151515; color: #f4efe2; border: 3px solid #f4efe2; border-radius: 18px; box-shadow: 0 3px 0 #000; }
.bgp-w.k-checkers .bgp-bar.on { background: #c4281c; color: #fff; border-color: #ffe27a; }
.bgp-w.k-checkers .bgp-status { text-shadow: 0 2px 0 rgba(0,0,0,.35); }
`;

export function make(kind) {
  const S = { sel: null, promo: null, key: null, resignArmed: false, seen: null };
  let last = null;
  const redraw = () => last?.ctx.rerender();
  let resignTimer = null;
  const sides = kind === 'chess' ? ['w', 'b'] : ['r', 'b'];
  const sideName = kind === 'chess' ? { w: 'White', b: 'Black' } : { r: 'Red', b: 'Black' };
  function ensureCss() { if (!document.getElementById('bg-play-css')) document.head.append(el('style', { id: 'bg-play-css' }, css)); }

  function render(app, v, ctx) {
    ensureCss();
    last = { app, v, ctx };
    const P = ctx.players;
    if (kind === 'checkers') paintSides('ck-side', v.seats, P);
    const name = id => P.get(id)?.name || '?';
    const me = ctx.pid;
    const mySide = sides.find(s => v.seats[s] === me);
    const gk = ctx.gameKey ?? v.order.join();
    if (S.key !== gk) { S.key = gk; S.sel = null; S.promo = null; S.seen = null; S.resignArmed = false; S.noAuto = null; clearTimeout(resignTimer); }
    const lm = v.lastMove;
    if (lm && S.seen !== lm.seq) {
      if (S.seen !== null && lm.by !== me) { sfx.flip(); try { navigator.vibrate?.(30); } catch {} }
      S.seen = lm.seq; S.sel = null; S.promo = null;
    }
    const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, kind === 'chess' ? 'Chess' : 'Checkers'),
      el('span', { class: 'muted', style: { fontSize: '13px' } }, mySide ? (kind === 'chess' ? `You play ${sideName[mySide]}` : 'Your pieces are your colour') : 'Watching'));

    const mine = v.current === me;
    const mov = mine ? movable(kind, v.moves) : new Set();
    if (mine && kind === 'checkers' && mov.size === 1 && S.sel == null && S.noAuto !== v.seq) S.sel = [...mov][0];
    const targets = mine ? targetsFor(kind, v.moves, S.sel) : new Set();
    const onSquare = mine ? (i) => {
      if (S.sel != null && targets.has(i)) {
        if (kind === 'chess') {
          const cands = v.moves.filter(m => m.from === S.sel && m.to === i);
          if (cands.some(m => m.promo)) { S.promo = { from: S.sel, to: i }; redraw(); return; }
          ctx.act({ type: 'move', from: S.sel, to: i }).catch(() => {});
        } else {
          const m = v.moves.filter(x => x.path[0] === S.sel && x.path[x.path.length - 1] === i).sort((a, b) => b.caps.length - a.caps.length)[0];
          ctx.act({ type: 'move', path: m.path }).catch(() => {});
        }
        sfx.flip(); S.sel = null; return;
      }
      if (mov.has(i) && S.sel !== i) { S.sel = i; try { navigator.vibrate?.(6); } catch {} }
      else { S.sel = null; S.noAuto = v.seq; }
      redraw();
    } : null;

    const flip = mySide === 'b';
    const board = boardNode({
      kind, board: v.board, flip, sel: S.sel, targets, last: new Set(lm ? (kind === 'chess' ? [lm.from, lm.to] : lm.path) : []),
      check: kind === 'chess' ? v.check : null, coords: kind === 'chess', onSquare,
      caps: kind === 'checkers' && S.sel != null ? new Set(v.moves.filter(m => m.path[0] === S.sel).flatMap(m => m.caps)) : null,
    });
    const bar = (side) => {
      const id = v.seats[side];
      const caps = kind === 'chess' ? (v.captured[side] || []).map(p => chessPiece(p)) : Array.from({ length: v.captured[side] || 0 }, () => checker(side === 'r' ? 'b' : 'r'));
      return el('div', { class: `bgp-bar${id === v.current ? ' on' : ''}` },
        el('span', { class: 'side' }, kind === 'chess' ? chessPiece(side === 'w' ? 'K' : 'k') : checker(side)),
        el('span', { class: 'nm' }, id === me ? `${name(id)} (you)` : name(id)), el('span', { class: 'bgp-caps' }, caps));
    };
    const top = flip ? sides[0] : sides[1], bottom = flip ? sides[1] : sides[0];

    let status, sub = '';
    if (v.finished) { status = v.winner === me ? 'You won!' : v.winner ? `${name(v.winner)} wins` : 'Draw'; sub = v.resultNote || ''; }
    else if (mine) {
      status = kind === 'chess' && v.check != null ? 'Check! Your move' : 'Your move';
      sub = S.sel != null ? 'Tap a highlighted square' : kind === 'checkers' && v.moves.some(m => m.caps.length) ? 'You must capture' : 'Tap a piece to see its moves';
    } else if (!mySide) { status = `${name(v.current)}'s move`; }
    else { status = v.thinking ? `${name(v.current)} is thinking…` : `${name(v.current)}'s move`; sub = lm?.san ? `Last move: ${lm.san}` : ''; }

    const extras = [];
    if (S.promo) extras.push(el('div', { class: 'panel' }, el('label', {}, 'Promote your pawn to'),
      el('div', { class: 'bgp-promo' }, ['q', 'r', 'b', 'n'].map(p => el('button', { 'aria-label': PIECE_NAME[p], onclick: () => { const { from, to } = S.promo; S.promo = null; ctx.act({ type: 'move', from, to, promo: p }).catch(() => {}); } },
        chessPiece(mySide === 'w' ? p.toUpperCase() : p))))));
    if (v.finished) {
      extras.push(el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: kind, seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
        el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    } else if (mySide) {
      extras.push(el('button', { class: 'btn ghost wide', onclick: () => {
        if (!S.resignArmed) { S.resignArmed = true; redraw(); clearTimeout(resignTimer); resignTimer = setTimeout(() => { S.resignArmed = false; redraw(); }, 3000); return; }
        S.resignArmed = false; clearTimeout(resignTimer); ctx.act({ type: 'resign' }).catch(() => {});
      } }, S.resignArmed ? 'Tap again to resign' : 'Resign'));
    }
    put(app, el('div', { class: `bgp-w k-${kind}`, style: { display: 'contents' } }, header, bar(top), el('div', { class: 'bgp-board' }, board), bar(bottom),
      el('div', {}, el('div', { class: 'bgp-status' }, status), el('div', { class: 'bgp-sub' }, sub)), ...extras));
  }
  return { render };
}
