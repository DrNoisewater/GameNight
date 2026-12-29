// Word Hunt — TV board, countdown, live word counts and the results reveal.
import { el, sfx, morph } from '../net.js';
import { CSS, dieNode, isRace, colStats, lenLabel, inkFor, bucketOf } from './wordhunt-common.js';

const css = CSS + `
.whv { display: flex; gap: 44px; height: 100%; align-items: center; }
.whv-gridwrap { width: 780px; height: 780px; flex-shrink: 0; background: var(--wood-dark); border-radius: 30px; padding: 34px; box-shadow: 0 16px 40px rgba(0,0,0,.4), inset 0 0 0 6px #6b4528; display: flex; }
.whv-gridwrap .wh-grid { width: 100%; height: 100%; }
.whv-side { flex: 1; display: flex; flex-direction: column; gap: 22px; height: 100%; min-width: 0; }
.whv-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); letter-spacing: .2px; }
.whv-timer { position: relative; width: 250px; height: 250px; align-self: center; }
.whv-timer svg { position: absolute; inset: 0; transform: rotate(-90deg); }
.whv-timer .cd { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-family: var(--serif); font-size: 74px; font-weight: 700; }
.whv-ring { stroke-dasharray: 690.8; animation-name: whring; animation-timing-function: linear; animation-fill-mode: forwards; }
@keyframes whring { from { stroke-dashoffset: 0 } to { stroke-dashoffset: 690.8 } }
.whv-ps { display: flex; flex-direction: column; gap: 10px; }
.whv-p { display: flex; align-items: center; gap: 14px; background: var(--panel); border-radius: 16px; padding: 12px 18px; }
.whv-p .nm { flex: 1; font-weight: 700; font-size: 20px; }
.whv-p .ct { font-family: var(--serif); font-size: 30px; font-weight: 700; }
.whv-p .ct small { font-family: var(--sans); font-size: 14px; color: var(--mint); font-weight: 500; margin-left: 6px; }
.whv-p .dn { font-size: 12px; font-weight: 700; letter-spacing: 1.5px; color: var(--gold); }
.whv-kb { background: var(--paper); color: var(--ink); border-radius: 16px; padding: 14px 18px; }
.whv-kb .typed { font-weight: 800; font-size: 30px; letter-spacing: 4px; min-height: 38px; }
.whv-kb .fb { font-size: 15px; color: var(--ink-soft); }
.whv-ready { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; z-index: 5; pointer-events: none; background: rgba(var(--shade-rgb), .55); backdrop-filter: blur(4px); border-radius: inherit; }
.whv-ready .n { font-family: var(--serif); font-size: 220px; font-weight: 700; line-height: 1; text-shadow: 0 10px 30px rgba(0,0,0,.4); }
.whv-ready .t { font-size: 28px; font-weight: 600; color: var(--cream); }

.whc { display: flex; gap: 30px; height: 100%; align-items: stretch; }
.whc-left { width: 560px; flex-shrink: 0; display: flex; flex-direction: column; justify-content: center; gap: 18px; }
.whc-left .whv-gridwrap { width: 560px; height: 560px; padding: 24px; position: relative; }
.whc-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 14px; padding: 6px 0; }
.whc-top { display: flex; align-items: center; gap: 20px; min-height: 84px; flex-shrink: 0; }
.whc-clock { font-family: var(--serif); font-size: 64px; font-weight: 700; line-height: 1; min-width: 190px; height: 82px; font-variant-numeric: tabular-nums; }
.whc-clock span { display: block; min-height: 64px; }
.whc-clock small { display: block; font-family: var(--sans); font-size: 14px; letter-spacing: 2px; color: var(--mint); font-weight: 700; }
.whc-score { flex: 1; display: grid; grid-template-columns: repeat(var(--cols, 4), minmax(0, 1fr)); gap: 8px; }
.whc-p { display: flex; align-items: center; gap: 8px; background: var(--panel); border-radius: 14px; padding: 8px 12px; min-width: 0; border-left: 8px solid var(--pc); }
.whc-p .nm { flex: 1; min-width: 0; font-weight: 700; font-size: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.whc-p .sc { font-family: var(--serif); font-size: 34px; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; flex-shrink: 0; }
.whc-p.lead { box-shadow: 0 0 0 3px var(--gold); }
.whc-p.bump .sc { animation: whbump .5s ease; }
@keyframes whbump { 0% { transform: scale(1) } 40% { transform: scale(1.45); color: var(--gold) } 100% { transform: scale(1) } }
.whc-cols { flex: 1; min-height: 0; display: grid; gap: 10px; }
.whc-col { background: var(--panel); border-radius: 16px; padding: 10px 10px 8px; display: flex; flex-direction: column; gap: 8px; min-height: 0; overflow: hidden; }
.whc-col .hd { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; border-bottom: 2px solid rgba(246,238,220,.16); padding-bottom: 6px; }
.whc-col .ln { font-family: var(--serif); font-size: 40px; font-weight: 700; line-height: 1; color: var(--gold); }
.whc-col .ct { font-weight: 800; font-size: 22px; }
.whc-col .ct small { font-size: 14px; color: var(--mint); font-weight: 600; }
.whc-col.full .ct { color: var(--gold); }
.whc-col .pt { font-size: 12px; color: var(--mint); font-weight: 700; letter-spacing: 1px; }
.whc-chips { display: flex; flex-direction: column; gap: 5px; overflow: hidden; flex: 1; min-height: 0; align-content: flex-start; flex-wrap: wrap; }
.whc-chip { border-radius: 8px; padding: 3px 9px; font-weight: 800; font-size: 17px; letter-spacing: .6px; text-transform: uppercase; white-space: nowrap; box-shadow: 0 2px 0 rgba(0,0,0,.28); }
.whc-chip.new { animation: whchip .7s cubic-bezier(.2,1.4,.4,1) both; }
@keyframes whchip { 0% { transform: scale(.2) translateY(-20px); opacity: 0; filter: brightness(2) } 60% { transform: scale(1.25); opacity: 1 } 100% { transform: scale(1); filter: none } }
.whc-more { font-size: 13px; color: var(--mint); font-weight: 700; }

.whr { display: flex; flex-direction: column; gap: 18px; height: 100%; }
.whr-top { display: flex; align-items: baseline; gap: 16px; }
.whr-cols { display: grid; gap: 14px; flex: 1; min-height: 0; }
.whr-col { background: var(--paper); color: var(--ink); border-radius: 18px; padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; min-height: 0; overflow: hidden; }
.whr-col.win { box-shadow: 0 0 0 4px var(--gold); }
.whr-col .hd { display: flex; align-items: center; gap: 10px; }
.whr-col .hd .nm { font-weight: 700; font-size: 20px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.whr-col .hd .sc { font-family: var(--serif); font-size: 34px; font-weight: 700; }
.whr-words { display: flex; flex-wrap: wrap; gap: 6px; align-content: flex-start; overflow: hidden; }
.whr-w { background: #fffaf0; border-radius: 8px; padding: 4px 9px; font-weight: 700; font-size: 16px; text-transform: uppercase; letter-spacing: .5px; }
.whr-w small { font-weight: 600; color: var(--gold-deep); margin-left: 4px; }
.whr-w.shared { text-decoration: line-through; color: #a8987a; background: transparent; border: 1px dashed #d4c39c; }
.whr-missed { background: var(--panel); border-radius: 18px; padding: 14px 18px; display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.whr-missed .w { background: rgba(246,238,220,.14); border-radius: 8px; padding: 4px 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; }
.whr-btns { display: flex; gap: 12px; }
.whv-gridwrap { background: linear-gradient(#1c4a6e, #0f2f48); border-radius: 24px; box-shadow: 0 16px 40px rgba(0,0,0,.45), inset 0 0 0 6px #e8d6a8, inset 0 0 0 9px #8a6a30, inset 0 10px 24px rgba(0,0,0,.55); }
.whv-timer .cd { padding-top: 40px; color: #ffe2a0; }
.whv-timer .cd::before { content: ''; position: absolute; top: 58px; left: 50%; margin-left: -17px; width: 34px; height: 42px; background: #e6b85c; clip-path: polygon(0 0, 100% 0, 58% 50%, 100% 100%, 0 100%, 42% 50%); opacity: .9; }
.whv-p { background: linear-gradient(#1c4a6e, #14384f); border-radius: 12px; border-bottom: 3px solid #0a2030; }
.whv-kb { background: #f3e8c8; border-radius: 12px; box-shadow: inset 0 3px 0 #fff, 0 4px 0 #b79f6a; }
.whc-col { background: linear-gradient(#173f5d, #102f46); border-radius: 12px; }
.whc-p { background: linear-gradient(#1c4a6e, #14384f); }
.whc-chip { background-image: linear-gradient(rgba(255,255,255,.28), rgba(255,255,255,0) 60%); border-radius: 6px; }
`;
function ensureCss() { if (!document.getElementById('wh-tv-css')) document.head.append(el('style', { id: 'wh-tv-css' }, css)); }

