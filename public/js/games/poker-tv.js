// Texas Hold'em — TV table.
import { el, morph } from '../net.js';
import { CSS, cardNode } from './cards-common.js';

const css = CSS + `
.pkt { position: relative; height: 100%; display: flex; flex-direction: column; }
.pkt-top { display: flex; align-items: baseline; gap: 14px; }
.pkt-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.pkt-tablewrap { position: relative; flex: 1; }
.pkt-table { position: absolute; left: 50%; top: 50%; width: 1200px; height: 500px; transform: translate(-50%, -50%); border-radius: 280px; background: radial-gradient(ellipse at 50% 40%, #2c6b4f, #1b4a35 70%); box-shadow: 0 0 0 18px #5a3a22, 0 0 0 22px #3f2816, 0 20px 50px rgba(0,0,0,.5), inset 0 0 60px rgba(0,0,0,.35); }
.pkt-center { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; gap: 16px; }
.pkt-board { display: flex; gap: 12px; }
.pkt-slot { width: 96px; height: 134px; border-radius: 10px; border: 2px dashed rgba(246,238,220,.18); }
.pkt-board .pc-card.new { animation: pkdeal .45s cubic-bezier(.2,1.2,.4,1) both; }
@keyframes pkdeal { from { transform: translateY(-60px) rotateY(90deg); opacity: 0; } }
.pkt-pot { background: rgba(0,0,0,.3); border-radius: 999px; padding: 8px 22px; font-size: 24px; font-weight: 700; display: flex; align-items: center; gap: 10px; }
.chip-ico { width: 22px; height: 22px; border-radius: 50%; background: #d9573b; box-shadow: inset 0 0 0 4px #fff7, 0 2px 0 rgba(0,0,0,.3); display: inline-block; }
.pkt-seat { position: absolute; transform: translate(-50%, -50%); width: 210px; display: flex; flex-direction: column; align-items: center; gap: 6px; }
.pkt-plate { width: 100%; background: rgba(var(--shade-rgb), .85); border: 2px solid rgba(246,238,220,.12); border-radius: 16px; padding: 8px 12px; display: flex; flex-direction: column; align-items: center; }
.pkt-seat.on .pkt-plate { background: var(--cream); color: var(--ink); border-color: var(--gold); box-shadow: 0 0 0 4px rgba(230,184,92,.35); }
.pkt-seat.fold { filter: brightness(.55) saturate(.6); }
.pkt-seat.out { opacity: .25; }
.pkt-plate .nm { font-weight: 700; font-size: 18px; display: flex; align-items: center; gap: 6px; max-width: 100%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.pkt-plate .ch { font-family: var(--serif); font-weight: 700; font-size: 22px; }
.pkt-plate .st { font-size: 15px; font-weight: 800; letter-spacing: 1.5px; color: var(--gold); min-height: 14px; }
.pkt-seat.on .pkt-plate .st { color: var(--gold-deep); }
.pkt-holes { display: flex; gap: 4px; height: 74px; }
.pkt-holes .pc-card:nth-child(1) { transform: rotate(-6deg); } .pkt-holes .pc-card:nth-child(2) { transform: rotate(6deg); }
.pkt-holes .win { box-shadow: 0 0 0 3px var(--gold), 0 4px 14px rgba(230,184,92,.6); }
.pkt-bet { position: absolute; display: flex; align-items: center; gap: 6px; background: rgba(0,0,0,.35); border-radius: 999px; padding: 4px 12px 4px 6px; font-weight: 700; font-size: 20px; transform: translate(-50%, -50%); white-space: nowrap; }
.pkt-btn { position: absolute; width: 34px; height: 34px; border-radius: 50%; background: #fffaf0; color: var(--ink); font-weight: 900; font-size: 15px; display: flex; align-items: center; justify-content: center; box-shadow: 0 3px 0 rgba(0,0,0,.3); transform: translate(-50%, -50%); }
.pkt-say { min-height: 44px; display: flex; align-items: center; }
.pkt-say span { font-family: var(--serif); font-size: 24px; font-weight: 700; white-space: nowrap; background: rgba(0,0,0,.28); border-radius: 999px; padding: 6px 20px; box-shadow: inset 0 0 0 1px var(--line); animation: pop .25s ease; }
.pkt-win { position: absolute; left: 50%; top: 70%; transform: translate(-50%, -50%); z-index: 5; background: var(--cream); color: var(--ink); border-radius: 22px; padding: 12px 30px; text-align: center; box-shadow: 0 20px 50px rgba(0,0,0,.5); animation: pop .35s ease both; }
.pkt-win h2 { font-family: var(--serif); font-size: 34px; margin: 0; }
.pkt-win p { margin: 2px 0 0; font-size: 18px; color: var(--ink-soft); }

.pkt-title { color: var(--gold); letter-spacing: .02em; text-shadow: 0 2px 0 rgba(0,0,0,.45); }
.pkt-rail { position: absolute; left: 50%; top: 50%; width: 1272px; height: 572px; transform: translate(-50%, -50%); border-radius: 320px; background: linear-gradient(180deg, #5a2326, #2a1012 50%, #3b171a); box-shadow: 0 22px 50px rgba(0,0,0,.6), inset 0 3px 5px rgba(255,235,200,.22), inset 0 -8px 12px rgba(0,0,0,.55); }
.pkt-rail::before { content: ''; position: absolute; left: 13px; right: 13px; top: 13px; bottom: 13px; border-radius: 310px; border: 2px solid #d9b255; opacity: .85; }
.pkt-rail::after { content: ''; position: absolute; left: 20px; right: 20px; top: 20px; bottom: 20px; border-radius: 304px; border: 1px dashed rgba(217,178,85,.4); }
.pkt-table { background: repeating-linear-gradient(45deg, rgba(255,255,255,.012) 0 2px, transparent 2px 4px), radial-gradient(ellipse at 50% 38%, #8a2037, #561126 62%, #340a16); box-shadow: 0 0 0 4px #1b0a0c, 0 0 0 6px #d9b255, inset 0 0 70px rgba(0,0,0,.5); }
.pkt-table::before { content: ''; position: absolute; left: 190px; right: 190px; top: 74px; bottom: 74px; border-radius: 200px; border: 2px solid rgba(217,178,85,.3); }
.pkt-slot { border-color: rgba(217,178,85,.32); background: rgba(0,0,0,.14); }
.pkt .pc-card.back { background: #f3e6c4; }
.pkt .pc-card.back .bk { background: repeating-linear-gradient(45deg, #6a1427 0 5px, #7f1d33 5px 10px); box-shadow: inset 0 0 0 2px #d9b255; font-size: 0; }
.pkt .pc-card.back .bk::after { content: '♠'; font-size: calc(var(--pc-w) * .42); color: #d9b255; }
.pkt-pot { background: none; border-radius: 0; padding: 0; height: 66px; gap: 16px; }
.pkt-pot .pt { display: flex; flex-direction: column; align-items: flex-start; font-family: var(--serif); font-size: 40px; line-height: 1; color: var(--gold); text-shadow: 0 2px 0 rgba(0,0,0,.5); min-width: 120px; }
.pkt-pot .pt small { font-family: var(--sans); font-size: 14px; letter-spacing: 3px; font-weight: 800; color: #f1e3c0; text-shadow: none; margin-bottom: 4px; }
.pk-pile { display: flex; align-items: flex-end; gap: 4px; height: 62px; min-width: 40px; }
.pk-col { display: flex; flex-direction: column-reverse; align-items: center; }
.pk-col i { display: block; width: 38px; height: 9px; border-radius: 4px; margin-top: -1px; background: repeating-linear-gradient(90deg, #f5efe0 0 5px, var(--cc) 5px 12px); box-shadow: 0 1px 0 rgba(0,0,0,.55); }
.t-w { --cc: #d9d2c0; } .t-r { --cc: #c4442a; } .t-g { --cc: #2f8f5b; } .t-b { --cc: #3a6fb5; } .t-p { --cc: #7a4aa8; } .t-k { --cc: #25252d; }
.chip-ico { width: 24px; height: 24px; background: var(--cc, #c4442a); border: 3px dashed #f5efe0; box-sizing: border-box; box-shadow: inset 0 0 0 2px var(--cc, #c4442a), 0 2px 0 rgba(0,0,0,.45), 0 4px 0 var(--cc, #c4442a), 0 5px 0 rgba(0,0,0,.4); margin-bottom: 4px; }
.pkt-bet { background: rgba(20,4,10,.55); box-shadow: inset 0 0 0 1px rgba(217,178,85,.35); font-family: var(--serif); font-size: 22px; color: var(--gold); padding: 4px 14px 8px 8px; }
.pkt-btn { width: 40px; height: 40px; background: radial-gradient(circle at 40% 35%, #fff7d6, #e2bd5a 70%); color: #3a0d17; font-family: var(--serif); font-size: 22px; font-weight: 400; box-shadow: 0 0 0 3px #8a6a1c, 0 4px 0 rgba(0,0,0,.4); }
.pkt-plate { background: linear-gradient(#2e1417, #190b0d); border: 2px solid #9a7630; box-shadow: 0 5px 12px rgba(0,0,0,.5), inset 0 0 0 1px rgba(255,225,150,.14); }
.pkt-plate .ch { color: var(--gold); font-size: 26px; font-weight: 400; }
.pkt-seat.on .pkt-plate { background: linear-gradient(#f8e8b4, #d8b256); color: #3a0d17; border-color: #fff1c0; box-shadow: 0 0 0 4px rgba(var(--gold-rgb), .45), 0 6px 14px rgba(0,0,0,.5); }
.pkt-seat.on .pkt-plate .ch { color: #3a0d17; }
.pkt-say span { background: rgba(20,4,10,.6); box-shadow: inset 0 0 0 1px rgba(217,178,85,.5); font-weight: 400; color: #f6e7bd; }
.pkt-win { background: linear-gradient(#fff3c8, #e2bb58); color: #3a0d17; border: 4px double #7a5a14; box-shadow: 0 0 0 3px #1b0a0c, 0 20px 50px rgba(0,0,0,.55); }
.pkt-win h2 { font-weight: 400; font-size: 38px; } .pkt-win p { color: #5a3a10; }
.pkt-board .pc-card.new { animation: pkdeal .45s cubic-bezier(.2,1.2,.4,1) both; }
`;
function ensureCss() { if (!document.getElementById('pk-tv-css')) document.head.append(el('style', { id: 'pk-tv-css' }, css)); }

