// Solitaire Race — phone: Klondike (tap a card to auto-move it, or drag a card / run) or Spider (tap a card to pick up its run, tap a column to drop).
import { el, put, sfx, post as netPost } from '../net.js';
import { CSS, cardEl, backEl, slotEl, fitsOn, rankOf, suitOf, fmtTime, ordinal, spPickable, spFitsOn, SPIDER_RUNS } from './solitaire-common.js';

const css = CSS + `
.sp-wrap { margin: 0 -10px; padding: 0 4px; height: calc(100vh - 58px); height: calc(100dvh - 58px); min-height: 440px; display: flex; flex-direction: column; gap: 6px; touch-action: none; user-select: none; -webkit-user-select: none; }
.sp-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; height: 46px; flex-shrink: 0; padding: 0 2px; margin: 0; }
.sp-head .st { display: flex; flex-direction: column; line-height: 1.05; min-width: 0; }
.sp-head .st b { font-family: var(--serif); font-size: 19px; font-weight: 700; font-variant-numeric: tabular-nums; }
.sp-head .st span { font-size: 10px; letter-spacing: 1.2px; font-weight: 700; color: var(--mint); text-transform: uppercase; }
.sp-head .st.r { align-items: flex-end; }
.sp-head .st.c { align-items: center; }
.sp-head .pl { font-size: 11px; font-weight: 800; letter-spacing: .8px; color: var(--ink); background: var(--gold); border-radius: 999px; padding: 2px 8px; }
.sp-top, .sp-tab { display: grid; grid-template-columns: repeat(7, var(--w)); justify-content: space-between; }
.sp-top { height: calc(var(--w) * 1.4); flex-shrink: 0; position: relative; }
.sp-top > div { position: relative; height: 100%; }
.sp-waste { grid-column: 2 / span 2; }
.sp-waste .sc { position: absolute; top: 0; }
.sp-tab { flex: 1; min-height: 0; position: relative; }
.sp-col { position: relative; height: 100%; border-radius: 8px; }
.sp-col .sc { position: absolute; left: 0; }
.sp-col.ok::before, .sp-top .ok::before { content: ''; position: absolute; left: -2px; right: -2px; top: -2px; bottom: 0; border-radius: 9px; box-shadow: 0 0 0 2px var(--gold); background: rgba(var(--gold-rgb), .12); pointer-events: none; z-index: 0; }
.sp-top .ok::before { bottom: -2px; }
.sp-col .sc.empty { top: 0; }
.sp-stock .cnt { position: absolute; right: 3px; bottom: 3px; z-index: 2; min-width: 20px; height: 20px; border-radius: 10px; background: rgba(0,0,0,.7); color: var(--cream); font-size: 12px; font-weight: 800; display: flex; align-items: center; justify-content: center; padding: 0 5px; box-sizing: border-box; }
.sp-stock .recycle { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: rgba(255,255,255,.5); font-size: 26px; }
.sp-bar { display: flex; gap: 8px; flex-shrink: 0; padding-bottom: 2px; }
.sp-bar .btn { flex: 1; min-height: 46px; padding: 0 6px; font-size: 15px; }
.sp-bar .btn.warn { background: #a24a35; color: #fff; box-shadow: none; }
.sp-bar .btn.go { animation: spglow 1.2s ease-in-out infinite alternate; }
@keyframes spglow { from { box-shadow: 0 0 0 0 rgba(var(--gold-rgb), .0) } to { box-shadow: 0 0 0 5px rgba(var(--gold-rgb), .45) } }
.sc.shake { animation: spshake .35s ease; }
@keyframes spshake { 0%,100% { transform: translateX(0) } 20% { transform: translateX(-5px) } 60% { transform: translateX(5px) } }
.sp-float { position: fixed; z-index: 60; pointer-events: none; filter: drop-shadow(0 8px 10px rgba(0,0,0,.45)); }
.sp-float .sc { position: absolute; }
.sp-ready { text-align: center; padding: 56px 0 30px; }
.sp-ready .n { font-family: var(--serif); font-size: 120px; font-weight: 700; line-height: 1; }
.sp-rows { display: flex; flex-direction: column; gap: 8px; }
.sp-row { display: flex; align-items: center; gap: 10px; background: var(--panel); border-radius: 12px; padding: 9px 12px; border-left: 6px solid var(--pc, #888); }
.sp-row .nm { flex: 1; min-width: 0; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sp-row .nm small { display: block; font-weight: 500; font-size: 12px; color: var(--mint); }
.sp-row .sc2 { font-family: var(--serif); font-size: 22px; font-weight: 700; }
.sp-row.me { background: #2b4a3b; }
.sp-row .pos { width: 22px; font-weight: 800; color: var(--gold); }
.sp-wrap.sp10 { touch-action: manipulation; gap: 4px; }
.sp10 .sp-tab { display: grid; grid-template-columns: repeat(10, var(--w)); justify-content: space-between; }
.sp-pips { display: flex; align-items: center; gap: 4px; height: 16px; flex-shrink: 0; padding: 0 2px; }
.sp-pips i { flex: 1; height: 10px; border-radius: 5px; background: rgba(255,255,255,.12); }
.sp-pips i.on { background: var(--gold); }
.sp-pips span { font-size: 11px; font-weight: 800; letter-spacing: .8px; color: var(--mint); text-transform: uppercase; margin-left: 6px; white-space: nowrap; }
.sp10 .sp-col { cursor: pointer; }
.sp10 .sc.pick { box-shadow: 0 0 0 2px var(--gold), 0 3px 8px rgba(0,0,0,.5); z-index: 3; }
.sp-hint { height: 18px; flex-shrink: 0; font-size: 13px; font-weight: 600; text-align: center; color: var(--mint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sp-hint.warn { color: var(--gold); }
.sp-bar .btn.deal { flex: 2; min-height: 52px; font-size: 16px; font-weight: 800; }
.sp-bar .btn.deal:disabled { opacity: .45; }
.sp-bar .btn { min-height: 52px; }

.sp-head { border-bottom: 2px solid rgba(255,216,130,.3); }
.sp-head .st b { color: var(--gold); }
.sp-head .pl { border-radius: 3px; }
.sp-row { background: linear-gradient(90deg, rgba(8,18,60,.75), rgba(20,40,110,.55)); border-radius: 10px; box-shadow: inset 0 0 0 1.5px rgba(255,216,130,.22); }
.sp-row.me { background: linear-gradient(90deg, rgba(120,90,20,.55), rgba(255,216,130,.2)); }
.sp-pips i { border-radius: 2px; box-shadow: inset 0 0 0 1px rgba(255,216,130,.25); }
.sp-bar .btn.warn { background: #7a2a2a; }
`;
function ensureCss() { if (!document.getElementById('sol-play-css')) document.head.append(el('style', { id: 'sol-play-css' }, css)); }

