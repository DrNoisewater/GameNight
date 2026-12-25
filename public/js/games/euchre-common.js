// Euchre: the card table (four seats around the trick) shared by TV and phone.
import { el } from '../net.js';
import { cardNode, SYM, isRedSuit } from './rummy-common.js';

export const SUIT_WORD = { s: 'Spades', h: 'Hearts', d: 'Diamonds', c: 'Clubs' };
export const CSS = `
.eu-table { position: relative; display: grid; grid-template-columns: 1fr 1.2fr 1fr; grid-template-rows: auto auto auto; gap: 6px; align-items: center; justify-items: center; }
.eu-seat { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 0; }
.eu-seat .nm { display: flex; align-items: center; gap: 6px; font-weight: 700; font-size: var(--eu-fs, 13px); color: var(--cream); max-width: 100%; border-radius: 999px; padding: 2px 10px; background: rgba(0,0,0,.25); white-space: nowrap; }
.eu-seat .nm .t { overflow: hidden; text-overflow: ellipsis; }
.eu-seat.on .nm { background: var(--gold); color: var(--ink); }
.eu-seat .nm .tag { font-size: .78em; font-weight: 800; border-radius: 999px; padding: 0 6px; background: rgba(255,255,255,.2); }
.eu-seat.on .nm .tag { background: rgba(0,0,0,.15); }
.eu-slot { width: var(--eu-w); height: calc(var(--eu-w) * 1.4); border-radius: calc(var(--eu-w) * .1); border: 2px dashed rgba(255,255,255,.16); display: flex; align-items: center; justify-content: center; color: rgba(255,255,255,.2); font-size: calc(var(--eu-w) * .3); }
.eu-slot.out { border-style: solid; border-color: transparent; background: rgba(0,0,0,.18); font-size: calc(var(--eu-w) * .2); text-align: center; padding: 4px; }
.eu-slot .pc-card.win { box-shadow: 0 0 0 4px var(--gold), 0 6px 14px rgba(0,0,0,.4); }
.eu-top { grid-column: 2; grid-row: 1; } .eu-left { grid-column: 1; grid-row: 2; } .eu-right { grid-column: 3; grid-row: 2; } .eu-bot { grid-column: 2; grid-row: 3; }
.eu-mid { grid-column: 2; grid-row: 2; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.eu-suit { font-size: calc(var(--eu-w) * .9); line-height: 1; }
.eu-suit.red { color: #ef6a55; } .eu-suit.blk { color: var(--cream); }
.eu-trump { display: inline-flex; align-items: center; gap: 8px; border-radius: 999px; padding: 4px 12px; background: rgba(0,0,0,.28); font-weight: 700; color: var(--cream); }
.eu-trump b.red { color: #ef6a55; }
.eu-table { padding: 16px 14px; border-radius: 26px; background: repeating-linear-gradient(90deg, rgba(0,0,0,.09) 0 2px, transparent 2px 11px, rgba(255,235,200,.05) 11px 13px, transparent 13px 29px), repeating-linear-gradient(90deg, rgba(0,0,0,.06) 0 5px, transparent 5px 61px), linear-gradient(180deg, #8a5430, #5d3418 60%, #4a2812); box-shadow: 0 0 0 4px #2a1508, 0 0 0 6px #b98550, 0 12px 24px rgba(0,0,0,.5), inset 0 0 0 3px rgba(255,220,170,.2), inset 0 0 40px rgba(0,0,0,.35); isolation: isolate; }
.eu-table::before { content: ''; position: absolute; left: 10px; right: 10px; top: 10px; bottom: 10px; z-index: -1; border-radius: 18px; border: 2px dashed rgba(255,220,170,.22); }
.eu-seat .nm { background: rgba(30,14,6,.6); box-shadow: inset 0 0 0 1px rgba(255,210,150,.3); font-family: var(--serif); font-weight: 400; }
.eu-seat.on .nm { background: var(--gold); color: var(--ink); box-shadow: none; }
.eu-slot { position: relative; border-color: rgba(255,225,180,.25); background: rgba(30,14,6,.18); }
.eu-slot.out { background: rgba(30,14,6,.35); }
.eu-suit { text-shadow: 0 3px 0 rgba(0,0,0,.35); }
.eu-slot .pc-card.bower { box-shadow: 0 0 0 4px #ffcf5a, 0 0 16px rgba(255,207,90,.65), 0 6px 14px rgba(0,0,0,.4); }
.eu-slot .bw { position: absolute; left: 50%; bottom: calc(var(--eu-w) * -.1); transform: translateX(-50%); z-index: 3; white-space: nowrap; background: #ffcf5a; color: #3a1d0c; font-weight: 900; letter-spacing: .06em; font-size: max(9px, calc(var(--eu-w) * .13)); padding: 1px 8px; border-radius: 4px; box-shadow: 0 2px 0 rgba(0,0,0,.45); animation: eubw .3s ease-out both; }
@keyframes eubw { from { transform: translateX(-50%) scale(.5); opacity: 0; } }
.eu-trump { background: linear-gradient(#fff4d8, #e8c88a); color: #3a1d0c; box-shadow: 0 0 0 3px #8a5a22, 0 4px 0 rgba(0,0,0,.35); }
.eu-trump b.red { color: #c4442a; }
.eu-mini.eu-table { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2px 4px; margin: 4px; padding: 5px 6px; border-radius: 18px; box-shadow: 0 0 0 3px #2a1508, 0 0 0 4px #b98550; }
.eu-mini::before { display: none; }
.eu-mini .eu-top { grid-row: 1; } .eu-mini .eu-bot { grid-row: 2; } .eu-mini .eu-left, .eu-mini .eu-right { grid-row: 1 / span 2; }
.eu-mini .eu-mid { display: none; }
.eu-mini .eu-seat { gap: 2px; width: 100%; }
.eu-mini .eu-seat .nm .t { min-width: 0; }
.eu-mini .eu-seat .nm { max-width: 100%; padding: 0 6px; gap: 4px; line-height: 18px; box-sizing: border-box; }
`;
const SAME = { s: 'c', c: 's', h: 'd', d: 'h' };
const bowerOf = (card, trump) => (trump && card.r === 'J' ? (card.s === trump ? 'RIGHT BOWER' : card.s === SAME[trump] ? 'LEFT BOWER' : '') : '');
export { bowerOf };
export const suitNode = (s, extra = '') => el('span', { class: `eu-suit ${isRedSuit(s) ? 'red' : 'blk'} ${extra}` }, SYM[s]);
export const suitText = (s) => el('b', { class: isRedSuit(s) ? 'red' : '' }, `${SYM[s]} ${SUIT_WORD[s]}`);

