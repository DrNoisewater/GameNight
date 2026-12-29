#!/usr/bin/env node
// Puts an old TV browser (Chromium 68, what the LG CX runs) and a modern one on the same table, plays a little,
// and lists everything on the TV that sits in a different place or has a different size on the old one.
//
//   CHROME68=/path/to/chrome node tools/oldtv-diff.cjs [game ...] [--ms 4000] [--min 10] [--conc 3] [--shots] [--out dir]
//
// Rebuild first: sh tools/build-legacy.sh. Expect small text-width differences (the old browser uses other fonts).
'use strict';
const args = process.argv.slice(2); const val = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const { spawn } = require('child_process'), path = require('path'), fs = require('fs'), os = require('os');
const ROOT = path.join(__dirname, '..'), shots = args.includes('--shots');
const MS = Number(val('ms', 4000)), MIN = Number(val('min', 10)), CONC = Number(val('conc', 3)), OUT = path.resolve(val('out', path.join(os.tmpdir(), 'gn-diff')));
let games = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] || '').match(/^--(ms|min|conc|out|list|fault)$/));
if (!games.length) games = fs.readdirSync(path.join(ROOT, 'games')).map(f => f.replace(/\.js$/, ''));
process.argv.splice(2, process.argv.length, '--tvsize', '1920x1080');
const L = require('./lab.cjs'); const { chromium } = require('playwright');
setTimeout(() => { console.error('time limit reached'); process.exit(2); }, 240000).unref();
// Positions in the stage's own 1600x900 units, whatever way it was scaled.
const SNAP = `(function () { var st = document.querySelector('#stage').getBoundingClientRect(), k = 1600 / st.width, out = {}, root = document.querySelector('#game');
  (function walk(n, p, d) { for (var i = 0; i < n.children.length; i++) { var c = n.children[i]; if (c.closest('svg') && c.tagName !== 'svg') continue; var r = c.getBoundingClientRect(), key = p + '/' + i;
    var cls = typeof c.className === 'string' ? c.className.split(' ').slice(0, 2).join('.') : c.tagName; if (r.width || r.height) out[key] = [Math.round((r.left - st.left) * k), Math.round((r.top - st.top) * k), Math.round(r.width * k), Math.round(r.height * k), cls, (c.textContent || '').trim().slice(0, 24), c.children.length, getComputedStyle(c).transform !== 'none' ? 1 : 0];
    if (d < 9) walk(c, key, d + 1); } })(root, '', 0); return JSON.stringify(out); })()`;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const port = await L.freePort(), base = `http://localhost:${port}`;
  const srv = L.track(spawn(process.execPath, [path.join(ROOT, 'server.js')], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'ignore'] }));
  await new Promise(r => srv.stdout.on('data', d => /running on port/.test(String(d)) && r()));
  const post = async (u, b) => (await fetch(base + u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).json();
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), result = {};
  const one = async (game) => {
    const mod = require(path.join(ROOT, 'games', game + '.js')), n = Math.min(Math.max(2, mod.minPlayers || 2), mod.maxPlayers || 2, 4); let old;
    const pages = [];
    try {
      const { code, tvToken } = await post('/api/rooms', {}), pids = [];
      for (let i = 0; i < n; i++) pids.push((await post(`/api/rooms/${code}/join`, { name: ['Samantha', 'Alexander', 'Jo', 'Kimberly'][i], kind: 'phone', host: i === 0 })).pid);
      old = await L.oldBrowser(); const tvs = [await old.page(), await L.newPage(browser, { viewport: { width: 1920, height: 1080 } })];
      for (const t of tvs) { await t.init(`localStorage.setItem('gn.tv', ${JSON.stringify(JSON.stringify({ code, tvToken }))});`); await t.goto(`${base}/tv.html?gfx=low`); pages.push(t); }
      const phones = []; for (const pid of pids) { const p = await L.newPage(browser, { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true }); pages.push(p); await p.init(`localStorage.setItem('gn.pid.${code}', '${pid}'); localStorage.setItem('gn.lastRoom', '${code}');`); await p.goto(`${base}/play.html?room=${code}`); phones.push(p); }
      await post(`/api/rooms/${code}/action`, { tvToken, action: { type: 'start', game } });
      const found = {}; let total = 0, compared = 0; await L.sleep(1500);
      if (val('fault')) await tvs[0].eval(val('fault')); // plant a fault to prove the comparison notices
      for (let round = 0; round < 2; round++) {
        const end = Date.now() + MS;
        if (round) while (Date.now() < end) { for (const p of phones) await p.eval(L.MONKEY).catch(() => 0); await L.sleep(250); }
        await L.sleep(1800); // let animations settle on both
        const [a, b] = (await Promise.all(tvs.map(t => t.eval(SNAP)))).map(JSON.parse);
        for (const [k, o] of Object.entries(b)) { const m = a[k]; total++; if (!m || m[4] !== o[4] || m[5] !== o[5]) continue; compared++; const d = [0, 1, 2, 3].map(i => m[i] - o[i]);
          if (Math.max(...d.map(Math.abs)) >= MIN && !m[7]) { const parent = found[k.replace(/\/\d+$/, '')]; if (parent && [0, 1].every(i => Math.abs(parent.d[i] - d[i]) < 3) && Math.abs(d[2]) < MIN && Math.abs(d[3]) < MIN) { found[k] = { d, quiet: true }; continue; } found[k] = { d, cls: o[4], t: o[5], now: o.slice(0, 4) }; } }
        if (shots) for (const [i, w] of [[0, 'old'], [1, 'new']]) await tvs[i].shot(path.join(OUT, `${game}-${w}-${round}.png`));
      }
      const seen = new Set(); result[game] = Object.values(found).filter(f => !f.quiet).filter(f => { const s = f.cls + f.d; if (seen.has(s)) return false; seen.add(s); return true; }); result[game].n = `${compared} of ${total} compared`;
    } catch (e) { result[game] = { failed: e.message }; }
    finally { for (const p of pages) await p.close().catch(() => {}); old?.close(); }
  };
  const q = [...games]; await Promise.all(Array.from({ length: CONC }, async () => { while (q.length) await one(q.shift()); }));
  await browser.close();
  for (const [g, r] of Object.entries(result)) { if (r.failed) { console.log(`${g}: FAILED ${r.failed}`); continue; } console.log(`${g}: ${r.length ? r.length + ' differences' : 'same'} (${r.n})`); for (const f of r.slice(0, Number(val('list', 8)))) console.log(`   ${f.cls || '?'} "${f.t}" old-new x${f.d[0]} y${f.d[1]} w${f.d[2]} h${f.d[3]} (now ${f.now})`); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