const S = { app: null, v: null, ctx: null, gest: null, drag: null, pending: false, busy: false, busyT: null, give: false, giveT: null, round: null, reveal: null, moves: -1, home: 0, won: false, timer: null, sel: null };
const GAP = 4;

// Send a move. A tap with nowhere to go just wiggles the card; other refusals say why.
function post(a, node) {
  const { ctx } = S;
  S.busy = true;
  clearTimeout(S.busyT); S.busyT = setTimeout(() => { S.busy = false; }, 1500);
  return netPost(`/api/rooms/${ctx.room.code}/action`, { pid: ctx.pid, action: a }).catch(e => {
    S.busy = false;
    if (a.type === 'auto' && node && node.isConnected) { node.classList.remove('shake'); void node.offsetWidth; node.classList.add('shake'); }
    else ctx.toast(e.message);
  });
}

function cardW() {
  const total = Math.min(520, document.documentElement.clientWidth) - 32 + 20 - 8;
  return Math.max(36, Math.min(64, Math.floor((total - 6 * GAP) / 7)));
}

export function render(app, v, ctx) {
  ensureCss();
  S.app = app; S.v = v; S.ctx = ctx;
  if (S.drag) { S.pending = true; return; }
  S.busy = false;
  const now = ctx.now();
  if (S.round !== v.startsAt) {
    S.round = v.startsAt; S.give = false; S.sel = null; S.moves = -1; S.home = 0; S.won = false;
  }
  clearTimeout(S.reveal);
  if (v.startsAt > now) S.reveal = setTimeout(() => ctx.rerender(), v.startsAt - now + 60);
  clearInterval(S.timer);
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Solitaire Race'), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.mode === 'spider' ? `Spider · ${v.suits} suit${v.suits > 1 ? 's' : ''}` : v.draw === 3 ? 'Draw 3' : 'Draw 1'));

  if (v.finished) return renderEnd(app, v, ctx, header, name, P);
  if (!v.me) return put(app, header, el('div', { class: 'panel' }, 'You are watching this race.'), standings(v, ctx, name, P));
  if (now < v.startsAt) {
    return put(app, header, el('div', { class: 'sp-ready' }, el('div', { class: 'n', 'data-ends': String(v.startsAt), 'data-fmt': 's' }, ''),
      el('div', { class: 'sub' }, 'Same shuffle for everyone. Get ready!')));
  }
  if (v.me.done) return renderDone(app, v, ctx, header, name, P);
  if (spider(v)) renderSpider(app, v, ctx); else renderPlay(app, v, ctx);
}

