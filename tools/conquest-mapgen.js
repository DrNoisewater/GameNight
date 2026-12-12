// Generates public/js/games/conquest-map.js (the Conquest map: 36 territories, 6 regions).
// Run: node tools/conquest-mapgen.js   The server and both renderers read that one file.
'use strict';
const fs = require('fs'), path = require('path');

const GRID = [
  'AAABBBCCC',
  'ADDDBBCCC',
  'ADDFBEEEE',
  'ADFFFFFEE',
];
const REGIONS = {
  A: { name: 'Embermark', tint: '#6b4a38', names: ['Emberfall', 'Ash Fields', 'Kiln Ridge', 'Slag Hollow', 'Coal Haven', 'Soot Cove'] },
  B: { name: 'Glassmere', tint: '#3a5f78', names: ['Frostmere', 'Lantern Bay', 'Prism Keep', 'Mirror Lake', 'Shard Pass', 'Clearwater'] },
  C: { name: 'Highmoor', tint: '#566b3d', names: ['Windcrest', 'Eagle Tor', 'Stormhold', 'Heather Dale', 'Raven Fell', 'Cairn Gate'] },
  D: { name: 'Thornwood', tint: '#2f6a58', names: ['Briar Glen', 'Fern Hollow', 'Oakheart', 'Mossway', 'Thorn Gate', 'Willow End'] },
  E: { name: 'Sunspire', tint: '#85683a', names: ['Amber Dune', 'Mirage', 'Sand Fort', 'Oasis', 'Sun Gate', 'Scorch'] },
  F: { name: 'Saltreach', tint: '#6a4b72', names: ['Tide Mark', 'Brine Quay', 'Reef Point', 'Pearl Sound', 'Kelp Shore', 'Gull Rock'] },
};
const W = 1000, H = 540, X0 = 30, Y0 = 26;
const R = GRID.length, C = GRID[0].length;
const CW = (W - 2 * X0) / C, CH = (H - 2 * Y0) / R;

let seed = 20261211;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const j = (a) => (rnd() * 2 - 1) * a;

// Lattice vertices.
const P = [];
for (let r = 0; r <= R; r++) { P[r] = []; for (let c = 0; c <= C; c++) {
  let x = X0 + c * CW, y = Y0 + r * CH;
  const edgeX = c === 0 || c === C, edgeY = r === 0 || r === R;
  x += edgeX ? j(3) : j(CW * 0.2); y += edgeY ? j(3) : j(CH * 0.2);
  P[r][c] = [x, y];
} }
// Wiggly mid-points on every lattice edge.
const midH = [], midV = []; // midH[r][c]: edge (r,c)-(r,c+1); midV[r][c]: edge (r,c)-(r+1,c)
for (let r = 0; r <= R; r++) { midH[r] = []; for (let c = 0; c < C; c++) { const a = P[r][c], b = P[r][c + 1]; midH[r][c] = [(a[0] + b[0]) / 2 + j(CW * 0.06), (a[1] + b[1]) / 2 + (r === 0 || r === R ? j(4) : j(CH * 0.14))]; } }
for (let r = 0; r < R; r++) { midV[r] = []; for (let c = 0; c <= C; c++) { const a = P[r][c], b = P[r + 1][c]; midV[r][c] = [(a[0] + b[0]) / 2 + (c === 0 || c === C ? j(4) : j(CW * 0.14)), (a[1] + b[1]) / 2 + j(CH * 0.06)]; } }

// Territories, numbered row by row.
const idx = []; const T = [];
const counts = {};
for (let r = 0; r < R; r++) { idx[r] = []; for (let c = 0; c < C; c++) {
  const g = GRID[r][c]; counts[g] = counts[g] || 0;
  const id = T.length; idx[r][c] = id;
  const ring = [P[r][c], midH[r][c], P[r][c + 1], midV[r][c + 1], P[r + 1][c + 1], midH[r + 1][c], P[r + 1][c], midV[r][c]];
  let cx = 0, cy = 0; for (const p of ring) { cx += p[0]; cy += p[1]; } cx /= ring.length; cy /= ring.length;
  const pts = ring.map(p => [cx + (p[0] - cx) * 0.935, cy + (p[1] - cy) * 0.925]);
  T.push({ id, name: REGIONS[g].names[counts[g]++], region: g, r, c, pts: pts.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]), cx: Math.round(cx * 10) / 10, cy: Math.round(cy * 10) / 10, adj: [] });
} }
// Edges between neighbouring cells.
const edges = []; // {a, b, line:[p,m,p]}
for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
  if (c + 1 < C) edges.push({ a: idx[r][c], b: idx[r][c + 1], line: [P[r][c + 1], midV[r][c + 1], P[r + 1][c + 1]] });
  if (r + 1 < R) edges.push({ a: idx[r][c], b: idx[r + 1][c], line: [P[r + 1][c], midH[r + 1][c], P[r + 1][c + 1]] });
}
const links = [], walls = [], gates = [];
const cross = {};
for (const e of edges) {
  const ra = T[e.a].region, rb = T[e.b].region;
  if (ra === rb) { links.push([e.a, e.b]); continue; }
  const k = [ra, rb].sort().join('');
  (cross[k] = cross[k] || []).push(e);
}
for (const k of Object.keys(cross).sort()) {
  const list = cross[k]; const open = new Set();
  open.add(0); if (list.length >= 3) open.add(list.length - 1);
  if (list.length >= 5) open.add(2);
  list.forEach((e, i) => {
    const line = e.line.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
    if (open.has(i)) { links.push([e.a, e.b]); gates.push({ a: e.a, b: e.b, at: line[1] }); } else walls.push({ a: e.a, b: e.b, line });
  });
}
// Sea routes wrap the world left-right.
const sea = [[idx[0][0], idx[0][C - 1]], [idx[R - 1][0], idx[R - 1][C - 1]]];
for (const [a, b] of sea) links.push([a, b]);
for (const [a, b] of links) { T[a].adj.push(b); T[b].adj.push(a); }
T.forEach(t => t.adj.sort((x, y) => x - y));

// Region bonuses: 2 + number of outside links (cheap to hold = small), rounded into a tidy range.
const regions = Object.keys(REGIONS).map(k => {
  const members = T.filter(t => t.region === k).map(t => t.id);
  const ext = new Set(); for (const m of members) for (const n of T[m].adj) if (T[n].region !== k) ext.add(n);
  return { id: k, name: REGIONS[k].name, tint: REGIONS[k].tint, members, exits: ext.size };
});
const bonusOf = (e) => e <= 4 ? 4 : e <= 5 ? 3 : 2; // fewer ways in = easier to hold = bigger bonus
regions.forEach(g => { g.bonus = bonusOf(g.exits); });

const MAP = { w: W, h: H, territories: T.map(({ r, c, ...t }) => t), regions, walls, gates, sea };
const out = path.join(__dirname, '..', 'public', 'js', 'games', 'conquest-map.js');
fs.writeFileSync(out, '// Generated by tools/conquest-mapgen.js. Do not edit by hand.\nexport const MAP = ' + JSON.stringify(MAP) + ';\n');
console.log('wrote', out, 'territories', T.length, 'links', links.length, 'gates', gates.length);
console.log(regions.map(g => `${g.id} ${g.name} exits=${g.exits} bonus=${g.bonus}`).join('\n'));
