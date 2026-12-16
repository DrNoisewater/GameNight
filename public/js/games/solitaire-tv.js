// Solitaire Race — TV: live race board (cards home or Spider runs, moves, time per player) and the leader's mini layout.
import { el, put, sfx } from '../net.js';
import { CSS, cardEl, backEl, slotEl, fmtTime, ordinal, SPIDER_RUNS } from './solitaire-common.js';

const css = CSS + `
.stv { display: flex; gap: 36px; height: 100%; align-items: stretch; }
.stv-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 16px; }
.stv-top { display: flex; align-items: flex-end; gap: 22px; height: 92px; flex-shrink: 0; }
.stv-top > div:first-child { min-width: 0; flex: 1; }
.stv-top .eyebrow { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.stv-title { font-family: var(--serif); font-size: 40px; font-weight: 700; line-height: 1; }
.stv-clock { margin-left: auto; text-align: right; font-family: var(--serif); font-size: 64px; font-weight: 700; line-height: .95; font-variant-numeric: tabular-nums; }
.stv-clock span { display: block; height: 61px; white-space: nowrap; }
.stv-clock small { display: block; font-family: var(--sans); font-size: 14px; letter-spacing: 2px; color: var(--mint); font-weight: 700; }
.stv-rows { display: flex; flex-direction: column; gap: 12px; flex: 1; min-height: 0; justify-content: flex-start; }
.stv-row { display: grid; grid-template-columns: 54px 1fr 150px 150px; align-items: center; gap: 18px; background: var(--panel); border-radius: 20px; padding: 14px 22px; border-left: 12px solid var(--pc); min-height: 0; flex: 1 1 0; max-height: 190px; }
.stv-row.lead { box-shadow: 0 0 0 3px var(--gold); }
.stv-row.won { background: linear-gradient(180deg, rgba(var(--gold-rgb), .25), rgba(var(--gold-rgb), .1)); }
.stv-pos { font-family: var(--serif); font-size: 40px; font-weight: 700; color: var(--gold); text-align: center; }
.stv-who .nm { font-weight: 700; font-size: 28px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.stv-who .tag { font-size: 14px; font-weight: 800; letter-spacing: 1.5px; color: var(--gold); text-transform: uppercase; min-height: 18px; white-space: nowrap; }
.stv-bar { display: flex; gap: 4px; margin-top: 8px; height: 22px; }
.stv-bar i { flex: 1; background: rgba(255,255,255,.1); border-radius: 6px; position: relative; overflow: hidden; }
.stv-bar i b { position: absolute; left: 0; top: 0; bottom: 0; background: var(--mint); border-radius: 6px; transition: width .5s var(--ease); }
.stv-bar i.red b { background: #ef7b6b; }
.stv-bar i.full b { background: var(--gold); }
.stv-big { text-align: right; font-family: var(--serif); font-weight: 700; font-size: 52px; line-height: 1; font-variant-numeric: tabular-nums; }
.stv-big small { display: block; font-family: var(--sans); font-size: 13px; letter-spacing: 1.6px; color: var(--mint); font-weight: 700; margin-top: 4px; }
.stv-big.sm { font-size: 38px; }
.stv-side { width: 560px; flex-shrink: 0; background: var(--panel); border-radius: 24px; padding: 20px 22px; display: flex; flex-direction: column; gap: 14px; }
.stv-side h3 { margin: 0; font-family: var(--serif); font-size: 26px; font-weight: 700; display: flex; align-items: center; gap: 12px; }
.stv-side h3 small { font-family: var(--sans); font-size: 13px; letter-spacing: 2px; color: var(--gold); font-weight: 800; }
.stv-mtop { display: grid; grid-template-columns: repeat(7, 72px); justify-content: space-between; height: 102px; }
.stv-mtop > div { position: relative; }
.stv-mtop .cnt { position: absolute; right: 3px; bottom: 3px; min-width: 22px; height: 22px; border-radius: 11px; background: rgba(0,0,0,.7); font-size: 14px; font-weight: 800; display: flex; align-items: center; justify-content: center; }
.stv-mtab { display: grid; grid-template-columns: repeat(7, 72px); justify-content: space-between; position: relative; flex: 1; min-height: 0; }
.stv-mtab .col { position: relative; }
.stv-mtab .col .sc { position: absolute; left: 0; }
.stv-ready { position: absolute; inset: 0; z-index: 5; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(var(--shade-rgb), .62); border-radius: 20px; }
.stv-ready .n { font-family: var(--serif); font-size: 200px; font-weight: 700; line-height: 1; }
.stv-ready .t { font-size: 30px; font-weight: 600; color: var(--cream); }
.stv-mtop.spd { display: flex; gap: 8px; align-items: flex-start; height: 74px; }
.stv-mtop.spd > div { flex-shrink: 0; }
.stv-mtop.spd .gap { flex: 1; }
.stv-mtop.spd .sc.slot.full { background: linear-gradient(#f8d77a, #e6b85c); box-shadow: 0 1px 4px rgba(0,0,0,.4); }
.stv-mtop.spd .sc.slot.full::after { content: '\\2713'; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 26px; font-weight: 800; color: #3a2a05; }
.stv-mtab.spd { grid-template-columns: repeat(10, 46px); }
.stv-bar.runs i b { background: var(--mint); }

.stv-title { letter-spacing: 1px; text-shadow: 0 3px 0 rgba(0,0,40,.5); }
.stv-clock { color: var(--gold); text-shadow: 0 3px 0 rgba(0,0,40,.5); }
.stv-row { background: linear-gradient(90deg, rgba(8,18,60,.75), rgba(20,40,110,.55)); border-radius: 14px; border-left-width: 14px; box-shadow: inset 0 0 0 2px rgba(255,216,130,.22); position: relative; }
.stv-row.lead { box-shadow: inset 0 0 0 3px var(--gold), 0 0 0 2px rgba(255,216,130,.4); }
.stv-row.won { background: linear-gradient(90deg, rgba(120,90,20,.7), rgba(255,216,130,.25)); }
.stv-pos { font-size: 52px; text-shadow: 0 3px 0 rgba(0,0,0,.4); }
.stv-bar { height: 20px; }
.stv-bar i { border-radius: 3px; background: rgba(255,255,255,.08); box-shadow: inset 0 0 0 1.5px rgba(255,216,130,.25); }
.stv-bar i b { border-radius: 2px; background: #9fb8ff; }
.stv-bar i.red b { background: #ff8f84; }
.stv-lane { position: relative; height: 18px; margin: 8px 14px 0 4px; border-top: 3px dashed rgba(255,216,130,.35); }
.stv-lane::after { content: ''; position: absolute; right: -14px; top: -14px; width: 20px; height: 30px; background: linear-gradient(90deg, #fff 50%, #111 50%) 0 0 / 10px 100%, #fff; border: 2px solid #fff; border-radius: 2px; opacity: .9; }
.stv-lane i { position: absolute; top: -13px; width: 24px; height: 24px; margin-left: -12px; border-radius: 50%; background: var(--pc); border: 3px solid #fff; box-shadow: 0 2px 5px rgba(0,0,0,.5); transition: left .6s var(--ease); }
.stv-side { background: radial-gradient(ellipse at 50% 30%, #1d3a96, #0f2162); border: 4px solid #ffd882; border-radius: 18px; box-shadow: 0 0 0 4px #0b1642, inset 0 0 40px rgba(0,0,30,.5); }
.stv-side h3 { color: var(--gold); }
.stv-ready { background: rgba(var(--shade-rgb), .7); }
`;
function ensureCss() { if (!document.getElementById('sol-tv-css')) document.head.append(el('style', { id: 'sol-tv-css' }, css)); }

