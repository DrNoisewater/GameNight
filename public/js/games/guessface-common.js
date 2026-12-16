// Who's That? — generated vector faces. Original art drawn from attributes (no real people, no characters).
import { el } from '../net.js';

const SKIN = ['#f6d7c0', '#eec19b', '#d9a073', '#a9714a', '#6f4529'];
const HAIRC = { black: '#2b2320', brown: '#6a4126', blond: '#e3b54f', red: '#b8472a', gray: '#b9bcc0', none: '#4a3a30' };
const EYEC = { brown: '#6b4423', blue: '#3f86c9', green: '#3f9a5a' };
const BG = ['#cfe8f3', '#f6e3b5', '#d9efd0', '#f2d4e4', '#dcd5f2', '#f9d9c4'];
const SHIRT = ['#d2563c', '#3e6ea8', '#2f7d5a', '#8a4a8a', '#e0a52b', '#4a5560'];
const HATC = ['#d2563c', '#3e6ea8', '#2f7d5a', '#8a4a8a', '#e0a52b', '#32363b'];
const INK = '#2a1d16';

export function faceSvg(f) {
  const skin = SKIN[f.skin], hc = HAIRC[f.hc] || HAIRC.none, dark = SKIN[Math.min(4, f.skin + 1)];
  const hatc = HATC[(f.bg + 2) % 6];
  let back = '', front = '', hat = '', extra = '';
  switch (f.hair) {
    case 'long': back = `<path d="M24 44 C22 30 78 30 76 44 L80 104 L20 104 Z" fill="${hc}"/>`; front = `<path d="M26 58 C23 30 40 24 50 24 C62 24 77 30 74 58 C70 44 62 37 50 37 C38 37 30 44 26 58Z" fill="${hc}"/>`; break;
    case 'curly': back = `<g fill="${hc}"><circle cx="27" cy="55" r="9"/><circle cx="73" cy="55" r="9"/><circle cx="26" cy="43" r="9"/><circle cx="74" cy="43" r="9"/></g>`;
      front = `<g fill="${hc}"><circle cx="34" cy="35" r="10"/><circle cx="46" cy="30" r="10"/><circle cx="58" cy="30" r="10"/><circle cx="68" cy="36" r="10"/><circle cx="50" cy="36" r="12"/></g>`; break;
    case 'bun': front = `<path d="M26 56 C24 30 40 25 50 25 C62 25 76 30 74 56 C70 44 62 38 50 38 C38 38 30 44 26 56Z" fill="${hc}"/><circle cx="50" cy="19" r="10" fill="${hc}"/>`; break;
    case 'spiky': front = `<path d="M26 52 L24 30 L35 38 L39 20 L47 35 L55 17 L60 35 L71 24 L74 52 C69 42 61 39 50 39 C39 39 31 42 26 52Z" fill="${hc}"/>`; break;
    case 'short': front = `<path d="M26 56 C24 31 40 25 50 25 C62 25 76 31 74 56 C70 45 62 39 50 39 C38 39 30 45 26 56Z" fill="${hc}"/>`; break;
    default: break;
  }
  if (f.hat === 'cap') hat = `<path d="M26 46 C26 22 74 22 74 46 Z" fill="${hatc}"/><path d="M24 44 h54 q5 0 5 5 h-59z" fill="${hatc}" stroke="#0003" stroke-width="1"/>`;
  else if (f.hat === 'beanie') hat = `<path d="M25 47 C24 18 76 18 75 47 Z" fill="${hatc}"/><rect x="24" y="40" width="52" height="9" rx="4" fill="#fff" opacity=".35"/><circle cx="50" cy="17" r="5.5" fill="${hatc}"/>`;
  else if (f.hat === 'top') hat = `<rect x="34" y="6" width="32" height="32" rx="3" fill="${hatc}"/><rect x="34" y="28" width="32" height="6" fill="#fff" opacity=".4"/><ellipse cx="50" cy="38" rx="30" ry="5.5" fill="${hatc}" stroke="#0003" stroke-width="1"/>`;
  const mouthY = 75;
  const mouths = {
    smile: `<path d="M42 ${mouthY} Q50 ${mouthY + 7} 58 ${mouthY}" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
    grin: `<path d="M41 ${mouthY - 1} Q50 ${mouthY + 11} 59 ${mouthY - 1} Z" fill="#fff" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`,
    flat: `<path d="M43 ${mouthY + 1} H57" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`,
    open: `<ellipse cx="50" cy="${mouthY + 2}" rx="5" ry="4.4" fill="#7a2a2a"/>`,
  };
  const beard = f.facial === 'beard' ? `<path d="M27 62 C27 92 73 92 73 62 C71 77 61 83 50 83 C39 83 29 77 27 62Z" fill="${hc}"/>` : '';
  const stache = f.facial !== 'none' ? `<path d="M37 70 Q44 64 50 68 Q56 64 63 70 Q56 73 50 71 Q44 73 37 70Z" fill="${hc}"/>` : '';
  const eye = (x) => `<ellipse cx="${x}" cy="55" rx="5" ry="5.6" fill="#fff"/><circle cx="${x}" cy="55.5" r="3.2" fill="${EYEC[f.eyes]}"/><circle cx="${x}" cy="55.5" r="1.5" fill="${INK}"/>`;
  const glasses = f.glasses === 'round'
    ? `<g fill="#fff" fill-opacity=".25" stroke="${INK}" stroke-width="2.2"><circle cx="40" cy="55" r="8.6"/><circle cx="60" cy="55" r="8.6"/></g><path d="M48.6 55h2.8" stroke="${INK}" stroke-width="2.2"/>`
    : f.glasses === 'square'
      ? `<g fill="#fff" fill-opacity=".25" stroke="${INK}" stroke-width="2.4"><rect x="30.5" y="47.5" width="17" height="14" rx="3"/><rect x="52.5" y="47.5" width="17" height="14" rx="3"/></g><path d="M47.5 53h5" stroke="${INK}" stroke-width="2.4"/>`
      : '';
  if (f.freckles) extra += `<g fill="${dark}" opacity=".8"><circle cx="41" cy="64" r="1.2"/><circle cx="46" cy="66" r="1.2"/><circle cx="54" cy="66" r="1.2"/><circle cx="59" cy="64" r="1.2"/></g>`;
  const earring = f.earring ? `<circle cx="26.5" cy="68" r="3" fill="#e8b830" stroke="#9a7410" stroke-width="1"/>` : '';
  return `<svg class="gf-face" viewBox="0 0 100 120" aria-hidden="true">`
    + `<rect width="100" height="120" rx="10" fill="${BG[f.bg]}"/>`
    + back
    + `<path d="M8 120 C10 98 30 92 50 92 C70 92 90 98 92 120Z" fill="${SHIRT[(f.bg * 2 + f.skin) % 6]}"/>`
    + `<rect x="42" y="76" width="16" height="20" fill="${skin}"/><path d="M42 86 Q50 92 58 86 V90 H42Z" fill="#0002"/>`
    + `<circle cx="27" cy="60" r="5" fill="${skin}"/><circle cx="73" cy="60" r="5" fill="${skin}"/>${earring}`
    + `<ellipse cx="50" cy="58" rx="23.5" ry="27" fill="${skin}"/>`
    + extra + beard
    + `<path d="M31 46 Q40 42 46 46 M54 46 Q60 42 69 46" stroke="${f.hair === 'none' ? '#5a4636' : hc}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
    + eye(40) + eye(60)
    + `<path d="M50 58 Q46 66 50 67 Q53 67 53 65" stroke="${dark}" stroke-width="2" fill="none" stroke-linecap="round"/>`
    + stache + mouths[f.mouth] + glasses + front + hat
    + `</svg>`;
}

export const CSS = `
.gf-face { width: 100%; height: auto; display: block; border-radius: 10px; }
.gf-card { position: relative; border: none; padding: 0; background: none; display: flex; flex-direction: column; align-items: stretch; gap: 3px; color: var(--cream); font-weight: 700; font-size: 12px; text-align: center; }
.gf-card .nm { line-height: 1; opacity: .9; }
.gf-card .fc { position: relative; border-radius: 10px; overflow: hidden; }
.gf-card.down .fc { filter: grayscale(1) brightness(.35); }
.gf-card.down .fc::after { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(45deg, rgba(255,255,255,.08) 0 6px, transparent 6px 12px); }
.gf-card .fc { border-radius: 8px; background: #fff7e8; padding: 4px 4px 0; box-shadow: 0 3px 0 #b8480a, 0 5px 6px rgba(0,0,0,.35); border-top: 6px solid #ff8a2a; }
.gf-card .fc::before { content: ''; position: absolute; top: -4px; left: 50%; width: 8px; height: 8px; margin-left: -4px; border-radius: 50%; background: #7a3306; z-index: 2; }
.gf-face { border-radius: 4px; }
.gf-card .nm { font-family: var(--serif); text-transform: uppercase; letter-spacing: .5px; }
.gf-card.down .fc { transform: perspective(300px) rotateX(-55deg); transform-origin: 50% 0; filter: grayscale(1) brightness(.4); }
.gf-card.pick .fc { box-shadow: 0 0 0 4px var(--gold); }
.gf-card.mine .fc { box-shadow: 0 0 0 3px #7fb4e8; }
`;
export function faceNode(f, cls = '') { return el('div', { class: `fc ${cls}`, html: faceSvg(f) }); }
