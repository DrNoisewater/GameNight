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
`;
export const suitNode = (s, extra = '') => el('span', { class: `eu-suit ${isRedSuit(s) ? 'red' : 'blk'} ${extra}` }, SYM[s]);
export const suitText = (s) => el('b', { class: isRedSuit(s) ? 'red' : '' }, `${SYM[s]} ${SUIT_WORD[s]}`);

// me = the pid shown at the bottom (the TV passes order[0])
export function trickTable(v, me, P, { w = 56, fs = 13, you = true } = {}) {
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
      : played ? el('div', { class: 'eu-slot', style: { border: 'none' } }, cardNode(played.card, { w, cls: pid === winner ? 'win' : '' }))
        : el('div', { class: 'eu-slot' }, '');
    return el('div', { class: `eu-seat ${pos[rel]}${pid === v.current ? ' on' : ''}` },
      rel === 0 || rel === 1 ? null : null,
      el('div', { class: 'nm' }, el('span', { class: 't' }, nm), pid === v.dealer ? el('span', { class: 'tag' }, 'dealer') : null, pid === v.maker ? el('span', { class: 'tag' }, v.alone ? 'alone' : 'maker') : null),
      slot);
  });
  const mid = el('div', { class: 'eu-mid' }, v.trump ? suitNode(v.trump) : el('span', { class: 'eu-suit blk', style: { opacity: .25 } }, '?'));
  return el('div', { class: 'eu-table', style: { '--eu-w': `${w}px`, '--eu-fs': `${fs}px` } }, seats, mid);
}
