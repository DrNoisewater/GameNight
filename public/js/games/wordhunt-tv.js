// Word Hunt — TV board, countdown, live word counts and the results reveal.
import { el, sfx, put } from '../net.js';
import { CSS, dieNode } from './wordhunt-common.js';

const css = CSS + `
.whv { display: flex; gap: 44px; height: 100%; align-items: center; }
.whv-gridwrap { width: 780px; height: 780px; flex-shrink: 0; background: var(--wood-dark); border-radius: 30px; padding: 34px; box-shadow: 0 16px 40px rgba(0,0,0,.4), inset 0 0 0 6px #6b4528; display: flex; }
.whv-gridwrap .wh-grid { width: 100%; height: 100%; }
.whv-side { flex: 1; display: flex; flex-direction: column; gap: 22px; height: 100%; min-width: 0; }
.whv-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.whv-timer { position: relative; width: 250px; height: 250px; align-self: center; }
.whv-timer svg { position: absolute; inset: 0; transform: rotate(-90deg); }
.whv-timer .cd { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-family: var(--serif); font-size: 74px; font-weight: 700; }
.whv-ring { stroke-dasharray: 690.8; animation-name: whring; animation-timing-function: linear; animation-fill-mode: forwards; }
@keyframes whring { from { stroke-dashoffset: 0 } to { stroke-dashoffset: 690.8 } }
.whv-ps { display: flex; flex-direction: column; gap: 10px; }
.whv-p { display: flex; align-items: center; gap: 14px; background: rgba(0,0,0,.2); border-radius: 16px; padding: 12px 18px; }
.whv-p .nm { flex: 1; font-weight: 700; font-size: 20px; }
.whv-p .ct { font-family: var(--serif); font-size: 30px; font-weight: 700; }
.whv-p .ct small { font-family: var(--sans); font-size: 14px; color: var(--mint); font-weight: 500; margin-left: 6px; }
.whv-p .dn { font-size: 12px; font-weight: 700; letter-spacing: 1.5px; color: var(--gold); }
.whv-kb { background: var(--paper); color: var(--ink); border-radius: 16px; padding: 14px 18px; }
.whv-kb .typed { font-weight: 800; font-size: 30px; letter-spacing: 4px; min-height: 38px; }
.whv-kb .fb { font-size: 15px; color: var(--ink-soft); }
.whv-ready { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; z-index: 5; pointer-events: none; }
.whv-ready .n { font-family: var(--serif); font-size: 220px; font-weight: 700; line-height: 1; text-shadow: 0 10px 30px rgba(0,0,0,.4); }
.whv-ready .t { font-size: 28px; font-weight: 600; color: var(--mint); }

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
.whr-missed { background: rgba(0,0,0,.22); border-radius: 18px; padding: 14px 18px; display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.whr-missed .w { background: rgba(246,238,220,.14); border-radius: 8px; padding: 4px 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; }
.whr-btns { display: flex; gap: 12px; }
`;
function ensureCss() { if (!document.getElementById('wh-tv-css')) document.head.append(el('style', { id: 'wh-tv-css' }, css)); }

let shook = null, typed = '', fbText = '', fbKind = '', lastRound = null, revealTimer = null, tickTimer = null, kbPid = null;

function localTyper(v, ctx) {
  return v.order.find(id => ctx.seats[id]?.input === 'keyboard') || null;
}

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const now = ctx.now();
  if (lastRound !== v.endsAt) {
    lastRound = v.endsAt; typed = ''; fbText = ''; kbPid = null;
    clearTimeout(revealTimer); clearInterval(tickTimer);
    const key = window.gnTv?.gameKey;
    const gone = () => window.gnTv?.gameKey !== key;
    if (v.startsAt > now) {
      revealTimer = setTimeout(() => { if (gone()) return; sfx.rattle(); window.gnTv?.rerender(); }, v.startsAt - now + 30);
    }
    tickTimer = setInterval(() => {
      const left = v.endsAt - ctx.now();
      if (gone() || left <= 0) { clearInterval(tickTimer); return; }
      if (left <= 10500) sfx.tick();
    }, 1000);
  }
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

  put(root, el('div', { class: 'whv' },
    el('div', { class: 'whv-gridwrap', style: { position: 'relative' } },
      el('div', { class: 'wh-grid', style: { gridTemplateColumns: `repeat(${v.n}, minmax(0, 1fr))`, '--wh-fs': v.n === 4 ? '104px' : '82px', '--wh-gap': v.n === 4 ? '22px' : '16px' } }, dice),
      before ? el('div', { class: 'whv-ready' }, el('div', { class: 'n', 'data-ends': String(v.startsAt), 'data-fmt': 's' }, ''), el('div', { class: 't' }, 'Get ready to hunt!')) : null),
    el('div', { class: 'whv-side' },
      el('div', { style: { display: 'flex', alignItems: 'baseline', gap: '14px' } }, el('span', { class: 'eyebrow' }, 'Game Night'), el('span', { class: 'whv-title' }, 'Word Hunt')),
      ring,
      el('div', { class: 'muted', style: { textAlign: 'center', fontSize: '17px' } }, `${v.minLen}+ letters · letters must touch · ${v.total} words hiding in this grid`),
      ps, kb)));
}

function renderResults(root, v, ctx, name, P) {
  const cols = v.results.map(r => {
    const words = v.breakdown[r.id];
    const show = words.slice(0, v.order.length > 4 ? 18 : 30);
    return el('div', { class: `whr-col${r.win ? ' win' : ''}` },
      el('div', { class: 'hd' }, el('span', { class: 'swatch', style: { background: P.get(r.id)?.color, width: '16px', height: '16px' } }),
        el('span', { class: 'nm' }, name(r.id)), el('span', { class: 'sc' }, r.score)),
      el('div', { style: { fontSize: '13px', color: 'var(--ink-soft)' } }, `${words.length} word${words.length === 1 ? "" : "s"} · ${words.filter(w => w.shared).length} shared`),
      el('div', { class: 'whr-words' }, show.map(w => el('span', { class: `whr-w${w.shared ? ' shared' : ''}` }, w.w, w.shared ? null : el('small', {}, `+${w.pts}`))),
        words.length > show.length ? el('span', { class: 'whr-w', style: { background: 'transparent' } }, `+${words.length - show.length} more`) : null));
  });
  const winners = v.results.filter(r => r.win);
  put(root, el('div', { class: 'whr' },
    el('div', { class: 'whr-top' }, el('span', { class: 'eyebrow' }, 'Word Hunt · results'),
      el('span', { class: 'whv-title' }, winners.length === 1 ? `${name(winners[0].id)} wins!` : winners.length ? 'It’s a tie!' : 'Nobody scored!'),
      el('span', { class: 'muted', style: { marginLeft: 'auto', fontSize: '17px' } }, 'Crossed-out words were found by more than one player')),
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
    ctx.actAs(pid, { type: 'word', word: w }).then(r => {
      const f = r.view?.feedback;
      const msgs = { ok: `+${f?.points} ${w.toUpperCase()}`, bad: `${w.toUpperCase()} isn't a word`, dupe: `Already found ${w.toUpperCase()}`, short: `Words need ${v.minLen}+ letters`, nopath: `${w.toUpperCase()} isn't on the board` };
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
