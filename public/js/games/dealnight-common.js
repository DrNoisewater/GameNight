// Deal Night — shared card art, styles and wording for TV and phone.
import { el } from '../net.js';

const ICON = {
  collect: '<rect x="4" y="3" width="10" height="14" rx="2"/><rect x="9" y="7" width="10" height="14" rx="2"/><path d="M14 12v5m-2.5-2.5L14 17l2.5-2.5"/>',
  party: '<path d="M4 20l5-12 7 7z"/><path d="M12 5l1-2m4 5l2-1m-1 6l2 1M14 8l3-3"/>',
  payday: '<circle cx="12" cy="12" r="8"/><path d="M12 7v10m3-7.5c-.5-1-1.600-1.500-3-1.500-1.700 0-3 .8-3 2s1.300 1.700 3 2 3 .8 3 2-1.300 2-3 2c-1.400 0-2.500-.5-3-1.500"/>',
  swipe: '<path d="M5 13c0-2 1-3 2.500-3H10V5.500a1.500 1.500 0 013 0V11h1.500a3 3 0 013 3v2a5 5 0 01-5 5h-1.500C9 21 5 17 5 13z"/>',
  swap: '<path d="M4 8h14m-3.500-3.500L18 8l-3.500 3.500M20 16H6m3.500-3.500L6 16l3.500 3.500"/>',
  takeover: '<path d="M4 18l1.500-9 4.500 4L12 6l2 7 4.500-4L20 18z"/><path d="M4 21h16"/>',
  nope: '<circle cx="12" cy="12" r="8.500"/><path d="M6 6l12 12"/>',
  double: '<path d="M5 6l6 6-6 6m8-12l6 6-6 6"/>',
  annex: '<path d="M4 11l8-6 8 6v9H4z"/><path d="M10 20v-5h4v5"/>',
  tower: '<path d="M8 21V4h8v17M5 21h14M11 8h2m-2 4h2m-2 4h2"/>',
  rent: '<path d="M5 7h14v10H5z"/><circle cx="12" cy="12" r="2.500"/><path d="M8 9v.01M16 15v.01"/>',
  rentany: '<path d="M5 7h14v10H5z"/><path d="M12 9l1 2.200 2.400.3-1.800 1.600.5 2.400-2.100-1.200-2.100 1.200.5-2.400L8.600 11.500l2.400-.3z"/>',
};
const icon = (a, size) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="width:${size};height:${size}">${ICON[a] || ''}</svg>`;

export const CSS = `
.dn-card { --w: 84px; position: relative; flex: 0 0 auto; width: var(--w); height: calc(var(--w) * 1.4); border-radius: calc(var(--w) * .1); background: #fbf7ec; color: #1b2420; box-shadow: 0 1px 0 rgba(255,255,255,.7) inset, 0 3px 8px rgba(0,0,0,.4); overflow: hidden; font-family: var(--sans); user-select: none; display: flex; flex-direction: column; text-align: center; }
.dn-card .hd { height: 27%; display: flex; align-items: center; justify-content: center; padding: 0 4%; font-weight: 800; font-size: calc(var(--w) * .115); line-height: 1.05; letter-spacing: -.01em; color: #fff; text-shadow: 0 1px 2px rgba(0,0,0,.45); }
.dn-card .hd.dk { color: #1b2420; text-shadow: none; }
.dn-card .bd { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: calc(var(--w) * .03); min-height: 0; }
.dn-card .pips { display: flex; gap: calc(var(--w) * .035); }
.dn-card .pip { width: calc(var(--w) * .13); height: calc(var(--w) * .19); border-radius: calc(var(--w) * .025); border: calc(var(--w) * .02) solid currentColor; }
.dn-card .val { position: absolute; right: calc(var(--w) * .05); bottom: calc(var(--w) * .04); font-weight: 800; font-size: calc(var(--w) * .15); background: #1b2420; color: #fbf7ec; border-radius: 999px; padding: 0 calc(var(--w) * .07); line-height: 1.35; }
.dn-card .tag { font-size: calc(var(--w) * .1); font-weight: 800; letter-spacing: .1em; text-transform: uppercase; opacity: .7; }
.dn-card.money { background: linear-gradient(160deg, #e9f6e3, #bfe3bd); color: #1d5a35; }
.dn-card.money .big { font-family: var(--serif); font-weight: 800; font-size: calc(var(--w) * .56); line-height: 1; }
.dn-card.money .big small { font-size: .45em; margin-left: 1px; }
.dn-card.money .ring { position: absolute; inset: calc(var(--w) * .05); border: calc(var(--w) * .02) solid rgba(29,90,53,.45); border-radius: calc(var(--w) * .07); }
.dn-card.act { background: linear-gradient(170deg, #fffaf0, #f0e3c4); }
.dn-card.act .hd { background: #1b2420; }
.dn-card.act.nope .hd { background: #a3302b; }
.dn-card.act .nm { font-weight: 800; font-size: calc(var(--w) * .125); line-height: 1.05; padding: 0 5%; }
.dn-card.act .bd { color: #3a2a12; }
.dn-card.wild .hd { font-size: calc(var(--w) * .1); }
.dn-card .bands { display: flex; height: 27%; }
.dn-card .bands i { flex: 1; }
.dn-card.back { background: repeating-linear-gradient(45deg, #1f4d3a 0 6px, #24573f 6px 12px); box-shadow: inset 0 0 0 calc(var(--w) * .04) #fbf7ec, 0 3px 8px rgba(0,0,0,.4); }
.dn-tile { --c: #999; display: inline-flex; flex-direction: column; border-radius: 10px; background: #fbf7ec; color: #1b2420; overflow: hidden; box-shadow: 0 2px 6px rgba(0,0,0,.4); position: relative; }
.dn-tile .th { background: var(--c); color: #fff; text-shadow: 0 1px 2px rgba(0,0,0,.45); font-weight: 800; padding: 3px 8px; line-height: 1.1; text-align: center; }
.dn-tile .th.dk { color: #1b2420; text-shadow: none; }
.dn-tile .tb { display: flex; align-items: center; justify-content: center; gap: 4px; padding: 4px 6px; }
.dn-tile .pp { width: 14px; height: 20px; border-radius: 3px; border: 2px solid rgba(27,36,32,.35); background: transparent; }
.dn-tile .pp.on { background: var(--c); border-color: #1b2420; }
.dn-tile .pp.w { background: linear-gradient(135deg, var(--c) 50%, #fff 50%); border-color: #1b2420; }
.dn-tile .hs { font-size: 11px; font-weight: 800; background: #1b2420; color: #fbf7ec; border-radius: 6px; padding: 0 5px; }
.dn-tile.full { box-shadow: 0 0 0 3px var(--gold), 0 0 18px 4px rgba(244,185,66,.65); }
.dn-tile.full::after { content: ''; position: absolute; inset: 0; background: linear-gradient(115deg, transparent 30%, rgba(255,255,255,.45) 50%, transparent 70%); background-size: 250% 100%; animation: dnshine 2.6s linear infinite; pointer-events: none; }
@keyframes dnshine { from { background-position: 150% 0; } to { background-position: -100% 0; } }
`;

const LIGHT = new Set(['market', 'lagoon', 'grid']);
const bg = (m, c) => m.colors[c].hex;
export const isLight = (c) => LIGHT.has(c);

// A crisp vector card. `m` is the view's meta (colors, actions).
export function cardNode(c, m, { w = 84, attrs = {} } = {}) {
  const { style: extra = {}, ...rest } = attrs;
  const st = { '--w': `${w}px`, ...extra };
  if (!c) return el('div', { class: 'dn-card back', style: st, ...rest });
  const val = c.v ? el('span', { class: 'val' }, `${c.v}M`) : null;
  if (c.k === 'm') return el('div', { class: 'dn-card money', style: st, 'aria-label': `${c.v} million`, ...rest }, el('span', { class: 'ring' }), el('div', { class: 'bd' }, el('span', { class: 'big' }, c.v, el('small', {}, 'M'))));
  if (c.k === 'p') {
    const col = m.colors[c.c];
    return el('div', { class: 'dn-card', style: st, 'aria-label': col.name, ...rest },
      el('div', { class: `hd${isLight(c.c) ? ' dk' : ''}`, style: { background: bg(m, c.c), height: '38%' } }, col.name),
      el('div', { class: 'bd', style: { color: bg(m, c.c) === '#a9b4c2' ? '#55606e' : bg(m, c.c) } }, el('span', { class: 'tag', style: { color: '#1b2420' } }, 'Set of ' + col.size),
        el('div', { class: 'pips' }, Array.from({ length: col.size }, () => el('i', { class: 'pip' })))), val);
  }
  if (c.k === 'w') {
    const stripes = c.any ? `conic-gradient(${Object.keys(m.colors).map(k => bg(m, k)).join(',')},${bg(m, Object.keys(m.colors)[0])})` : null;
    return el('div', { class: 'dn-card wild', style: st, 'aria-label': c.any ? 'Any-district wildcard' : 'Wildcard', ...rest },
      el('div', { class: 'hd dk', style: { background: '#fbf7ec', height: '25%', letterSpacing: '.1em' } }, 'WILD'),
      el('div', { class: 'bd', style: { background: stripes || `linear-gradient(135deg, ${bg(m, c.cs[0])} 50%, ${bg(m, c.cs[1])} 50%)`, color: '#fff', textShadow: '0 1px 3px rgba(0,0,0,.6)', fontWeight: 800, fontSize: `${w * 0.11}px`, padding: '0 6%', lineHeight: 1.1 } },
        c.any ? 'Any district' : [el('span', {}, m.colors[c.cs[0]].name), el('span', { style: { opacity: .8 } }, '/'), el('span', {}, m.colors[c.cs[1]].name)]), val);
  }
  const A = m.actions[c.a];
  const isRent = c.a === 'rent' || c.a === 'rentany';
  const band = isRent ? el('div', { class: 'bands' }, c.cs ? c.cs.map(k => el('i', { style: { background: bg(m, k) } })) : Object.keys(m.colors).map(k => el('i', { style: { background: bg(m, k) } }))) : el('div', { class: 'hd' }, c.a === 'nope' ? 'NOT TODAY!' : 'ACTION');
  return el('div', { class: `dn-card act ${c.a}`, style: st, 'aria-label': A.name, ...rest }, band,
    el('div', { class: 'bd' }, el('span', { html: icon(c.a, `${w * 0.34}px`) }), el('span', { class: 'nm' }, c.a === 'nope' ? 'Not Today!' : A.name)), val);
}

// A neat set: coloured header, one pip per property, wildcards half-tinted, annex / tower marks.
export function setTile(s, m, { scale = 1 } = {}) {
  const col = m.colors[s.color];
  const full = s.cards.length >= col.size && s.cards.some(c => c.k === 'p');
  const pips = [];
  for (let i = 0; i < col.size; i++) { const c = s.cards[i]; pips.push(el('i', { class: `pp${c ? (c.k === 'w' ? ' w' : ' on') : ''}` })); }
  return el('div', { class: `dn-tile${full ? ' full' : ''}`, style: { '--c': col.hex, fontSize: `${14 * scale}px`, minWidth: `${104 * scale}px` } },
    el('div', { class: `th${isLight(s.color) ? ' dk' : ''}` }, col.name),
    el('div', { class: 'tb' }, pips, s.house ? el('span', { class: 'hs' }, s.hotel ? 'Tower' : 'Annex') : null));
}

const M = (n) => `${n}M`;
// What just happened, in words. Returns { big, small }.
export function describe(ev, name, m, me) {
  if (!ev) return null;
  const who = (id) => id === me ? 'You' : name(id), tgt = (id) => id === me ? 'you' : name(id);
  const col = (c) => m.colors[c]?.name || '';
  switch (ev.kind) {
    case 'turn': return { big: ev.by === me ? 'Your turn' : `${name(ev.by)}'s turn`, small: 'Draw 2, play up to 3' };
    case 'bank': return { big: `${who(ev.by)} banked ${M(ev.card.v)}`, small: ev.card.k === 'a' ? m.actions[ev.card.a].name : '' };
    case 'prop': return { big: `${who(ev.by)} laid down ${col(ev.color)}`, small: '' };
    case 'move': return { big: `${who(ev.by)} moved a wildcard to ${col(ev.color)}`, small: '' };
    case 'collect': return { big: `${who(ev.by)} collected 2 cards`, small: '' };
    case 'annex': case 'tower': return { big: `${who(ev.by)} built ${ev.kind === 'annex' ? 'an Annex' : 'a Tower'} on ${col(ev.color)}`, small: 'More rent from that set' };
    case 'party': return { big: `${who(ev.by)} threw a Party: ${M(2)} from everyone`, small: '' };
    case 'payday': return { big: `${who(ev.by)} called Payday on ${tgt(ev.target)}: ${M(5)}`, small: '' };
    case 'rent': return { big: `${who(ev.by)} charge${ev.by === me ? '' : 's'} rent: ${M(ev.amount)} ${ev.target ? 'from ' + tgt(ev.target) : 'from everyone'}`, small: `${col(ev.color)}${ev.doubles ? ' · doubled' + (ev.doubles > 1 ? ' twice' : '') : ''}` };
    case 'swipe': return { big: `${who(ev.by)} tries to Swipe from ${tgt(ev.target)}`, small: '' };
    case 'swap': return { big: `${who(ev.by)} offers a Swap with ${tgt(ev.target)}`, small: '' };
    case 'takeover': return { big: `${who(ev.by)} goes for a Takeover of ${tgt(ev.target)}'s ${col(ev.color)}!`, small: '' };
    case 'stole': return { big: `${who(ev.by)} swiped ${m.colors[ev.card.c]?.name || 'a wildcard'} from ${tgt(ev.target)}`, small: '' };
    case 'swapped': return { big: `${who(ev.by)} swapped with ${tgt(ev.target)}`, small: '' };
    case 'tookover': return { big: `${who(ev.by)} took over ${col(ev.color)} from ${tgt(ev.target)}!`, small: '' };
    case 'nope': return { big: `${who(ev.by)} played Not Today!`, small: `against ${tgt(ev.against)}` };
    case 'blocked': return { big: `Blocked! ${who(ev.by)}'s card did nothing to ${tgt(ev.target)}`, small: '' };
    case 'fizzle': return { big: `${who(ev.by)}'s card fizzled`, small: 'The target had changed' };
    case 'paid': return { big: ev.paid ? `${who(ev.from)} paid ${M(ev.paid)} to ${tgt(ev.to)}` : `${who(ev.from)} had nothing to pay`, small: ev.n ? `${ev.n} card${ev.n === 1 ? '' : 's'}` : '' };
    case 'win': return { big: `${who(ev.by)} completed ${m.win} sets!`, small: '' };
    default: return null;
  }
}
// What the table is waiting for right now.
export function waiting(p, name, m, me) {
  if (!p || !p.cur) return null;
  const tgt = (id) => id === me ? 'you' : name(id);
  if (p.stage === 'pay') return { text: `${name(p.cur)}${p.cur === me ? ' (you)' : ''} must pay ${p.amount}M to ${tgt(p.by)}`, ends: p.ends, pay: true };
  const chain = p.nt ? ` (Not Today! x${p.nt})` : '';
  return { text: `Waiting: can ${p.resp === me ? 'you' : name(p.resp)} play Not Today!?${chain}`, ends: p.ends, react: true };
}
