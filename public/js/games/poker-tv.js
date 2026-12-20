// Texas Hold'em — TV table.
import { el, put } from '../net.js';
import { ensureCardCss, cardNode } from './cards-common.js';

const css = `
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
.pkt-plate { width: 100%; background: rgba(15,30,23,.85); border: 2px solid rgba(246,238,220,.12); border-radius: 16px; padding: 8px 12px; display: flex; flex-direction: column; align-items: center; }
.pkt-seat.on .pkt-plate { background: var(--cream); color: var(--ink); border-color: var(--gold); box-shadow: 0 0 0 4px rgba(230,184,92,.35); }
.pkt-seat.fold { opacity: .45; }
.pkt-seat.out { opacity: .25; }
.pkt-plate .nm { font-weight: 700; font-size: 18px; display: flex; align-items: center; gap: 6px; max-width: 100%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.pkt-plate .ch { font-family: var(--serif); font-weight: 700; font-size: 22px; }
.pkt-plate .st { font-size: 12px; font-weight: 800; letter-spacing: 1.5px; color: var(--gold); min-height: 14px; }
.pkt-seat.on .pkt-plate .st { color: var(--gold-deep); }
.pkt-holes { display: flex; gap: 4px; height: 74px; }
.pkt-holes .pc-card:nth-child(1) { transform: rotate(-6deg); } .pkt-holes .pc-card:nth-child(2) { transform: rotate(6deg); }
.pkt-holes .win { box-shadow: 0 0 0 3px var(--gold), 0 4px 14px rgba(230,184,92,.6); }
.pkt-bet { position: absolute; display: flex; align-items: center; gap: 6px; background: rgba(0,0,0,.35); border-radius: 999px; padding: 4px 12px 4px 6px; font-weight: 700; font-size: 17px; transform: translate(-50%, -50%); white-space: nowrap; }
.pkt-btn { position: absolute; width: 34px; height: 34px; border-radius: 50%; background: #fffaf0; color: var(--ink); font-weight: 900; font-size: 15px; display: flex; align-items: center; justify-content: center; box-shadow: 0 3px 0 rgba(0,0,0,.3); transform: translate(-50%, -50%); }
.pkt-say { font-family: var(--serif); font-size: 28px; font-weight: 700; white-space: nowrap; min-height: 36px; margin-bottom: 4px; text-shadow: 0 2px 8px rgba(0,0,0,.4); }
.pkt-win { position: absolute; left: 50%; top: 27%; transform: translate(-50%, -50%); z-index: 5; background: var(--cream); color: var(--ink); border-radius: 22px; padding: 12px 30px; text-align: center; box-shadow: 0 20px 50px rgba(0,0,0,.5); animation: pop .35s ease both; }
.pkt-win h2 { font-family: var(--serif); font-size: 34px; margin: 0; }
.pkt-win p { margin: 2px 0 0; font-size: 18px; color: var(--ink-soft); }
`;
function ensureCss() { ensureCardCss(); if (!document.getElementById('pk-tv-css')) document.head.append(el('style', { id: 'pk-tv-css' }, css)); }

function seatPos(i, n) {
  const a = Math.PI / 2 + (i / n) * Math.PI * 2;
  return { x: 50 + Math.cos(a) * 43, y: 50 + Math.sin(a) * 38, bx: 50 + Math.cos(a) * 29, by: 50 + Math.sin(a) * 23 };
}
const fmt = (n) => Number(n || 0).toLocaleString();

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
    return el('div', { class: 'pkt-bet', style: { left: `${p.bx}%`, top: `${p.by}%` } }, el('span', { class: 'chip-ico' }), fmt(b), v.sb === id && v.stage === 'preflop' && b <= v.blinds.sb ? ' SB' : '');
  });
  const bi = v.order.indexOf(v.button);
  const bp = bi >= 0 ? seatPos(bi, n) : null;
  const button = bp ? el('div', { class: 'pkt-btn', style: { left: `${bp.x * 0.35 + bp.bx * 0.65 + 3}%`, top: `${bp.y * 0.35 + bp.by * 0.65}%` } }, 'D') : null;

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
    const countdown = [' · next hand in ', el('span', { 'data-ends': String(v.nextAt), 'data-fmt': 's' }, ''), 's'];
    if (v.winners.length > 1) {
      // side pots: one line per pot
      winBox = el('div', { class: 'pkt-win' }, el('h2', {}, `${ids.map(name).join(' & ')} — ${fmt(total)} in ${v.winners.length} pots`),
        ...v.winners.map((w, i) => el('p', {}, `${i === 0 ? 'Main pot' : `Side pot ${i}`}: ${w.ids.map(name).join(' & ')} ${w.ids.length > 1 ? 'split' : 'win'} ${fmt(w.amount)}${w.hand ? ` with ${w.hand}` : ''}`)),
        el('p', {}, 'Next hand in ', countdown[1], 's'));
    } else {
      winBox = el('div', { class: 'pkt-win' }, el('h2', {}, `${ids.map(name).join(' & ')} win${ids.length > 1 ? '' : 's'} ${fmt(total)}`),
        el('p', {}, v.winners[0].hand ? `with ${v.winners[0].hand}` : 'Everyone else folded', ...countdown));
    }
  }

  put(root, el('div', { class: 'pkt' },
    el('div', { class: 'pkt-top' }, el('span', { class: 'eyebrow' }, 'Game Night'), el('span', { class: 'pkt-title' }, "Texas Hold'em"),
      el('span', { class: 'muted', style: { fontSize: '18px', marginLeft: '12px' } }, `Hand ${v.handNo}${v.maxHands ? ` of ${v.maxHands}` : ''} · Blinds ${v.blinds.sb} / ${v.blinds.bb}`),
      el('span', { class: 'chip', style: { marginLeft: 'auto' } }, 'Esc / Start to pause')),
    el('div', { class: 'pkt-tablewrap' },
      el('div', { class: 'pkt-table' }),
      el('div', { class: 'pkt-center' }, winBox ? null : el('div', { class: 'pkt-say' }, say || '\u00a0'), board, el('div', { class: 'pkt-pot' }, el('span', { class: 'chip-ico' }), `Pot ${fmt(v.pot)}`)),
      bets, button, seats, winBox)));
}
export const resultsBehind = true;
