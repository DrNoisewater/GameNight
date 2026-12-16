// Chess / Checkers — TV board. Local seats (keyboard, mouse, controller) can play right on the TV.
import { el, put, paintSides, helpBox, statRow } from '../net.js';
import { CSS, boardNode, chessPiece, checker, targetsFor, movable, PIECE_NAME } from './board-common.js';

const css = CSS + `
.bgt { display: flex; gap: 40px; height: 100%; align-items: stretch; }
.bgt-board { width: 800px; flex-shrink: 0; --bd-pad: 18px; --bd-cfs: 15px; --bd-sel: 6px; --bd-ring: 7px; }
.bgt-side { flex: 1; display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.bgt-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); letter-spacing: .2px; }
.bgt-status { font-family: var(--serif); font-size: 44px; font-weight: 700; line-height: 1.1; }
.bgt-sub { font-size: 18px; color: var(--mint); margin-top: 6px; min-height: 24px; }
.bgt-p { display: flex; align-items: center; gap: 14px; background: var(--panel); border: 2px solid transparent; border-radius: 18px; padding: 14px 18px; }
.bgt-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.bgt-p .side { width: 44px; height: 44px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
.bgt-p .side .pc, .bgt-p .side .ck { width: 100%; height: 100%; }
.bgt-p .nm { font-weight: 700; font-size: 21px; }
.bgt-p .sub { font-size: 14px; color: var(--mint); }
.bgt-p.on .sub { color: var(--ink-soft); }
.bgt-caps { margin-left: auto; display: flex; flex-wrap: wrap; max-width: 260px; justify-content: flex-end; }
.bgt-caps .pc { width: 26px; height: 26px; margin-left: -6px; }
.bgt-caps .ck { width: 22px; height: 22px; margin-left: -8px; box-shadow: 0 2px 0 rgba(0,0,0,.35); }
.bgt-caps .ck::before { display: none; }
.bgt-moves { flex: 1; background: var(--panel); box-shadow: inset 0 0 0 1px var(--line); color: var(--cream); border-radius: 18px; padding: 16px 20px; overflow: hidden; display: flex; flex-direction: column; gap: 8px; min-height: 0; }
.bgt-moves .h { font-size: 12px; font-weight: 700; letter-spacing: 1.6px; color: var(--mint); opacity: .8; }
.bgt-moves.short { flex: 0 0 auto; }
.bgt-side .ibox { flex: 1; }
.bgt-mlist { display: grid; grid-template-columns: 40px 1fr 1fr; gap: 3px 10px; font-size: 19px; align-content: start; overflow: hidden; }
.bgt-mlist .n { color: var(--mint); opacity: .6; }
.bgt-mlist .lastm { background: var(--gold); color: var(--on-accent); border-radius: 6px; padding: 0 6px; margin-left: -6px; font-weight: 700; }
.bgt-thinking span { display: inline-block; animation: bgdot 1.2s infinite; } .bgt-thinking span:nth-child(2) { animation-delay: .2s } .bgt-thinking span:nth-child(3) { animation-delay: .4s }
@keyframes bgdot { 0%, 60%, 100% { opacity: .2 } 30% { opacity: 1 } }
.bgt-promo { position: absolute; inset: 0; background: rgba(var(--shade-rgb), .6); display: flex; align-items: center; justify-content: center; z-index: 8; }
.bgt-promo .card { flex-direction: row; gap: 14px; }
.bgt-promo button { width: 110px; height: 110px; border-radius: 18px; border: 2px solid #d8c8a4; background: #fffaf0; }
`;