const spider = (v) => v.mode === 'spider';
const progText = (v, p) => (spider(v) ? `${p.runs}/${SPIDER_RUNS}` : `${p.home}/52`);

function standings(v, ctx, name, P) {
  const ranked = v.order_rank || v.order;
  const byId = Object.fromEntries(v.players.map(p => [p.id, p]));
  return el('div', { class: 'sp-rows' }, ranked.map((id, i) => {
    const p = byId[id];
    const sub = p.done === 'won' ? `Cleared in ${fmtTime(p.at)}` : p.done === 'gaveup' ? 'Gave up' : p.done === 'timeout' ? 'Out of time' : `${p.moves} moves`;
    return el('div', { class: `sp-row${id === ctx.pid ? ' me' : ''}`, style: { '--pc': P.get(id)?.color || '#888' } },
      el('span', { class: 'pos' }, i + 1), el('span', { class: 'nm' }, name(id), el('small', {}, sub)),
      el('span', { class: 'sc2' }, progText(v, p)));
  }));
}

function renderDone(app, v, ctx, header, name, P) {
  const me = v.me;
  if (me.done === 'won' && !S.won) { S.won = true; sfx.chime(true); }
  const place = (v.order_rank || []).indexOf(ctx.pid) + 1;
  put(app, header,
    el('div', {}, el('h1', {}, me.done === 'won' ? (spider(v) ? 'Table cleared!' : 'Deck cleared!') : me.done === 'gaveup' ? 'You gave up' : 'Time is up'),
      el('div', { class: 'sub' }, me.done === 'won' ? `${fmtTime(me.at)} · ${me.moves} moves${v.order.length > 1 ? ` · ${ordinal(place)} so far` : ''}` : spider(v) ? `${me.runs}/${SPIDER_RUNS} runs done` : `${me.home}/52 cards home`)),
    el('div', { class: 'sub' }, 'Waiting for the others to finish…'), standings(v, ctx, name, P));
}