let seenClaims = new Set(), lastLive = {}, shook = null, typed = '', fbText = '', fbKind = '', lastRound = null, revealTimer = null, tickTimer = null, kbPid = null;

function localTyper(v, ctx) {
  return v.order.find(id => ctx.seats[id]?.input === 'keyboard') || null;
}

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const now = ctx.now();
  if (lastRound !== v.endsAt) {
    lastRound = v.endsAt; seenClaims = new Set(); lastLive = {}; typed = ''; fbText = ''; kbPid = null;
    clearInterval(tickTimer);
    const key = window.gnTv?.gameKey;
    tickTimer = setInterval(() => {
      const left = v.endsAt - ctx.now();
      if (window.gnTv?.gameKey !== key || left <= 0) { clearInterval(tickTimer); return; }
      if (left <= 10500) sfx.tick();
    }, 1000);
  }
  clearTimeout(revealTimer);
  const rkey = window.gnTv?.gameKey;
  if (v.startsAt > now) revealTimer = setTimeout(() => { if (window.gnTv?.gameKey !== rkey) return; if (ctx.now() >= v.startsAt) sfx.rattle(); window.gnTv?.rerender(); }, Math.max(60, v.startsAt - now + 30));
  if (v.finished) { clearInterval(tickTimer); return renderResults(root, v, ctx, name, P); }

  const before = now < v.startsAt;
  kbPid = localTyper(v, ctx);
  const dice = v.grid.map((l, i) => {
    const d = dieNode(l);
    if (before) d.classList.add('hide');
    else if (shook !== v.startsAt) { d.classList.add('shake'); d.style.animationDelay = `${(i % v.n) * 40 + Math.floor(i / v.n) * 60}ms`; }
    return d;
  });
  if (!before) shook = v.startsAt;

  if (isRace(v)) return renderRace(root, v, ctx, dice, before, name, P);

  const total = Math.max(1, v.endsAt - v.startsAt);
  const elapsed = Math.max(0, now - v.startsAt);
  const ring = el('div', { class: 'whv-timer' },
    el('span', { html: `<svg viewBox="0 0 250 250" width="250" height="250" aria-hidden="true"><circle cx="125" cy="125" r="110" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="16"/><circle class="whv-ring" cx="125" cy="125" r="110" fill="none" stroke="#e6b85c" stroke-width="16" stroke-linecap="round" style="animation-duration:${total}ms;animation-delay:-${before ? 0 : elapsed}ms;animation-play-state:${before ? 'paused' : 'running'}"/></svg>` }),
    el('div', { class: 'cd', 'data-ends': String(v.endsAt) }, ''));

  const ps = el('div', { class: 'whv-ps' }, v.order.map(id => el('div', { class: 'whv-p' },
    el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '18px', height: '18px' } }),
    el('span', { class: 'nm' }, name(id)),
    v.done[id] ? el('span', { class: 'dn' }, 'DONE') : null,
    el('span', { class: 'ct' }, v.counts[id], el('small', {}, v.counts[id] === 1 ? 'word' : 'words')))));

  const kb = kbPid ? el('div', { class: 'whv-kb' },
    el('div', { style: { fontSize: '13px', fontWeight: 700, letterSpacing: '2px', color: 'var(--ink-soft)' } }, `${name(kbPid).toUpperCase()} · TYPE A WORD, PRESS ENTER`),
    el('div', { class: 'typed' }, typed.toUpperCase() || ' '),
    el('div', { class: 'fb', style: { color: fbKind === 'ok' ? '#2f7a4b' : fbKind ? '#b0412b' : null } }, fbText || ' ')) : null;

  morph(root, el('div', { class: 'whv' },
    el('div', { class: 'whv-gridwrap', style: { position: 'relative' } },
      el('div', { class: 'wh-grid', style: { gridTemplateColumns: `repeat(${v.n}, minmax(0, 1fr))`, '--wh-fs': v.n === 4 ? '104px' : '82px', '--wh-gap': v.n === 4 ? '22px' : '16px' } }, dice),
      before ? el('div', { class: 'whv-ready' }, el('div', { class: 'n', 'data-ends': String(v.startsAt), 'data-fmt': 's' }, ''), el('div', { class: 't' }, 'Get ready to hunt!')) : null),
    el('div', { class: 'whv-side' },
      el('div', { style: { display: 'flex', alignItems: 'baseline', gap: '14px' } }, el('span', { class: 'whv-title' }, 'Word Hunt')),
      ring,
      el('div', { class: 'muted', style: { textAlign: 'center', fontSize: '17px' } }, `${v.minLen}+ letters · letters must touch · ${v.total} words hiding in this grid`),
      ps, kb)));
}

