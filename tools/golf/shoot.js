#!/usr/bin/env node
// Photographs a built hole through the real TV view:
//   node tools/golf/shoot.js <course> <holeId> <outDir> [views...]     views: tee over cup top card, or x,y,z,lx,ly,lz (camera, look-at); add @<seconds> to pick the obstacle time
// Runs the game server on a spare port and a headless browser; prints draw calls and triangles.
'use strict';
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const P = require('../../public/js/golf/physics'), G = require('../../lib/golf');
const [course, id, out, ...views] = process.argv.slice(2), c = G.byId[course], i = c.holes.findIndex(h => h.id === id), H = G.hole(course, i), port = 8300 + (process.pid % 600);
const { chromium } = require('playwright');
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const srv = spawn(process.execPath, [path.join(__dirname, '../../server.js')], { env: { ...process.env, PORT: port }, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 700));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), base = `http://127.0.0.1:${port}`; const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.route('**/__shoot', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0;background:#000"><div id="h" style="position:fixed;inset:0"></div>' }));
    await p.goto(base + '/__shoot');
    const st = fs.statSync(path.join(__dirname, `../../public/golf/${course}/${id}.bin`)), tee = { x: H.tee[0], y: H.teeY, z: H.tee[1], strokes: 0, started: true }, near = { x: H.cup[0] + 1.1, y: H.cupY, z: H.cup[1] + 1.4, strokes: 1, started: true };
    const view = { order: ['p', 'q'], current: 'p', phase: 'aim', balls: { p: tee, q: near }, epoch: 0, aim: P.guideAngle(H, tee.x, tee.z), hole: { id }, world: { dir: `/golf/${course}/`, id, i, v: st.mtimeMs | 0 } };
    await p.evaluate(async (view) => {
      localStorage.setItem('gn.golf.q', '1'); const { createStage } = await import('/js/golf/stage.js'); window.S = await createStage(document.getElementById('h')); S.on = (t, x) => { if (t === 'error') console.error(x.message); };
      window.V = view; S.update(view, { players: new Map([['p', { color: '#3b7dd9' }], ['q', { color: '#d9573b' }]]) }); S.aim({ a: view.aim, p: .45 });
    }, view);
    await p.waitForFunction('S.stats.ready', null, { timeout: 60000 });
    const xs = H.surfaces.flatMap(s => s.poly), x0 = Math.min(...xs.map(q => q[0])), x1 = Math.max(...xs.map(q => q[0])), z0 = Math.min(...xs.map(q => q[1])), z1 = Math.max(...xs.map(q => q[1])), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sp = Math.max(x1 - x0, z1 - z0), a = view.aim;
    const cams = { tee: [tee.x - Math.sin(a) * 2.9, tee.y + 1.5, tee.z + Math.cos(a) * 2.9, tee.x + Math.sin(a) * 2.4, tee.y, tee.z - Math.cos(a) * 2.4], over: [cx + sp * .35, sp * .55, cz + sp * .8, cx, 0, cz], cup: [H.cup[0] + 2.2, H.cupY + 1.7, H.cup[1] + 3, H.cup[0], H.cupY, H.cup[1]], top: [cx, sp * 1.3, cz + .5, cx, 0, cz], card: [cx - sp * .75, sp * .42, cz + sp * .3, cx, 0, cz] };
    for (const [n, spec] of (views.length ? views : ['tee', 'over', 'cup']).entries()) {
      const [v, at] = spec.split('@'), k = cams[v] || v.split(',').map(Number);
      await p.evaluate(([k, at]) => { V.epoch = Date.now() - at * 1000; for (let j = 0; j < 14; j++) S._debug.draw(.05); S._debug.setCam(k.slice(0, 3), k.slice(3)); }, [k, Number(at || 1)]);
      await p.evaluate(() => new Promise(r => { S._debug.draw = () => {}; const c = document.querySelector('canvas'); r(c.width); }));
      const png = await p.evaluate(([k]) => { S._debug.setCam(k.slice(0, 3), k.slice(3)); return document.querySelector('canvas').toDataURL('image/png').split(',')[1]; }, [k]);
      const f = path.join(out, `${id}-${cams[v] ? v : 'cam' + n}.png`); fs.writeFileSync(f, Buffer.from(png, 'base64')); console.log(f);
    }
    console.log(JSON.stringify(await p.evaluate('S.stats'))); if (errs.length) console.log('ERRORS:\n' + [...new Set(errs)].slice(0, 6).join('\n').slice(0, 3000));
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
