#!/usr/bin/env node
// Plays games by itself on a TV page and phones, then reports what a person would complain about:
// text that is cut off, phone screens that need scrolling, blocks that jump, and how long the TV takes to draw.
//
//   node tools/lab.cjs [game ...] [--tv old|new] [--device iphone|small|ipad|ipadland|ipadsafari] [--players N] [--ms 12000]
//                      [--shots 3] [--out dir] [--opt key=value] [--tvsize 1920x1080] [--slow 4] [--conc 2] [--bots] [--audit-only]
//
// --tv old drives a real Chromium 68 (what the LG CX runs) over CDP and needs its path in $CHROME68:
//   curl -O https://commondatastorage.googleapis.com/chromium-browser-snapshots/Linux_x64/561732/chrome-linux.zip
// and a fresh `sh tools/build-legacy.sh` (rebuild after every change you want to see on the old TV).
// Screenshots: <out>/<game>-tv-<n>.png and <out>/<game>-p1-<n>.png. Full report: <out>/report-<tv>-<device>.json.
'use strict';
const { spawn } = require('child_process');
const path = require('path'), net = require('net'), fs = require('fs'), os = require('os');
const { chromium, devices } = require('playwright');
const ROOT = path.join(__dirname, '..');

const argv = process.argv.slice(2);
const FLAGS = new Set(['bots', 'audit-only']);
const opts = {}, multi = []; let games = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) { const k = argv[i].slice(2); if (FLAGS.has(k)) opts[k] = true; else if (k === 'opt') multi.push(argv[++i]); else opts[k] = argv[++i]; } else games.push(argv[i]);
}
if (!games.length) games = fs.readdirSync(path.join(ROOT, 'games')).map(f => f.replace(/\.js$/, ''));
const TV = opts.tv || 'new', DEVICE = opts.device || 'iphone', RUN_MS = Number(opts.ms || 12000), SHOTS = Number(opts.shots ?? 3), CONC = Number(opts.conc || 2), SLOW = Number(opts.slow || 1);
const [TVW, TVH] = (opts.tvsize || '1600x900').split('x').map(Number);
const OUT = path.resolve(opts.out || path.join(process.env.TMPDIR || os.tmpdir(), 'gn-lab'));
const options = Object.fromEntries(multi.map(kv => { const [k, v] = kv.split('='); return [k, v]; }));
const DEV = {
  iphone: devices['iPhone 13'],                                                              // 390x664 inside Safari
  small: { ...devices['iPhone SE'], viewport: { width: 375, height: 553 } },                 // iPhone SE 2/3 inside Safari
  ipad: { ...devices['iPad (gen 7)'] }, ipadland: { ...devices['iPad (gen 7) landscape'] }, ipadsafari: { ...devices['iPad (gen 7) landscape'], viewport: { width: 1080, height: 706 } }, // minus Safari's toolbar
}[DEVICE];
// Whatever happens, never leave a server or browser running behind, and never run for longer than --limit seconds.
const kids = new Set(), track = (proc) => { kids.add(proc); proc.on('exit', () => kids.delete(proc)); return proc; };
process.on('exit', () => { for (const k of kids) try { k.kill('SIGKILL'); } catch {} });
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => process.exit(130));
if (require.main === module) setTimeout(() => { console.error('lab: time limit reached'); process.exit(2); }, Number(opts.limit || 240) * 1000).unref();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });

// ---- Chromium 68 over raw CDP (Playwright can't talk to anything that old) -----------------------------------
async function oldBrowser() {
  const bin = process.env.CHROME68; if (!bin) throw new Error('Set CHROME68 to the Chromium 68 binary');
  const port = await freePort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'c68-'));
  const proc = track(spawn(bin, ['--headless', '--no-sandbox', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, `--window-size=${TVW},${TVH}`, '--hide-scrollbars', '--use-gl=swiftshader', '--ignore-gpu-blacklist', ...(process.env.C68_FLAGS || '').split(' ').filter(Boolean), 'about:blank'], { stdio: 'ignore' }));
  let ver; for (let i = 0; i < 60 && !ver; i++) { await sleep(150); try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch {} }
  if (!ver) throw new Error('Chromium 68 did not start');
  return {
    async page() {
      const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`)).json();
      const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
      let id = 0; const wait = new Map(), errors = [];
      ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w[1](new Error(m.error.message)) : w[0](m.result); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.split('\n').slice(0, 2).join(' ') || m.params.exceptionDetails.text); };
      const cdp = (method, params = {}) => new Promise((r, j) => { const i = ++id; wait.set(i, [r, j]); ws.send(JSON.stringify({ id: i, method, params })); });
      for (const d of ['Page', 'Runtime', 'Performance']) await cdp(`${d}.enable`);
      await cdp('Emulation.setDeviceMetricsOverride', { width: TVW, height: TVH, deviceScaleFactor: 1, mobile: false });
      if (SLOW > 1) await cdp('Emulation.setCPUThrottlingRate', { rate: SLOW });
      return {
        errors, cdp,
        init: (src) => cdp('Page.addScriptToEvaluateOnNewDocument', { source: src }),
        goto: async (url) => { await cdp('Page.navigate', { url }); await sleep(1500); },
        eval: async (src) => { const r = await cdp('Runtime.evaluate', { expression: src, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
        shot: async (file) => { const r = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); },
        close: async () => { try { await fetch(`http://127.0.0.1:${port}/json/close/${t.id}`); } catch {} ws.close(); },
      };
    },
    close() { proc.kill('SIGKILL'); },
  };
}
async function newPage(browser, ctxOpts) {
  const c = await browser.newContext(ctxOpts), p = await c.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  const cdp = await c.newCDPSession(p); await cdp.send('Performance.enable'); if (SLOW > 1 && !ctxOpts.isMobile) await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW });
  return { errors, cdp: (m, a) => cdp.send(m, a), init: (src) => c.addInitScript(src), goto: (u) => p.goto(u), eval: (src) => p.evaluate(src), shot: async (file) => { await p.bringToFront(); await p.waitForTimeout(150); await p.screenshot({ path: file }); }, close: () => c.close() };
}

