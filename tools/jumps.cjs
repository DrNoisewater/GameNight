#!/usr/bin/env node
// Finds screen jumps: for each game, opens the TV and phones, taps random buttons on the phones, and reports
// blocks that move between updates while their content stays the same (needs Playwright + Chromium).
//
//   node tools/jumps.cjs [game ...]        (no games = all; env RUN_MS per game, default 14000; CONC, default 4)
//
// Writes the full report to $OUT (default <tmp>/gn-jumps.json) and prints the most frequent movers per game.
// Expect some noise: cards being dealt, piles growing, rows of identical items. Takes ~4 min for all games.
'use strict';
const { spawn } = require('child_process');
const path = require('path'); const net = require('net'); const fs = require('fs');
const { chromium, devices } = require('playwright');
const ROOT = path.join(__dirname, '..');
const RUN_MS = Number(process.env.RUN_MS || 14000), CONC = Number(process.env.CONC || 4);
let games = process.argv.slice(2);
if (!games.length) games = fs.readdirSync(path.join(ROOT, 'games')).map(f => f.replace(/\.js$/, ''));
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });

const DETECT = (rootSel) => {
  window.__shifts = {}; let prev = null;
  const snap = () => {
    const root = document.querySelector(rootSel); const out = new Map(); if (!root) return out;
    const walk = (n, pfx, d) => {
      const seen = {};
      for (const c of n.children) {
        const cls = (typeof c.className === 'string' ? c.className : '').split(/\s+/).filter(x => x && !/^(on|hot|sel|active|mine|me|win|drop|my|dim|off|done|cur|current|turn|live|new|fresh|bad|good|ok|hidden|show|open)$/.test(x)).slice(0, 2).join('.');
        const base = `${c.tagName.toLowerCase()}${cls ? '.' + cls : ''}`; seen[base] = (seen[base] || 0) + 1;
        const key = `${pfx}>${base}${seen[base] > 1 ? ':' + seen[base] : ''}`;
        const r = c.getBoundingClientRect();
        if (r.width > 60 && r.height > 20) out.set(key, { x: r.x, y: r.y, w: r.width, h: r.height, t: (c.textContent || '').trim().slice(0, 24) });
        if (d < 4) walk(c, key, d + 1);
      }
    };
    walk(root, '', 0); return out;
  };
  const check = () => {
    const cur = snap();
    if (prev) for (const [k, a] of cur) { const b = prev.get(k); if (!b || b.t !== a.t || /svg|canvas/.test(k)) continue;
      const dx = a.x - b.x, dy = a.y - b.y;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) { const e = window.__shifts[k] ||= { n: 0, dx: 0, dy: 0, t: a.t }; e.n++; e.dx = Math.round(dx); e.dy = Math.round(dy); e.t = a.t; } }
    prev = cur;
  };
  new MutationObserver(() => requestAnimationFrame(check)).observe(document.body, { childList: true, subtree: true, characterData: true });
};
const MONKEY = () => {
  const cands = [...document.querySelectorAll('#app button, #app [role=button], #app .card, #app [data-card]')].filter(b => !b.disabled && b.offsetParent && !b.closest('.bar') && !b.matches('.help-fab,.gm-fab,[data-host]') && !/leave|back to games|end game|start this game over/i.test(b.textContent));
  if (!cands.length) return 0; const b = cands[Math.floor(Math.random() * cands.length)]; b.click(); return 1;
};

(async () => {
  const port = await freePort(); const base = `http://localhost:${port}`;
  const srv = spawn(process.execPath, [path.join(ROOT, 'server.js')], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'ignore'] });
  await new Promise(r => srv.stdout.on('data', d => { if (/running on port/.test(String(d))) r(); }));
  const post = async (url, body) => { const r = await fetch(base + url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`${url}: ${j.error || r.status}`); return j; };
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const report = {};
  const one = async (game) => {
    const mod = require(path.join(ROOT, 'games', game + '.js'));
    const n = Math.min(Math.max(2, mod.minPlayers || 2), mod.maxPlayers || 2, 4);
    const ctxs = [];
    try {
      const { code, tvToken } = await post('/api/rooms', {});
      const pids = []; for (let i = 0; i < n; i++) pids.push((await post(`/api/rooms/${code}/join`, { name: ['Sam', 'Alex', 'Jo', 'Kim'][i], kind: 'phone', host: i === 0 })).pid);
      const tvCtx = await browser.newContext({ viewport: { width: 1600, height: 900 } }); ctxs.push(tvCtx);
      await tvCtx.addInitScript(([s]) => localStorage.setItem('gn.tv', s), [JSON.stringify({ code, tvToken })]);
      const tv = await tvCtx.newPage(); await tv.goto(`${base}/tv.html?gfx=low`);
      const phones = [];
      for (let i = 0; i < n; i++) { const c = await browser.newContext({ ...devices['iPhone 13'] }); ctxs.push(c);
        await c.addInitScript(([code, pid]) => { localStorage.setItem(`gn.pid.${code}`, pid); localStorage.setItem('gn.lastRoom', code); }, [code, pids[i]]);
        const p = await c.newPage(); await p.goto(`${base}/play.html?room=${code}`); phones.push(p); }
      await post(`/api/rooms/${code}/action`, { tvToken, action: { type: 'start', game } });
      await tv.waitForTimeout(1500);
      await tv.evaluate(DETECT, '#game'); for (const p of phones) await p.evaluate(DETECT, '#app');
      const end = Date.now() + RUN_MS;
      while (Date.now() < end) { for (const p of phones) await p.evaluate(MONKEY).catch(() => 0); await tv.waitForTimeout(350); }
      const r = { tv: await tv.evaluate(() => window.__shifts) };
      for (let i = 0; i < phones.length; i++) r['p' + (i + 1)] = await phones[i].evaluate(() => window.__shifts);
      report[game] = r;
    } catch (e) { report[game] = { error: e.message }; }
    finally { for (const c of ctxs) await c.close().catch(() => {}); }
    process.stderr.write(game + ' ');
  };
  const q = [...games]; await Promise.all(Array.from({ length: CONC }, async () => { while (q.length) await one(q.shift()); }));
  await browser.close(); srv.kill();
  fs.writeFileSync(process.env.OUT || path.join(require('os').tmpdir(), 'gn-jumps.json'), JSON.stringify(report, null, 1));
  // Short summary: per game, the keys that jumped, most frequent first.
  for (const [g, r] of Object.entries(report)) {
    if (r.error) { console.log(`${g}: ERROR ${r.error}`); continue; }
    const lines = [];
    for (const [who, sh] of Object.entries(r)) for (const [k, e] of Object.entries(sh || {})) lines.push([e.n, `${who} x${e.n} d(${e.dx},${e.dy}) ${k.split('>').slice(-3).join('>')} "${e.t}"`]);
    lines.sort((a, b) => b[0] - a[0]);
    console.log(`${g}: ${lines.length ? '' : 'ok'}`); for (const [, l] of lines.slice(0, 8)) console.log('   ' + l);
  }
})().catch(e => { console.error(e); process.exit(1); });
