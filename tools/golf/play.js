#!/usr/bin/env node
// Robots play Mini Golf for real, through the server, while the TV page is photographed. Reports page errors, frame cost and which
// graphics mode was used. Good for checking a course end to end, and on the old LG's browser (see tools/lab.cjs for CHROME68).
//   node tools/golf/play.js [course ...] [--tv old|new] [--webgl1] [--holes preview|9|...] [--shots 6] [--each 1 (a picture of every hole)] [--out dir] [--size 1280x720]
'use strict';
const { spawn } = require('child_process'), path = require('path'), fs = require('fs'), os = require('os');
const argv = process.argv.slice(2), opt = {}, courses = [];
for (let i = 0; i < argv.length; i++) argv[i] === '--webgl1' ? (opt.webgl1 = true) : argv[i].startsWith('--') ? (opt[argv[i].slice(2)] = argv[++i]) : courses.push(argv[i]);
const [W, H] = (opt.size || '1280x720').split('x').map(Number);
process.argv = [process.argv[0], process.argv[1], '--tvsize', `${W}x${H}`]; // lab.cjs reads its window size from here
const ROOT = path.join(__dirname, '..', '..'), lab = require('../lab.cjs'), { chromium } = require('playwright');
const P = require(path.join(ROOT, 'public/js/golf/physics')), G = require(path.join(ROOT, 'lib/golf')), sleep = lab.sleep;
const out = path.resolve(opt.out || path.join(os.tmpdir(), 'gn-golf')), most = Number(opt.shots || 6);
if (!courses.length) courses.push(...G.COURSES.map(c => c.id));

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const port = await lab.freePort(), base = `http://localhost:${port}`;
  const srv = lab.track(spawn(process.execPath, [path.join(ROOT, 'server.js')], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] }));
  await new Promise(r => srv.stdout.on('data', d => { if (/running on port/.test(String(d))) r(); }));
  const post = async (url, body) => { const r = await fetch(base + url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.status); return j; };
  const old = opt.tv === 'old' ? await lab.oldBrowser() : null, browser = old || await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const { code, tvToken } = await post('/api/rooms', {}), pids = [];
  for (const [i, name] of ['Samantha', 'Alexander'].entries()) pids.push((await post(`/api/rooms/${code}/join`, { name, kind: 'phone', host: !i })).pid);
  const act = (pid, action) => post(`/api/rooms/${code}/action`, { pid, action });
  const tv = old ? await old.page() : await lab.newPage(browser, { viewport: { width: W, height: H } });
  // The page tells us which graphics mode it got, and hands over every state it receives.
  await tv.init(`localStorage.setItem('gn.tv', ${JSON.stringify(JSON.stringify({ code, tvToken }))}); localStorage.setItem('gn.golf.q', '0.5'); (function () { var g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k) { var c = g.apply(this, arguments); if (c && /webgl/.test(k)) window.__gl = k; return c; }; var E = EventSource; window.EventSource = function (u) { var s = new E(u); s.addEventListener('message', function (e) { var m = JSON.parse(e.data); if (m.type === 'state') window.__view = m.view; }); return s; }; })();`);
  await tv.goto(`${base}/tv.html?gfx=low${opt.webgl1 ? '&webgl=1' : ''}`);
  const view = async () => JSON.parse(await tv.eval('JSON.stringify(window.__view || null)'));
  const until = async (ok, ms = 20000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(120)) { const v = await view(); if (v && ok(v)) return v; } return view(); };
  let bad = false;
  for (const course of courses) {
    const shot = (n) => tv.shot(path.join(out, `${course}-${n}.png`));
    try {
      await act(pids[0], { type: 'start', game: 'minigolf', options: { course, length: opt.holes || 'preview' } });
      await sleep(5000); await shot('1-intro'); await act(pids[0], { type: 'next' }).catch(() => {});
      let n = 0, holes = new Set(), seen = new Set(), results = [];
      while (n < most) {
        const v = await until(x => x.phase === 'aim' || x.phase === 'card' || x.finished || x.phase === 'intro');
        if (!v || v.finished) break;
        if (v.phase !== 'aim') { if (v.phase === 'card' && holes.size === 1) { await sleep(600); await shot('4-card'); } await act(pids[0], { type: 'next' }).catch(() => {}); await sleep(300); continue; }
        const hole = G.hole(course, v.nums[v.hole.at] - 1), ball = v.balls[v.current], at = (Date.now() - v.epoch) / 1000 + 1.2; let best = null;
        for (let k = 0; k < 250; k++) { const a = v.aim + (Math.random() - .5) * 1.2, p = .1 + Math.random() * .9, r = P.simulate(hole, ball, a, p, at), s = r.result === 'cup' ? 0 : r.result === 'rest' ? 1 + Math.hypot(r.end.x - hole.cup[0], r.end.z - hole.cup[1]) : 99; if (!best || s < best.s) best = { a, p, s }; }
        for (let k = 0; k <= 10; k++) { await post(`/api/rooms/${code}/live`, { pid: v.current, data: { a: best.a, p: best.p * k / 10 } }); await sleep(30); }
        if (n === 0) { await sleep(700); await shot('2-aim'); }
        await act(v.current, { type: 'putt', a: best.a, p: best.p }); n++; holes.add(v.hole.id);
        if (n === 1) { await sleep(1300); await shot('3-roll'); } else if (opt.each && !seen.has(v.hole.id)) { await sleep(1300); await shot(v.hole.id); }
        seen.add(v.hole.id);
        results.push((await until(x => x.phase !== 'roll')).shot?.result);
      }
      const v = await view(); if (v?.finished) { await sleep(900); await shot('5-end'); }
      console.log(`${course}: ${await tv.eval('window.__gl')} · ${holes.size} hole(s), ${n} shots (${results.join(' ')}) · ${v.finished ? 'finished' : v.phase}`);
      await act(pids[0], { type: 'lobby' }); await sleep(700);
      const left = await tv.eval(`!!document.getElementById('golf3d') || document.body.classList.contains('golf-full')`); if (left) { bad = true; console.log(`${course}: 3D view was left behind after the game`); }
    } catch (e) { bad = true; console.log(`${course}: FAILED ${e.message.slice(0, 300)}`); }
  }
  if (tv.errors.length) { bad = true; console.log('page errors:', [...new Set(tv.errors)].slice(0, 8)); }
  console.log(`pictures in ${out}`); await browser.close(); srv.kill(); process.exit(bad ? 1 : 0);
})();
