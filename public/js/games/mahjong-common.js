// Mahjong — shared vector tiles and helpers (TV + phone). Original art: geometric suits, no borrowed designs.
import { el } from '../net.js';

export const WIND = ['East', 'South', 'West', 'North'];
export const WIND_CH = ['E', 'S', 'W', 'N'];
export const DRAGON = ['Red', 'Green', 'White'];

export const CSS = `
.mj-t { display: inline-block; position: relative; width: var(--tw, 40px); height: calc(var(--tw, 40px) * 1.3); flex-shrink: 0; vertical-align: top; }
.mj-t svg { display: block; width: 100%; height: 100%; filter: drop-shadow(0 2px 2px rgba(0,0,0,.45)); }
.mj-row { display: flex; flex-wrap: wrap; gap: var(--gap, 3px); align-items: flex-start; }
.mj-meld { display: inline-flex; gap: 1px; margin-right: 8px; }
.mj-t.hl::after { content: ''; position: absolute; left: -3px; top: -3px; right: -3px; bottom: -3px; border-radius: 9px; border: 3px solid #7be0b0; box-shadow: 0 0 14px #7be0b0; pointer-events: none; }
.mj-t.gold::after { content: ''; position: absolute; left: -3px; top: -3px; right: -3px; bottom: -3px; border-radius: 9px; border: 3px solid var(--gold); box-shadow: 0 0 14px rgba(var(--gold-rgb), .8); pointer-events: none; }
.mj-t.dim { opacity: .4; }
.mj-t.sideways { transform: rotate(90deg); margin: 0 calc(var(--tw, 40px) * .15); }
.mj-t.new svg { animation: mjpop .4s cubic-bezier(.2,.9,.3,1.3); }
@keyframes mjpop { 0% { transform: scale(1.6); opacity: .2; } 100% { transform: scale(1); opacity: 1; } }
`;

const BLUE = '#1d5fa8', GREEN = '#1f8a5b', RED = '#c9362b', INK = '#1b2220';
const DOTS = {
  1: [[20, 27]], 2: [[20, 15], [20, 39]], 3: [[11, 13], [20, 27], [29, 41]], 4: [[12, 16], [28, 16], [12, 38], [28, 38]],
  5: [[12, 16], [28, 16], [20, 27], [12, 38], [28, 38]], 6: [[12, 13], [28, 13], [12, 27], [28, 27], [12, 41], [28, 41]],
  7: [[10, 11], [20, 17], [30, 23], [12, 37], [28, 37], [12, 47], [28, 47]], 8: [[12, 9], [28, 9], [12, 21], [28, 21], [12, 33], [28, 33], [12, 45], [28, 45]],
  9: [[10, 14], [20, 14], [30, 14], [10, 27], [20, 27], [30, 27], [10, 40], [20, 40], [30, 40]],
};
const STICKS = {
  2: [[20, 15], [20, 39]], 3: [[20, 14], [12, 39], [28, 39]], 4: [[12, 16], [28, 16], [12, 39], [28, 39]], 5: [[12, 16], [28, 16], [20, 27], [12, 39], [28, 39]],
  6: [[10, 16], [20, 16], [30, 16], [10, 39], [20, 39], [30, 39]], 7: [[20, 11], [10, 29], [20, 29], [30, 29], [10, 45], [20, 45], [30, 45]],
  8: [[8, 16], [16, 16], [24, 16], [32, 16], [8, 38], [16, 38], [24, 38], [32, 38]], 9: [[10, 11], [20, 11], [30, 11], [10, 27], [20, 27], [30, 27], [10, 43], [20, 43], [30, 43]],
};
const DOT_COL = [BLUE, GREEN, RED];

