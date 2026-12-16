// Hearts and Spades: the four-seat trick table, hand grid and small helpers shared by TV and phone.
import { el } from '../net.js';
import { cardNode, SYM, fmtCard, isRedSuit } from './rummy-common.js';

export { SYM, fmtCard, isRedSuit };
export const CSS = `
.tk-table { position: relative; display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1.15fr) minmax(0,1fr); grid-template-rows: auto auto auto; gap: 6px; align-items: center; justify-items: center; }
.tk-seat { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 0; }
.tk-seat .nm { display: flex; align-items: center; gap: 6px; font-weight: 700; font-size: var(--tk-fs, 13px); color: var(--cream); max-width: 100%; box-sizing: border-box; border-radius: 999px; padding: 2px 8px; background: rgba(0,0,0,.25); white-space: nowrap; transition: background .2s; }
.tk-seat .nm .t { overflow: hidden; text-overflow: ellipsis; }
.tk-seat.on .nm { background: var(--gold); color: var(--ink); animation: tkpulse 1.4s ease-in-out infinite; }
.tk-seat .nm .tag { font-size: .78em; font-weight: 800; border-radius: 999px; padding: 0 6px; background: rgba(255,255,255,.2); }
.tk-seat.on .nm .tag { background: rgba(0,0,0,.15); }
.tk-seat .nm .tag.ok { background: var(--mint); color: var(--ink); }
.tk-slot { width: var(--tk-w); height: calc(var(--tk-w) * 1.4); border-radius: calc(var(--tk-w) * .1); border: 2px dashed rgba(255,255,255,.16); display: flex; align-items: center; justify-content: center; color: rgba(255,255,255,.3); font-size: calc(var(--tk-w) * .22); text-align: center; }
.tk-slot.done { border: none; animation: tkin .28s ease-out; }
.tk-slot .pc-card.win { box-shadow: 0 0 0 4px var(--gold), 0 6px 14px rgba(0,0,0,.4); }
.tk-top { grid-column: 2; grid-row: 1; } .tk-left { grid-column: 1; grid-row: 2; } .tk-right { grid-column: 3; grid-row: 2; } .tk-bot { grid-column: 2; grid-row: 3; }
.tk-mid { grid-column: 2; grid-row: 2; display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; color: var(--mint); font-weight: 700; }
@keyframes tkin { from { transform: translateY(-14px) scale(.9); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes tkpulse { 50% { box-shadow: 0 0 0 4px rgba(var(--gold-rgb), .35); } }
.tk-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 12px 3px; justify-items: center; padding: 12px 0 8px; }
.tk-grid .it { position: relative; touch-action: manipulation; background: none; border: none; padding: 0; transition: transform .12s; }
.tk-grid .it.sel { transform: translateY(-12px); }
.tk-grid .it.sel .pc-card { box-shadow: 0 0 0 3px var(--gold), 0 8px 14px rgba(0,0,0,.4); }
.tk-grid .it.ok .pc-card { box-shadow: 0 0 0 2px var(--mint), 0 5px 10px rgba(0,0,0,.35); }
.tk-grid .it.no .pc-card { opacity: .38; filter: saturate(.6); }
.tk-grid .it.new .pc-card { box-shadow: 0 0 0 2px var(--gold), 0 5px 10px rgba(0,0,0,.35); }
.tk-grid .it .nw { position: absolute; top: -8px; left: 50%; transform: translateX(-50%); background: var(--gold); color: var(--ink); font-size: 9px; font-weight: 800; border-radius: 999px; padding: 0 5px; z-index: 2; }
`;
// me = the seat shown at the bottom. tag(pid) returns small badges; note(pid) returns an element/text under the name.
export function trickTable(v, me, P, { w = 56, fs = 13, you = true, tags, mid } = {}) {
  const idx = v.order.indexOf(me);
  const pos = ['tk-bot', 'tk-left', 'tk-top', 'tk-right'];
  const cards = v.lastTrick ? v.lastTrick.cards : v.trick;
  const winner = v.lastTrick ? v.lastTrick.winner : null;
  const seats = v.order.map((pid, i) => {
    const rel = (i - idx + 4) % 4;
    const played = cards.find(t => t.pid === pid);
    const nm = (you && pid === me ? 'You' : P.get(pid)?.name) || '?';
    const slot = played ? el('div', { class: 'tk-slot done' }, cardNode(played.card, { w, cls: pid === winner ? 'win' : '' })) : el('div', { class: 'tk-slot' }, '');
    return el('div', { class: `tk-seat ${pos[rel]}${pid === v.current ? ' on' : ''}` },
      el('div', { class: 'nm' }, el('span', { class: 't' }, nm), ...(tags ? tags(pid) : []).map(t => el('span', { class: `tag${t.ok ? ' ok' : ''}` }, t.text || t))),
      slot);
  });
  return el('div', { class: 'tk-table', style: { '--tk-w': `${w}px`, '--tk-fs': `${fs}px` } }, seats, el('div', { class: 'tk-mid' }, mid || null));
}
// The phone hand: 7 per row, tap to select. state(c) returns 'ok' | 'no' | 'sel' | 'new' | ''.
export function handGrid(hand, { w = 46, cls, onTap, isNew } = {}) {
  return el('div', { class: 'tk-grid' }, hand.map(c => el('button', { class: `it ${cls(c)}${isNew && isNew(c) ? ' new' : ''}`, 'aria-label': fmtCard(c), onclick: () => onTap(c) },
    isNew && isNew(c) ? el('span', { class: 'nw' }, 'new') : null, cardNode(c, { w, small: true }))));
}