export function make(kind) {
  const S = { sel: null, promo: null, key: null };
  function ensureCss() { if (!document.getElementById('bg-tv-css')) document.head.append(el('style', { id: 'bg-tv-css' }, css)); }
  const sides = kind === 'chess' ? ['w', 'b'] : ['r', 'b'];
  const sideName = kind === 'chess' ? { w: 'White', b: 'Black' } : { r: 'Red', b: 'Black' };

  function render(root, v, ctx) {
    ensureCss();
    const P = ctx.players;
    if (kind === 'checkers') paintSides('ck-side', v.seats, P);
    const name = id => P.get(id)?.name || '?';
    const lm = v.lastMove;
    const fresh = lm && ctx.prev && ctx.prev.lastMove?.seq !== lm.seq;
    if (S.key !== v.order.join()) { S.key = v.order.join(); S.sel = null; S.promo = null; }
    if (fresh) {
      S.sel = null; S.promo = null;
      if (kind === 'chess') {
        ctx.sfx.flip();
        if (v.check != null && !v.finished) ctx.toast(`Check! ${sideName[v.turn]} king is attacked`);
      } else {
        ctx.sfx.flip();
        if (lm.caps.length > 1) ctx.toast(`${name(lm.by)} jumped ${lm.caps.length} pieces!`);
        if (lm.crowned) ctx.toast(`${name(lm.by)} got a king!`);
      }
    }

    const local = v.current && ctx.isLocal(v.current);
    const mov = local ? movable(kind, v.moves) : new Set();
    if (local && kind === 'checkers' && mov.size === 1 && S.sel == null) S.sel = [...mov][0];
    const targets = local ? targetsFor(kind, v.moves, S.sel) : new Set();
    const lastSet = new Set(lm ? (kind === 'chess' ? [lm.from, lm.to] : lm.path) : []);
    const movedSet = fresh ? new Set([kind === 'chess' ? lm.to : lm.path[lm.path.length - 1]]) : new Set();
    const mySide = local ? sides.find(s => v.seats[s] === v.current) : null;

    const onSquare = local ? (i) => {
      if (S.sel != null && targets.has(i)) {
        if (kind === 'chess') {
          const cands = v.moves.filter(m => m.from === S.sel && m.to === i);
          if (cands.some(m => m.promo)) { S.promo = { from: S.sel, to: i }; window.gnTv?.rerender(); window.gnTv?.focus('promo:q'); return; }
          ctx.act({ type: 'move', from: S.sel, to: i });
        } else {
          const m = v.moves.filter(x => x.path[0] === S.sel && x.path[x.path.length - 1] === i).sort((a, b) => b.caps.length - a.caps.length)[0];
          ctx.act({ type: 'move', path: m.path });
        }
        S.sel = null; return;
      }
      S.sel = mov.has(i) && S.sel !== i ? i : null;
      window.gnTv?.rerender();
    } : null;

    const board = boardNode({
      kind, board: v.board, flip: false, sel: S.sel, targets, last: lastSet, moved: movedSet,
      check: kind === 'chess' ? v.check : null, coords: kind === 'chess', onSquare,
      clickable: (i) => mov.has(i) || targets.has(i) || S.sel === i, navPrefix: 'sq',
      caps: kind === 'checkers' && S.sel != null ? new Set(v.moves.filter(m => m.path[0] === S.sel).flatMap(m => m.caps)) : null,
    });

    // Status
    let status, sub = '';
    if (v.finished) { status = v.winner ? `${name(v.winner)} wins!` : 'Draw'; sub = v.resultNote || ''; }
    else {
      status = `${name(v.current)}'s move`;
      if (v.thinking) sub = el('span', { class: 'bgt-thinking' }, 'Thinking', el('span', {}, '.'), el('span', {}, '.'), el('span', {}, '.'));
      else if (kind === 'chess' && v.check != null) sub = 'Check!';
      else if (kind === 'checkers' && v.moves.some(m => m.caps.length)) sub = 'A capture is available — it must be taken';
      else if (local) sub = ctx.seats[v.current]?.input === 'gamepad' ? 'D-pad to move · A to pick a piece and a square' : 'Click a piece, then a square · or arrows + Enter';
      else sub = kind === 'chess' ? `${sideName[sides.find(s => v.seats[s] === v.current)]} to play` : `${name(v.current)} to play`;
    }

    const capRow = (side) => {
      if (kind === 'chess') return el('div', { class: 'bgt-caps' }, (v.captured[side] || []).map(p => chessPiece(p)));
      const n = v.captured[side] || 0;
      return el('div', { class: 'bgt-caps' }, Array.from({ length: n }, () => checker(side === 'r' ? 'b' : 'r')));
    };
    const pcard = (side) => {
      const id = v.seats[side];
      const icon = kind === 'chess' ? chessPiece(side === 'w' ? 'K' : 'k') : checker(side);
      return el('div', { class: `bgt-p${id === v.current ? ' on' : ''}` },
        el('span', { class: 'side' }, icon),
        el('div', {}, el('div', { class: 'nm' }, name(id)), el('div', { class: 'sub' }, `${kind === 'chess' ? sideName[side] : side === 'r' ? 'Moves first' : 'Moves second'}${P.get(id)?.kind === 'cpu' ? ' · computer' : P.get(id)?.kind === 'local' ? ' · on this screen' : ''}`)),
        capRow(side));
    };

    let info;
    if (kind === 'chess') {
      const h = v.history; const rows = [];
      const start = Math.max(0, Math.floor((h.length - 1) / 2) - 13) * 2;
      for (let i = start; i < h.length; i += 2) {
        rows.push(el('span', { class: 'n' }, `${i / 2 + 1}.`), el('span', { class: i === h.length - 1 ? 'lastm' : '' }, h[i]), el('span', { class: i + 1 === h.length - 1 ? 'lastm' : '' }, h[i + 1] || ''));
      }
      // Early on the move list is short, so the rules fill the rest of the column.
      const early = h.length < 10 && !v.finished;
      info = [el('div', { class: `bgt-moves${early ? ' short' : ''}` }, el('div', { class: 'h' }, 'MOVES'), h.length ? el('div', { class: 'bgt-mlist' }, rows) : el('div', { style: { color: 'var(--mint)' } }, 'White moves first.')),
        early ? helpBox(ctx.help) : null];
    } else {
      const kings = (c) => v.board.filter(p => p === c).length;
      info = [statRow([[v.counts.r, `${name(v.seats.r)}'s pieces`], [v.counts.b, `${name(v.seats.b)}'s pieces`], [kings('R') + kings('B'), 'Kings']]),
        v.quiet >= 40 ? el('div', { class: 'ibox', style: { flex: 'none', color: 'var(--gold)', fontWeight: 600 } }, `${Math.max(0, 80 - v.quiet) / 2 | 0} moves each without a capture until a draw`) : null,
        helpBox(ctx.help)];
    }

    const children = [el('div', { class: 'bgt-board' }, board),
      el('div', { class: 'bgt-side' },
        el('div', { style: { display: 'flex', alignItems: 'baseline', gap: '14px' } }, el('span', { class: 'bgt-title' }, kind === 'chess' ? 'Chess' : 'Checkers')),
        el('div', {}, el('div', { class: 'bgt-status' }, status), el('div', { class: 'bgt-sub' }, sub)),
        pcard(sides[1]), pcard(sides[0]), info,
        el('div', { style: { display: 'flex', gap: '10px' } }, el('span', { class: 'chip keyhint' }, 'Esc / Start to pause'),
          local && !v.finished ? el('button', { class: 'btn ghost', style: { padding: '8px 16px', fontSize: '15px' }, 'data-nav': 'resign', onclick: () => { if (confirm(`Resign as ${name(v.current)}?`)) ctx.act({ type: 'resign' }); } }, 'Resign') : null))];
    if (S.promo) children.push(el('div', { class: 'bgt-promo' }, el('div', { class: 'card' },
      ['q', 'r', 'b', 'n'].map(p => el('button', { 'data-nav': `promo:${p}`, 'aria-label': PIECE_NAME[p], onclick: () => { const { from, to } = S.promo; S.promo = null; ctx.act({ type: 'move', from, to, promo: p }); } },
        chessPiece(v.turn === 'w' ? p.toUpperCase() : p))))));
    put(root, el('div', { class: 'bgt', style: { position: 'relative' } }, children));
  }

  function hotkey(k, v, ctx) {
    if (k === 'back' && (S.sel != null || S.promo)) { S.sel = null; S.promo = null; window.gnTv?.rerender(); }
  }
  return { render, hotkey, resultsBehind: true };
}