function face(k) {
  if (k < 9) {
    const n = k + 1, pts = DOTS[n], big = n === 1;
    return pts.map(([x, y], i) => {
      const r = big ? 10 : n >= 7 ? 3.7 : 4.6, c = big ? RED : DOT_COL[(i + (n % 2)) % 3];
      return `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>` + (big ? `<circle cx="${x}" cy="${y}" r="5.4" fill="#f7f2e4"/><circle cx="${x}" cy="${y}" r="2.6" fill="${BLUE}"/>` : `<circle cx="${x - r * .28}" cy="${y - r * .28}" r="${r * .32}" fill="#fff" opacity=".55"/>`);
    }).join('');
  }
  if (k < 18) {
    const n = k - 8;
    if (n === 1) return `<path d="M20 8 C28 14 28 22 20 27 C12 22 12 14 20 8Z" fill="${GREEN}"/><rect x="18" y="24" width="4" height="22" rx="2" fill="${GREEN}"/><circle cx="20" cy="14" r="3" fill="${RED}"/><path d="M20 38 C28 36 32 40 33 44 C27 45 22 43 20 38Z" fill="${GREEN}"/>`;
    const h = n >= 7 ? 12 : 15, w = n === 8 ? 4.4 : 5;
    return STICKS[n].map(([x, y], i) => {
      const c = (n === 5 && i === 2) || (n === 3 && i === 0) || (n === 7 && i === 0) || (n === 9 && i % 3 === 1) ? RED : GREEN;
      return `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="2.2" fill="${c}"/><rect x="${x - w / 2}" y="${y - 1}" width="${w}" height="1.6" fill="#f7f2e4" opacity=".8"/>`;
    }).join('');
  }
  if (k < 27) {
    const n = k - 17;
    return `<text x="20" y="31" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="30" fill="${INK}">${n}</text><path d="M9 41 Q20 33 31 41" fill="none" stroke="${RED}" stroke-width="3.2" stroke-linecap="round"/><circle cx="20" cy="10" r="3" fill="${RED}"/>`;
  }
  if (k < 31) return `<circle cx="20" cy="27" r="15.5" fill="none" stroke="${BLUE}" stroke-width="2.4"/><circle cx="20" cy="27" r="12" fill="none" stroke="${BLUE}" stroke-width=".8" opacity=".6"/><text x="20" y="35.5" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="25" fill="${INK}">${WIND_CH[k - 27]}</text>`;
  if (k === 31) return `<path d="M20 8 L34 27 L20 46 L6 27Z" fill="${RED}"/><path d="M20 15 L28 27 L20 39 L12 27Z" fill="none" stroke="#f7f2e4" stroke-width="2.2"/><circle cx="20" cy="27" r="3.2" fill="#f7f2e4"/>`;
  if (k === 32) return `<path d="M20 7 C36 16 36 34 20 47 C4 34 4 16 20 7Z" fill="${GREEN}"/><path d="M20 12 L20 43 M20 24 L28 18 M20 32 L12 26" stroke="#f7f2e4" stroke-width="2.4" stroke-linecap="round" fill="none"/>`;
  return `<rect x="7" y="9" width="26" height="36" rx="4" fill="none" stroke="${BLUE}" stroke-width="3"/><rect x="12" y="14" width="16" height="26" rx="2" fill="none" stroke="${BLUE}" stroke-width="1.4"/>`;
}
export function tileSvg(k, back) {
  if (back) return `<svg viewBox="0 0 40 54" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1" y="1" width="38" height="52" rx="6" fill="#2f9a6e" stroke="#14583e" stroke-width="2"/><rect x="1" y="1" width="38" height="47" rx="6" fill="#1f8a5b" stroke="#14583e" stroke-width="1.5"/><rect x="6" y="6" width="28" height="37" rx="3" fill="none" stroke="#e6c46a" stroke-width="1.3" opacity=".75"/><path d="M20 14 L28 24.5 L20 35 L12 24.5Z" fill="none" stroke="#e6c46a" stroke-width="1.2" opacity=".75"/></svg>`;
  return `<svg viewBox="0 0 40 54" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${tileName(k)}"><rect x="1" y="4" width="38" height="49.5" rx="6" fill="#16694a"/><rect x="1" y="3" width="38" height="48" rx="6" fill="#2f9a6e"/><rect x="1" y="1" width="38" height="47.5" rx="6" fill="#f8f3e5" stroke="#d3c8aa" stroke-width="1.2"/><rect x="3" y="2.6" width="34" height="3" rx="1.5" fill="#fff" opacity=".7"/>${face(k)}</svg>`;
}
export function tileName(k) {
  if (k < 27) return `${(k % 9) + 1} ${['dots', 'bamboo', 'characters'][Math.floor(k / 9)]}`;
  return k < 31 ? `${WIND[k - 27]} wind` : `${DRAGON[k - 31]} dragon`;
}
// size: tile width in px
export function tile(k, o = {}) {
  return el(o.tag || 'span', { class: `mj-t${o.cls ? ' ' + o.cls : ''}`, style: { '--tw': o.w ? `${o.w}px` : null }, html: tileSvg(k, o.back), 'aria-label': o.back ? 'Hidden tile' : tileName(k), onclick: o.onclick || null, 'data-k': o.back ? null : String(k) });
}
export function meldNode(m, w) {
  return el('span', { class: 'mj-meld' }, m.tiles.map((k, i) => tile(k, { w, back: m.type === 'kong' && !m.open && (i === 0 || i === 3) })));
}
export function logText(e, name) {
  switch (e.kind) {
    case 'deal': return `Hand ${e.n}: ${name(e.by)} is dealer`;
    case 'pung': return `${name(e.by)} pung`;
    case 'chow': return `${name(e.by)} chow`;
    case 'kong': return `${name(e.by)} kong`;
    case 'win': return `${name(e.by)} wins${e.how === 'tsumo' ? ' by self-draw' : ''}`;
    case 'draw': return 'The wall ran out: a draw';
    default: return '';
  }
}
export const CLAIM_LABEL = { win: 'Win!', pung: 'Pung!', chow: 'Chow!', kong: 'Kong!' };
