// Odd One Out: shared look and helpers for the TV and phone renderers.
import { el } from '../net.js';

export const CSS = `
.oo-pill { display: inline-block; background: rgba(255,255,255,.10); border-radius: 999px; padding: 4px 14px; font-weight: 700; color: var(--cream); line-height: 1.25; animation: oo-pop .35s ease-out both; }
.oo-pill.said { background: rgba(var(--mint-rgb), .18); color: var(--mint); font-style: italic; font-weight: 600; }
.oo-pill.pass { background: transparent; color: rgba(var(--mint-rgb), .5); box-shadow: inset 0 0 0 1px rgba(255,255,255,.12); }
.oo-pill.empty { background: transparent; border: 2px dashed rgba(255,255,255,.18); color: transparent; min-width: 70px; }
.oo-pills { display: flex; flex-wrap: wrap; gap: 6px; }
/* personality: interrogation room, typed evidence strips */
.oo-pill { background: #f1e9d2; color: #1a1210; border-radius: 2px; font-family: 'Courier New', Courier, monospace; font-weight: 700; box-shadow: 1px 2px 0 rgba(0,0,0,.45); }
.oo-pill.said { background: #d9cfb4; color: #4a3a30; }
.oo-pill.pass { background: transparent; color: rgba(255,200,200,.5); box-shadow: inset 0 0 0 1px rgba(255,255,255,.15); }
.oo-pill.empty { border-radius: 2px; }
@keyframes oo-pop { from { transform: scale(.6); opacity: 0; } to { transform: scale(1); opacity: 1; } }
@keyframes oo-in { from { transform: translateY(14px); opacity: 0; } to { transform: none; opacity: 1; } }
`;

// A player's clues as pills. `n` = how many clue rounds to leave room for (dashed placeholders).
export function pills(v, id, n = 0, short) {
  const mine = v.clues.filter(c => c.by === id);
  const out = mine.map(c => el('span', { class: `oo-pill${c.pass ? ' pass' : c.said ? ' said' : ''}` }, c.pass ? (short ? '—' : 'no clue') : c.said ? (short ? 'aloud' : 'said aloud') : c.text));
  for (let i = mine.length; i < n; i++) out.push(el('span', { class: 'oo-pill empty' }, '·'));
  return el('div', { class: 'oo-pills' }, out);
}
