// Gives Blender everything it needs about a hole, straight from the game's own rules.
//   node tools/golf/export.js <course> <holeId>          -> hole JSON (with walls worked out)
//   node tools/golf/export.js heights <course> <holeId>  <- stdin [[surfaceIndex|-1, x, z], ...] -> [y, ...]   (-1 = highest ground, null if none)
'use strict';
const P = require('../../public/js/golf/physics'), G = require('../../lib/golf');
const a = process.argv.slice(2), hs = a[0] === 'heights'; if (hs) a.shift();
const c = G.byId[a[0]], i = c ? c.holes.findIndex(h => h.id === a[1]) : -1;
if (i < 0) { console.error(`No hole ${a.join(' ')}. Have: ${G.COURSES.map(c => c.id + ': ' + c.holes.map(h => h.id).join(' ')).join(' | ')}`); process.exit(1); }
const H = G.hole(a[0], i);
if (!hs) process.stdout.write(JSON.stringify({ ...H, course: a[0], index: i, K: P.K, rest: H.movers.map(m => P.moverPose(m, 0)) }));
else { let s = ''; process.stdin.on('data', d => { s += d; }).on('end', () => process.stdout.write(JSON.stringify(JSON.parse(s).map(([k, x, z]) => (k < 0 ? P.groundAt(H, x, z)?.y ?? null : P.shapeY(H.surfaces[k], x, z)))))); }