function renderRace(root, v, ctx, dice, before, name, P) {
  const live = v.live || {};
  const ranked = v.order; // stable seat order so chips never reshuffle
  const topScore = Math.max(0, ...v.order.map(id => live[id] || 0));
  const per = Math.min(v.order.length, 4);
  const score = el('div', { class: 'whc-score', style: { '--cols': String(per) } }, ranked.map(id => el('div', {
    class: `whc-p${topScore > 0 && live[id] === topScore ? ' lead' : ''}${(live[id] || 0) > (lastLive[id] || 0) ? ' bump' : ''}`, style: { '--pc': P.get(id)?.color || '#888' } },
    el('span', { class: 'nm' }, name(id)), el('span', { class: 'sc' }, live[id] || 0))));
  lastLive = { ...live };

  // newest claims first within each length column
  const byCol = {};
  (v.claims || []).forEach((c, i) => { (byCol[bucketOf(c.w.length)] = byCol[bucketOf(c.w.length)] || []).unshift({ ...c, i }); });
  const stats = colStats(v);
  const fresh = [];
  const cols = stats.map(s => {
    const list = byCol[s.l] || [];
    const cap = s.l >= 5 ? 18 : s.l === 4 ? 20 : 22;
    const shown = list.slice(0, cap);
    const chips = shown.map(c => {
      const isNew = !seenClaims.has(c.w);
      if (isNew) fresh.push(c.w);
      const col = P.get(c.by)?.color || '#888';
      return el('span', { class: `whc-chip${isNew && !before ? ' new' : ''}`, style: { background: col, color: inkFor(col) } }, c.w);
    });
    return el('div', { class: `whc-col${s.of && s.got >= s.of ? ' full' : ''}` },
      el('div', { class: 'hd' }, el('span', { class: 'ln' }, lenLabel(s.l)), el('span', { class: 'ct' }, s.got, el('small', {}, `/${s.of}`))),
      el('div', { class: 'whc-chips' }, chips, list.length > shown.length ? el('span', { class: 'whc-more' }, `+${list.length - shown.length} more`) : null));
  });
  // words past the per-column cap are never animated, so mark everything seen
  (v.claims || []).forEach(c => seenClaims.add(c.w));
  if (fresh.length) sfx.tick();

  const kb = kbPid ? el('div', { class: 'whv-kb' },
    el('span', { style: { fontSize: '13px', fontWeight: 700, letterSpacing: '2px', color: 'var(--ink-soft)' } }, `${name(kbPid).toUpperCase()} · TYPE A WORD, PRESS ENTER   `),
    el('span', { class: 'typed', style: { marginRight: '14px' } }, typed.toUpperCase() || ' '),
    el('span', { class: 'fb', style: { color: fbKind === 'ok' ? '#2f7a4b' : fbKind ? '#b0412b' : null } }, fbText || ' ')) : null;

  morph(root, el('div', { class: 'whc' },
    el('div', { class: 'whc-left' },
      el('div', { class: 'whv-gridwrap' },
        el('div', { class: 'wh-grid', style: { gridTemplateColumns: `repeat(${v.n}, minmax(0, 1fr))`, '--wh-fs': v.n === 4 ? '76px' : '60px', '--wh-gap': v.n === 4 ? '16px' : '12px' } }, dice),
        before ? el('div', { class: 'whv-ready' }, el('div', { class: 'n', style: { fontSize: '150px' }, 'data-ends': String(v.startsAt), 'data-fmt': 's' }, ''), el('div', { class: 't' }, 'Race starts!')) : null),
      el('div', { class: 'muted', style: { textAlign: 'center', fontSize: '17px' } }, `${v.minLen}+ letters · first to enter a word scores it`)),
    el('div', { class: 'whc-main' },
      el('div', { class: 'whc-top' },
        el('div', { class: 'whc-clock' }, el('small', {}, 'WORD RACE'), el('span', { 'data-ends': String(v.endsAt) }, '')),
        score),
      el('div', { class: 'whc-cols', style: { gridTemplateColumns: stats.map(s => `minmax(0, ${({ 8: 1, 7: 1, 6: 1.05, 5: 1.2, 4: 1.5, 3: 1.7, 2: 1.7 })[s.l] || 1}fr)`).join(' ') } }, cols),
      kb)));
}

