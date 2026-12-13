#!/usr/bin/env node
// Renders lobby tile art (public/js/tile-art.js) as a contact sheet: node tools/tile-preview.cjs [out.png] [id,id,...]
// Shows each tile at TV size (258x206) with its name, like the lobby. About 5 seconds.
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const out = path.resolve(process.argv[2] || 'tile-preview.png');
const only = process.argv[3] ? process.argv[3].split(',') : null;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1140, height: 400 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const games = Object.fromEntries(require('fs').readdirSync(path.join(__dirname, '../games')).filter(f => f.endsWith('.js')).map(f => { const g = require(path.join(__dirname, '../games', f)); return [g.id, g.name]; }));
  await p.setContent(`<style>body{margin:0;background:#0d1f18;font-family:Inter,Arial,sans-serif}#g{display:grid;grid-template-columns:repeat(4,258px);gap:14px;padding:14px}
    .t{position:relative;height:206px;border-radius:18px;overflow:hidden;background:#222}.t svg{position:absolute;inset:0;width:100%;height:100%}
    .x{position:absolute;left:0;right:0;bottom:0;padding:34px 16px 13px;background:linear-gradient(180deg,rgba(4,10,8,0),rgba(4,10,8,.78) 38%,rgba(4,10,8,.94));color:#f4efe2}
    .k{font-size:12px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#f4b942}.n{font-size:26px;font-weight:700}</style><div id="g"></div>`);
  await p.addScriptTag({ type: 'module', content: `
    ${require('fs').readFileSync(path.join(__dirname, '../public/js/tile-art.js'), 'utf8')}
    const m = { tileArt, KIND };
    const names = ${JSON.stringify(games)}; const only = ${JSON.stringify(only)};
    const ids = (only || Object.keys(names)).filter(id => names[id]);
    document.getElementById('g').innerHTML = ids.map(id => '<div class="t">' + (m.tileArt(id) || '<div style="color:#f66;padding:20px">no art</div>') + '<div class="x"><div class="k">' + (m.KIND[id] || '') + '</div><div class="n">' + names[id] + '</div></div></div>').join('');
    window.done = true;` });
  await p.waitForFunction(() => window.done, null, { timeout: 10000 });
  const h = await p.evaluate(() => document.body.scrollHeight); await p.setViewportSize({ width: 1140, height: h });
  await p.screenshot({ path: out, fullPage: true });
  console.log('saved', out, errs.length ? errs : '');
  await b.close();
})();
