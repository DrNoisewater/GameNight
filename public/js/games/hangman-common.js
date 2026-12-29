// Hangman — shared drawing: the rescue balloon and the word slots.
import { el } from '../net.js';

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

// A hot-air balloon tied to a basket by `max` ropes; each wrong guess snaps one.
export function balloonSvg(lives, max) {
  const cut = max - lives, lost = lives <= 0;
  const lift = Math.min(cut, max) * 5;
  const cx = 200, cy = 150 - lift, rx = 108, ry = 122;
  const bands = ['#e9564a', '#f4b942', '#3fa9a0', '#e9564a', '#f4b942', '#3fa9a0', '#e9564a'];
  const bandW = (rx * 2) / bands.length;
  let stripes = '';
  bands.forEach((c, i) => { stripes += `<rect x="${cx - rx + i * bandW}" y="${cy - ry}" width="${bandW + 0.6}" height="${ry * 2}" fill="${c}"/>`; });
  const basketTop = 372, bx1 = 158, bx2 = 242;
  let ropes = '';
  for (let i = 0; i < max; i++) {
    const ax = cx - 82 + (164 / (max - 1)) * i;
    const ay = cy + ry * Math.sqrt(Math.max(0, 1 - ((ax - cx) / rx) ** 2));
    const tx = bx1 + 6 + ((bx2 - bx1 - 12) / (max - 1)) * i;
    if (i >= lives) {
      // snapped: a short frayed bit under the balloon and one on the basket
      ropes += `<path d="M${ax} ${ay} q${(i % 2 ? 6 : -6)} 16 ${(i % 2 ? 2 : -2)} 30" stroke="#8a6a3a" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55"/>`;
      ropes += `<path d="M${tx} ${basketTop} q${(i % 2 ? -3 : 3)} -10 0 -18" stroke="#8a6a3a" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55"/>`;
    } else ropes += `<line x1="${ax}" y1="${ay}" x2="${tx}" y2="${basketTop}" stroke="#d9c08a" stroke-width="3.5" stroke-linecap="round"/>`;
  }
  const worried = lives <= 2;
  const face = `<circle cx="200" cy="${basketTop + 6}" r="17" fill="#f3d2b0"/><path d="M184 ${basketTop - 2}q16 -16 32 0" fill="#6b4a2a"/>`
    + `<circle cx="193" cy="${basketTop + 5}" r="2.4" fill="#2a1d10"/><circle cx="207" cy="${basketTop + 5}" r="2.4" fill="#2a1d10"/>`
    + (worried ? `<ellipse cx="200" cy="${basketTop + 15}" rx="3.6" ry="4.4" fill="#2a1d10"/>` : `<path d="M193 ${basketTop + 13}q7 6 14 0" stroke="#2a1d10" stroke-width="2.4" fill="none" stroke-linecap="round"/>`);
  const clouds = '<g fill="#ffffff" opacity=".14"><ellipse cx="70" cy="70" rx="46" ry="16"/><ellipse cx="96" cy="58" rx="30" ry="16"/><ellipse cx="330" cy="110" rx="50" ry="16"/><ellipse cx="352" cy="98" rx="28" ry="14"/></g>';
  const balloon = `<g class="hb-balloon${lost ? ' gone' : ''}">`
    + `<defs><clipPath id="hbclip"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/></clipPath></defs>`
    + `<g clip-path="url(#hbclip)">${stripes}<ellipse cx="${cx - 38}" cy="${cy - 52}" rx="22" ry="48" fill="#fff" opacity=".18" transform="rotate(24 ${cx - 38} ${cy - 52})"/></g>`
    + `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#1b2a24" stroke-opacity=".35" stroke-width="3"/>`
    + `<path d="M${cx - 20} ${cy + ry - 2}h40l-6 12h-28z" fill="#8a6a3a"/>`
    + `${lost ? '' : ropes}</g>`;
  const basket = `<g class="hb-basket">${face}<path d="M${bx1} ${basketTop}h${bx2 - bx1}l-8 46h-${bx2 - bx1 - 16}z" fill="#b8854a" stroke="#6e4b22" stroke-width="3" stroke-linejoin="round"/>`
    + `<path d="M${bx1 + 4} ${basketTop + 16}h${bx2 - bx1 - 8}M${bx1 + 8} ${basketTop + 31}h${bx2 - bx1 - 16}" stroke="#6e4b22" stroke-width="2.2" opacity=".55"/>${lost ? ropes : ''}</g>`;
  const ground = '<path d="M0 470 Q100 430 200 446 T400 440 V480 H0z" fill="#2d5a45"/><path d="M0 478 Q120 452 230 466 T400 460 V480 H0z" fill="#25483a"/>';
  return `<svg class="hb-svg" viewBox="0 0 400 480" aria-hidden="true">${clouds}${balloon}${basket}${ground}</svg>`;
}

