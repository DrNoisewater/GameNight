// Manor Mystery — shared art (original vector portraits, weapons, rooms) and the manor board.
import { el } from '../net.js';

const SKIN = { brack: '#e8b996', thorne: '#d9a47c', lowe: '#b9805a', quill: '#f0c8a8', marsh: '#f3d2b8', rook: '#d99a78' };
const eyes = '<circle cx="27.5" cy="28" r="1.6" fill="#1d1a17"/><circle cx="36.5" cy="28" r="1.6" fill="#1d1a17"/>';
const mouth = (c = '#8a3b3b') => `<path d="M28 36q4 3 8 0" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
const face = (id) => `<rect x="28" y="38" width="8" height="9" fill="${SKIN[id]}"/><ellipse cx="32" cy="28" rx="11" ry="13" fill="${SKIN[id]}"/>`;
const PORTRAIT = {
  brack: (c) => `<path d="M6 64c2-14 12-18 26-18s24 4 26 18z" fill="#e9eef0"/><path d="M24 48c0 9 16 9 16 0" stroke="#59707a" stroke-width="2" fill="none"/><circle cx="32" cy="58" r="2.6" fill="#59707a"/>`
    + `<path d="M19 34c-3-17 3-26 13-26s16 9 13 26l-3 8-3-6c0-6-3-10-7-10s-7 4-7 10l-3 6z" fill="#3b2a24"/>` + face('brack')
    + `<path d="M20 26c0-12 6-17 12-17s12 5 12 17c-3-5-7-8-12-8s-9 3-12 8z" fill="#3b2a24"/>` + eyes + mouth()
    + `<circle cx="42" cy="20" r="3" fill="#cfe7ea" stroke="#59707a" stroke-width="1.4"/>`,
  thorne: (c) => `<path d="M6 64c2-14 12-18 26-18s24 4 26 18z" fill="#1c2f55"/><circle cx="26" cy="54" r="1.6" fill="#f4b942"/><circle cx="38" cy="54" r="1.6" fill="#f4b942"/>`
    + face('thorne') + `<path d="M21 32c0 12 6 17 11 17s11-5 11-17c-3 6-6 8-11 8s-8-2-11-8z" fill="#d7dadd"/>` + eyes + `<path d="M29 38q3 1.6 6 0" stroke="#8a3b3b" stroke-width="1.5" fill="none"/>`
    + `<path d="M20 22c0-9 5-13 12-13s12 4 12 13z" fill="#1c2f55"/><rect x="18" y="21" width="28" height="4" rx="2" fill="#10203f"/><circle cx="32" cy="15" r="2.6" fill="#f4b942"/>`,
  lowe: (c) => `<path d="M6 64c2-14 12-18 26-18s24 4 26 18z" fill="#4a2a66"/><path d="M22 50q10 6 20 0" stroke="#f4b942" stroke-width="2" fill="none"/>`
    + face('lowe') + eyes + mouth('#7a2d3b')
    + `<path d="M17 36c-3-20 5-29 15-29s18 9 15 29c-2-8-4-13-8-15-4 2-12 2-14 0-4 2-6 7-8 15z" fill="#6a3a8c"/><path d="M19 22c8 3 18 3 26 0" stroke="#9b6cc0" stroke-width="2" fill="none"/>`
    + `<circle cx="32" cy="15" r="3" fill="#f4b942"/><circle cx="20" cy="37" r="2.4" fill="none" stroke="#f4b942" stroke-width="1.4"/><circle cx="44" cy="37" r="2.4" fill="none" stroke="#f4b942" stroke-width="1.4"/>`,
  quill: (c) => `<path d="M6 64c2-14 12-18 26-18s24 4 26 18z" fill="#6b5a45"/><path d="M26 46l6 6 6-6" fill="#efe8da"/><path d="M27 52l5-3 5 3-5 3z" fill="#b53a3a"/>`
    + face('quill') + `<path d="M21 26c-3 0-4-5-2-9 2 1 3 4 4 6zM43 26c3 0 4-5 2-9-2 1-3 4-4 6z" fill="#e6e6e6"/>` + eyes
    + `<circle cx="27.5" cy="28" r="4" fill="none" stroke="#3b3b3b" stroke-width="1.4"/><circle cx="36.5" cy="28" r="4" fill="none" stroke="#3b3b3b" stroke-width="1.4"/><path d="M31.5 28h1" stroke="#3b3b3b" stroke-width="1.4"/>`
    + `<path d="M24 22q3-2 6 0M34 22q3-2 6 0" stroke="#e6e6e6" stroke-width="2" fill="none"/>` + mouth(),
  marsh: (c) => `<path d="M6 64c2-14 12-18 26-18s24 4 26 18z" fill="#c2506b"/><g fill="#f6efe0"><circle cx="24" cy="48" r="1.8"/><circle cx="28" cy="51" r="1.8"/><circle cx="32" cy="52" r="1.8"/><circle cx="36" cy="51" r="1.8"/><circle cx="40" cy="48" r="1.8"/></g>`
    + `<path d="M18 38c-3-14 2-22 14-22s17 8 14 22c-2-4-3-7-3-12H21c0 5-1 8-3 12z" fill="#d89b3a"/>` + face('marsh') + eyes
    + `<path d="M26 24q1.5-1.6 3 0M35 24q1.5-1.6 3 0" stroke="#3b2a24" stroke-width="1.2" fill="none"/>` + mouth('#b53a55')
    + `<ellipse cx="32" cy="16" rx="23" ry="5" fill="#7a2a45"/><path d="M22 16c0-9 4-12 10-12s10 3 10 12z" fill="#7a2a45"/><path d="M43 10c5-6 12-5 15-3-7 0-9 4-13 9z" fill="#f4b942"/>`,
  rook: (c) => `<path d="M6 64c2-14 12-18 26-18s24 4 26 18z" fill="#3d6a49"/><path d="M26 47l6 5 6-5" fill="none" stroke="#2a4a33" stroke-width="2"/>`
    + face('rook') + `<circle cx="22" cy="31" r="2.6" fill="#e5806a" opacity=".55"/><circle cx="42" cy="31" r="2.6" fill="#e5806a" opacity=".55"/>` + eyes
    + `<path d="M23 36c4-3 6-1 9-1s5-2 9 1c-3 4-6 3-9 3s-6 1-9-3z" fill="#7a4524"/>`
    + `<path d="M20 22c2-8 8-11 14-11 6 0 10 3 12 11z" fill="#5b4a2e"/><path d="M20 22h28l5 3H19z" fill="#463823"/>`,
};
export function portraitSvg(id) {
  const f = PORTRAIT[id];
  const bg = { brack: '#cfe7ea', thorne: '#cdd7ee', lowe: '#e0d2ee', quill: '#efe2c0', marsh: '#f3d4dc', rook: '#d4e8d3' }[id] || '#ddd';
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="${bg}"/>${f ? f() : ''}</svg>`;
}
const WEAPON_ICON = {
  harpoon: '<path d="M4 21L19 6M19 6l-1-4 5 5-4-1M13 7l4 4M16 4l4 4"/>',
  spyglass: '<g transform="rotate(-28 12 12)"><rect x="1.5" y="9.5" width="7" height="5" rx="1"/><rect x="8.5" y="8.5" width="6" height="7" rx="1"/><rect x="14.5" y="7" width="8" height="10" rx="1.5"/></g>',
  rope: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M20 12c2 5 0 8-5 9M12 4c3-2 6-1 7 1"/>',
  lamp: '<path d="M8 21h8M9 21V10h6v11M10 10V7h4v3M12 7V4M8 10h8"/><path d="M12 13c-2 2-2 4 0 5 2-1 2-3 0-5z"/>',
  hook: '<path d="M6 3v14a5 5 0 0010 0v-3"/><path d="M13 14l3 3 3-3M4 3h4"/>',
  barometer: '<circle cx="12" cy="12" r="9"/><path d="M12 12l4-4M12 5v2M5 12h2M19 12h-2M7 7l1.4 1.4M17 7l-1.4 1.4"/>',
};
const ROOM_ICON = {
  lantern: '<path d="M9 21h6M10 21V10h4v11M9 10h6M12 4v3M5 6l2 2M19 6l-2 2M7 13H5M19 13h-2"/>',
  observatory: '<path d="M4 20v-7a8 8 0 0116 0v7zM13 5l5 5"/><path d="M4 20h16"/>',
  library: '<rect x="3" y="4" width="4" height="16"/><rect x="8" y="6" width="4" height="14"/><path d="M14 20l4-15 3 1-4 15z"/>',
  glasshouse: '<path d="M3 20v-9l9-7 9 7v9zM3 11h18M9 20v-9M15 20v-9"/>',
  hall: '<path d="M3 21h18M5 21V9M10 21V9M14 21V9M19 21V9M3 9h18L12 3z"/>',
  galley: '<path d="M5 10h14v6a4 4 0 01-4 4H9a4 4 0 01-4-4zM3 10h18M9 6c0-2 2-2 2-4M14 6c0-2 2-2 2-4"/>',
  boathouse: '<path d="M3 15h18l-3 5H6zM12 15V4l6 9"/>',
  chartroom: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5.5-5.5 1.5 2-5.5z"/>',
  cellar: '<path d="M6 4h12M6 20h12M6 4c-3 5-3 11 0 16M18 4c3 5 3 11 0 16M6 12h12M9 4c-1 5-1 11 0 16M15 4c1 5 1 11 0 16"/>',
};
export const ROOM_ICON_PATH = ROOM_ICON;
export const cardKind = (cast, id) => cast.suspects.some(s => s.id === id) ? 'suspect' : cast.weapons.some(s => s.id === id) ? 'weapon' : 'room';
export function cardInfo(cast, id) {
  return cast.suspects.find(s => s.id === id) || cast.weapons.find(s => s.id === id) || cast.rooms.find(s => s.id === id) || { id, name: id, short: id };
}
// Card art as an element; `size` in px.
export function art(cast, id, size = 40) {
  const kind = cardKind(cast, id);
  const html = kind === 'suspect' ? portraitSvg(id)
    : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(kind === 'weapon' ? WEAPON_ICON : ROOM_ICON)[id] || ''}</svg>`;
  return el('span', { class: `my-art ${kind}`, style: { width: size + 'px', height: size + 'px' }, html });
}

const ROOM_TONE = { lantern: '#4a3f26', observatory: '#2f3a5c', library: '#4a3326', glasshouse: '#27503f', hall: '#4a2f3c', galley: '#4b3a2a', boathouse: '#27475a', chartroom: '#3f4a2a', cellar: '#3b2f48' };
export const initial = (cast, sus) => cast.suspects.find(s => s.id === sus).short.replace(/^(Dr\.|Capt\.|Prof\.|Mme|Lady|B\.)\s*/, '')[0];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Where a corner room's secret passage opens: a portal in the room's outer corner (board units).
function portal(b, r) {
  const left = r.x + r.w / 2 < b.w / 2, top = r.y + r.h / 2 < b.h / 2;
  return [left ? r.x + .9 : r.x + r.w - .9, r.y + r.h / 2 + (top ? .35 : .15)];
}
// The hidden tunnel between two corner rooms: a gentle curve (so the two tunnels don't lie on top of each other).
export function tunnelPath(b, ra, rb) {
  const [x1, y1] = portal(b, ra), [x2, y2] = portal(b, rb), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const bend = (x1 < x2) === (y1 < y2) ? 1.6 : -1.6;
  return `M${x1} ${y1}Q${mx + bend} ${my - bend} ${x2} ${y2}`;
}
function boardSvg(b, cast) {
  const rooms = b.rooms, inR = (x, y) => rooms.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const F = "'Playfair Display',Georgia,serif";
  let s = `<svg viewBox="0 0 ${b.w} ${b.h}" width="100%" height="100%" aria-hidden="true"><defs>
    <linearGradient id="my-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
    <radialGradient id="my-portal"><stop offset="0" stop-color="#ffe7a8"/><stop offset=".35" stop-color="#e2a83c"/><stop offset=".7" stop-color="#5a2a10" stop-opacity=".9"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <pattern id="my-paper" width=".5" height=".5" patternUnits="userSpaceOnUse"><path d="M.25 0l.25 .25-.25 .25L0 .25z" fill="none" stroke="#fff" stroke-opacity=".05" stroke-width=".02"/></pattern></defs>
    <rect width="${b.w}" height="${b.h}" rx=".3" fill="#1c130d"/>`;
  // hallways: worn oak floorboards, every row a little different
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (!inR(x, y)) {
    const t = ['#4a3424', '#43301f', '#4f3826', '#3f2c1d'][(x * 7 + y * 3) % 4];
    s += `<rect x="${x + .03}" y="${y + .03}" width=".94" height=".94" rx=".06" fill="${t}"/><path d="M${x + .08} ${y + .35}h.84M${x + .08} ${y + .68}h.84" stroke="#000" stroke-opacity=".18" stroke-width=".03"/>`;
  }
  // the secret tunnels run under the house: faint here, they light up when someone takes one
  const seen = new Set();
  for (const r of rooms) if (r.passage && !seen.has(r.passage)) {
    seen.add(r.id); const o = rooms.find(q => q.id === r.passage);
    s += `<path d="${tunnelPath(b, r, o)}" fill="none" stroke="#e2a83c" stroke-opacity=".28" stroke-width=".16" stroke-dasharray=".25 .25" stroke-linecap="round"/>`;
  }
  for (const r of rooms) {
    s += `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx=".25" fill="${ROOM_TONE[r.id]}"/>`;
    s += `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx=".25" fill="url(#my-paper)"/><rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx=".25" fill="url(#my-sheen)"/>`;
    s += `<rect x="${r.x + .18}" y="${r.y + .18}" width="${r.w - .36}" height="${r.h - .36}" rx=".14" fill="none" stroke="#d8c58f" stroke-opacity=".35" stroke-width=".04"/>`;
    s += `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx=".25" fill="none" stroke="#d8c58f" stroke-width=".09"/>`;
    s += `<text x="${r.x + r.w / 2}" y="${r.y + .8}" text-anchor="middle" font-size=".54" font-weight="700" fill="#f6ecd6" font-family="${F}">${esc(r.name)}</text>`;
    s += `<svg x="${r.x + r.w / 2 - .42}" y="${r.y + 1.0}" width=".84" height=".84" viewBox="0 0 24 24" fill="none" stroke="#d8c58f" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity=".55">${ROOM_ICON[r.id]}</svg>`;
    if (r.passage) {
      // a glowing keyhole portal in the corner, and where it leads
      const [px, py] = portal(b, r);
      s += `<g class="my-portal" data-room="${r.id}"><circle cx="${px}" cy="${py}" r=".62" fill="url(#my-portal)"/><circle cx="${px}" cy="${py}" r=".42" fill="#1a0e06" stroke="#e2a83c" stroke-width=".06"/>`
        + `<circle cx="${px}" cy="${py - .09}" r=".1" fill="#ffd98a"/><path d="M${px - .06} ${py - .02}L${px - .1} ${py + .2}h.2L${px + .06} ${py - .02}z" fill="#ffd98a"/></g>`;
      s += `<text x="${r.x + r.w / 2}" y="${r.y + r.h - .22}" text-anchor="middle" font-size=".34" font-style="italic" fill="#f0c766" font-family="${F}">tunnel to the ${esc(cast.rooms.find(q => q.id === r.passage).name)}</text>`;
    }
    for (const d of r.doors) {
      const cx = d.x, cy = d.y;
      s += `<rect x="${cx + .03}" y="${cy + .03}" width=".94" height=".94" rx=".06" fill="#6a4a30"/>`;
      if (d.y < r.y) s += `<rect x="${cx + .1}" y="${cy + .86}" width=".8" height=".13" fill="#e2b04a"/>`;
      else if (d.y >= r.y + r.h) s += `<rect x="${cx + .1}" y="${cy + .01}" width=".8" height=".13" fill="#e2b04a"/>`;
      else if (d.x < r.x) s += `<rect x="${cx + .86}" y="${cy + .1}" width=".13" height=".8" fill="#e2b04a"/>`;
      else s += `<rect x="${cx + .01}" y="${cy + .1}" width=".13" height=".8" fill="#e2b04a"/>`;
    }
  }
  return s + '</svg>';
}

// Someone took a secret passage: the tunnel blazes, a lantern glow runs through it, the pawn swirls up at the far end.
function passageFx(b, v, cell) {
  const ev = v.last, to = b.rooms.find(q => q.id === ev.to), from = to && b.rooms.find(q => q.id === to.passage);
  if (!to || !from) return;
  const NS = 'http://www.w3.org/2000/svg', fx = document.createElementNS(NS, 'svg');
  fx.setAttribute('viewBox', `0 0 ${b.w} ${b.h}`); fx.setAttribute('class', 'my-fx');
  const d = tunnelPath(b, from, to);
  fx.innerHTML = `<path d="${d}" fill="none" stroke="#ffcf6a" stroke-width=".5" stroke-linecap="round" opacity=".35" class="my-fx-glow"/>`
    + `<path d="${d}" fill="none" stroke="#fff3cf" stroke-width=".14" stroke-linecap="round" class="my-fx-line"/>`
    + `<circle r=".55" fill="url(#my-portal)" class="my-fx-orb"/><circle r=".18" fill="#fffbe8" class="my-fx-core"/>`;
  B.node.append(fx);
  const line = fx.querySelector('.my-fx-line'), len = line.getTotalLength();
  line.style.strokeDasharray = `${len}`; line.style.strokeDashoffset = `${len}`;
  B.node.querySelectorAll(`.my-portal[data-room="${from.id}"], .my-portal[data-room="${to.id}"]`).forEach(n => { n.classList.remove('lit'); void n.getBBox(); n.classList.add('lit'); });
  const orb = fx.querySelector('.my-fx-orb'), core = fx.querySelector('.my-fx-core'), t0 = performance.now(), DUR = 1300;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / DUR), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, p = line.getPointAtLength(len * e);
    for (const c of [orb, core]) { c.setAttribute('cx', p.x); c.setAttribute('cy', p.y); }
    line.style.strokeDashoffset = `${len * (1 - e)}`;
    if (k < 1) requestAnimationFrame(step);
    else { fx.classList.add('done'); setTimeout(() => fx.remove(), 900); }
  };
  requestAnimationFrame(step);
  B.arrive = { id: v.suspectOf[ev.by], until: performance.now() + 1800 }; // the pawn loop in board() adds the class
}

// A persistent board: pawns keep their DOM nodes so they glide between squares.
let B = null;
export function board(v, cell, { colors, pick, reach, sel, scale = 1 }) {
  const b = v.board, cast = v.cast;
  if (!B || B.cell !== cell || B.gid !== v.gid) {
    if (B) for (const k in B.pawns) B.pawns[k].remove();
    const node = el('div', { class: 'my-board', style: { width: b.w * cell + 'px', height: b.h * cell + 'px' }, html: boardSvg(b, cast) });
    B = { cell, gid: v.gid, node, pawns: {}, hl: el('div', { class: 'my-hls' }), pick: null };
    node.append(B.hl);
    node.addEventListener('click', (e) => {
      if (!B.pick) return;
      const rc = node.getBoundingClientRect(), fx = (e.clientX - rc.left) / rc.width * b.w, fy = (e.clientY - rc.top) / rc.height * b.h;
      let best = null, bd = 1.35;
      for (const n of B.reach) {
        const r = b.rooms.find(q => q.id === n);
        const d = r ? Math.hypot(Math.max(r.x - fx, 0, fx - r.x - r.w), Math.max(r.y - fy, 0, fy - r.y - r.h)) : Math.hypot(fx - (+n.split(',')[0] + .5), fy - (+n.split(',')[1] + .5));
        if (d < bd) { bd = d; best = n; }
      }
      if (best) B.pick(best);
    });
  }
  if (B.fxSeq === undefined) B.fxSeq = v.seq;
  else if (v.seq !== B.fxSeq) { B.fxSeq = v.seq; if (v.last && v.last.kind === 'passage') try { passageFx(b, v, cell); } catch (_) {} }
  B.pick = pick || null; B.reach = reach || [];
  B.node.classList.toggle('pickable', !!pick);
  // highlights
  const hl = [];
  for (const n of B.reach) {
    const r = b.rooms.find(q => q.id === n), on = n === sel;
    hl.push(r ? el('div', { class: `my-hl room${on ? ' sel' : ''}`, style: { left: r.x * cell + 'px', top: r.y * cell + 'px', width: r.w * cell + 'px', height: r.h * cell + 'px' } })
      : el('div', { class: `my-hl${on ? ' sel' : ''}`, style: { left: (+n.split(',')[0]) * cell + 'px', top: (+n.split(',')[1]) * cell + 'px', width: cell + 'px', height: cell + 'px' } }));
  }
  B.hl.replaceChildren(...hl);
  // pawns
  const groups = {};
  cast.suspects.forEach(s => (groups[v.pawns[s.id]] = groups[v.pawns[s.id]] || []).push(s.id));
  const ctrl = {}; for (const p of v.order) ctrl[v.suspectOf[p]] = p;
  const D = cell * .72 * scale;
  for (const s of cast.suspects) {
    let pw = B.pawns[s.id];
    if (!pw) { pw = B.pawns[s.id] = el('div', { class: 'my-pawn' }); B.node.append(pw); }
    const pos = v.pawns[s.id], list = groups[pos], i = list.indexOf(s.id), room = b.rooms.find(q => q.id === pos);
    let cx, cy;
    if (room) { cx = room.x + 1 + (i % 3) * 1.5; cy = room.y + 2.35 + Math.floor(i / 3) * .95; }
    else { const [x, y] = pos.split(',').map(Number); cx = x + .5 + (list.length > 1 ? (i - (list.length - 1) / 2) * .26 : 0); cy = y + .5 + (list.length > 1 ? (i - (list.length - 1) / 2) * .2 : 0); }
    const owner = ctrl[s.id], col = owner ? colors.get(owner) : null;
    pw.style.cssText = `left:${cx * cell - D / 2}px;top:${cy * cell - D / 2}px;width:${D}px;height:${D}px;font-size:${Math.round(D * .52)}px;background:${col || s.color};border-color:${owner ? '#fff' : s.color};opacity:${owner ? 1 : .55}`;
    const arriving = B.arrive && B.arrive.id === s.id && performance.now() < B.arrive.until;
    pw.className = `my-pawn${owner ? '' : ' npc'}${owner && owner === v.current ? ' turn' : ''}${owner && v.elim[owner] ? ' out' : ''}${arriving ? ' arrive' : ''}`;
    pw.textContent = initial(cast, s.id);
    pw.title = s.name;
  }
  return B.node;
}

export const CSS = `
.my-art { display: inline-flex; flex-shrink: 0; overflow: hidden; align-items: center; justify-content: center; }
.my-art svg { width: 100%; height: 100%; display: block; }
.my-art.suspect { border-radius: 22%; box-shadow: 0 0 0 1.5px rgba(0,0,0,.25); }
.my-art.weapon, .my-art.room { border-radius: 50%; background: rgba(var(--gold-rgb), .14); color: var(--gold); box-shadow: inset 0 0 0 1.5px rgba(var(--gold-rgb), .35); }
.my-art.weapon svg, .my-art.room svg { width: 62%; height: 62%; }
.my-art.room { color: var(--mint); background: rgba(var(--mint-rgb), .12); box-shadow: inset 0 0 0 1.5px rgba(var(--mint-rgb), .35); }
.my-board { position: relative; border-radius: 10px; overflow: hidden; box-shadow: 0 0 0 3px #d8c58f, 0 0 0 7px #2a1a10, 0 14px 30px rgba(0,0,0,.45); background: #1c130d; }
.my-portal circle:first-child { animation: my-portal 3.2s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
.my-portal.lit circle:first-child { animation: my-portal-lit 1.6s ease-out; }
@keyframes my-portal { 50% { opacity: .55; transform: scale(.85); } }
@keyframes my-portal-lit { 0% { transform: scale(1); } 30% { transform: scale(2.4); opacity: 1; } 100% { transform: scale(1); } }
.my-fx { position: absolute; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none; z-index: 4; transition: opacity .8s; }
.my-fx.done { opacity: 0; }
.my-fx-glow { animation: my-fx-glow 1.3s ease-in-out; }
@keyframes my-fx-glow { 0% { opacity: 0; } 50% { opacity: .55; } 100% { opacity: .3; } }
.my-pawn.arrive { transition: none !important; animation: my-arrive 1.7s ease-out; }
@keyframes my-arrive { 0%, 68% { opacity: 0; transform: scale(0) rotate(-200deg); } 85% { opacity: 1; transform: scale(1.35) rotate(10deg); box-shadow: 0 0 24px 10px rgba(255,210,110,.9); } 100% { transform: scale(1) rotate(0); } }
.my-board.pickable { cursor: pointer; -webkit-tap-highlight-color: transparent; }
.my-hls, .my-hl { position: absolute; pointer-events: none; }
.my-hls { left: 0; top: 0; right: 0; bottom: 0; }
.my-hl { box-sizing: border-box; background: rgba(var(--gold-rgb), .38); border: 2px solid rgba(var(--gold-rgb), .9); border-radius: 22%; animation: myglow 1.4s ease-in-out infinite; }
.my-hl.room { background: rgba(var(--gold-rgb), .16); border-radius: 8px; border-width: 3px; }
.my-hl.sel { background: rgba(255,255,255,.55); border-color: #fff; animation: none; box-shadow: 0 0 0 3px var(--gold); }
.my-hl.room.sel { background: rgba(255,255,255,.2); }
@keyframes myglow { 50% { background: rgba(var(--gold-rgb), .62); } }
.my-pawn { position: absolute; box-sizing: border-box; border: 2.5px solid #fff; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #101a16; font-weight: 800; font-family: var(--serif); text-shadow: 0 0 3px rgba(255,255,255,.55); box-shadow: 0 3px 6px rgba(0,0,0,.5); transition: left .6s ease, top .6s ease; pointer-events: none; line-height: 1; }
.my-pawn.npc { border-style: dashed; color: #fff; text-shadow: none; }
.my-pawn.turn { box-shadow: 0 0 0 3px var(--gold), 0 0 16px 4px rgba(var(--gold-rgb), .8); z-index: 3; }
.my-pawn.out { filter: grayscale(1); opacity: .45 !important; }
.my-die { width: 64px; height: 64px; border-radius: 13px; box-shadow: 0 5px 0 #c9b893, 0 8px 14px rgba(0,0,0,.35); border-width: 3px; }
`;

export function evText(e, nm, cast) {
  const c = (id) => cardInfo(cast, id).name;
  const who = nm(e.by);
  switch (e.kind) {
    case 'roll': return `${who} rolled ${e.dice[0] + e.dice[1]}`;
    case 'move': return e.room ? `${who} walked into the ${c(e.to)}` : `${who} moved`;
    case 'passage': return `${who} took the secret passage to the ${c(e.to)}`;
    case 'suggest': return `${who} suggests ${c(e.suspect)} with the ${c(e.weapon)} in the ${c(e.room)}`;
    case 'passed': return `${who} had nothing to show`;
    case 'showed': return `${who} showed ${nm(e.to)} a card`;
    case 'nodisprove': return `Nobody could disprove ${who}`;
    case 'accuse': return `${who} accuses ${c(e.suspect)} with the ${c(e.weapon)} in the ${c(e.room)}${e.ok ? ' — and is right!' : ' — wrong!'}`;
    case 'end': return `${who} ended the turn`;
    default: return '';
  }
}