function renderResults(root, v, ctx, name, P) {
  const cols = v.results.map(r => {
    const words = v.breakdown[r.id];
    const show = words.slice(0, v.order.length > 4 ? 18 : 30);
    return el('div', { class: `whr-col${r.win ? ' win' : ''}` },
      el('div', { class: 'hd' }, el('span', { class: 'swatch', style: { background: P.get(r.id)?.color, width: '16px', height: '16px' } }),
        el('span', { class: 'nm' }, name(r.id)), el('span', { class: 'sc' }, r.score)),
      el('div', { style: { fontSize: '13px', color: 'var(--ink-soft)' } }, isRace(v) ? `${words.length} word${words.length === 1 ? '' : 's'} claimed` : `${words.length} word${words.length === 1 ? "" : "s"} · ${words.filter(w => w.shared).length} shared`),
      el('div', { class: 'whr-words' }, show.map(w => el('span', { class: `whr-w${w.shared ? ' shared' : ''}` }, w.w, w.shared ? null : el('small', {}, `+${w.pts}`))),
        words.length > show.length ? el('span', { class: 'whr-w', style: { background: 'transparent' } }, `+${words.length - show.length} more`) : null));
  });
  const winners = v.results.filter(r => r.win);
  morph(root, el('div', { class: 'whr' },
    el('div', { class: 'whr-top' }, el('span', { class: 'eyebrow' }, 'Word Hunt · results'),
      el('span', { class: 'whv-title' }, winners.length === 1 ? `${name(winners[0].id)} wins!` : winners.length ? 'It’s a tie!' : 'Nobody scored!'),
      el('span', { class: 'muted', style: { marginLeft: 'auto', fontSize: '17px' } }, isRace(v) ? 'Every word went to the first player to claim it' : 'Crossed-out words were found by more than one player')),
    el('div', { class: 'whr-cols', style: { gridTemplateColumns: `repeat(${Math.min(v.results.length, 4)}, minmax(0, 1fr))` } }, cols),
    v.missed.length ? el('div', { class: 'whr-missed' }, el('span', { style: { fontWeight: 700, color: 'var(--gold)', letterSpacing: '1.5px', fontSize: '14px' } }, 'NOBODY FOUND'),
      v.missed.map(w => el('span', { class: 'w' }, w))) : null,
    el('div', { class: 'whr-btns' },
      el('button', { class: 'btn', 'data-nav': 'again', onclick: () => ctx.restart() }, 'Play again'),
      el('button', { class: 'btn ghost', 'data-nav': 'tolobby', onclick: () => ctx.toLobby() }, 'Back to games'))));
}