export const CSS = `
.hb-svg { width: 100%; height: 100%; display: block; overflow: visible; }
.hb-balloon.gone { animation: hbaway 2.6s ease-in forwards; }
@keyframes hbaway { to { transform: translate(60px, -520px) rotate(10deg); opacity: 0; } }
.hb-word { display: flex; flex-wrap: wrap; gap: 14px 30px; justify-content: center; }
.hb-w { display: flex; gap: 6px; }
.hb-slot { width: var(--hb-w, 52px); height: var(--hb-h, 68px); border-radius: 10px; background: var(--cream); color: var(--ink); display: flex; align-items: center; justify-content: center; font-family: var(--serif); font-weight: 800; font-size: var(--hb-fs, 40px); box-shadow: 0 4px 0 #b9b19b; }
.hb-slot.empty { background: rgba(255,255,255,.10); box-shadow: inset 0 -4px 0 rgba(var(--gold-rgb), .7); }
.hb-slot.missed { background: #f3c9bd; color: #8a2f1c; }
.hb-slot.sep { width: calc(var(--hb-w, 52px) * .45); background: none; box-shadow: none; color: var(--gold); }
.hb-slot.pop { animation: hbpop .45s cubic-bezier(.3,1.5,.5,1) both; }
/* personality: wooden letter blocks */
.hb-slot { background: linear-gradient(145deg, #e7c48a, #cf9f58); color: #3a2410; box-shadow: inset 0 2px 0 rgba(255,255,255,.4), inset 0 -4px 0 rgba(110,70,20,.35), 0 4px 0 #7d5428, 0 7px 10px rgba(0,0,0,.35); font-family: 'Zilla Slab', var(--serif), serif; }
.hb-slot.empty { background: rgba(30,14,40,.45); box-shadow: inset 0 3px 5px rgba(0,0,0,.5), inset 0 -4px 0 rgba(255,170,90,.7); }
.hb-slot.missed { background: linear-gradient(145deg, #e8a592, #c4604a); color: #5a1408; }
.hb-slot.sep { background: none; box-shadow: none; }
.hb-cat { background: rgba(255,170,90,.2); color: #ffb870; border: 2px dashed rgba(255,184,112,.6); }
@keyframes hbpop { from { transform: scale(.4) translateY(-12px); opacity: 0; } }
.hb-cat { display: inline-flex; align-items: center; gap: 10px; background: rgba(var(--gold-rgb), .16); color: var(--gold); border-radius: 999px; padding: 6px 18px; font-weight: 700; letter-spacing: .5px; }
`;

export function wordNode(slots, { pop = new Set() } = {}) {
  // group into words so wrapping only happens between words
  const words = []; let cur = [];
  slots.forEach((s, i) => {
    if (s.c === ' ') { if (cur.length) words.push(cur); cur = []; } else cur.push({ ...s, i });
  });
  if (cur.length) words.push(cur);
  return el('div', { class: 'hb-word' }, words.map(w => el('div', { class: 'hb-w' }, w.map(s => el('div', {
    class: `hb-slot${s.sep ? ' sep' : s.c ? '' : ' empty'}${s.missed ? ' missed' : ''}${pop.has(s.i) ? ' pop' : ''}`,
  }, s.c)))));
}
