// Ten Steps: deck art (stair-step cards) and group rendering shared by the TV and phone.
import { el } from '../net.js';

export const HEX = { r: '#d8354f', t: '#12998f', v: '#7b4fd1', a: '#e8960f' };
export const DARK = { r: '#a31f36', t: '#0b6e67', v: '#5632a0', a: '#a56506' };
export const NAME = { r: 'Ruby', t: 'Teal', v: 'Violet', a: 'Amber' };
export const CSS = `
.ts-card { --w: 60px; position: relative; display: block; width: var(--w); height: calc(var(--w) * 1.4); flex-shrink: 0; user-select: none; border-radius: calc(var(--w) * .12); box-shadow: 0 2px 0 rgba(0,0,0,.28), 0 5px 12px rgba(0,0,0,.3); }
.ts-card svg { display: block; width: 100%; height: 100%; }
.ts-card text { font-family: 'Arial Black', 'Helvetica Neue', Arial, sans-serif; font-weight: 900; }
.ts-card .as { position: absolute; bottom: -9px; left: 50%; transform: translateX(-50%); background: #fff; color: #222; font-size: calc(var(--w) * .26); font-weight: 800; border-radius: 999px; padding: 0 calc(var(--w) * .12); box-shadow: 0 1px 3px rgba(0,0,0,.4); white-space: nowrap; line-height: 1.3; }
.ts-grp { display: flex; padding: 6px 6px 12px; border-radius: 12px; background: rgba(255,255,255,.08); box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.14); }
.ts-grp .ts-card + .ts-card { margin-left: calc(var(--ov, 20px) * -1); }
.ts-grp.mine { box-shadow: inset 0 0 0 2px var(--gold); }
.ts-grp.tap { cursor: pointer; }
.ts-grp.hot { box-shadow: 0 0 0 3px var(--mint), inset 0 0 0 1.5px var(--mint); background: rgba(var(--mint-rgb), .25); }
.ts-grp .tag { position: absolute; }
.ts-grp { background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 2px rgba(255,255,255,.22), 0 3px 0 rgba(0,0,0,.28); border-radius: 14px; }
.ts-stairs { display: flex; align-items: flex-end; gap: 3px; height: var(--sh, 34px); }
.ts-stairs i { position: relative; flex: 1; border-radius: 3px 3px 0 0; background: rgba(255,255,255,.14); box-shadow: inset 0 2px 0 rgba(255,255,255,.12); }
.ts-stairs i.d { background: linear-gradient(#ffb36b, #ff8a3a); box-shadow: inset 0 2px 0 rgba(255,255,255,.4); }
.ts-stairs i.n { background: linear-gradient(#fff0a8, #ffd04a); box-shadow: 0 0 0 2px #fff7d0, 0 0 10px rgba(255,208,74,.8); }
.ts-stairs i.n::after { content: ''; position: absolute; left: 50%; top: -10px; width: 11px; height: 11px; margin-left: -6px; border-radius: 50%; background: var(--pc, #fff); border: 2px solid #fff; box-shadow: 0 2px 0 rgba(0,0,0,.4); }
`;
const STAIR = (x, y, s, col) => `<path d="M${x} ${y + s * 3}h${s}v${-s}h${s}v${-s}h${s}v${-s}h${s}v${s * 3}z" fill="${col}"/>`;
function shape(c, x, y, s, fill) {
  if (c === 'r') return `<circle cx="${x}" cy="${y}" r="${s}" fill="${fill}"/>`;
  if (c === 't') return `<path d="M${x} ${y - s * 1.1}L${x + s * 1.1} ${y + s * .9}L${x - s * 1.1} ${y + s * .9}Z" fill="${fill}"/>`;
  if (c === 'v') return `<rect x="${x - s * .9}" y="${y - s * .9}" width="${s * 1.8}" height="${s * 1.8}" rx="1" fill="${fill}"/>`;
  return `<path d="M${x - s * .55} ${y - s}h${s * 1.1}l${s * .6} ${s}l${-s * .6} ${s}h${-s * 1.1}l${-s * .6} ${-s}z" fill="${fill}"/>`;
}
function svg(card) {
  let s = '<svg viewBox="0 0 100 140" aria-hidden="true">';
  if (card.c === 'b') {
    return s + '<rect width="100" height="140" rx="12" fill="#fff"/><rect x="4" y="4" width="92" height="132" rx="9" fill="#1b1f2e"/><rect x="12" y="12" width="76" height="116" rx="6" fill="none" stroke="#f4b942" stroke-width="2"/>' + ['r', 't', 'v', 'a'].map((c, i) => `<rect x="${24 + i * 14}" y="${84 - i * 14}" width="14" height="${30 + i * 14}" fill="${HEX[c]}"/>`).join('') + '<text x="50" y="40" text-anchor="middle" font-size="16" fill="#f4b942" letter-spacing="1">TEN</text></svg>';
  }
  if (card.c === 'w' || card.c === 's') {
    s += '<rect width="100" height="140" rx="12" fill="#fff"/><rect x="4" y="4" width="92" height="132" rx="9" fill="#1b1f2e"/>';
    if (card.c === 'w') {
      ['r', 't', 'v', 'a'].forEach((c, i) => { s += `<rect x="${14 + i * 18}" y="${74 - i * 12}" width="18" height="${50 + i * 12}" fill="${HEX[c]}"/>`; });
      s += '<text x="50" y="52" text-anchor="middle" font-size="30" fill="#fff">W</text><text x="50" y="22" text-anchor="middle" font-size="12" fill="#cfd6e8" letter-spacing="2">WILD</text>';
    } else {
      s += '<path d="M18 112h20v-22h20v-22h24" fill="none" stroke="#cfd6e8" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="M22 54C40 22 70 22 84 52" fill="none" stroke="#f4b942" stroke-width="7" stroke-linecap="round"/><path d="M72 42l14 12l-18 4z" fill="#f4b942"/>';
      s += '<text x="50" y="132" text-anchor="middle" font-size="13" fill="#f4b942" letter-spacing="2">SKIP</text>';
    }
    return s + '</svg>';
  }
  const col = HEX[card.c], dk = DARK[card.c], t = String(card.v);
  s += `<rect width="100" height="140" rx="12" fill="#fff"/><rect x="4" y="4" width="92" height="132" rx="9" fill="${col}"/>`;
  s += `<rect x="14" y="34" width="72" height="92" rx="14" fill="#fffaf0"/>`;
  s += `<text x="50" y="76" text-anchor="middle" dominant-baseline="central" font-size="${t.length > 1 ? 46 : 58}" fill="${dk}">${t}</text>`;
  s += shape(card.c, 50, 110, 6, dk);
  s += `<text x="9" y="29" font-size="26" fill="#fff">${t}</text>`;
  s += STAIR(74, 10, 4, 'rgba(255,255,255,.7)');
  return s + '</svg>';
}
export function tsCard(card, { w = 60, cls = '', as = null } = {}) {
  const label = card.c === 'b' ? 'Card back' : card.c === 'w' ? 'Wild' : card.c === 's' ? 'Skip' : `${NAME[card.c]} ${card.v}`;
  return el('div', { class: `ts-card ${cls}`, style: { '--w': `${w}px` }, 'aria-label': label, html: svg(card) }, as != null ? el('span', { class: 'as' }, `= ${as}`) : null);
}
// A laid group on the table. Wilds in runs show the number they stand for.
export function groupNode(g, { w = 48, ov, extra = '', onTap } = {}) {
  const cards = g.cards.map((c, i) => tsCard(c, { w, as: g.t === 'run' && c.c === 'w' ? g.lo + i : g.t === 'set' && c.c === 'w' ? g.num : null }));
  return el('div', { class: `ts-grp ${extra}${onTap ? ' tap' : ''}`, style: { '--ov': `${ov ?? Math.round(w * .45)}px` }, onclick: onTap || null }, cards);
}
export function groupTitle(g) { return g.t === 'set' ? `Set of ${g.num}s` : g.t === 'color' ? `${NAME[g.col]}s` : `Run ${g.lo}-${g.lo + g.cards.length - 1}`; }

// A ten-step ladder: steps done in orange, the current one lit with the player's token on it.
export function stairs(stepNo, { h = 34, color = '', cls = '' } = {}) {
  const n = Math.min(10, stepNo || 1);
  return el('div', { class: `ts-stairs ${cls}`, style: { '--sh': `${h}px`, '--pc': color || '#fff' }, 'aria-label': `Step ${n} of 10` },
    Array.from({ length: 10 }, (_, i) => el('i', { class: i + 1 < n ? 'd' : i + 1 === n ? 'n' : '', style: { height: `${Math.round(h * (.28 + .072 * i))}px` } })));
}
