// Life Path — shared bits for TV and phone: money text, icons, the spinner wheel, cards.
import { el } from '../net.js';

export const money = (n) => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
export const moneyK = (n) => (n < 0 ? '-$' : '$') + (Math.abs(n) >= 1000 ? Math.round(Math.abs(n) / 100) / 10 + 'k' : Math.abs(n)).toString().replace('.0k', 'k');

// 24x24 stroke icons (inner SVG).
export const IC = {
  cash: '<circle cx="12" cy="12" r="8"/><path d="M12 7v10M9.5 9.5c0-1.2 1.2-1.8 2.5-1.8s2.5.6 2.5 1.8-1.2 1.6-2.5 2-2.5.8-2.5 2 1.2 1.8 2.5 1.8 2.5-.6 2.5-1.8"/>',
  pay: '<rect x="3" y="7" width="18" height="10" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 10v4M17.5 10v4"/>',
  kid: '<circle cx="12" cy="8" r="3.5"/><path d="M5.5 20c.6-4 3.2-6 6.5-6s5.9 2 6.5 6"/>',
  mem: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9-4.3-4.1 5.9-.8z"/>',
  rivals: '<circle cx="8" cy="9" r="3"/><circle cx="16.5" cy="10" r="2.5"/><path d="M2.5 19c.5-3.2 2.7-5 5.5-5s5 1.8 5.5 5M14.5 14.3c3-.4 5.5 1 6 4.7"/>',
  offer: '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M3 7h18v3H3zM12 7v13M12 7c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.500-2-5 1"/>',
  ins: '<path d="M3 12a9 9 0 0118 0z"/><path d="M12 12v6.500a2 2 0 004 0M12 3v-1"/>',
  storm: '<path d="M7 16a4.500 4.500 0 01-.5-9A6 6 0 0118 8.500a3.800 3.800 0 01-.5 7.500"/><path d="M12.500 11l-2.500 4h4l-2 4"/>',
  invest: '<path d="M4 19V5M4 19h16"/><path d="M7 15l4-4 3 3 5-6"/><path d="M16 8h3v3"/>',
  law: '<path d="M12 4v16M7 20h10M5 8h14"/><path d="M5 8l-3 6a3 3 0 006 0zM19 8l-3 6a3 3 0 006 0z"/>',
  gamble: '<rect x="4" y="4" width="16" height="16" rx="3.500"/><circle cx="8.500" cy="8.500" r="1" fill="currentColor"/><circle cx="15.500" cy="8.500" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="8.500" cy="15.500" r="1" fill="currentColor"/><circle cx="15.500" cy="15.500" r="1" fill="currentColor"/>',
  wheel: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="1.800"/><path d="M12 3.500v6.700M12 13.800v6.700M3.500 12h6.700M13.800 12h6.700"/>',
  cap: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.500V16c0 1.500 2.700 3 6 3s6-1.500 6-3v-4.500M22 9v6"/>',
  brief: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2M3 13h18"/>',
  ring: '<circle cx="12" cy="15" r="5.500"/><path d="M9 6.500L12 3l3 3.500-3 3z"/>',
  house: '<path d="M3.500 11L12 4l8.500 7M6 9.500V20h12V9.500M10 20v-5h4v5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M5.600 18.400l1.800-1.800M16.600 7.400l1.800-1.800"/>',
  flag: '<path d="M5 21V4M5 5h12l-2.500 3.500L17 12H5"/>',
  fork: '<path d="M12 21v-8M12 13L6 6M12 13l6-7M3.500 8.500L6 6l2.500 2.500M15.500 3.500L18 6l-2.500 2.500"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.5"/>',
  car: '<path d="M3 15v-3l2-5h14l2 5v3zM3 15v2h3v-2M18 15v2h3v-2"/><circle cx="7.500" cy="14.500" r="1"/><circle cx="16.500" cy="14.500" r="1"/>',
};
export const icon = (name, size = 24, extra = '') => el('span', { class: 'lp-ic', style: { width: size + 'px', height: size + 'px' }, html: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra} aria-hidden="true">${IC[name] || IC.info}</svg>` });

export const CSS = `
.lp-ic { display: inline-flex; flex-shrink: 0; align-items: center; justify-content: center; }
.lp-wheel { position: relative; flex-shrink: 0; }
.lp-wheel .rot { position: absolute; inset: 0; border-radius: 50%; }
.lp-wheel .rot svg { width: 100%; height: 100%; display: block; filter: drop-shadow(0 8px 14px rgba(0,0,0,.45)); }
.lp-wheel .ptr { position: absolute; left: 50%; top: -6px; width: 0; height: 0; margin-left: -14px; border-left: 14px solid transparent; border-right: 14px solid transparent; border-top: 32px solid #ff5a47; filter: drop-shadow(0 3px 3px rgba(0,0,0,.5)); z-index: 2; }
.lp-wheel .hub { position: absolute; left: 50%; top: 50%; width: 26%; height: 26%; margin: -13% 0 0 -13%; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #2f5f8f, #14304f 70%); box-shadow: inset 0 0 0 4px var(--gold), 0 4px 10px rgba(0,0,0,.5); display: flex; align-items: center; justify-content: center; font-family: var(--serif); font-weight: 800; color: var(--cream); z-index: 2; }
.lp-card { display: flex; flex-direction: column; gap: 6px; text-align: left; border: 2px solid rgba(255,255,255,.14); background: linear-gradient(180deg, rgba(255,255,255,.1), rgba(255,255,255,.04)); color: var(--cream); border-radius: 18px; padding: 14px 16px; min-width: 0; font-family: inherit; }
.lp-card { background: #fffaf0; color: #1d4f87; border: 3px solid #bfe0ff; box-shadow: 0 4px 0 rgba(0,0,0,.22); }
.lp-card .big { color: #1f7a4b; } .lp-card .sub { color: #5a7a9a; } .lp-card .tag { background: #ff8a5c; color: #fff; }
button.lp-card { cursor: pointer; width: 100%; min-height: 64px; }
button.lp-card:active { transform: scale(.98); border-color: var(--gold); }
.lp-card .nm { font-family: var(--serif); font-size: 21px; font-weight: 800; line-height: 1.1; }
.lp-card .big { font-family: var(--serif); font-size: 30px; font-weight: 800; color: var(--gold); line-height: 1; }
.lp-card .sub { font-size: 14.5px; color: var(--mint); line-height: 1.3; }
.lp-card .tag { align-self: flex-start; font-size: 11px; letter-spacing: 1.4px; font-weight: 800; text-transform: uppercase; color: #14304f; background: var(--mint); border-radius: 999px; padding: 3px 9px; }
.lp-pegs { display: inline-flex; align-items: center; gap: 3px; }
.lp-pegs i { width: 12px; height: 12px; border-radius: 50%; display: inline-block; box-shadow: inset 0 -2px 0 rgba(0,0,0,.25); }
.lp-pegs i.kid { width: 9px; height: 9px; }
.lp-pegs i.mem { width: 10px; height: 10px; background: var(--gold) !important; border-radius: 2px; transform: rotate(45deg); }
.lp-tally { width: 100%; border-collapse: collapse; font-size: 17px; }
.lp-tally th, .lp-tally td { padding: 7px 10px; text-align: right; border-bottom: 1px solid var(--line); white-space: nowrap; }
.lp-tally th:first-child, .lp-tally td:first-child { text-align: left; color: var(--mint); }
.lp-tally tr.total td { font-family: var(--serif); font-weight: 800; font-size: 21px; border-top: 2px solid rgba(255,255,255,.3); color: var(--gold); }
.lp-tally td.neg { color: #ff9b86; }
.lp-tally th .sw { display: inline-block; width: 12px; height: 12px; border-radius: 50%; margin-right: 6px; }
.lp-tally td.win, .lp-tally th.win { background: rgba(var(--gold-rgb), .14); }
`;

// ---- spinner wheel (1-10). Segment k is centred (k-1)*36 degrees clockwise from the top. ----
const SEG = ['#e0654f', '#f4b942', '#4fb286', '#4d8fd1', '#a974d6', '#e88aa6', '#e0a14f', '#3fa7b5', '#8fbf4d', '#d9d2bf'];
export function makeWheel(size) {
  const r = 100, cx = 100, cy = 100;
  const pt = (deg, rad) => { const a = (deg - 90) * Math.PI / 180; return [cx + rad * Math.cos(a), cy + rad * Math.sin(a)]; };
  let svg = `<svg viewBox="0 0 200 200"><defs><radialGradient id="lpw-rim" cx="35%" cy="25%" r="90%"><stop offset="0" stop-color="#ffe49a"/><stop offset=".55" stop-color="#e9a92c"/><stop offset="1" stop-color="#8d5a10"/></radialGradient><radialGradient id="lpw-gl" cx="50%" cy="50%" r="50%"><stop offset=".25" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></radialGradient></defs><circle cx="100" cy="100" r="99" fill="url(#lpw-rim)"/><circle cx="100" cy="100" r="95.5" fill="#14304f"/>`;
  for (let k = 0; k < 10; k++) {
    const [x1, y1] = pt(k * 36 - 18, r - 6), [x2, y2] = pt(k * 36 + 18, r - 6), [tx, ty] = pt(k * 36, 72);
    svg += `<path d="M100 100L${x1.toFixed(1)} ${y1.toFixed(1)}A94 94 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}z" fill="${SEG[k]}" stroke="#fff6dc" stroke-width="1.4" stroke-linejoin="round"/>`;
    svg += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" transform="rotate(${k * 36} ${tx.toFixed(1)} ${ty.toFixed(1)})" text-anchor="middle" dominant-baseline="central" font-family="Plus Jakarta Sans, Inter, sans-serif" font-weight="800" font-size="27" fill="${k === 9 || k === 1 ? '#14304f' : '#fff'}" stroke="${k === 9 || k === 1 ? 'none' : 'rgba(0,0,0,.35)'}" stroke-width="2.2" paint-order="stroke">${k + 1}</text>`;
    const [sx, sy] = pt(k * 36 + 18, 97.5);
    svg += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="2.3" fill="#fff4cf" stroke="#8d5a10" stroke-width=".6"/>`;
  }
  svg += '<circle cx="100" cy="100" r="94" fill="url(#lpw-gl)"/><path d="M30 60A78 78 0 0 1 100 22" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="5" stroke-linecap="round"/>';
  svg += '</svg>';
  const rot = el('div', { class: 'rot', html: svg, style: { transform: 'rotate(0deg)' } });
  const hub = el('div', { class: 'hub', style: { fontSize: Math.round(size * 0.1) + 'px' } }, '');
  const node = el('div', { class: 'lp-wheel', style: { width: size + 'px', height: size + 'px' } }, rot, el('div', { class: 'ptr' }), hub);
  let cur = 0;
  const w = {
    node, hub,
    // a quick spin-up while the phone waits for the server's answer
    kick() { cur += 720; rot.style.transition = 'transform 1.6s cubic-bezier(.5,0,.9,.6)'; rot.style.transform = `rotate(${cur}deg)`; hub.textContent = ''; },
    spinTo(v, ms = 2300) {
      const want = -((v - 1) * 36);
      const base = ((cur % 360) + 360) % 360, delta = ((want - base) % 360 + 360) % 360;
      cur += 360 * 3 + delta;
      rot.style.transition = `transform ${ms}ms cubic-bezier(.1,.6,.12,1)`; rot.style.transform = `rotate(${cur}deg)`;
      hub.textContent = ''; clearTimeout(w.t); w.t = setTimeout(() => { hub.textContent = String(v); }, ms - 150);
    },
    set(v) { cur = -((v - 1) * 36) + 360 * Math.floor(cur / 360); rot.style.transition = 'none'; rot.style.transform = `rotate(${cur}deg)`; hub.textContent = v ? String(v) : ''; },
  };
  return w;
}

export function pegs(color, kids, partner, mem) {
  const out = [el('i', { style: { background: color } })];
  if (partner) out.push(el('i', { style: { background: color, opacity: .6 } }));
  for (let i = 0; i < kids; i++) out.push(el('i', { class: 'kid', style: { background: color, opacity: .85 } }));
  for (let i = 0; i < Math.min(mem, 8); i++) out.push(el('i', { class: 'mem' }));
  return el('span', { class: 'lp-pegs' }, out);
}

export function careerCard(c, onclick, nav) {
  const body = [el('span', { class: 'tag' }, c.deg ? 'Degree career' : 'Career'), el('div', { class: 'nm' }, c.name), el('div', { class: 'big' }, `${money(c.salary + c.bonus)}`), el('div', { class: 'sub' }, `per payday${c.bonus ? ` (${money(c.salary)} + ${money(c.bonus)} perk)` : ''}`), c.perk ? el('div', { class: 'sub' }, c.perk) : null];
  return el(onclick ? 'button' : 'div', { class: 'lp-card', 'data-nav': nav || null, onclick: onclick || null }, body);
}
export function houseCard(h, onclick, nav) {
  return el(onclick ? 'button' : 'div', { class: 'lp-card', 'data-nav': nav || null, onclick: onclick || null },
    el('span', { class: 'tag' }, 'House'), el('div', { class: 'nm' }, h.name),
    el('div', { class: 'sub' }, 'Buy for'), el('div', { class: 'big' }, money(h.cost)),
    el('div', { class: 'sub' }, `Sells for ${money(h.sale)} at the end (${h.sale - h.cost >= 0 ? '+' : ''}${money(h.sale - h.cost)})`));
}

// breakdown table: one column per player (order = ranked ids)
export function tallyTable(v, ids, nameOf, colorOf, me) {
  const keys = ['cash', 'house', 'kids', 'mem', 'partner', 'retire', 'loans'];
  const label = { cash: 'Cash in hand', house: 'House sale', kids: 'Kids', mem: 'Memories', partner: 'Partner', retire: 'Retirement bonus', loans: 'Loans + interest' };
  const win = new Set(v.results.filter(r => r.win).map(r => r.id));
  const rows = keys.map(k => el('tr', {}, el('td', {}, label[k]), ids.map(id => { const l = v.tally[id].lines.find(x => x.k === k); return el('td', { class: `${l && l.amt < 0 ? 'neg ' : ''}${win.has(id) ? 'win' : ''}` }, l ? money(l.amt) : '-'); })));
  return el('table', { class: 'lp-tally' },
    el('tr', {}, el('th', {}, ''), ids.map(id => el('th', { class: win.has(id) ? 'win' : '' }, el('span', { class: 'sw', style: { background: colorOf(id) } }), nameOf(id) + (id === me ? ' (you)' : '')))),
    rows, el('tr', { class: 'total' }, el('td', {}, 'Total'), ids.map(id => el('td', { class: win.has(id) ? 'win' : '' }, money(v.tally[id].total)))));
}
export function bfs(board, a, b) {
  if (a === b) return [];
  const prev = new Map([[a, null]]), q = [a];
  while (q.length) {
    const x = q.shift();
    for (const n of board[x][4]) if (!prev.has(n)) { prev.set(n, x); if (n === b) { const path = []; let c = b; while (c !== a) { path.unshift(c); c = prev.get(c); } return path; } q.push(n); }
  }
  return null;
}