export const ownResults = true;

// Local keyboard player types on the TV.
export function onKey(e, v, ctx) {
  const pid = localTyper(v, ctx);
  if (!pid || v.finished || ctx.now() < v.startsAt) return false;
  if (/^[a-zA-Z]$/.test(e.key)) { typed = (typed + e.key.toLowerCase()).slice(0, 16); window.gnTv.rerender(); return true; }
  if (e.key === 'Backspace') { typed = typed.slice(0, -1); window.gnTv.rerender(); return true; }
  if (e.key === 'Enter' && typed) {
    const w = typed; typed = '';
    const P_name = (id) => ctx.players.get(id)?.name || 'someone';
    ctx.actAs(pid, { type: 'word', word: w }).then(r => {
      const f = r.view?.feedback;
      const msgs = { ok: `+${f?.points} ${w.toUpperCase()}`, bad: `${w.toUpperCase()} isn't a word`, dupe: `Already found ${w.toUpperCase()}`, taken: `Taken by ${P_name(f?.by)}`, short: `Words need ${v.minLen}+ letters`, nopath: `${w.toUpperCase()} isn't on the board` };
      fbKind = f?.result === 'ok' ? 'ok' : 'bad'; fbText = msgs[f?.result] || '';
      if (f?.result === 'ok') sfx.tick();
      window.gnTv.rerender();
    }).catch(() => {});
    window.gnTv.rerender();
    return true;
  }
  return false;
}
export function canSteer(v, seats, source) { return v.finished ? true : false; }
