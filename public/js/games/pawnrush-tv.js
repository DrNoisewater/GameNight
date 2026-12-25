// Pawn Rush — TV.
import { el, put, morph } from '../net.js';
import { CSS, makeBoard, sectorColors, cardEl, describe, moveLabel, CARD_INFO } from './pawnrush-common.js';
import { playQueue } from './kidsboard-common.js';

const css = CSS + `
.prt { display: flex; gap: 36px; height: 100%; align-items: center; }
.prt-board { width: 810px; height: 810px; flex-shrink: 0; box-shadow: 0 14px 30px rgba(0,0,0,.45); border-radius: 30px; }
.prt-side { flex: 1; display: flex; flex-direction: column; gap: 14px; height: 100%; min-width: 0; justify-content: center; }
.prt-title { align-self: flex-start; font-family: var(--serif); font-size: 32px; letter-spacing: 2px; text-transform: uppercase; color: #8a1a20; background: #f6e7bf; padding: 4px 24px; border-radius: 6px; border: 3px solid #8a1a20; box-shadow: 4px 4px 0 rgba(0,0,0,.35); transform: rotate(-1.5deg); }
.prt-top { display: flex; gap: 26px; align-items: center; }
.prt-status { font-family: var(--serif); font-size: 40px; font-weight: 700; line-height: 44px; max-height: 132px; overflow: hidden; color: #fff6e0; text-shadow: 3px 3px 0 #5a0a10; }
.prt-sub { font-size: 20px; line-height: 25px; height: 75px; overflow: hidden; color: #ffd9d0; margin-top: 8px; }
.prt-top > div:last-child { min-width: 0; flex: 1; }
.prt-top { height: 228px; flex-shrink: 0; }
.prt-p { display: flex; align-items: center; gap: 14px; background: #f6e7bf; color: #4a0a0d; border: 3px solid #8a1a20; border-radius: 10px; padding: 10px 16px; box-shadow: 4px 4px 0 rgba(0,0,0,.35); }
.prt-p.on { background: #fff; border-color: #ffd45a; box-shadow: 0 0 0 4px #ffd45a, 4px 4px 0 rgba(0,0,0,.35); }
.prt-p .dot { width: 34px; height: 34px; border-radius: 50%; box-shadow: inset 0 -4px 0 rgba(0,0,0,.25); flex-shrink: 0; }
.prt-p .nm { font-weight: 700; font-size: 22px; flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.prt-p .sub { font-size: 14px; color: #8a5a50; font-weight: 400; } .prt-p.on .sub { color: #6b3a30; }
.prt-pips { display: flex; gap: 7px; }
.prt-pips i { width: 20px; height: 20px; border-radius: 50%; border: 3px solid currentColor; opacity: .4; }
.prt-pips i.in { opacity: 1; background: currentColor; }
.prt-log { background: #f6e7bf; color: #4a0a0d; border: 3px solid #8a1a20; border-radius: 10px; padding: 12px 18px; display: flex; flex-direction: column; gap: 6px; min-height: 120px; }
.prt-log div { font-size: 19px; opacity: .55; } .prt-log div:last-child { opacity: 1; font-weight: 700; font-size: 21px; color: #8a1a20; }
.prt-moves { display: flex; flex-wrap: wrap; gap: 10px; }
.prt-moves .btn { font-size: 20px; padding: 12px 18px; }
.prt-bump { position: absolute; left: 50%; top: 50%; margin: -70px 0 0 -230px; width: 460px; text-align: center; font-family: var(--serif); font-size: 120px; line-height: 1.1; letter-spacing: 4px; color: #fff6e0; -webkit-text-stroke: 6px #8a1a20; paint-order: stroke fill; text-shadow: 8px 8px 0 #3a0a0a; pointer-events: none; z-index: 5; animation: prbump 1.5s ease-out both; }
.prt-bump.slide { font-size: 90px; color: #ffd45a; }
@keyframes prbump { 0% { opacity: 0; transform: scale(.2) rotate(-14deg); } 18% { opacity: 1; transform: scale(1.25) rotate(5deg); } 30% { transform: scale(.95) rotate(-3deg); } 42% { transform: scale(1) rotate(0); } 82% { opacity: 1; } 100% { opacity: 0; transform: scale(1.1); } }
.prt-board { position: relative; }
`;
function ensureCss() { if (!document.getElementById('pr-tv-css')) document.head.append(el('style', { id: 'pr-tv-css' }, css)); }
let board = null, host = null;

export function render(root, v, ctx) { playQueue('pr-tv', v, ctx, (view, before, animate) => draw(root, view, ctx, animate)); }

const keyed = (n, k) => { n.setAttribute('data-k', 'c' + k); return n; };

function popBig(t, cls) {
  const n = el('div', { class: 'prt-bump ' + cls }, t);
  setTimeout(() => host && host.append(n), 450); setTimeout(() => n.remove(), 2000);
}

