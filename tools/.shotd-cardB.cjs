#!/usr/bin/env node
// Screenshot a game on the TV and on phones, for checking how it looks (needs Playwright + Chromium).
//
//   node tools/shot.cjs <game> [--players 2] [--opt key=value ...] [--wait 2500] [--out dir] [--gfx high|low]
//                              [--act '<json action>' --as 1] [--live]
//
// Starts its own server on a free port, makes a table, joins N phone players, starts <game>, then saves
//   <out>/<game>-tv.png and <out>/<game>-phone1.png ... (phones at iPhone size).
// --act sends one action as phone player N (default 1) before the shots, e.g. --act '{"type":"shoot","angle":0.1,"power":0.6}'.
// It can be repeated; actions run in order with --gap ms between them (default 400).
// Prints console errors from every page. Takes about 10-20 seconds.
'use strict';
const { spawn } = require('child_process');
const DRIVE = process.env.DRIVE;
const path = require('path');
const fs = require('fs');
const net = require('net');
const { chromium, devices } = require('playwright');

const args = process.argv.slice(2);
const game = args[0];
if (!game) { console.error('usage: node tools/shot.cjs <game> [--players N] ...'); process.exit(1); }
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i > 0 ? args[i + 1] : def; };
const all = (name) => args.flatMap((a, i) => (a === `--${name}` ? [args[i + 1]] : []));
const players = Number(opt('players', 2));
const out = path.resolve(opt('out', path.join(process.env.TMPDIR || '/tmp', 'gn-shots')));
const waitMs = Number(opt('wait', 2500));
const gap = Number(opt('gap', 400));
const gfx = opt('gfx', 'high');
const options = Object.fromEntries(all('opt').map(kv => { const [k, v] = kv.split('='); return [k, isNaN(v) ? v : Number(v)]; }));
const acts = all('act').map((j, n) => ({ action: JSON.parse(j), as: Number(all('as')[n] || 1) }));

const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const port = await freePort();
  const base = `http://localhost:${port}`;
  const srv = spawn(process.execPath, ['/home/user/GameNight/server.js'], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => srv.stdout.on('data', d => { if (/running on port/.test(String(d))) r(); }));
  const post = async (url, body) => { const r = await fetch(base + url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`${url}: ${j.error || r.status}`); return j; };
  let browser;
  try {
    const { code, tvToken } = await post('/api/rooms', {});
    const pids = [];
    for (let i = 0; i < players; i++) pids.push((await post(`/api/rooms/${code}/join`, { name: ['Sam', 'Alex', 'Jo', 'Kim', 'Lee', 'Max'][i], kind: 'phone', host: i === 0 })).pid);

    browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
    const errors = [];
    const watch = (p, who) => { p.on('pageerror', e => errors.push(`${who}: ${e.message}`)); p.on('console', m => { if (m.type() === 'error') errors.push(`${who}: ${m.text()}`); }); };

    const tvCtx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    await tvCtx.addInitScript(([s]) => localStorage.setItem('gn.tv', s), [JSON.stringify({ code, tvToken })]);
    const tv = await tvCtx.newPage(); watch(tv, 'tv');
    await tv.goto(`${base}/tv.html?gfx=${gfx}`);

    const phones = [];
    for (let i = 0; i < players; i++) {
      const c = await browser.newContext({ ...devices['iPhone 13'] });
      await c.addInitScript(([code, pid]) => { localStorage.setItem(`gn.pid.${code}`, pid); localStorage.setItem('gn.lastRoom', code); }, [code, pids[i]]);
      const p = await c.newPage(); watch(p, `phone${i + 1}`);
      await p.goto(`${base}/play.html?room=${code}`);
      phones.push(p);
    }
    await post(`/api/rooms/${code}/action`, { tvToken, action: { type: 'start', game, options } });
    await tv.waitForTimeout(1200);
    for (const a of acts) {
      try { await post(`/api/rooms/${code}/action`, { pid: pids[a.as - 1], action: a.action }); } catch (e) { console.log('act failed:', e.message); }
      await tv.waitForTimeout(gap);
    }
    if (DRIVE) { const shoot = async (n) => { await tv.screenshot({ path: path.join(out, `${game}-${n}-tv.png`) }); for (let i = 0; i < phones.length; i++) await phones[i].screenshot({ path: path.join(out, `${game}-${n}-phone${i + 1}.png`) }); }; await require(DRIVE)({ tv, phones, shoot, post, code, pids, tvToken }); }
    await tv.waitForTimeout(waitMs);
    await tv.screenshot({ path: path.join(out, `${game}-tv.png`) });
    for (let i = 0; i < phones.length; i++) await phones[i].screenshot({ path: path.join(out, `${game}-phone${i + 1}.png`) });
    console.log(`saved to ${out}`);
    if (errors.length) console.log('page errors:\n  ' + [...new Set(errors)].slice(0, 12).join('\n  '));
  } finally {
    await browser?.close();
    srv.kill();
  }
})().catch(e => { console.error(e); process.exit(1); });
