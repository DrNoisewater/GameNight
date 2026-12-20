// Blackjack — shared bits: card CSS (own copy), chip look, hand text.
import { el } from '../net.js';
import { CSS as CARD_CSS, cardNode } from './cards-common.js';

export { cardNode };
export const CSS = CARD_CSS + `
@keyframes bj-deal { from { opacity: 0; transform: translate(40px, -70px) rotate(14deg) scale(.9); } to { opacity: 1; transform: none; } }
@keyframes bj-flip { from { transform: scaleX(.05); } to { transform: none; } }
.bj-card-new { animation: bj-deal .38s cubic-bezier(.2,.7,.3,1) both; }
.bj-card-flip { animation: bj-flip .35s ease both; }
.bj-chip { --d: 44px; width: var(--d); height: var(--d); border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; font-weight: 800; font-size: calc(var(--d) * .3); color: #fff; letter-spacing: -.03em;
  background: var(--cc); border: 3px dashed rgba(255,255,255,.92); box-shadow: inset 0 0 0 3px var(--cc), inset 0 0 0 4px rgba(255,255,255,.55), 0 2px 0 rgba(0,0,0,.35), 0 4px 10px rgba(0,0,0,.35); text-shadow: 0 1px 2px rgba(0,0,0,.6); font-family: var(--sans); padding: 0; }
.bj-chip.c10 { --cc: #3a6fb5; } .bj-chip.c20 { --cc: #2f8f5b; } .bj-chip.c50 { --cc: #b8442f; } .bj-chip.c100 { --cc: #2b2b33; } .bj-chip.c500 { --cc: #7a4aa8; }
.bj-res { display: inline-block; border-radius: 999px; padding: 3px 10px; font-weight: 800; font-size: 16px; letter-spacing: .02em; background: rgba(255,255,255,.12); color: var(--cream); white-space: nowrap; }
.bj-res.win, .bj-res.blackjack { background: var(--gold); color: var(--ink); }
.bj-res.lose, .bj-res.bust { background: #7b2d2d; color: #ffe3dd; }
.bj-res.push { background: #3d5a70; color: #e5f1f8; }
.bj-tot { display: inline-flex; align-items: center; justify-content: center; min-width: 34px; height: 28px; padding: 0 9px; border-radius: 999px; background: var(--cream); color: var(--ink); font-weight: 800; font-size: 16px; }
.bj-tot.bust { background: #b8442f; color: #fff; }
.bj-tot.good { background: var(--gold); }
.bj-chip { font-family: var(--serif); font-weight: 400; letter-spacing: 0; }
.bj-tot { font-family: var(--serif); font-weight: 400; font-size: 19px; box-shadow: 0 0 0 2px rgba(var(--gold-rgb), .55), 0 2px 0 rgba(0,0,0,.35); }
.bj-res { font-family: var(--serif); font-weight: 400; letter-spacing: .04em; }
.bjt .pc-card.back, .bjp-dealer .pc-card.back { background: #f6f0de; }
.bjt .pc-card.back .bk, .bjp-dealer .pc-card.back .bk { background: repeating-linear-gradient(45deg, #1a2d86 0 5px, #233a9c 5px 10px); box-shadow: inset 0 0 0 2px #e9c46a; font-size: 0; }
.bjt .pc-card.back .bk::after, .bjp-dealer .pc-card.back .bk::after { content: '♦'; font-size: calc(var(--pc-w) * .44); color: #e9c46a; }
`;
export function chipNode(amount, d = 44) {
  const tier = amount >= 500 ? 500 : amount >= 100 ? 100 : amount >= 50 ? 50 : amount >= 20 ? 20 : 10;
  return el('span', { class: `bj-chip c${tier}`, style: { '--d': `${d}px` } }, String(amount));
}
export function totalText(h) { return h.soft && h.total < 21 ? `soft ${h.total}` : String(h.total); }
export function resultText(h) {
  if (h.result === 'blackjack') return 'BLACKJACK';
  if (h.result === 'win') return 'WIN';
  if (h.result === 'push') return 'PUSH';
  if (h.result === 'lose') return h.state === 'bust' ? 'BUST' : 'LOSE';
  if (h.state === 'bust') return 'BUST';
  if (h.state === 'bj') return 'BLACKJACK';
  return '';
}
export const signed = (n) => (n > 0 ? `+${n}` : String(n));