function renderEnd(app, v, ctx, header, name, P) {
  const mine = v.results.find(r => r.id === ctx.pid);
  const place = v.results.findIndex(r => r.id === ctx.pid) + 1;
  put(app, header,
    el('div', {}, el('h1', {}, mine?.win ? 'You won!' : v.resultTitle || 'Round over'),
      el('div', { class: 'sub' }, mine ? `${ordinal(place)} · ${mine.label}` : v.resultNote || '')),
    el('div', { class: 'sp-rows' }, v.results.map((r, i) => el('div', { class: `sp-row${r.id === ctx.pid ? ' me' : ''}`, style: { '--pc': P.get(r.id)?.color || '#888' } },
      el('span', { class: 'pos' }, i + 1), el('span', { class: 'nm' }, name(r.id), el('small', {}, r.label)), el('span', { class: 'sc2' }, spider(v) ? `${r.score}/${SPIDER_RUNS}` : `${r.score}/52`)))),
    el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'solitaire', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
    el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
}

function renderPlay(app, v, ctx) {
  const me = v.me, W = cardW();
  if (S.moves >= 0 && me.moves > S.moves) sfx.flip();
  if (me.home > S.home) sfx.tick();
  S.moves = me.moves; S.home = me.home;

  const place = (v.order_rank || []).indexOf(ctx.pid) + 1;
  const timeEl = el('b', { class: 'sp-time' }, fmtTime(ctx.now() - v.startsAt));
  const head = el('div', { class: 'bar sp-head' },
    el('div', { class: 'st' }, timeEl, el('span', {}, 'Time')),
    v.order.length > 1 ? el('span', { class: 'pl' }, `${ordinal(place)} of ${v.order.length}`) : el('div', { class: 'st c' }, el('b', {}, me.moves), el('span', {}, 'Moves')),
    el('div', { class: 'st r' }, el('b', {}, `${me.home}/52`), el('span', {}, 'Home')));
  S.timer = setInterval(() => { const n = document.querySelector('.sp-time'); if (n) n.textContent = fmtTime(S.ctx.now() - S.v.startsAt); }, 500);

  // Top row: stock, waste (fanned over two columns), then the four foundations.
  const stock = el('div', { class: 'sp-stock', 'data-p': 'stock' },
    me.stock ? backEl(W) : slotEl(W),
    me.stock ? el('span', { class: 'cnt' }, me.stock) : null,
    !me.stock && me.wasteN ? el('span', { class: 'recycle' }, '↺') : null);
  const waste = el('div', { class: 'sp-waste' });
  me.waste.forEach((id, i) => {
    const top = i === me.waste.length - 1;
    const c = cardEl(id, W, top ? { 'data-p': 'waste', 'data-id': id } : {});
    c.style.left = `${i * Math.round(W * 0.4)}px`;
    waste.append(c);
  });
  const tops = [0, 1, 2, 3].map(s => {
    const n = me.found[s];
    const holder = el('div', { 'data-drop': 'found', 'data-suit': s });
    holder.append(n ? cardEl(s * 13 + n - 1, W, { 'data-p': 'found', 'data-suit': s, 'data-id': s * 13 + n - 1 }) : slotEl(W, s));
    return holder;
  });
  const top = el('div', { class: 'sp-top' }, stock, waste, ...tops); // grid: 1 stock, 2-3 waste, 4-7 foundations

  const cols = me.tab.map((col, ci) => {
    const c = el('div', { class: 'sp-col', 'data-drop': 'tab', 'data-col': ci });
    if (!col.down && !col.up.length) c.append(slotEl(W, null, { class: 'sc slot empty' }));
    for (let k = 0; k < col.down; k++) c.append(backEl(W));
    col.up.forEach((id, k) => c.append(cardEl(id, W, { 'data-p': 'tab', 'data-col': ci, 'data-idx': col.down + k, 'data-id': id })));
    return c;
  });
  const tab = el('div', { class: 'sp-tab' }, cols);

  const give = el('button', { class: 'btn ghost', onclick: (e) => {
    if (!S.give) { S.give = true; e.target.textContent = 'Sure? Tap again'; e.target.classList.add('warn'); clearTimeout(S.giveT); S.giveT = setTimeout(() => { S.give = false; e.target.textContent = 'Give up'; e.target.classList.remove('warn'); }, 3000); return; }
    S.give = false; post({ type: 'giveup' });
  } }, S.give ? 'Sure? Tap again' : 'Give up');
  const bar = el('div', { class: 'sp-bar' },
    el('button', { class: 'btn ghost', disabled: !me.canUndo, onclick: () => post({ type: 'undo' }) }, 'Undo'),
    me.canAuto ? el('button', { class: 'btn go', onclick: () => post({ type: 'autofinish' }) }, 'Auto-finish') : null,
    give);

  const wrap = el('div', { class: 'sp-wrap', style: { '--w': `${W}px` } }, head, top, tab, bar);
  wrap.addEventListener('pointerdown', onDown);
  put(app, wrap);
  layoutTab(tab, me, W);
}

// ---- Spider: ten narrow columns; tap a card to pick up its run, tap a column to drop it ----
function spiderW() {
  const total = Math.min(520, document.documentElement.clientWidth) - 32 + 20 - 8;
  return Math.max(26, Math.min(52, Math.floor((total - 9 * 2) / 10)));
}
function redrawSpider() { if (S.v && S.v.mode === 'spider' && S.v.me && !S.v.me.done) renderSpider(S.app, S.v, S.ctx); }

function renderSpider(app, v, ctx) {
  const me = v.me, W = spiderW();
  if (S.moves >= 0 && me.moves > S.moves) sfx.flip();
  if (me.runs > S.home) sfx.tick();
  S.moves = me.moves; S.home = me.runs;
  if (S.sel && !(S.sel.col < me.tab.length && spPickable(me, S.sel.col, S.sel.idx))) S.sel = null;

  const place = (v.order_rank || []).indexOf(ctx.pid) + 1;
  const timeEl = el('b', { class: 'sp-time' }, fmtTime(ctx.now() - v.startsAt));
  const head = el('div', { class: 'bar sp-head' },
    el('div', { class: 'st' }, timeEl, el('span', {}, 'Time')),
    v.order.length > 1 ? el('span', { class: 'pl' }, `${ordinal(place)} of ${v.order.length}`) : el('div', { class: 'st c' }, el('b', {}, me.moves), el('span', {}, 'Moves')),
    el('div', { class: 'st r' }, el('b', {}, `${me.runs}/${SPIDER_RUNS}`), el('span', {}, 'Runs')));
  S.timer = setInterval(() => { const n = document.querySelector('.sp-time'); if (n) n.textContent = fmtTime(S.ctx.now() - S.v.startsAt); }, 500);

  const pips = el('div', { class: 'sp-pips' }, Array.from({ length: SPIDER_RUNS }, (_, i) => el('i', { class: i < me.runs ? 'on' : '' })), el('span', {}, 'Runs done'));
  const sel = S.sel, lead = sel ? me.tab[sel.col].up[sel.idx - me.tab[sel.col].down] : null;
  const cols = me.tab.map((col, ci) => {
    const c = el('div', { class: 'sp-col', 'data-drop': 'tab', 'data-col': ci, onclick: (e) => onSpiderTap(e, ci) });
    if (sel && ci !== sel.col && spFitsOn(me, lead, ci)) c.classList.add('ok');
    if (!col.down && !col.up.length) c.append(slotEl(W, null, { class: 'sc slot empty' }));
    for (let k = 0; k < col.down; k++) c.append(backEl(W));
    col.up.forEach((id, k) => {
      const idx = col.down + k;
      const picked = sel && sel.col === ci && idx >= sel.idx;
      c.append(cardEl(id, W, { class: `sc nr${picked ? ' pick' : ''}`, 'data-p': 'tab', 'data-col': ci, 'data-idx': idx, 'data-id': id }));
    });
    return c;
  });
  const tab = el('div', { class: 'sp-tab' }, cols);

  const hint = sel ? 'Tap a column to drop it · tap the card again to auto-move' : me.dealWhy && me.deals ? me.dealWhy : 'Tap a card to pick up its run';
  const give = el('button', { class: 'btn ghost', onclick: (e) => {
    if (!S.give) { S.give = true; e.target.textContent = 'Sure? Tap again'; e.target.classList.add('warn'); clearTimeout(S.giveT); S.giveT = setTimeout(() => { S.give = false; e.target.textContent = 'Give up'; e.target.classList.remove('warn'); }, 3000); return; }
    S.give = false; post({ type: 'giveup' });
  } }, S.give ? 'Sure? Tap again' : 'Give up');
  const bar = el('div', { class: 'sp-bar' },
    el('button', { class: 'btn deal', disabled: !!me.dealWhy, 'aria-label': me.dealWhy || 'Deal 10 cards', onclick: () => { S.sel = null; sfx.flip(); post({ type: 'deal' }); } },
      me.deals ? `Deal 10 · ${me.deals} left` : 'No deals left'),
    el('button', { class: 'btn ghost', disabled: !me.canUndo, onclick: () => { S.sel = null; post({ type: 'undo' }); } }, 'Undo'),
    give);

  const wrap = el('div', { class: 'sp-wrap sp10', style: { '--w': `${W}px` } }, head, pips, tab, el('div', { class: `sp-hint${me.dealWhy && me.deals && !sel ? ' warn' : ''}` }, hint), bar);
  put(app, wrap);
  layoutSpider(tab, me, W);
}

function layoutSpider(tab, me, W) {
  const H = tab.clientHeight, h = Math.round(W * 1.4);
  const upMax = Math.round(W * 0.5), upMin = 11;
  [...tab.children].forEach((colEl, ci) => {
    const col = me.tab[ci], nd = col.down, nu = col.up.length;
    let d = Math.max(4, Math.round(W * 0.14)), u = upMax;
    const need = () => nd * d + Math.max(0, nu - 1) * u + h;
    if (need() > H) u = Math.max(upMin, Math.floor((H - h - nd * d) / Math.max(1, nu - 1)));
    if (need() > H) d = Math.max(2, Math.floor((H - h - Math.max(0, nu - 1) * u) / Math.max(1, nd)));
    let y = 0;
    [...colEl.children].forEach((c, i) => {
      if (c.classList.contains('empty')) return;
      c.style.top = `${y}px`;
      y += i < nd ? d : u;
    });
  });
}

function onSpiderTap(e, ci) {
  const { v, ctx } = S;
  if (S.busy || !v || !v.me) return;
  const me = v.me, card = e.target.closest('[data-p="tab"]');
  const idx = card ? Number(card.dataset.idx) : null;
  const sel = S.sel;
  if (sel && card && sel.col === ci && sel.idx === idx) { S.sel = null; post({ type: 'auto', from: { col: ci, idx } }, card); return; }
  if (sel && ci !== sel.col) {
    const lead = me.tab[sel.col].up[sel.idx - me.tab[sel.col].down];
    if (spFitsOn(me, lead, ci)) { const from = { col: sel.col, idx: sel.idx }; S.sel = null; post({ type: 'move', from, to: { col: ci } }); return; }
  }
  if (card && spPickable(me, ci, idx)) { S.sel = { col: ci, idx }; sfx.tick(); redrawSpider(); return; }
  if (card && !card.classList.contains('dn')) ctx.toast('Only a one-suit run in order can be picked up.');
  else if (sel) ctx.toast('That card cannot go there.');
  if (sel) { S.sel = null; redrawSpider(); }
}

// Stack offsets: shrink the steps of tall columns so everything stays on screen.
function layoutTab(tab, me, W) {
  const H = tab.clientHeight, h = Math.round(W * 1.4);
  const upMax = Math.round(W * 0.58), upMin = Math.round(W * 0.3);
  [...tab.children].forEach((colEl, ci) => {
    const col = me.tab[ci], nd = col.down, nu = col.up.length;
    let d = Math.round(W * 0.2), u = upMax;
    const need = () => nd * d + Math.max(0, nu - 1) * u + h;
    if (need() > H) { u = Math.max(upMin, Math.floor((H - h - nd * d) / Math.max(1, nu - 1))); }
    if (need() > H) { d = Math.max(4, Math.floor((H - h - Math.max(0, nu - 1) * u) / Math.max(1, nd))); }
    let y = 0;
    [...colEl.children].forEach((c, i) => {
      if (c.classList.contains('empty')) return;
      c.style.top = `${y}px`;
      y += i < nd ? d : u;
    });
  });
}

// ---- gestures: tap = auto move, drag = place ----
function fromOf(t) {
  const p = t.dataset.p;
  if (p === 'waste') return { pile: 'waste' };
  if (p === 'found') return { pile: 'found', suit: Number(t.dataset.suit) };
  return { pile: 'tab', col: Number(t.dataset.col), idx: Number(t.dataset.idx) };
}
function onDown(e) {
  if (S.busy || S.drag || S.gest || (e.button != null && e.button > 0)) return;
  const t = e.target.closest('[data-p]');
  if (!t) return;
  S.gest = { t, x: e.clientX, y: e.clientY, id: e.pointerId };
  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', onCancel);
}
function stopListening() {
  document.removeEventListener('pointermove', onMove);
  document.removeEventListener('pointerup', onUp);
  document.removeEventListener('pointercancel', onCancel);
}
function startDrag(e) {
  const g = S.gest, t = g.t, p = t.dataset.p;
  if (p === 'stock') return false;
  let els = [t];
  if (p === 'tab') els = [...S.app.querySelectorAll(`[data-p="tab"][data-col="${t.dataset.col}"]`)].filter(n => Number(n.dataset.idx) >= Number(t.dataset.idx));
  const r0 = els[0].getBoundingClientRect();
  const box = el('div', { class: 'sp-float', style: { left: `${r0.left}px`, top: `${r0.top}px`, width: `${r0.width}px`, height: '1px' } });
  for (const n of els) {
    const r = n.getBoundingClientRect(), c = n.cloneNode(true);
    c.style.left = `${r.left - r0.left}px`; c.style.top = `${r.top - r0.top}px`;
    box.append(c);
    n.style.visibility = 'hidden';
  }
  document.body.append(box);
  S.drag = { box, els, ox: g.x - r0.left, oy: g.y - r0.top, w: r0.width, h: r0.height, from: fromOf(t), lead: Number(t.dataset.id), n: els.length };
  // light up the places this card may go
  const me = S.v.me;
  S.app.querySelectorAll('.sp-col').forEach(c => { if (fitsOn(me, S.drag.lead, Number(c.dataset.col)) && !(S.drag.from.pile === 'tab' && S.drag.from.col === Number(c.dataset.col))) c.classList.add('ok'); });
  if (S.drag.n === 1 && S.drag.from.pile !== 'found') {
    const s = suitOf(S.drag.lead);
    if (me.found[s] === rankOf(S.drag.lead) - 1) { const h = S.app.querySelector(`[data-drop="found"][data-suit="${s}"]`); if (h) h.classList.add('ok'); }
  }
  return true;
}
function onMove(e) {
  const g = S.gest; if (!g) return;
  if (!S.drag) {
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 8) return;
    if (!startDrag(e)) return;
  }
  const d = S.drag;
  d.box.style.left = `${e.clientX - d.ox}px`; d.box.style.top = `${e.clientY - d.oy}px`;
  d.px = e.clientX; d.py = e.clientY;
}
function dropTarget(d, e) {
  const cx = (d.px != null ? d.px - d.ox : e.clientX - d.ox) + d.w / 2, cy = (d.py != null ? d.py - d.oy : e.clientY - d.oy) + d.h * 0.3;
  const pts = [[e.clientX, e.clientY], [cx, cy]];
  const slots = [...S.app.querySelectorAll('[data-drop="found"]')];
  for (const [x, y] of pts) for (const s of slots) { const r = s.getBoundingClientRect(); if (x >= r.left - 3 && x <= r.right + 3 && y >= r.top - 6 && y <= r.bottom + 6) return { pile: 'found' }; }
  const cols = [...S.app.querySelectorAll('.sp-col')];
  const area = S.app.querySelector('.sp-tab').getBoundingClientRect();
  if (cy < area.top - 40) return null;
  let best = null, bd = 1e9;
  for (const c of cols) { const r = c.getBoundingClientRect(); const dd = Math.abs((r.left + r.right) / 2 - cx); if (dd < bd) { bd = dd; best = c; } }
  return best && bd < d.w * 0.9 ? { pile: 'tab', col: Number(best.dataset.col) } : null;
}
function cleanupDrag(restore) {
  const d = S.drag;
  if (!d) return;
  if (restore) d.els.forEach(n => { n.style.visibility = ''; });
  d.box.remove();
  S.app.querySelectorAll('.ok').forEach(n => n.classList.remove('ok'));
  S.drag = null;
}
function finishPending() { if (S.pending) { S.pending = false; S.ctx.rerender(); } }
function onUp(e) {
  stopListening();
  const g = S.gest; S.gest = null;
  if (!g) return;
  if (S.drag) {
    const d = S.drag, to = dropTarget(d, e);
    const same = to && to.pile === 'tab' && d.from.pile === 'tab' && d.from.col === to.col;
    if (!to || same) { cleanupDrag(true); finishPending(); return; }
    cleanupDrag(false);
    d.els.forEach(n => { n.style.visibility = 'hidden'; }); // hidden until the table updates
    post({ type: 'move', from: d.from, to }).then(() => { }).finally(() => { setTimeout(() => { d.els.forEach(n => { if (n.isConnected) n.style.visibility = ''; }); }, 1500); });
    finishPending();
    return;
  }
  // a tap
  if (g.t.dataset.p === 'stock') { sfx.flip(); post({ type: 'draw' }); return; }
  post({ type: 'auto', from: fromOf(g.t) }, g.t);
}
function onCancel() { stopListening(); S.gest = null; if (S.drag) { cleanupDrag(true); finishPending(); } }
