// Call Bluff — shared bits (card CSS, rank wording).
import { el } from '../net.js';
import { CSS as CARD_CSS, cardNode } from './cards-common.js';

export { cardNode };
export const CSS = CARD_CSS + `
@keyframes ch-in { from { opacity: 0; transform: translateY(-40px) scale(.9) rotate(-6deg); } to { opacity: 1; transform: none; } }
@keyframes ch-flip { from { transform: scaleX(.05); } to { transform: none; } }
@keyframes ch-shake { 0%,100% { transform: translateX(0); } 20% { transform: translateX(-8px); } 40% { transform: translateX(8px); } 60% { transform: translateX(-5px); } 80% { transform: translateX(5px); } }
`;
export const rankLabel = (v, r) => (v.rankName && v.rankName[r]) || r;
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export function pileCards(n, w, max = 14) {
  const out = [];
  const k = Math.min(n, max);
  for (let i = 0; i < k; i++) {
    const rot = ((i * 47) % 31) - 15, dx = ((i * 29) % 23) - 11, dy = ((i * 17) % 19) - 9;
    out.push(cardNode(null, { w, attrs: { style: { position: 'absolute', left: '50%', top: '50%', marginLeft: `${-w / 2 + dx}px`, marginTop: `${-w * .7 + dy}px`, transform: `rotate(${rot}deg)` } } }));
  }
  return out;
}
