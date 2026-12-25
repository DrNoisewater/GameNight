// Connect Four — TV.
import { el, morph, paintSides, helpBox, statRow } from '../net.js';
import { CSS, HEX, NAME, boardNode, arrows } from './connectfour-common.js';

const css = CSS + `
.c4t { display: flex; gap: 50px; height: 100%; align-items: center; }
.c4t-left { width: 840px; flex-shrink: 0; --c4-pad: 18px; --c4-ah: 70px; }
.c4t-side { flex: 1; display: flex; flex-direction: column; gap: 18px; height: 100%; }
.c4t-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); letter-spacing: .2px; }
.c4t-status { font-family: var(--serif); font-size: 48px; font-weight: 700; line-height: 1.05; height: 2.1em; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.c4t-sub { font-size: 18px; color: var(--mint); margin-top: 6px; height: 24px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.c4t-p { display: flex; align-items: center; gap: 14px; background: var(--panel); border: 2px solid transparent; border-radius: 18px; padding: 14px 18px; }
.c4t-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.c4t-p .disc { width: 40px; height: 40px; border-radius: 50%; box-shadow: inset 0 -4px 0 rgba(0,0,0,.2); flex-shrink: 0; }
.c4t-p .nm { font-weight: 700; font-size: 21px; }
.c4t-p .sub { font-size: 14px; color: var(--mint); } .c4t-p.on .sub { color: var(--ink-soft); }
.c4t-title { font-size: 40px; letter-spacing: 1px; text-shadow: 0 4px 0 #0d2f86; -webkit-text-stroke: 1px #0d2f86; }
.c4t-status { text-shadow: 0 3px 0 rgba(0,0,0,.35); }
.c4t-p { background: #1c5ae0; border: 4px solid #0d2f86; border-radius: 26px; box-shadow: 0 6px 0 #0a2468; color: #fff; }
.c4t-p .sub { color: #cfe0ff; }
.c4t-p.on { background: var(--gold); color: var(--on-accent); border-color: #fff; transform: translateY(-3px); box-shadow: 0 9px 0 #0a2468; }
.c4t-p.on .sub { color: var(--on-accent); opacity: .75; }
.c4t-p .disc { width: 52px; height: 52px; box-shadow: inset 0 0 0 4px rgba(0,0,0,.18), inset 0 -5px 0 rgba(0,0,0,.2), inset 0 4px 0 rgba(255,255,255,.3); }
.c4t-p .nm { font-family: var(--serif); font-size: 26px; font-weight: 400; }
.c4t-side .ibox, .c4t-side .stat { border-radius: 22px; }
`;
function ensureCss() { if (!document.getElementById('c4-tv-css')) document.head.append(el('style', { id: 'c4-tv-css' }, css)); }
let hot = 3, dropSeq = null;

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  paintSides('c4-side', v.seats, P);
  const name = id => P.get(id)?.name || '?';
  const fresh = v.last && ctx.prev && ctx.prev.last?.seq !== v.last.seq;
  if (fresh) { ctx.sfx.flip(); setTimeout(() => ctx.sfx.tick(), 260 + v.last.row * 60); if (v.finished && v.winner) setTimeout(() => ctx.sfx.chime(), 600); }
  if (fresh) dropSeq = v.last.seq; else if (!v.last) dropSeq = null;
  const local = v.current && ctx.isLocal(v.current);
  const focusCol = window.gnTv?.focusKey?.startsWith('col:') ? Number(window.gnTv.focusKey.split(':')[1]) : null;
  const showHot = local ? (focusCol ?? hot) : null;
  const board = boardNode({ board: v.board, last: v.last, line: v.line, full: v.full, fresh: !!v.last && dropSeq === v.last.seq, hot: showHot, navPrefix: 'col', onCol: local ? (c) => { hot = c; ctx.act({ type: 'drop', col: c }); } : null });
  const card = (side) => {
    const id = v.seats[side];
    return el('div', { class: `c4t-p${id === v.current ? ' on' : ''}` }, el('span', { class: 'disc', style: { background: HEX[side] } }),
      el('div', {}, el('div', { class: 'nm' }, name(id)), el('div', { class: 'sub' }, `${side === 'r' ? 'Goes first' : 'Goes second'}${P.get(id)?.kind === 'cpu' ? ' · computer' : P.get(id)?.kind === 'local' ? ' · on this screen' : ''}`)));
  };
  let status, sub = '';
  if (v.finished) { status = v.winner ? `${name(v.winner)} wins!` : 'Draw!'; sub = v.winner ? 'Four in a row' : 'The board is full'; }
  else { status = `${name(v.current)}'s turn`; sub = v.thinking ? 'Thinking…' : local ? (ctx.seats[v.current]?.input === 'gamepad' ? 'D-pad to aim · A to drop' : 'Click a column · or arrows + Enter · keys 1–7') : 'Dropping from their phone'; }
  morph(root, el('div', { class: 'c4t' },
    el('div', { class: 'c4t-left' }, arrows(local && !v.finished ? v.turn : null, showHot), board),
    el('div', { class: 'c4t-side' },
      el('div', { style: { display: 'flex', alignItems: 'baseline', gap: '14px' } }, el('span', { class: 'c4t-title' }, 'Connect Four')),
      el('div', {}, el('div', { class: 'c4t-status' }, status), el('div', { class: 'c4t-sub' }, sub)),
      card('r'), card('y'),
      (() => { const played = v.board.flat().filter(Boolean).length;
        return statRow([[played, 'Discs played'], [42 - played, 'Spaces left']]); })(),
      helpBox(ctx.help),
      el('div', { style: { marginTop: 'auto' } }, el('span', { class: 'chip keyhint' }, 'Esc / Start to pause')))));
}
export function hotkey(k, v, ctx) {
  const m = /^k([1-5])$/.exec(k);
  if (m && v.current && ctx.isLocal(v.current)) ctx.act({ type: 'drop', col: Number(m[1]) - 1 });
}
export function onKey(e, v, ctx) {
  if ((e.key === '6' || e.key === '7') && v.current && ctx.isLocal(v.current) && ctx.seats[v.current]?.input === 'keyboard') { ctx.act({ type: 'drop', col: Number(e.key) - 1 }); return true; }
  return false;
}
export const resultsBehind = true;
