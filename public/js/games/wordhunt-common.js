import { el } from '../net.js';

export const CSS = `
.wh-grid { display: grid; gap: var(--wh-gap, 14px); }
.wh-die { position: relative; aspect-ratio: 1; background: linear-gradient(#fbf6ea, #ecdfc0); border-radius: 18%; box-shadow: 0 6px 0 #c2ad80, 0 10px 18px rgba(0,0,0,.3); display: flex; align-items: center; justify-content: center; font-family: var(--sans); font-weight: 800; color: var(--ink); font-size: var(--wh-fs, 64px); user-select: none; -webkit-user-select: none; touch-action: none; }
.wh-die .qu { font-size: .72em; letter-spacing: -1px; }
.wh-die.u::after { content: ''; position: absolute; bottom: 16%; left: 34%; right: 34%; height: 4px; border-radius: 2px; background: var(--ink); opacity: .55; }
.wh-die.hide { background: linear-gradient(#e6b85c, #c99a3e); color: transparent; box-shadow: 0 6px 0 #8f6a26, 0 10px 18px rgba(0,0,0,.3); }
.wh-die.hide::after { display: none; }
.wh-die.shake { animation: whshake .6s ease both; }
/* personality: glossy chunky cubes */
.wh-die { background: linear-gradient(145deg, #fffdf4 0%, #f3e8c8 60%, #e2d1a3 100%); border-radius: 22%; box-shadow: inset 0 3px 0 #fff, inset 0 -6px 0 rgba(150,120,60,.28), 0 7px 0 #b79f6a, 0 12px 16px rgba(0,0,0,.35); font-family: 'Zilla Slab', var(--serif), serif; font-weight: 700; }
@keyframes whshake { 0% { transform: rotate(0) scale(.6); opacity: 0 } 40% { transform: rotate(14deg) scale(1.08); opacity: 1 } 70% { transform: rotate(-6deg) } 100% { transform: rotate(0) scale(1) } }
`;

export function dieNode(letter, extra = {}) {
  const u = ['M', 'W', 'N', 'Z'].includes(letter); // underline letters that look alike upside down
  return el('div', { class: `wh-die${u ? ' u' : ''}`, ...extra }, letter === 'QU' ? el('span', { class: 'qu' }, 'Qu') : letter);
}

// ---- Race mode helpers (shared by TV and phone) ----
export const isRace = (v) => v.mode === 'race';
// Column lengths, longest first: 8 stands for "8+", down to the shortest allowed word.
export function lengthCols(v) { const out = []; for (let l = 8; l >= v.minLen; l--) out.push(l); return out; }
export const bucketOf = (len) => Math.min(8, len);
export const lenLabel = (l) => (l >= 8 ? '8+' : String(l));
// Claimed / possible per length column.
export function colStats(v) {
  const got = {};
  for (const c of v.claims || []) got[bucketOf(c.w.length)] = (got[bucketOf(c.w.length)] || 0) + 1;
  return lengthCols(v).map(l => ({ l, got: got[l] || 0, of: (v.possible || {})[l] || 0 }));
}
// Readable text colour for a chip painted in a player's colour.
export function inkFor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#fff';
  const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#14221b' : '#fff';
}