// ---- in-page checks (plain old JS: they also run on Chromium 68) ----------------------------------------------
const AUDIT = `window.__audit = function (rootSel, isTv) {
  var root = document.querySelector(rootSel); if (!root) return { clipped: [] };
  var stage = isTv ? document.querySelector('#stage').getBoundingClientRect() : { left: 0, right: innerWidth, top: -1e9, bottom: 1e9 };
  var clipped = [], els = root.querySelectorAll('*');
  function label(n) { var s = n.tagName.toLowerCase(); if (typeof n.className === 'string' && n.className) s += '.' + n.className.trim().split(/\\s+/).slice(0, 3).join('.'); return s; }
  for (var i = 0; i < els.length; i++) {
    var n = els[i], own = false; if (n.closest('svg')) continue;
    for (var c = n.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && c.data.trim()) { own = true; break; }
    if (!own) continue;
    var cs = getComputedStyle(n); if (cs.visibility === 'hidden' || cs.opacity === '0' || cs.display === 'none') continue;
    var rg = document.createRange(); rg.selectNodeContents(n); var r = rg.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    var why = null;
    if (r.right > stage.right + 2 || r.left < stage.left - 2 || r.bottom > stage.bottom + 2 || r.top < stage.top - 2) why = 'off screen';
    for (var a = n; a && a !== document.body && !why; a = a.parentElement) {
      var as = getComputedStyle(a), ar = a.getBoundingClientRect();
      if (as.overflowX === 'hidden' || as.overflowX === 'clip') { if (r.right > ar.right + 2) why = (r.right - ar.right).toFixed(0) + 'px cut right by ' + label(a) + (as.textOverflow === 'ellipsis' ? ' (…)' : ''); else if (r.left < ar.left - 2) why = 'cut left by ' + label(a); }
      if (!why && (as.overflowY === 'hidden' || as.overflowY === 'clip')) { var lh = r.height * 0.14 + 2; if (r.bottom > ar.bottom + lh) why = (r.bottom - ar.bottom).toFixed(0) + 'px cut bottom by ' + label(a); else if (r.top < ar.top - lh) why = 'cut top by ' + label(a); }
      if (/(auto|scroll)/.test(as.overflowY + as.overflowX)) break;
    }
    if (why) clipped.push(label(n) + ' "' + n.textContent.trim().slice(0, 30) + '" ' + why);
  }
  var out = { clipped: clipped };
  if (!isTv) {
    var se = document.scrollingElement; out.scroll = Math.max(0, se.scrollHeight - innerHeight); out.sideways = Math.max(0, se.scrollWidth - innerWidth);
    out.inner = []; for (var j = 0; j < els.length; j++) { var e = els[j], es = getComputedStyle(e); if (/(auto|scroll)/.test(es.overflowY) && e.scrollHeight > e.clientHeight + 4 && e.clientHeight > 20) out.inner.push(label(e) + ' ' + (e.scrollHeight - e.clientHeight) + 'px'); if (/(auto|scroll)/.test(es.overflowX) && e.scrollWidth > e.clientWidth + 4 && e.clientWidth > 20) out.inner.push(label(e) + ' sideways ' + (e.scrollWidth - e.clientWidth) + 'px'); }
    var small = 0; root.querySelectorAll('button').forEach(function (b) { var q = b.getBoundingClientRect(); if (q.width && !b.disabled && (q.height < 34 || q.width < 30)) small++; }); out.smallButtons = small;
  }
  return out;
};`;
const JUMPS = `window.__watch = function (rootSel) {
  window.__shifts = {}; var prev = null; window.__renders = 0;
  function snap() { var root = document.querySelector(rootSel), out = new Map(); if (!root) return out; var S = 1;
    (function walk(n, pfx, d) { var seen = {}; for (var i = 0; i < n.children.length; i++) { var c = n.children[i];
      var cls = (typeof c.className === 'string' ? c.className : '').split(/\\s+/).filter(function (x) { return x && !/^(on|hot|sel|active|mine|me|win|drop|my|dim|off|done|cur|current|turn|live|new|fresh|bad|good|ok|hidden|show|open)$/.test(x); }).slice(0, 2).join('.');
      var base = c.tagName.toLowerCase() + (cls ? '.' + cls : ''); seen[base] = (seen[base] || 0) + 1; var key = pfx + '>' + base + (seen[base] > 1 ? ':' + seen[base] : ''), r = c.getBoundingClientRect();
      if (r.width > 60 && r.height > 20) out.set(key, { x: r.left, y: r.top, w: r.width, h: r.height, t: (c.textContent || '').trim().slice(0, 24), c: c.tagName === 'CANVAS' });
      if (d < 4) walk(c, key, d + 1); } })(root, '', 0); return out; }
  function check() { var cur = snap(); window.__renders++;
    if (prev) cur.forEach(function (a, k) { var b = prev.get(k); if (!b || b.t !== a.t || /svg/.test(k)) return; var dx = a.x - b.x, dy = a.y - b.y, dw = a.c ? a.w - b.w : 0, dh = a.c ? a.h - b.h : 0;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3 || Math.abs(dw) > 3 || Math.abs(dh) > 3) { var e = window.__shifts[k] || (window.__shifts[k] = { n: 0 }); e.n++; e.d = [dx, dy, dw, dh].map(Math.round); e.t = a.t; } });
    prev = cur; }
  new MutationObserver(function () { requestAnimationFrame(check); }).observe(document.body, { childList: true, subtree: true });
};`;
const MONKEY = `(function () {
  // Boards: keep tapping squares until one shows where it can go, then go there.
  function hints() { return [].slice.call(document.querySelectorAll('#app .dot, #app .ring')).map(function (n) { return n.closest('button'); }).filter(Boolean); }
  var sq = [].slice.call(document.querySelectorAll('#app button[data-sq]')); if (sq.length) { for (var t = 0; t < 40 && !hints().length; t++) { sq = document.querySelectorAll('#app button[data-sq]'); sq[Math.floor(Math.random() * sq.length)].click(); } var h = hints(); if (h.length) h[Math.floor(Math.random() * h.length)].click(); return 1; }
  var c = [].slice.call(document.querySelectorAll('#app button, #app [role=button], #app .card, #app [data-card], #app [data-sq], #app .cell')).filter(function (b) { return !b.disabled && b.offsetParent && !b.closest('.bar') && !b.closest('.fab-float') && !b.matches('.help-fab,.gm-fab,[data-host]') && !/leave|back to games|end game|start this game over|resign|give up/i.test(b.textContent); });
  var inp = document.querySelector('#app input[type=text]'); if (inp && Math.random() < .4) { inp.value = ['cat', 'house', 'tree', 'blue'][Math.floor(Math.random() * 4)]; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return 1; }
  var hint = [].slice.call(document.querySelectorAll('#app .dot, #app .ring, #app .target, #app .tgt, #app .drop, #app .legal')).map(function (n) { return n.closest('button,[role=button]'); }).filter(function (b) { return b && !b.disabled; });
  if (hint.length && Math.random() < .85) { hint[Math.floor(Math.random() * hint.length)].click(); return 1; }
  if (!c.length) return 0; c[Math.floor(Math.random() * c.length)].click(); return 1; })()`;