function seatPos(i, n) {
  const a = Math.PI / 2 + (i / n) * Math.PI * 2;
  return { a, x: 50 + Math.cos(a) * 43, y: 50 + Math.sin(a) * 38, bx: 50 + Math.cos(a) * 29, by: 50 + Math.sin(a) * 23 };
}
const fmt = (n) => Number(n || 0).toLocaleString();
const TIER = (n) => n >= 1000 ? 'k' : n >= 500 ? 'p' : n >= 100 ? 'b' : n >= 25 ? 'g' : n >= 5 ? 'r' : 'w';
// Side-view clay-chip stacks: a few columns that grow with the pot.
function pile(pot, bb) {
  const k = pot > 0 ? Math.max(3, Math.min(16, Math.round(Math.log2(1 + pot / Math.max(1, bb)) * 3.6))) : 0;
  const a = Math.ceil(k * .45), b = Math.min(k - a, Math.ceil(k * .35)), c = k - a - b;
  return el('span', { class: 'pk-pile' }, [[a, 'r'], [b, 'g'], [c, 'k']].filter(x => x[0] > 0).map(([h, t]) => el('span', { class: 'pk-col' }, Array.from({ length: h }, (_, i) => el('i', { class: `t-${i === h - 1 && h > 3 ? 'w' : t}` })))));
}

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const ev = v.lastEvent;
  const fresh = ev && ctx.prev && ctx.prev.seq !== v.seq;
  const prevBoard = ctx.prev?.board?.length || 0;
  if (fresh) {
    if (['call', 'bet', 'raise'].includes(ev.kind)) ctx.sfx.rattle();
    else if (ev.kind === 'street' || ev.kind === 'deal') ctx.sfx.flip();
    else if (ev.kind === 'win') ctx.sfx.chime();
    else if (ev.kind === 'check') ctx.sfx.tick();
  }
  // Rotate so the first human sits at the bottom
  const n = v.order.length;
  const winnerIds = new Set((v.winners || []).flatMap(w => w.ids));
  const seats = v.order.map((id, i) => {
    const p = seatPos(i, n);
    const out = v.busted.includes(id) && !v.inHand[id];
    const sd = v.showdown?.[id];
    const holes = v.inHand[id] && !v.folded[id] ? (sd ? sd.cards.map(c => cardNode(c, { w: 52, small: true, cls: winnerIds.has(id) ? 'win' : '' })) : [cardNode(null, { w: 52 }), cardNode(null, { w: 52 })]) : [];
    let st = '';
    if (out) st = 'OUT';
    else if (v.folded[id]) st = 'FOLDED';
    else if (v.allin[id]) st = 'ALL IN';
    else if (sd) st = sd.name.toUpperCase();
    else if (ev && ev.id === id) st = { check: 'CHECK', call: 'CALL', bet: 'BET', raise: 'RAISE', fold: 'FOLD' }[ev.kind] || '';
    return el('div', { class: `pkt-seat${id === v.current ? ' on' : ''}${v.folded[id] ? ' fold' : ''}${out ? ' out' : ''}`, style: { left: `${p.x}%`, top: `${p.y}%` } },
      el('div', { class: 'pkt-holes' }, holes),
      el('div', { class: 'pkt-plate' },
        el('span', { class: 'nm' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '12px', height: '12px' } }), name(id)),
        el('span', { class: 'ch' }, fmt(v.chips[id])),
        el('span', { class: 'st' }, st)));
  });
  const bets = v.order.map((id, i) => {
    const b = v.bets[id]; if (!b) return null;
    const p = seatPos(i, n);
    return el('div', { class: 'pkt-bet', style: { left: `${p.bx}%`, top: `${p.by}%` } }, el('span', { class: `chip-ico t-${TIER(b)}` }), fmt(b), v.sb === id && v.stage === 'preflop' && b <= v.blinds.sb ? ' SB' : '');
  });
  const bi = v.order.indexOf(v.button);
  const bp = bi >= 0 ? seatPos(bi, n) : null;
  const button = bp ? el('div', { class: 'pkt-btn', style: { left: `${bp.bx - Math.sin(bp.a) * 8}%`, top: `${bp.by + Math.cos(bp.a) * 9}%` } }, 'D') : null;

  const board = el('div', { class: 'pkt-board' }, Array.from({ length: 5 }, (_, i) => v.board[i] ? cardNode(v.board[i], { w: 96, cls: i >= prevBoard && fresh ? 'new' : '', attrs: { style: { '--pc-w': '96px', animationDelay: `${(i - prevBoard) * 120}ms` } } }) : el('div', { class: 'pkt-slot' })));

  let say = '';
  if (ev && !v.betweenHands) {
    const w = name(ev.id);
    say = { fold: `${w} folds`, check: `${w} checks`, call: `${w} calls ${fmt(ev.amount)}${ev.allin ? ' — all in!' : ''}`, bet: `${w} bets ${fmt(ev.to)}${ev.allin ? ' — all in!' : ''}`, raise: `${w} raises to ${fmt(ev.to)}${ev.allin ? ' — all in!' : ''}`,
      street: { flop: 'The flop', turn: 'The turn', river: 'The river' }[ev.stage], deal: `Hand ${v.handNo}`, blinds: `Blinds are up: ${ev.sb} / ${ev.bb}` }[ev.kind] || '';
  }

  let winBox = null;
  if (v.betweenHands && v.winners) {
    const ids = [...winnerIds];
    const total = v.winners.reduce((a, w) => a + w.amount, 0);
    const countdown = el('span', { 'data-ends': String(v.nextAt), 'data-fmt': 's' }, '');
    if (v.winners.length > 1) {
      // side pots: one line per pot
      winBox = el('div', { class: 'pkt-win' }, el('h2', {}, `${ids.map(name).join(' & ')} — ${fmt(total)} in ${v.winners.length} pots`),
        ...v.winners.map((w, i) => el('p', {}, `${i === 0 ? 'Main pot' : `Side pot ${i}`}: ${w.ids.map(name).join(' & ')} ${w.ids.length > 1 ? 'split' : 'win'} ${fmt(w.amount)}${w.hand ? ` with ${w.hand}` : ''}`)),
        el('p', {}, 'Next hand in ', countdown, 's'));
    } else {
      winBox = el('div', { class: 'pkt-win' }, el('h2', {}, `${ids.map(name).join(' & ')} win${ids.length > 1 ? '' : 's'} ${fmt(total)}`),
        el('p', {}, v.winners[0].hand ? `with ${v.winners[0].hand}` : 'Everyone else folded', ' · next hand in ', countdown, 's'));
    }
  }

  morph(root, el('div', { class: 'pkt' },
    el('div', { class: 'pkt-top' }, el('span', { class: 'pkt-title' }, "Texas Hold'em"),
      el('span', { class: 'muted', style: { fontSize: '18px', marginLeft: '12px' } }, `Hand ${v.handNo}${v.maxHands ? ` of ${v.maxHands}` : ''} · Blinds ${v.blinds.sb} / ${v.blinds.bb}`),
      el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause')),
    el('div', { class: 'pkt-tablewrap' },
      el('div', { class: 'pkt-rail' }), el('div', { class: 'pkt-table' }),
      el('div', { class: 'pkt-center' }, el('div', { class: 'pkt-say' }, !winBox && say ? el('span', { 'data-k': String(v.seq) }, say) : null), board, el('div', { class: 'pkt-pot' }, pile(v.pot, v.blinds.bb), el('span', { class: 'pt' }, el('small', {}, 'POT'), fmt(v.pot)))),
      el('div', {}, bets), el('div', {}, button), seats, winBox)));
}
export const resultsBehind = true;
