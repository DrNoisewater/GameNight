// Hearts and Spades: the four-seat trick table, hand grid and small helpers shared by TV and phone.
import { el } from '../net.js';
import { cardNode, SYM, fmtCard, isRedSuit, fitHand, handW, isWide } from './rummy-common.js';

export { SYM, fmtCard, isRedSuit, isWide };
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
.tk-grid { padding: 14px 6px 8px; }
.tk-grid .it.sel { transform: translateY(-10px); }
.tk-grid .it.sel .pc-card { box-shadow: 0 0 0 3px var(--gold), 0 8px 14px rgba(0,0,0,.4); }
.tk-grid .it.ok .pc-card { box-shadow: 0 0 0 2px var(--mint), 0 5px 10px rgba(0,0,0,.35); }
.tk-grid .it.no .pc-card { filter: brightness(.55) saturate(.6); }
.tk-grid .it.new .pc-card { box-shadow: 0 0 0 3px var(--gold), 0 5px 10px rgba(0,0,0,.35); }
.tk-grid .it .nw { position: absolute; top: -9px; left: 2px; background: var(--gold); color: var(--ink); font-size: 10px; line-height: 12px; font-weight: 800; border-radius: 999px; padding: 0 4px; z-index: 2; }
.tk-mini.tk-table { gap: 2px 4px; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 3px 4px; padding: 5px 6px; border-radius: 22px; box-shadow: 0 0 0 3px rgba(0,0,0,.6), 0 0 0 4px rgba(255,255,255,.35); }
.tk-mini .tk-seat .nm { padding: 0 6px; gap: 4px; line-height: 18px; }
.tk-mini .tk-top { grid-row: 1; } .tk-mini .tk-bot { grid-row: 2; } .tk-mini .tk-left, .tk-mini .tk-right { grid-row: 1 / span 2; }
.tk-mini .tk-mid { display: none; }
.tk-mini .tk-seat { gap: 2px; }
.tk-h { padding: 14px 10px; border-radius: 40px; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='44' viewBox='0 0 44 44'%3E%3Cpath d='M22 32C10 24 8 18 8 14a7 7 0 0 1 14-2 7 7 0 0 1 14 2c0 4-2 10-14 18z' fill='%23ff8aa5' fill-opacity='.1'/%3E%3C/svg%3E"), radial-gradient(ellipse at 50% 40%, #8a1a3a, #55092a 70%, #3a0620); box-shadow: 0 0 0 2px #f0a9bb, 0 0 0 7px #2a0610, 0 0 0 9px rgba(240,169,187,.5), 0 14px 28px rgba(0,0,0,.45), inset 0 0 40px rgba(0,0,0,.4); }
.tk-s { padding: 14px 10px; border-radius: 40px; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='44' viewBox='0 0 44 44'%3E%3Cpath d='M22 8c11 9 13 15 7 19-3 2-6 1-7-1l2 8h-4l2-8c-1 2-4 3-7 1-6-4-4-10 7-19z' fill='%23b9ccf2' fill-opacity='.07'/%3E%3C/svg%3E"), radial-gradient(ellipse at 50% 30%, #262c3b, #10131c 70%, #07080c); box-shadow: 0 0 0 2px #c3cbdb, 0 0 0 7px #05060a, 0 0 0 9px rgba(150,175,225,.55), 0 14px 28px rgba(0,0,0,.55), inset 0 0 40px rgba(0,0,0,.55); }
.tk-h .tk-slot { border-color: rgba(255,200,215,.28); } .tk-s .tk-slot { border-color: rgba(200,215,245,.26); }
.tk-h .tk-seat .nm { background: rgba(30,2,14,.55); box-shadow: inset 0 0 0 1px rgba(240,169,187,.4); } .tk-s .tk-seat .nm { background: rgba(0,0,0,.55); box-shadow: inset 0 0 0 1px rgba(170,190,235,.4); }
.tk-h .tk-seat.on .nm, .tk-s .tk-seat.on .nm { background: var(--gold); color: var(--ink); box-shadow: none; }
.tk-grid.tkh { background: linear-gradient(#6a1230, #3a0620); border-radius: 16px; box-shadow: inset 0 0 0 2px rgba(240,169,187,.5); }
.tk-grid.tks { background: linear-gradient(#1f2433, #090b11); border-radius: 16px; box-shadow: inset 0 0 0 2px rgba(180,200,240,.45); }
`;
// me = the seat shown at the bottom. tag(pid) returns small badges; note(pid) returns an element/text under the name.
export function trickTable(v, me, P, { w = 56, fs = 13, you = true, tags, mid, theme = '', mini = false } = {}) {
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
  return el('div', { class: `tk-table ${theme}${mini ? ' tk-mini' : ''}`, style: { '--tk-w': `${w}px`, '--tk-fs': `${fs}px` } }, seats, el('div', { class: 'tk-mid' }, mid || null));
}
// The phone hand: overlapping rows that always fit, tap to select. cls(c) returns 'ok' | 'no' | 'sel' | ''.
export function handGrid(hand, { w = handW(60), cls, onTap, isNew, theme = '' } = {}) {
  return fitHand(hand.map(c => el('button', { class: `it ${cls(c)}${isNew && isNew(c) ? ' new' : ''}`, 'aria-label': fmtCard(c), onclick: () => onTap(c) },
    cardNode(c, { w, small: true }), isNew && isNew(c) ? el('span', { class: 'nw' }, 'new') : null)), { w, cls: `tk-grid ${theme}` });
}
