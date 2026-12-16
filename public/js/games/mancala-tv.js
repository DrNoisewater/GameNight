// Mancala — TV.
import { el, put, helpBox, statRow } from '../net.js';
import { CSS, boardNode, sowAnim } from './mancala-common.js';

const css = CSS + `
.mct { display: flex; flex-direction: column; gap: 14px; height: 100%; justify-content: center; }
.mct-head { display: flex; gap: 28px; align-items: stretch; }
.mct-hl { width: 430px; flex-shrink: 0; display: flex; flex-direction: column; gap: 12px; justify-content: center; }
.mct-hr { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12px; }
.mct-hr .ibox { margin: 0; padding: 12px 18px; }
.mct-hr .ibox-list { columns: 2; column-gap: 34px; font-size: 18px; line-height: 1.3; }
.mct-hr .ibox-list li { break-inside: avoid; margin-bottom: 4px; }
.mct-left { width: 100%; max-width: 1520px; margin: 0 auto; position: relative; --mc-gap: 18px; --mc-pad: 30px; --mc-nf: 30px; --mc-sf: 56px; }
.mct-left .mc-board { --mc-st: 150px; }
.mct-plate { display: flex; align-items: center; gap: 14px; padding: 10px 22px; margin: 0 6px; border-radius: 16px; background: var(--panel); border: 2px solid transparent; font-weight: 700; font-size: 30px; }
.mct-plate.top { margin-bottom: 14px; } .mct-plate.bot { margin-top: 14px; }
.mct-plate.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.mct-plate i { width: 24px; height: 24px; border-radius: 50%; flex-shrink: 0; }
.mct-plate b { margin-left: auto; font-size: 36px; }
.mct-plate small { font-size: 18px; font-weight: 600; color: var(--mint); } .mct-plate.on small { color: var(--ink-soft); }
.mct-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); }
.mct-status { font-family: var(--serif); font-size: 50px; font-weight: 700; line-height: 1.05; }
.mct-sub { font-size: 22px; color: var(--mint); margin-top: 6px; min-height: 28px; }
.mct-plate { background: linear-gradient(180deg, #6e4521, #4f3016); color: #f6e3c0; border: 2px solid #2c1808; box-shadow: inset 0 2px 0 rgba(255,220,160,.25), 0 4px 0 rgba(0,0,0,.35); font-family: var(--serif); }
.mct-plate small { color: #e2c39e; font-family: inherit; }
.mct-plate.on { background: linear-gradient(180deg, #f6dfae, #e2bf80); color: #2e1709; border-color: var(--gold); }
.mct-plate.on small { color: #6b4a22; }
.mct-title { font-size: 34px; letter-spacing: 3px; text-transform: uppercase; }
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
    el('div', { class: 'mct-head' },
      el('div', { class: 'mct-hl' },
        el('div', { class: 'mct-title' }, 'Mancala'),
        el('div', {}, el('div', { class: 'mct-status' }, status), el('div', { class: 'mct-sub' }, sub)),
        statRow([[seedsOnBoard, 'Still in pits'], [board[6] + board[13], 'In the stores']])),
      el('div', { class: 'mct-hr' }, helpBox(ctx.help))),
    el('div', { class: 'mct-left' }, plate(1, 'top'),
      boardNode({ board, mode: 'tv', persp: 0, hi: f ? f.hi : null, hand: f ? f.hand : 0, fresh: f && f.kind === 'drop' ? f.fresh : null }),
      plate(0, 'bot')),
    el('div', {}, el('span', { class: 'chip keyhint' }, 'Esc / Start to pause'))));
}

export function render(root, v, ctx) {
  ensureCss();
  sowAnim(S, v, ctx, (vv, cc, f) => draw(root, vv, cc, f), snd(ctx));
}
export const resultsBehind = true;
