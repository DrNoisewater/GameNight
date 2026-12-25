// Sudoku Race — TV: one shared board showing coloured dots (never digits), timer, progress bars, finish order.
import { el, sfx, morph, fmtTime } from '../net.js';
import { CSS, cellClass } from './sudokurace-common.js';

const css = CSS + `
.srv { display: flex; gap: 48px; height: 100%; align-items: center; }
.srv-boardwrap { position: relative; width: 780px; height: 780px; flex-shrink: 0; background: var(--wood-dark); border-radius: 28px; padding: 26px; box-shadow: 0 16px 40px rgba(0,0,0,.4); box-sizing: border-box; }
.srv-boardwrap .sr-board { width: 100%; height: 100%; }
.srv .sr-c.given { background: rgba(var(--gold-rgb), .16); }
.srv .sr-c.given::after { content: ''; width: 14px; height: 14px; border-radius: 4px; background: rgba(var(--gold-rgb), .55); transform: rotate(45deg); }
.srv .sr-c.open { background: rgba(255,255,255,.035); }
.srv-dots { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; align-content: center; gap: 4px; padding: 5px; }
.srv-dot { border-radius: 50%; box-shadow: 0 2px 4px rgba(0,0,0,.4); animation: srpop .35s ease both; }
.srv-dots.n1 .srv-dot { width: 46px; height: 46px; }
.srv-dots.n2 .srv-dot { width: 32px; height: 32px; }
.srv-dots.n3 .srv-dot, .srv-dots.n4 .srv-dot { width: 28px; height: 28px; }
.srv-dots.n5 .srv-dot, .srv-dots.n6 .srv-dot, .srv-dots.n7 .srv-dot, .srv-dots.n8 .srv-dot { width: 21px; height: 21px; gap: 3px; }
@keyframes srpop { from { transform: scale(.2); opacity: 0 } to { transform: scale(1); opacity: 1 } }
.srv-side { flex: 1; min-width: 0; height: 780px; display: flex; flex-direction: column; gap: 18px; justify-content: center; }
.srv-head { display: flex; align-items: center; justify-content: space-between; }
.srv-title { font-family: var(--serif); font-size: 30px; font-weight: 700; color: var(--gold); }
.srv-timer { font-family: var(--serif); font-size: 84px; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }
.srv-timer.low { color: #ff8a70; }
.srv-sub { color: var(--mint); font-size: 18px; line-height: 1.35; }
.srv-ps { display: flex; flex-direction: column; gap: 10px; }
.srv-p { background: var(--panel); border-radius: 16px; padding: 12px 18px 14px; display: flex; flex-direction: column; gap: 8px; }
.srv-p.done { box-shadow: inset 0 0 0 3px var(--gold); }
.srv-p .top { display: flex; align-items: center; gap: 12px; }
.srv-p .nm { flex: 1; font-weight: 700; font-size: 24px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.srv-p .ct { font-family: var(--serif); font-size: 26px; font-weight: 700; font-variant-numeric: tabular-nums; }
.srv-p .ct small { font-family: var(--sans); font-size: 15px; font-weight: 500; color: var(--mint); }
.srv-p .rk { font-family: var(--serif); font-weight: 700; font-size: 22px; color: var(--ink); background: var(--gold); border-radius: 10px; padding: 2px 12px; }
.srv-bar { height: 16px; border-radius: 8px; background: rgba(0,0,0,.35); overflow: hidden; }
.srv-bar i { display: block; height: 100%; border-radius: 8px; transition: width .5s ease; }
.srv-ready { position: absolute; left: 0; top: 0; right: 0; bottom: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; z-index: 5; background: rgba(var(--shade-rgb), .7); border-radius: 28px; }
.srv-ready .n { font-family: var(--serif); font-size: 200px; font-weight: 700; line-height: 1; }
.srv-ready .t { font-size: 28px; font-weight: 600; color: var(--cream); }
.srv-boardwrap { background: #e8dfc6; background-image: linear-gradient(135deg, #efe6cc, #d9ccaa); border-radius: 4px; box-shadow: 0 16px 40px rgba(0,0,0,.45), 0 0 0 2px #1a1a1a; }
.srv .sr-c.given { background: rgba(26,26,26,.1); }
.srv .sr-c.given::after { background: #1a1a1a; border-radius: 1px; width: 12px; height: 12px; }
.srv .sr-c.open { background: transparent; }
.srv-dot { box-shadow: 0 0 0 2px rgba(26,26,26,.55); }
.srv-title { font-family: 'Zilla Slab', var(--serif), serif; letter-spacing: 3px; text-transform: uppercase; border-bottom: 3px double rgba(var(--gold-rgb), .7); padding-bottom: 4px; }
.srv-timer { font-family: 'Zilla Slab', var(--serif), serif; }
.srv-p { background: #f1ebd8; color: #1a1a1a; border-radius: 3px; border: 2px solid #1a1a1a; box-shadow: 4px 4px 0 rgba(0,0,0,.35); }
.srv-p .ct small { color: #5a5648; }
.srv-p.done { box-shadow: 4px 4px 0 var(--gold), inset 0 0 0 2px var(--gold); }
.srv-bar { background: repeating-linear-gradient(90deg, rgba(0,0,0,.18) 0 2px, transparent 2px 10px); border-radius: 0; border: 1px solid #1a1a1a; height: 18px; }
.srv-bar i { border-radius: 0; }
.srv-ready { border-radius: 4px; }
.srv-side.many { gap: 8px; } .srv-side.many .srv-ps { gap: 6px; } .srv-side.many .srv-p { padding: 4px 14px 6px; gap: 3px; } .srv-side.many .srv-p .nm { font-size: 20px; } .srv-side.many .srv-p .ct { font-size: 20px; } .srv-side.many .srv-bar { height: 8px; } .srv-side.many .srv-timer { font-size: 60px; } .srv-side.many .srv-sub { font-size: 16px; }
`;
function ensureCss() { if (!document.getElementById('sr-tv-css')) document.head.append(el('style', { id: 'sr-tv-css' }, css)); }

