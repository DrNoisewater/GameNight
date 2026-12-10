import { el } from '../net.js';

export const CSS = `
.wh-grid { display: grid; gap: var(--wh-gap, 14px); }
.wh-die { position: relative; aspect-ratio: 1; background: linear-gradient(#fbf6ea, #ecdfc0); border-radius: 18%; box-shadow: 0 6px 0 #c2ad80, 0 10px 18px rgba(0,0,0,.3); display: flex; align-items: center; justify-content: center; font-family: var(--sans); font-weight: 800; color: var(--ink); font-size: var(--wh-fs, 64px); user-select: none; -webkit-user-select: none; touch-action: none; }
.wh-die .qu { font-size: .72em; letter-spacing: -1px; }
.wh-die.u::after { content: ''; position: absolute; bottom: 16%; left: 34%; right: 34%; height: 4px; border-radius: 2px; background: var(--ink); opacity: .55; }
.wh-die.hide { background: linear-gradient(#e6b85c, #c99a3e); color: transparent; box-shadow: 0 6px 0 #8f6a26, 0 10px 18px rgba(0,0,0,.3); }
.wh-die.hide::after { display: none; }
.wh-die.shake { animation: whshake .6s ease both; }
@keyframes whshake { 0% { transform: rotate(0) scale(.6); opacity: 0 } 40% { transform: rotate(14deg) scale(1.08); opacity: 1 } 70% { transform: rotate(-6deg) } 100% { transform: rotate(0) scale(1) } }
`;

export function dieNode(letter, extra = {}) {
  const u = ['M', 'W', 'N', 'Z'].includes(letter); // underline letters that look alike upside down
  return el('div', { class: `wh-die${u ? ' u' : ''}`, ...extra }, letter === 'QU' ? el('span', { class: 'qu' }, 'Qu') : letter);
}
