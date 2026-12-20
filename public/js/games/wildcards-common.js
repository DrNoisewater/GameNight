import { el } from '../net.js';

export const HEX = { r: '#d62f3a', y: '#f2b81c', g: '#1f9d55', b: '#2467d6', w: '#1d1a24' };
// darker tone used for numbers on the white oval (contrast)
export const INK = { r: '#c4222e', y: '#a86d00', g: '#137a41', b: '#1b52b5' };
export const NAME = { r: 'Red', y: 'Yellow', g: 'Green', b: 'Blue' };
export const LETTER = { r: 'R', y: 'Y', g: 'G', b: 'B' };

export const CSS = `
.wc-card { --wc-w: 90px; position: relative; display: block; width: var(--wc-w); height: calc(var(--wc-w) * 1.5); flex-shrink: 0; user-select: none; border-radius: calc(var(--wc-w) * .1); box-shadow: 0 2px 0 rgba(0,0,0,.25), 0 5px 12px rgba(0,0,0,.3); }
.wc-card svg { display: block; width: 100%; height: 100%; }
.wc-card text { font-family: 'Arial Black', 'Helvetica Neue', Arial, sans-serif; font-weight: 900; }
`;

// colour-blind cue: one shape per colour (circle, triangle, square, diamond), drawn around (x,y) with size s
function shape(c, x, y, s, fill) {
  if (c === 'r') return `<circle cx="${x}" cy="${y}" r="${s}" fill="${fill}"/>`;
  if (c === 'y') return `<path d="M${x} ${y - s * 1.1}L${x + s * 1.1} ${y + s * .9}L${x - s * 1.1} ${y + s * .9}Z" fill="${fill}"/>`;
  if (c === 'g') return `<rect x="${x - s * .9}" y="${y - s * .9}" width="${s * 1.8}" height="${s * 1.8}" rx="1" fill="${fill}"/>`;
  return `<path d="M${x} ${y - s * 1.2}L${x + s * 1.05} ${y}L${x} ${y + s * 1.2}L${x - s * 1.05} ${y}Z" fill="${fill}"/>`;
}
const SKIP_P = (col) => `<g transform="translate(50 75)" fill="none" stroke="${col}" stroke-width="8" stroke-linecap="round"><circle r="20"/><path d="M-14 14L14 -14"/></g>`;
const REV_P = (col) => `<g transform="translate(50 75)" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M-20 -9H14M6 -19L16 -9L6 1"/><path d="M20 9H-14M-6 -1L-16 9L-6 19"/></g>`;
const SKIP_S = (col) => `<g fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round"><circle r="6.5"/><path d="M-4.5 4.5L4.5 -4.5"/></g>`;
const REV_S = (col) => `<g fill="none" stroke="${col}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M-6 -3H4M1 -6.5L4.5 -3L1 .5"/><path d="M6 3H-4M-1 -.5L-4.5 3L-1 6.5"/></g>`;

export function label(card) {
  return { s: 'Skip', r: 'Reverse', d2: '+2', w: 'Wild', w4: 'Wild +4' }[card.v] || card.v;
}
const small = v => ({ d2: '+2', w4: '+4', w: 'W' }[v] || v);