const metrics = async (p) => { const m = Object.fromEntries((await p.cdp('Performance.getMetrics')).metrics.map(x => [x.name, x.value])); return { task: m.TaskDuration * 1000, script: m.ScriptDuration * 1000, layout: m.LayoutDuration * 1000, style: m.RecalcStyleDuration * 1000 }; };

module.exports = { oldBrowser, newPage, freePort, sleep, track, AUDIT, JUMPS, MONKEY, metrics };
if (require.main === module) (async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const port = await freePort(), base = `http://localhost:${port}`;
  const srv = track(spawn(process.execPath, [path.join(ROOT, 'server.js')], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'ignore'] }));
  await new Promise(r => srv.stdout.on('data', d => { if (/running on port/.test(String(d))) r(); }));
  const post = async (url, body) => { const r = await fetch(base + url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`${url}: ${j.error || r.status}`); return j; };
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const report = {};
  const one = async (game) => {
    const mod = require(path.join(ROOT, 'games', game + '.js')), pages = []; let old = null; // one each: tabs would share the saved table
    const n = Number(opts.players) || (opts.bots ? 1 : Math.min(Math.max(2, mod.minPlayers || 2), mod.maxPlayers || 2, 4));
    try {
      if (TV === 'old') old = await oldBrowser();
      const { code, tvToken } = await post('/api/rooms', {}), pids = [];
      for (let i = 0; i < n; i++) pids.push((await post(`/api/rooms/${code}/join`, { name: ['Samantha', 'Alexander', 'Jo', 'Kimberly', 'Lee', 'Maximilian', 'Bo', 'Charlotte'][i], kind: 'phone', host: i === 0 })).pid);
      const tv = old ? await old.page() : await newPage(browser, { viewport: { width: TVW, height: TVH } }); pages.push(tv);
      await tv.init(`localStorage.setItem('gn.tv', ${JSON.stringify(JSON.stringify({ code, tvToken }))});`); await tv.goto(`${base}/tv.html?gfx=low`);
      const phones = [];
      for (let i = 0; i < n; i++) { const p = await newPage(browser, { ...DEV, deviceScaleFactor: 1 }); pages.push(p); await p.init(`localStorage.setItem('gn.pid.${code}', '${pids[i]}'); localStorage.setItem('gn.lastRoom', '${code}');`); await p.goto(`${base}/play.html?room=${code}`); phones.push(p); }
      await post(`/api/rooms/${code}/action`, { tvToken, action: { type: 'start', game, options } });
      await sleep(1800);
      const clip = { tv: new Set(), phone: new Set() }, inner = new Set(); let scroll = 0, sideways = 0, small = 0, scrollAt = '';
      const audit = async () => {
        (await tv.eval(`${AUDIT} __audit('#game', true)`)).clipped.forEach(x => clip.tv.add(x));
        for (const p of phones) { const a = await p.eval(`${AUDIT} __audit('#app', false)`); a.clipped.forEach(x => clip.phone.add(x)); a.inner.forEach(x => inner.add(x)); if (a.scroll > scroll) { scroll = a.scroll; scrollAt = await p.eval(`document.querySelector('#app').innerText.replace(/\\s+/g,' ').slice(0, 90)`); } sideways = Math.max(sideways, a.sideways); small = Math.max(small, a.smallButtons); }
      };
      await tv.eval(`${JUMPS} __watch('#game')`); for (const p of phones) await p.eval(`${JUMPS} __watch('#app')`);
      const m0 = await metrics(tv); await audit(); let shot = 0, nextShot = Date.now();
      const end = Date.now() + RUN_MS;
      do {
        if (shot < SHOTS && Date.now() >= nextShot) { shot++; nextShot = Date.now() + RUN_MS / SHOTS; await tv.shot(path.join(OUT, `${game}-tv-${shot}.png`)); for (let i = 0; i < Math.min(2, n); i++) await phones[i].shot(path.join(OUT, `${game}-p${i + 1}-${shot}.png`)); }
        if (!opts['audit-only']) for (const p of phones) await p.eval(MONKEY).catch(() => 0);
        await sleep(300); await audit();
      } while (Date.now() < end);
      const m1 = await metrics(tv), renders = await tv.eval('window.__renders'), r = {};
      const jumps = {}; for (const [who, p] of [['tv', tv], ...phones.map((p, i) => ['p' + (i + 1), p])]) { const s = await p.eval('window.__shifts'); for (const [k, e] of Object.entries(s)) if (e.n > 1) jumps[`${who} ${k.split('>').slice(-3).join('>')}`] = `x${e.n} ${e.d} "${e.t}"`; }
      report[game] = { phoneScroll: scroll, scrollAt, sideways, inner: [...inner], small, clipTv: [...clip.tv], clipPhone: [...clip.phone], jumps, tvMsPerDraw: +(((m1.script + m1.layout + m1.style) - (m0.script + m0.layout + m0.style)) / Math.max(1, renders)).toFixed(1), draws: renders, tvBusy: { script: Math.round(m1.script - m0.script), layout: Math.round(m1.layout - m0.layout), style: Math.round(m1.style - m0.style) }, errors: [...new Set(pages.flatMap(p => p.errors))].slice(0, 6) };
    } catch (e) { report[game] = { failed: e.message }; }
    finally { for (const p of pages) await p.close().catch(() => {}); old?.close(); }
    process.stderr.write(game + ' ');
  };
  const q = [...games]; await Promise.all(Array.from({ length: CONC }, async () => { while (q.length) await one(q.shift()); }));
  await browser.close(); srv.kill();
  fs.writeFileSync(path.join(OUT, `report-${TV}-${DEVICE}.json`), JSON.stringify(report, null, 1));
  console.log(`\nscreenshots and full report in ${OUT}`);
  for (const [g, r] of Object.entries(report)) {
    if (r.failed) { console.log(`${g}: FAILED ${r.failed}`); continue; }
    console.log(`${g}: scroll ${r.phoneScroll}px${r.phoneScroll ? ` at "${r.scrollAt}"` : ''}${r.sideways ? ` SIDEWAYS ${r.sideways}px` : ''} | tv ${r.tvMsPerDraw} ms/draw x${r.draws} | small buttons ${r.small}`);
    const list = (h, a) => { if (a.length) console.log(`   ${h}: ` + a.slice(0, 5).join('\n      ') + (a.length > 5 ? `\n      +${a.length - 5} more` : '')); };
    list('inner scroll', r.inner); list('TV clipped', r.clipTv); list('phone clipped', r.clipPhone); list('jumps', Object.entries(r.jumps).map(([k, v]) => `${k} ${v}`)); list('ERRORS', r.errors);
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
