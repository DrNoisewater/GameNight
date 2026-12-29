#!/usr/bin/env node
// Compares how much work a frame is:  node tools/golf/bench.js [course hole]...      (default: every built hole)
// Runs the TV view on a processor pretending to be a graphics chip, so the numbers are far slower than any real screen: use them only to
// compare holes and versions with each other. "script" is JavaScript time per frame with the processor slowed 6x, about a TV's speed; keep it under 5 ms.
'use strict';
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const P = require('../../public/js/golf/physics'), G = require('../../lib/golf'), args = process.argv.slice(2), port = 8300 + (process.pid % 600);
const built = (c, h) => fs.existsSync(path.join(__dirname, `../../public/golf/${c}/${h}.bin`)), list = args.length ? args.reduce((l, a, i) => (i % 2 ? l[l.length - 1].push(a) : l.push([a]), l), []) : G.COURSES.flatMap(c => c.holes.filter(h => built(c.id, h.id)).map(h => [c.id, h.id]));
const { chromium } = require('playwright');
(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '../../server.js')], { env: { ...process.env, PORT: port }, stdio: 'ignore' }); await new Promise(r => setTimeout(r, 700));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    for (const [course, id] of list) for (const look of ['lite', 'full']) {
      const i = G.byId[course].holes.findIndex(h => h.id === id), H = G.hole(course, i), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), base = `http://127.0.0.1:${port}`, st = fs.statSync(path.join(__dirname, `../../public/golf/${course}/${id}.bin`));
      p.on('pageerror', e => console.log('ERROR', e.message)); p.on('console', m => m.type() === 'error' && console.log('ERROR', m.text())); await p.route('**/__bench*', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0"><div id="h" style="position:fixed;inset:0"></div>' })); await p.goto(`${base}/__bench?golf=${look}`);
      const tee = { x: H.tee[0], y: H.teeY, z: H.tee[1], strokes: 0, started: true }, view = { order: ['p', 'q', 'r', 's'], current: 'p', phase: 'aim', balls: { p: tee, q: { ...tee, started: false }, r: { ...tee, started: false }, s: { ...tee, started: false } }, epoch: Date.now(), aim: P.guideAngle(H, tee.x, tee.z), hole: { id }, world: { dir: `/golf/${course}/`, id, i, v: st.mtimeMs | 0 } };
      const load = await p.evaluate(async (view) => { localStorage.setItem('gn.golf.q', '1'); const t = performance.now(), { createStage } = await import('/js/golf/stage.js'); window.S = await createStage(document.getElementById('h')); S.on = (t, x) => t === 'error' && console.error(x.message); S.update(view, { players: new Map() }); S.aim({ a: view.aim, p: .5 }); while (!S.stats.ready) await new Promise(r => setTimeout(r, 20)); return performance.now() - t; }, view);
      const cdp = await p.context().newCDPSession(p);
      const picture = await p.evaluate(() => { S._debug.finish(); const t = performance.now(); let n = 0; while (performance.now() - t < 2500) { S._debug.draw(.016); S._debug.finish(); n++; } return (performance.now() - t) / n; });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
      const script = await p.evaluate(async () => { let s = 0; for (let n = 0; n < 24; n++) { await new Promise(r => setTimeout(r, 15)); S._debug.finish(); const t = performance.now(); S.aim({ a: n * .01 }); S._debug.draw(.016); s += performance.now() - t; } return s / 24; });
      const st2 = await p.evaluate('S.stats'); console.log(`${course} ${id} ${look}: picture ${picture.toFixed(0)} ms at ${st2.w}x${st2.h}, script ${script.toFixed(1)} ms, ready in ${(load / 1000).toFixed(1)} s, ${st2.calls} draws, ${st2.triangles} triangles`); await p.close();
    }
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