function faceSvg(card) {
  const wild = card.c === 'w';
  const col = HEX[card.c];
  const ink = wild ? '#1d1a24' : INK[card.c];
  const v = card.v;
  let svg = '<svg viewBox="0 0 100 150" aria-hidden="true">';
  svg += `<rect width="100" height="150" rx="10" fill="#fff"/><rect x="4.5" y="4.5" width="91" height="141" rx="7" fill="${col}"/>`;
  // oval
  if (wild) {
    const rx = 34, ry = 48, cx = 50, cy = 75;
    const q = (d, f) => `<path d="M${cx} ${cy}${d}Z" fill="${f}"/>`;
    svg += `<g transform="rotate(-20 50 75)">`
      + q(`L${cx} ${cy - ry}A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}`, HEX.r)
      + q(`L${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx} ${cy + ry}`, HEX.b)
      + q(`L${cx} ${cy + ry}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}`, HEX.g)
      + q(`L${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx} ${cy - ry}`, HEX.y)
      + `<ellipse cx="50" cy="75" rx="34" ry="48" fill="none" stroke="#fff" stroke-width="3"/></g>`;
  } else {
    svg += '<ellipse cx="50" cy="75" rx="34" ry="48" fill="#fff" transform="rotate(-20 50 75)"/>';
  }
  // centre symbol
  if (v === 's') svg += SKIP_P(ink);
  else if (v === 'r') svg += REV_P(ink);
  else if (v === 'w') svg += '<circle cx="50" cy="75" r="13" fill="#fff"/>';
  else if (v === 'w4') svg += `<circle cx="50" cy="75" r="21" fill="#fff"/><text x="50" y="76" text-anchor="middle" dominant-baseline="central" font-size="30" fill="#1d1a24">+4</text>`;
  else {
    const t = small(v);
    svg += `<text x="50" y="72" text-anchor="middle" dominant-baseline="central" font-size="${t.length > 1 ? 40 : 54}" fill="${ink}">${t}</text>`;
    svg += shape(card.c, 50, 108, 5.5, ink);
  }
  // corner indices (white on the colour; dark on yellow)
  if (!wild) {
    const cc = card.c === 'y' ? '#2b2118' : '#fff';
    const idx = v === 's' || v === 'r' ? '' : `<text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-size="${small(v).length > 1 ? 15 : 19}" fill="${cc}">${small(v)}</text>`;
    const icon = v === 's' ? `<g transform="translate(0 0)">${SKIP_S(cc)}</g>` : v === 'r' ? `<g>${REV_S(cc)}</g>` : '';
    const one = `${idx}${icon}${shape(card.c, 0, v === 's' || v === 'r' ? 13 : 15, 3.4, cc)}`;
    svg += `<g transform="translate(14 17)">${one}</g><g transform="translate(86 133) rotate(180)">${one}</g>`;
  } else {
    const cc = '#fff';
    svg += `<g transform="translate(14 17)"><text text-anchor="middle" dominant-baseline="central" font-size="${v === 'w4' ? 15 : 19}" fill="${cc}">${v === 'w4' ? '+4' : 'W'}</text></g>`
      + `<g transform="translate(86 133) rotate(180)"><text text-anchor="middle" dominant-baseline="central" font-size="${v === 'w4' ? 15 : 19}" fill="${cc}">${v === 'w4' ? '+4' : 'W'}</text></g>`;
  }
  return svg + '</svg>';
}
const BACK = '<svg viewBox="0 0 100 150" aria-hidden="true"><rect width="100" height="150" rx="10" fill="#fff"/><rect x="4.5" y="4.5" width="91" height="141" rx="7" fill="#2a2433"/><g transform="rotate(-20 50 75)"><ellipse cx="50" cy="75" rx="34" ry="48" fill="#3a3248" stroke="#6b5f80" stroke-width="2"/><path d="M50 45L72 75L50 105L28 75Z" fill="#e6b85c"/></g></svg>';

export function cardNode(card, { w = 90, cls = '', attrs = {} } = {}) {
  const { style: extra = {}, ...rest } = attrs;
  if (!card) return el('div', { class: `wc-card wc-back ${cls}`, style: { '--wc-w': `${w}px`, ...extra }, html: BACK, ...rest });
  const wild = card.c === 'w';
  return el('div', { class: `wc-card${wild ? ' wild' : ''} ${cls}`, style: { '--wc-w': `${w}px`, ...extra }, 'aria-label': `${wild ? '' : NAME[card.c] + ' '}${label(card)}`, html: faceSvg(card), ...rest });
}

// small colour dot with its shape cue, for pickers
export function colorDot(c, size = 22) {
  return el('span', { html: `<svg viewBox="-8 -8 16 16" width="${size}" height="${size}" aria-hidden="true">${shape(c, 0, 0, 6, '#fff')}</svg>`, style: { display: 'inline-flex' } });
}