const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
let lastRound = null, seenFinish = 0, tickTimer = null, readyTimer = null;

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const now = ctx.now();
  if (lastRound !== v.endsAt) {
    lastRound = v.endsAt; seenFinish = 0;
    clearInterval(tickTimer);
    tickTimer = setInterval(() => {
      const left = v.endsAt - ctx.now();
      if (left <= 10500 && left > 0 && !v.finished) sfx.tick();
      if (left <= 0) clearInterval(tickTimer);
    }, 1000);
  }
  clearTimeout(readyTimer);
  if (v.startsAt > now) readyTimer = setTimeout(() => { if (ctx.now() >= v.startsAt) sfx.rattle(); window.gnTv?.rerender(); }, Math.max(60, v.startsAt - now + 30));
  if (v.finished) clearInterval(tickTimer);
  if (v.finishOrder.length > seenFinish) { if (seenFinish || v.finishOrder.length) sfx.chime(true); seenFinish = v.finishOrder.length; }

  const before = now < v.startsAt;
  const cells = [];
  for (let i = 0; i < 81; i++) {
    const given = v.givens[i] === '1';
    const who = v.fills[i];
    cells.push(el('div', { class: `${cellClass(i)} ${given ? 'given' : 'open'}` },
      who.length ? el('div', { class: `srv-dots n${Math.min(who.length, 8)}` }, who.map(k => el('span', { class: 'srv-dot', style: { background: P.get(v.order[k])?.color || '#888' } }))) : null));
  }
  const goal = v.goal || 1;
  const ranked = [...v.order].sort((a, b) => {
    const fa = v.finishedAt[a], fb = v.finishedAt[b];
    if (fa != null || fb != null) return fa == null ? 1 : fb == null ? -1 : fa - fb;
    return v.progress[b] - v.progress[a];
  });
  const rows = ranked.map(id => {
    const color = P.get(id)?.color || '#888', pr = v.progress[id], fin = v.finishedAt[id];
    return el('div', { class: `srv-p${fin != null ? ' done' : ''}` },
      el('div', { class: 'top' },
        el('span', { class: 'swatch', style: { background: color, width: '22px', height: '22px' } }),
        el('span', { class: 'nm' }, P.get(id)?.name || '?'),
        fin != null ? el('span', { class: 'rk' }, `${ORD[v.finishOrder.indexOf(id)]} · ${fmtTime(fin - v.startsAt)}`) : null,
        el('span', { class: 'ct' }, pr, el('small', {}, ` / ${goal}`))),
      el('div', { class: 'srv-bar' }, el('i', { style: { width: `${Math.round(pr / goal * 100)}%`, background: color } })));
  });

  morph(root, el('div', { class: 'srv' },
    el('div', { class: 'srv-boardwrap' },
      el('div', { class: 'sr-board' }, cells),
      before ? el('div', { class: 'srv-ready' }, el('div', { class: 'n', 'data-ends': String(v.startsAt), 'data-fmt': 's' }, ''), el('div', { class: 't' }, 'Get ready to race!')) : null),
    el('div', { class: `srv-side${v.order.length > 5 ? ' many' : ''}` },
      el('div', { class: 'srv-head' },
        el('span', { class: 'srv-title' }, `Sudoku Race · ${v.difficulty[0].toUpperCase()}${v.difficulty.slice(1)}`),
        el('div', { class: 'srv-timer', 'data-ends': String(v.endsAt) }, '')),
      el('div', { class: 'srv-sub' }, `Numbers stay on the phones. Each dot is a square a player has ${v.mode === 'now' ? 'solved' : 'filled in'}; gold diamonds are the clues. ${v.ending === 'first' ? 'First to finish wins.' : 'Race on until everyone finishes or time runs out.'}`),
      el('div', { class: 'srv-ps' }, rows))));
}

export const resultsBehind = true;
export function canSteer(v) { return !!v.finished; }
