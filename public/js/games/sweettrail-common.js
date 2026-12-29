// Sweet Trail — shared art and map data (mirrors games/sweettrail.js).
import { svgNode } from './kidsboard-common.js';

export const HEX = ['#ef476f', '#ff9f1c', '#ffd23f', '#3ddc97', '#4cc9f0', '#9b5de5'];
export const CNAME = ['Berry', 'Orange', 'Lemon', 'Mint', 'Sky', 'Grape'];
export const LAST = 63;
export const SHORTCUTS = [{ at: 7, to: 19, name: 'Gummy Slide' }, { at: 24, to: 38, name: 'Licorice Bridge' }, { at: 43, to: 56, name: 'Rainbow Chute' }];
export const STICKY = [{ at: 14, name: 'Toffee Puddle' }, { at: 31, name: 'Treacle Trap' }, { at: 49, name: 'Gooey Gum Pond' }];
export const PICS = [{ id: 'cupcake', name: 'Cupcake Hill', at: 11 }, { id: 'sundae', name: 'Sundae Island', at: 27 }, { id: 'lolly', name: 'Sprinkle Meadow', at: 34 }, { id: 'cookie', name: 'Cookie Cabin', at: 46 }, { id: 'honey', name: 'Honeycomb Hollow', at: 53 }, { id: 'jelly', name: 'Jelly Peak', at: 59 }];
export const colorAt = (i) => (i >= 1 && i < LAST) ? (i - 1) % 6 : -1;

const SHAPES = [
  '<path d="M0 11C-20-3-13-18 0-9 13-18 20-3 0 11Z"/>',
  '<circle r="11"/>',
  '<path d="M0-13 4-4 13-4 6 2 9 12 0 6-9 12-6 2-13-4-4-4Z"/>',
  '<path d="M0-13 12 0 0 13-12 0Z"/>',
  '<path d="M0-14C8-3 12 2 12 7A12 12 0 0 1-12 7C-12 2-8-3 0-14Z"/>',
  '<path d="M-6-12H6L13 0 6 12H-6L-13 0Z"/>',
];
export const shape = (c, fill = '#fff', s = 1) => `<g fill="${fill}" stroke="rgba(0,0,0,.2)" stroke-width="2" transform="scale(${s})">${SHAPES[c]}</g>`;

const ICONS = {
  cupcake: '<path d="M-16-2H16L11 18H-11Z" fill="#d98c5f" stroke="#8a4f2a" stroke-width="3" stroke-linejoin="round"/><path d="M-18-2C-20-14-8-18-6-24 0-30 6-24 8-20 18-18 20-8 18-2Z" fill="#ffc2d6" stroke="#d6537f" stroke-width="3" stroke-linejoin="round"/><circle cx="0" cy="-30" r="5" fill="#ef476f" stroke="#a3203f" stroke-width="2"/>',
  sundae: '<path d="M-16-4H16C16 10 8 16 3 16V24H10V28H-10V24H-3V16C-8 16-16 10-16-4Z" fill="#d8f1ff" stroke="#4a8fb5" stroke-width="3" stroke-linejoin="round"/><circle cx="-7" cy="-10" r="10" fill="#ffb3c7" stroke="#d6537f" stroke-width="3"/><circle cx="7" cy="-12" r="10" fill="#fff3c4" stroke="#c9a227" stroke-width="3"/><circle cx="0" cy="-26" r="5" fill="#ef476f" stroke="#a3203f" stroke-width="2"/>',
  lolly: '<path d="M0 6V30" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="0" cy="-8" r="19" fill="#ff9ec0" stroke="#d6537f" stroke-width="3"/><path d="M0-8m-4 0a4 4 0 1 1 8 0 8 8 0 1 1-12 0 12 12 0 1 1 20 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
  cookie: '<circle r="22" fill="#e0a45f" stroke="#8a5a1f" stroke-width="3"/><circle cx="-8" cy="-8" r="4" fill="#5a3318"/><circle cx="9" cy="-4" r="4" fill="#5a3318"/><circle cx="-2" cy="9" r="4" fill="#5a3318"/><circle cx="12" cy="12" r="3" fill="#5a3318"/><circle cx="-14" cy="8" r="3" fill="#5a3318"/>',
  honey: '<path d="M-12-19H12L24 0 12 19H-12L-24 0Z" fill="#ffc83d" stroke="#b97f17" stroke-width="3" stroke-linejoin="round"/><path d="M-6-9H6L12 0 6 9H-6L-12 0Z" fill="#fff3b0" stroke="#b97f17" stroke-width="2.5" stroke-linejoin="round"/>',
  jelly: '<path d="M-22 18C-22-6-12-24 0-24S22-6 22 18Z" fill="#7be0a0" fill-opacity=".9" stroke="#2a9d5c" stroke-width="3" stroke-linejoin="round"/><ellipse cx="-8" cy="-8" rx="5" ry="8" fill="#fff" opacity=".6" transform="rotate(20 -8 -8)"/>',
  puddle: '<path d="M-24 4C-26-8-8-12-2-8 8-16 24-8 22 4 26 14 8 18 0 16-14 20-26 14-24 4Z" fill="#8a5a2b" stroke="#4e2f12" stroke-width="3" stroke-linejoin="round"/><circle cx="-8" cy="2" r="3.5" fill="#b98550"/><circle cx="8" cy="6" r="2.5" fill="#b98550"/>',
};
export const icon = (id, s = 1) => `<g transform="scale(${s})">${ICONS[id]}</g>`;

// A playing card as an svg node (w px wide).
export function cardSvg(card, w = 130) {
  let inner;
  if (!card) inner = `<rect x="6" y="6" width="108" height="158" rx="14" fill="#ff9ec0"/><path d="M60 62l9 18 20 3-14 14 3 20-18-10-18 10 3-20-14-14 20-3Z" fill="#fff"/>`;
  else if (card.t === 'pic') {
    const p = PICS.find(x => x.id === card.pic);
    inner = `<rect x="6" y="6" width="108" height="158" rx="14" fill="#fff6d8"/><g transform="translate(60 76)">${icon(card.pic, 2.1)}</g><text x="60" y="148" text-anchor="middle" font-size="13" font-weight="800" fill="#7a4a1f">${p.name}</text>`;
  } else {
    const n = card.t === 'two' ? 2 : 1;
    const sh = n === 1 ? `<g transform="translate(60 85)">${shape(card.c, '#fff', 3.4)}</g>` : `<g transform="translate(60 52)">${shape(card.c, '#fff', 2.6)}</g><g transform="translate(60 118)">${shape(card.c, '#fff', 2.6)}</g>`;
    inner = `<rect x="6" y="6" width="108" height="158" rx="14" fill="${HEX[card.c]}"/><rect x="13" y="13" width="94" height="144" rx="10" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.500" stroke-dasharray="2 7" stroke-linecap="round"/><ellipse cx="38" cy="26" rx="26" ry="9" fill="#fff" opacity=".3" transform="rotate(-14 38 26)"/>${sh}`;
  }
  return svgNode(`<svg viewBox="0 0 120 170" width="${w}" height="${Math.round(w * 170 / 120)}"><rect x="2" y="2" width="116" height="166" rx="18" fill="#fff" stroke="rgba(0,0,0,.25)" stroke-width="3"/>${inner}</svg>`);
}
export function cardText(card) {
  if (!card) return '';
  if (card.t === 'pic') return PICS.find(p => p.id === card.pic).name;
  return `${card.t === 'two' ? 'Double ' : ''}${CNAME[card.c]}`;
}