let round = null, tickT = null, revealT = null, lastHome = {}, doneSeen = {};

export const resultsBehind = true;

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const now = ctx.now();
  if (round !== v.startsAt) {
    round = v.startsAt; lastHome = {}; doneSeen = {};
  }
  // Re-armed on every render: the clock offset can shift by a few ms, so one timer may fire a hair early.
  clearTimeout(revealT);
  if (v.startsAt > now) revealT = setTimeout(() => { sfx.rattle(); window.gnTv?.rerender(); }, v.startsAt - now + 60);
  clearInterval(tickT);
  const before = now < v.startsAt;
  const byId = Object.fromEntries(v.players.map(p => [p.id, p]));
  const ranked = v.order_rank || v.order;
  const solo = v.order.length === 1;
  const sp = v.mode === 'spider';

  // sounds for progress and finishing
  let homeUp = false;
  for (const p of v.players) {
    const hm = sp ? p.runs : p.home;
    if ((lastHome[p.id] ?? 0) < hm && lastHome[p.id] != null) homeUp = true;
    lastHome[p.id] = hm;
    if (p.done && !doneSeen[p.id]) { doneSeen[p.id] = true; if (p.done === 'won') sfx.chime(true); }
  }
  if (homeUp) sfx.tick();

  const rows = ranked.map((id, i) => {
    const p = byId[id], col = P.get(id)?.color || '#888';
    const full = sp ? p.runs === SPIDER_RUNS : p.home === 52;
    const tag = p.done === 'won' ? `Cleared the ${sp ? 'table' : 'deck'} · ${ordinal(i + 1)}` : p.done === 'gaveup' ? 'Gave up' : p.done === 'timeout' ? 'Out of time' : full ? '' : (i === 0 && (sp ? p.runs + p.ordered : p.home) > 0 && !solo ? 'In the lead' : 'Playing');
    const bar = sp
      ? el('div', { class: 'stv-bar runs' }, Array.from({ length: SPIDER_RUNS }, (_, k) => el('i', { class: k < p.runs ? 'full' : '' }, el('b', { style: { width: k < p.runs ? '100%' : k === p.runs ? `${Math.min(100, (p.ordered / 12) * 100)}%` : '0%' } }))))
      : el('div', { class: 'stv-bar' }, [0, 1, 2, 3].map(s => el('i', { class: `${s === 1 || s === 2 ? 'red' : ''}${p.found[s] === 13 ? ' full' : ''}`, title: '' }, el('b', { style: { width: `${(p.found[s] / 13) * 100}%` } }))));
    const running = !p.done && !before && !v.finished;
    return el('div', { class: `stv-row${p.done === 'won' ? ' won' : ''}${i === 0 && !solo && (sp ? p.runs + p.ordered : p.home) > 0 ? ' lead' : ''}`, style: { '--pc': col } },
      el('div', { class: 'stv-pos' }, i + 1),
      el('div', { class: 'stv-who' }, el('div', { class: 'nm' }, name(id)), el('div', { class: 'tag' }, tag), bar, el('div', { class: 'stv-lane' }, el('i', { style: { left: `${Math.min(100, (sp ? p.runs / SPIDER_RUNS : p.home / 52) * 100)}%` } }))),
      el('div', { class: 'stv-big' }, `${sp ? p.runs : p.home}`, el('small', {}, sp ? `OF ${SPIDER_RUNS} RUNS` : 'OF 52 HOME')),
      el('div', { class: 'stv-big sm' }, el('span', running ? { 'data-since': String(v.startsAt) } : {}, fmtTime(p.at != null ? p.at : Math.max(0, now - v.startsAt))), el('small', {}, `${p.moves} MOVES`)));
  });

  const L = v.layout, lcol = P.get(L.id)?.color || '#888';
  const W = sp ? 46 : 72;
  const mtop = sp ? el('div', { class: 'stv-mtop spd' },
    el('div', {}, L.deals ? backEl(W) : slotEl(W), L.deals ? el('span', { class: 'cnt' }, L.deals) : null), el('div', { class: 'gap' }),
    ...Array.from({ length: SPIDER_RUNS }, (_, k) => el('div', {}, slotEl(W, null, { class: `sc slot${k < L.runs ? ' full' : ''}` })))) : el('div', { class: 'stv-mtop' },
    el('div', {}, L.stock ? backEl(72) : slotEl(72), L.stock ? el('span', { class: 'cnt' }, L.stock) : null),
    el('div', {}, L.waste.length ? cardEl(L.waste[0], 72) : slotEl(72)),
    el('div'),
    ...[0, 1, 2, 3].map(s => el('div', {}, L.found[s] ? cardEl(s * 13 + L.found[s] - 1, 72) : slotEl(72, s))));
  const mtab = el('div', { class: `stv-mtab${sp ? ' spd' : ''}` }, L.tab.map(c => {
    const colEl = el('div', { class: 'col' });
    for (let k = 0; k < c.down; k++) colEl.append(backEl(W));
    c.up.forEach(id => colEl.append(cardEl(id, W, sp ? { class: 'sc nr' } : {})));
    if (!c.down && !c.up.length) colEl.append(slotEl(W, null, { class: 'sc slot' }));
    return colEl;
  }));

  put(root, el('div', { class: 'stv', style: { position: 'relative' } },
    el('div', { class: 'stv-main' },
      el('div', { class: 'stv-top' },
        el('div', {}, el('div', { class: 'eyebrow' }, sp ? `Spider race · ${v.suits} suit${v.suits > 1 ? 's' : ''} · same shuffle for all` : `Klondike race · ${v.draw === 3 ? 'draw 3' : 'draw 1'} · same shuffle for all`), el('div', { class: 'stv-title' }, 'Solitaire Race')),
        el('div', { class: 'stv-clock' }, el('small', {}, v.endsAt && !v.finished ? 'TIME LEFT' : 'TIME'),
          v.endsAt && !v.finished && !before ? el('span', { 'data-ends': String(v.endsAt) }, '') : el('span', { 'data-since': before || v.finished ? null : String(v.startsAt) }, fmtTime(v.finished ? finalTime(v) : Math.max(0, now - v.startsAt))))),
      el('div', { class: 'stv-rows' }, rows)),
    el('div', { class: 'stv-side' },
      el('h3', {}, el('span', { class: 'swatch', style: { background: lcol, width: '18px', height: '18px' } }), P.get(L.id)?.name || '?', el('small', {}, solo ? 'YOUR TABLE' : 'LEADER')),
      mtop, mtab),
    before ? el('div', { class: 'stv-ready' }, el('div', { class: 'n', 'data-ends': String(v.startsAt), 'data-fmt': 's' }, ''), el('div', { class: 't' }, 'Shuffling the same deck for everyone…')) : null));

  layoutMini(root, L, W);
  if (!v.finished && !before) tickT = setInterval(() => {
    for (const n of document.querySelectorAll('[data-since]')) { const s = Number(n.dataset.since); if (s) n.textContent = fmtTime(ctx.now() - s); }
  }, 500);
}
function finalTime(v) { return Math.max(...v.players.map(p => p.at || 0)); }

function layoutMini(root, L, W) {
  const tab = root.querySelector('.stv-mtab'); if (!tab) return;
  const H = tab.clientHeight || 520, h = Math.round(W * 1.4), sp = W < 72;
  [...tab.children].forEach((colEl, ci) => {
    const c = L.tab[ci], nd = c.down, nu = c.up.length;
    let d = sp ? 8 : 14, u = sp ? 22 : 34;
    const need = () => nd * d + Math.max(0, nu - 1) * u + h;
    if (need() > H) u = Math.max(sp ? 16 : 22, Math.floor((H - h - nd * d) / Math.max(1, nu - 1)));
    if (need() > H) d = Math.max(4, Math.floor((H - h - Math.max(0, nu - 1) * u) / Math.max(1, nd)));
    let y = 0;
    [...colEl.children].forEach((n, i) => { n.style.top = `${y}px`; y += i < nd ? d : u; });
  });
}