function draw(root, v, ctx, animate) {
  ensureCss();
  if (!board) { board = makeBoard({ numbers: true }); host = el('div', { class: 'prt-board' }, board.node); }
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const { sectorColor, colorOf } = sectorColors(v, P);
  const fresh = animate && v.last;
  board.update(v, { sectorColor, colorOf, animate: !!animate });
  if (fresh) {
    if (v.last.drew || v.last.none) ctx.sfx.flip();
    else {
      ctx.sfx.tick();
      const fx = v.last.fx || { bump: [] };
      if (fx.bump.length) { setTimeout(() => { ctx.sfx.play('boing'); ctx.sfx.splash(); }, 500); popBig('BUMP!', ''); }
      else if (fx.slide) popBig('WHEEE!', 'slide');
      if (fx.slide) setTimeout(() => ctx.sfx.rattle(), 300);
      if (fx.home) setTimeout(() => ctx.sfx.chime(), 700);
      if (v.finished) setTimeout(() => ctx.sfx.play('fanfare'), 1200);
    }
  }
  const local = v.current && ctx.isLocal(v.current);
  const showMove = fresh && !v.last.drew && !v.last.none;
  const cur = showMove ? v.last.by : v.current;
  let status, sub = '';
  if (showMove) { status = `${name(cur)} moves`; sub = describe(v.last, name); }
  else if (v.finished) { status = v.winner ? `${name(v.winner)} wins!` : 'Game over'; sub = 'All four pawns are Home'; }
  else if (v.phase === 'draw') { status = `${name(cur)}'s turn`; sub = v.thinking ? 'Drawing a card…' : local ? (ctx.seats[cur]?.input === 'gamepad' ? 'Press A to draw' : 'Press Enter to draw') : 'Drawing from their phone'; }
  else if (v.phase === 'pass') { status = `${name(cur)} drew ${v.card === 'B' ? 'Bump' : v.card}`; sub = 'No move possible. Turn passes.'; }
  else { status = `${name(cur)} drew ${v.card === 'B' ? 'Bump' : v.card}`; sub = (v.card && CARD_INFO[v.card][1]) || ''; }
  const row = (id) => {
    const col = colorOf(id), kind = P.get(id)?.kind;
    const inStart = v.pawns[id].filter(p => p === -1).length;
    return el('div', { class: `prt-p${id === cur ? ' on' : ''}`, style: { color: id === cur ? undefined : null } },
      el('span', { class: 'dot', style: { background: col } }),
      el('div', { class: 'nm' }, name(id), el('div', { class: 'sub' }, `${inStart} in Start${kind === 'cpu' ? ' · computer' : kind === 'local' ? ' · on this screen' : ''}`)),
      el('span', { class: 'prt-pips', style: { color: col } }, [0, 1, 2, 3].map(k => el('i', { class: k < v.home[id] ? 'in' : '' }))));
  };
  const extras = [];
  if (local && !v.finished) {
    if (v.phase === 'draw') extras.push(el('div', { class: 'prt-moves' }, el('button', { class: 'btn', 'data-nav': 'draw', onclick: () => ctx.act({ type: 'draw' }) }, 'Draw a card')));
    else if (v.phase === 'move' && v.moves) {
      const ranked = v.moves.map((m, i) => [m, i]).sort((a, b) => (b[0].fx.bump.length + b[0].fx.home * 2) - (a[0].fx.bump.length + a[0].fx.home * 2)).slice(0, 8);
      extras.push(el('div', { class: 'prt-moves' }, ranked.map(([m, i]) => { const l = moveLabel(m, name); return el('button', { class: 'btn', 'data-nav': `mv:${i}`, onclick: () => ctx.act({ type: 'move', i }) }, l.title + (l.sub ? ` (${l.sub})` : '')); })));
    }
  }
  const lines = (v.log || []).filter(l => !l.drew || l === v.log[v.log.length - 1]).slice(-4).map(l => el('div', {}, describe(l, name)));
  // the board stays put (re-inserting that big SVG is slow on the TV); only the side column is patched
  if (!host.parentNode || host.parentNode.parentNode !== root) put(root, el('div', { class: 'prt' }, host, el('div', { class: 'prt-side' })));
  morph(host.parentNode.lastChild,
      el('span', { class: 'prt-title' }, 'Pawn Rush'),
      el('div', { class: 'prt-top' }, v.card ? fresh && (v.last.drew || v.last.none) ? keyed(cardEl(v.card, { fresh: true, style: { '--pr-cw': '160px', flexShrink: '0' } }), v.seq) : keyed(cardEl(v.card, { style: { '--pr-cw': '160px', flexShrink: '0' } }), v.seq) : cardEl(null, { style: { '--pr-cw': '160px', flexShrink: '0' } }),
        el('div', {}, el('div', { class: 'prt-status' }, status), el('div', { class: 'prt-sub' }, sub))),
      ...extras,
      v.order.map(row),
      el('div', { class: 'prt-log' }, lines.length ? lines : el('div', {}, 'Draw the first card to begin')),
      el('div', {}, el('span', { class: 'chip keyhint' }, 'Esc / Start to pause')));
  return fresh && v.last.anim ? v.last.anim : 0;
}
export const resultsBehind = true;
