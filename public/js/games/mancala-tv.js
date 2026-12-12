// Mancala — TV.
import { el, put, helpBox, statRow } from '../net.js';
import { CSS, boardNode, sowAnim } from './mancala-common.js';

const css = CSS + `
.mct { display: flex; gap: 46px; height: 100%; align-items: center; }
.mct-left { width: 1060px; flex-shrink: 0; position: relative; --mc-gap: 14px; --mc-pad: 26px; --mc-nf: 21px; --mc-sf: 38px; }
.mct-left .mc-board { --mc-st: 118px; }
.mct-plate { display: flex; align-items: center; gap: 14px; padding: 10px 20px; margin: 0 6px; border-radius: 16px; background: var(--panel); border: 2px solid transparent; font-weight: 700; font-size: 26px; }
.mct-plate.top { margin-bottom: 18px; } .mct-plate.bot { margin-top: 18px; }
.mct-plate.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.mct-plate i { width: 22px; height: 22px; border-radius: 50%; flex-shrink: 0; }
.mct-plate b { margin-left: auto; font-size: 30px; }
.mct-plate small { font-size: 16px; font-weight: 600; color: var(--mint); } .mct-plate.on small { color: var(--ink-soft); }
.mct-side { flex: 1; display: flex; flex-direction: column; gap: 18px; height: 100%; justify-content: center; min-width: 0; }
.mct-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); }
.mct-status { font-family: var(--serif); font-size: 46px; font-weight: 700; line-height: 1.05; }
.mct-sub { font-size: 19px; color: var(--mint); margin-top: 6px; min-height: 26px; }
`;
function ensureCss() { if (!document.getElementById('mc-tv-css')) document.head.append(el('style', { id: 'mc-tv-css' }, css)); }
const S = { key: null, gid: null, busy: false, timer: 0, latest: null };

function snd(ctx) {
  return (f) => {
    if (f.kind === 'pick') ctx.sfx.flip();
    else if (f.kind === 'drop') ctx.sfx.tick();
    else if (f.kind === 'capture') ctx.sfx.chime();
    else if (f.kind === 'end') { const v = f.view; if (v.finished) ctx.sfx.chime(!!v.winner); else if (v.last?.extra) ctx.sfx.chime(); }
  };
}

function draw(root, v, ctx, f) {
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const board = f ? f.board : v.board;
  const plate = (side, cls) => {
    const id = v.seats[side], on = !f && id === v.current;
    return el('div', { class: `mct-plate ${cls}${on ? ' on' : ''}` },
      el('i', { style: { background: P.get(id)?.color || '#888' } }), name(id),
      el('small', {}, P.get(id)?.kind === 'cpu' ? 'computer' : side === 0 ? 'bottom row' : 'top row'),
      el('b', {}, String(board[side * 7 + 6])));
  };
  let status, sub = '';
  if (f) { status = `${name(v.last.by)} is sowing`; sub = f.hand ? `${f.hand} seed${f.hand === 1 ? '' : 's'} in hand` : f.kind === 'capture' ? `Captured ${v.last.capture.n} seeds!` : ''; }
  else if (v.finished) { status = v.winner ? `${name(v.winner)} wins!` : 'Draw!'; sub = `${board[6]} – ${board[13]} seeds in the stores`; }
  else { status = `${name(v.current)}'s turn`; sub = v.thinking ? 'Thinking…' : v.last?.extra && v.last.by === v.current ? 'Ended in their store: another turn' : 'Choosing on their phone'; }
  const seedsOnBoard = [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12].reduce((a, p) => a + board[p], 0);
  put(root, el('div', { class: 'mct' },
    el('div', { class: 'mct-left' }, plate(1, 'top'),
      boardNode({ board, mode: 'tv', persp: 0, hi: f ? f.hi : null, hand: f ? f.hand : 0, fresh: f && f.kind === 'drop' ? f.fresh : null }),
      plate(0, 'bot')),
    el('div', { class: 'mct-side' },
      el('div', { class: 'mct-title' }, 'Mancala'),
      el('div', {}, el('div', { class: 'mct-status' }, status), el('div', { class: 'mct-sub' }, sub)),
      statRow([[board[6], `${name(v.seats[0])}'s store`], [board[13], `${name(v.seats[1])}'s store`], [seedsOnBoard, 'Still in pits']]),
      helpBox(ctx.help),
      el('div', { style: { marginTop: '4px' } }, el('span', { class: 'chip keyhint' }, 'Esc / Start to pause')))));
}

export function render(root, v, ctx) {
  ensureCss();
  sowAnim(S, v, ctx, (vv, cc, f) => draw(root, vv, cc, f), snd(ctx));
}
export const resultsBehind = true;
