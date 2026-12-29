#!/usr/bin/env node
// Test-plays holes: node tools/golf/check.js [course] [holeId] [--svg out.svg]
// Fires thousands of shots, then lets a decent (not perfect) robot golfer play, and reports anything odd.
'use strict';
const fs = require('fs');
const P = require('../../public/js/golf/physics');
const G = require('../../lib/golf');
const args = process.argv.slice(2), svgAt = args.indexOf('--svg');
const svgOut = svgAt >= 0 ? args.splice(svgAt, 2)[1] : null;
const [courseId, holeId] = args;
// Several holes: one process each, as many at a time as there are processor cores.
const list = G.COURSES.filter(c => !courseId || c.id === courseId).flatMap(c => c.holes.filter(h => !holeId || h.id === holeId).map(h => [c.id, h.id]));
if (list.length > 1) {
  const { execFile } = require('child_process'); let next = 0;
  const run = () => { const j = list[next++]; if (j) execFile(process.execPath, [__filename, ...j], (e, out) => { process.stdout.write(out); if (e) process.exitCode = 1; run(); }); };
  for (let i = 0; i < Math.max(1, require('os').cpus().length); i++) run();
} else main();

function main() {
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
let bad = 0;

for (const c of G.COURSES) {
  if (courseId && c.id !== courseId) continue;
  c.holes.forEach((h, i) => {
    if (holeId && h.id !== holeId) return;
    const H = G.hole(c.id, i), T = Math.max(1, ...H.movers.map(P.moverPeriod)), notes = [], tee = { x: h.tee[0], y: H.teeY, z: h.tee[1] };
    // 1. random shots from the tee and from wherever they end up
    const tally = {}, rails = {}; let from = tee, longest = 0, slow = 0, worst = 0, bytes = 0; const rests = [], outs = [];
    for (let n = 0; n < 1000; n++) {
      const a = n % 3 ? P.guideAngle(H, from.x, from.z) + (rnd() - 0.5) * 1.2 : rnd() * Math.PI * 2, t0 = process.hrtime.bigint();
      const r = P.simulate(H, from, a, rnd(), rnd() * T), ms = Number(process.hrtime.bigint() - t0) / 1e6;
      worst = Math.max(worst, ms); slow += ms; longest = Math.max(longest, r.dur); bytes = Math.max(bytes, JSON.stringify(r.path).length);
      tally[r.result] = (tally[r.result] || 0) + 1;
      for (const e of r.events) if (e[1].startsWith('rail:')) rails[e[1]] = (rails[e[1]] || 0) + 1;
      if (![r.end.x, r.end.y, r.end.z].every(Number.isFinite)) notes.push('NaN position');
      if (r.result === 'rest') { rests.push(r.end); const g = P.groundAt(H, r.end.x, r.end.z, r.end.y + 0.1); if (!g || Math.abs(g.y - r.end.y) > 0.05) notes.push(`rests in mid-air at ${r.end.x.toFixed(1)},${r.end.z.toFixed(1)}`); }
      if (r.result === 'out') outs.push(`${r.lastSafe.x.toFixed(1)},${r.lastSafe.z.toFixed(1)}`);
      if (r.dur >= P.K.maxTime * 1000 - 50) notes.push(`a shot ran out of time near ${r.end.x.toFixed(1)},${r.end.z.toFixed(1)}`);
      from = r.result === 'rest' && rnd() < 0.8 ? r.end : tee;
    }
    if (!h.hazards.length && tally.out > 15) notes.push(`${tally.out}/1000 shots leave the course: look for a missing wall near ${[...new Set(outs)].slice(0, 8).join(' | ')}`);
    for (const q of H.rails) if (!rails[`rail:${q.id}`]) notes.push(`nobody ever reached "${q.id}"`);
    // 2. robot golfers: try a few shots in their head, pick the one that ends nearest along the route, then wobble like a person
    const route = [h.tee, ...(h.guide || []), h.cup];
    const left = (x, z) => { let b = [1e9, 0]; for (let k = 0; k + 1 < route.length; k++) { const s = P.segDist(x, z, ...route[k], ...route[k + 1]); let d = Math.hypot(route[k + 1][0] - s.px, route[k + 1][1] - s.pz); for (let m = k + 1; m + 1 < route.length; m++) d += Math.hypot(route[m + 1][0] - route[m][0], route[m + 1][1] - route[m][1]); if (s.d < b[0] - 1e-6) b = [s.d, d + s.d]; } return b[1]; };
    const scores = []; let aces = 0;
    for (let g = 0; g < 24; g++) {
      let b = tee, k = 0;
      while (k < 8) {
        k++; const t = rnd() * T; let best = null;
        for (let n = 0; n < 40; n++) {
          const a = P.guideAngle(H, b.x, b.z) + (rnd() - 0.5) * (n % 4 ? 0.7 : 3), p = 0.08 + rnd() * 0.85, r = P.simulate(H, b, a, p, t);
          const v = r.result === 'cup' ? -1 : r.result === 'rest' ? left(r.end.x, r.end.z) : 99;
          if (!best || v < best.v) best = { v, a, p };
        }
        const r = P.simulate(H, b, best.a + (rnd() - 0.5) * 0.05, best.p * (1 + (rnd() - 0.5) * 0.1), t + (rnd() - 0.5) * 0.2);
        if (r.result === 'cup') break;
        if (r.result === 'rest') b = r.end; else k++;
      }
      scores.push(Math.min(k, 8)); if (k === 1) aces++;
    }
    const avg = scores.reduce((a, b) => a + b) / scores.length;
    if (scores.every(s => s >= 8)) notes.push('the robot never finished: is the cup reachable?');
    if (Math.abs(avg - h.par) > 1.1) notes.push(`par ${h.par} looks off: robots average ${avg.toFixed(1)}`);
    if (longest > 13000) notes.push(`longest shot ${(longest / 1000).toFixed(1)}s feels slow`);
    const uniq = [...new Set(notes)]; bad += uniq.length;
    console.log(`${c.id} ${h.id} "${h.name}" par ${h.par}: robots avg ${avg.toFixed(2)} (aces ${aces}/24) | shots ${JSON.stringify(tally)} ${JSON.stringify(rails)} | longest ${(longest / 1000).toFixed(1)}s, compute avg ${(slow / 1000).toFixed(1)}ms max ${worst.toFixed(0)}ms, path ≤${(bytes / 1024).toFixed(1)}KB, walls ${H.segs.length}`);
    for (const n of uniq.slice(0, 8)) console.log('   ! ' + n);
    if (svgOut) fs.writeFileSync(svgOut, svg(H, rests));
  });
}
process.exitCode = bad ? 1 : 0;
}