// me = the pid shown at the bottom (the TV passes order[0])
export function trickTable(v, me, P, { w = 56, fs = 13, you = true, mini = false } = {}) {
  const idx = v.order.indexOf(me);
  const pos = ['eu-bot', 'eu-left', 'eu-top', 'eu-right'];
  const cards = v.lastTrick ? v.lastTrick.cards : v.trick;
  const winner = v.lastTrick ? v.lastTrick.winner : null;
  const seats = v.order.map((pid, i) => {
    const rel = (i - idx + 4) % 4;
    const played = cards.find(t => t.pid === pid);
    const out = v.sitOut === pid;
    const nm = (you && pid === me && P.get(pid) ? 'You' : P.get(pid)?.name) || '?';
    const slot = out ? el('div', { class: 'eu-slot out' }, 'sitting out')
      : played ? el('div', { class: 'eu-slot', style: { border: 'none' } }, cardNode(played.card, { w, cls: `${pid === winner ? 'win' : ''}${bowerOf(played.card, v.trump) ? ' bower' : ''}` }), bowerOf(played.card, v.trump) ? el('span', { class: 'bw' }, bowerOf(played.card, v.trump)) : null)
        : el('div', { class: 'eu-slot' }, '');
    return el('div', { class: `eu-seat ${pos[rel]}${pid === v.current ? ' on' : ''}` },
      rel === 0 || rel === 1 ? null : null,
      el('div', { class: 'nm' }, el('span', { class: 't' }, nm), pid === v.dealer ? el('span', { class: 'tag' }, mini ? 'D' : 'dealer') : null, pid === v.maker ? el('span', { class: 'tag' }, mini ? '★' : v.alone ? 'alone' : 'maker') : null),
      slot);
  });
  const mid = el('div', { class: 'eu-mid' }, v.trump ? suitNode(v.trump) : el('span', { class: 'eu-suit blk', style: { opacity: .25 } }, '?'));
  return el('div', { class: mini ? 'eu-table eu-mini' : 'eu-table', style: { '--eu-w': `${w}px`, '--eu-fs': `${fs}px` } }, seats, mid);
}