function svg(H, rests) {
  const all = H.surfaces.flatMap(s => s.poly), x0 = Math.min(...all.map(p => p[0])) - 2, x1 = Math.max(...all.map(p => p[0])) + 2, z0 = Math.min(...all.map(p => p[1])) - 2, z1 = Math.max(...all.map(p => p[1])) + 2;
  const col = { felt: '#3f9a5a', sand: '#e0c27a', wood: '#b07b45', stone: '#8d93a0', ice: '#bfe6f5', mud: '#6b4a2f' };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${z0} ${x1 - x0} ${z1 - z0}" width="${(x1 - x0) * 40}" height="${(z1 - z0) * 40}"><rect x="${x0}" y="${z0}" width="100%" height="100%" fill="#1d2733"/>`
    + [...H.surfaces].reverse().map(s => `<polygon points="${s.poly.map(p => p.join()).join(' ')}" fill="${col[s.mat]}"/>`).join('')
    + H.segs.map(w => `<line x1="${w.ax}" y1="${w.az}" x2="${w.bx}" y2="${w.bz}" stroke="${w.kind === 'riser' ? '#f80' : '#fff'}" stroke-width=".18" stroke-linecap="round"/>`).join('')
    + rests.map(r => `<circle cx="${r.x}" cy="${r.z}" r=".05" fill="#0008"/>`).join('')
    + H.movers.map(m => [0, .25, .5, .75].map(u => { const p = P.moverPose(m, u * (P.moverPeriod(m) || 1)), a = 2 * Math.atan2(p.q[1], p.q[3]) * -180 / Math.PI; return `<g transform="translate(${p.p[0]} ${p.p[2]}) rotate(${a})" fill="#d33" opacity=".45">` + m.parts.map(q => { const [ax, , az] = q.at || [0, 0, 0]; return q.box ? `<rect x="${ax - q.box[0]}" y="${az - q.box[2]}" width="${2 * q.box[0]}" height="${2 * q.box[2]}"/>` : `<circle cx="${ax}" cy="${az}" r="${q.cyl ? q.cyl[0] : q.sph}"/>`; }).join('') + '</g>'; }).join('')).join('')
    + H.rails.map(q => `<circle cx="${q.entry[0]}" cy="${q.entry[2]}" r="${q.r}" fill="none" stroke="#ff0" stroke-width=".06"/><polyline points="${q.path.map(p => `${p[0]},${p[2]}`).join(' ')}" fill="none" stroke="#ff0" stroke-width=".06" stroke-dasharray=".2"/>`).join('')
    + `<circle cx="${H.tee[0]}" cy="${H.tee[1]}" r=".15" fill="#fff"/><circle cx="${H.cup[0]}" cy="${H.cup[1]}" r=".2" fill="#000"/></svg>`;
}
