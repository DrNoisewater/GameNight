// Fib Finder — TV. The fact with its blank, the countdown, who is done, then the answers revealed one at a time:
// who wrote each fib, who fell for it, points flying, and the truth last.
import { el, morph } from '../net.js';

const css = `
.fft { display: flex; flex-direction: column; height: 100%; gap: 16px; }
.fft-top { display: flex; align-items: center; gap: 16px; height: 52px; flex-shrink: 0; }
.fft-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); }
.fft-round { font-size: 17px; color: var(--mint); font-weight: 600; }
.fft-x2 { font-size: 13px; font-weight: 800; letter-spacing: 1.4px; text-transform: uppercase; background: var(--gold); color: var(--on-accent); padding: 4px 12px; border-radius: 999px; animation: ffpulse 1s ease-in-out infinite alternate; }
.fft-clock { margin-left: auto; display: flex; align-items: center; gap: 12px; font-family: var(--serif); font-weight: 800; font-size: 40px; color: var(--gold); font-variant-numeric: tabular-nums; line-height: 1; min-width: 260px; justify-content: flex-end; }
.fft-clock .lbl { font-family: var(--sans, inherit); font-size: 13px; letter-spacing: 1.6px; text-transform: uppercase; color: var(--mint); font-weight: 700; }
.fft-stage { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 22px; align-items: center; justify-content: flex-start; }
.fft-stage.mid { justify-content: center; gap: 34px; }
.fft-stage.mid .fft-q { font-size: 64px; padding: 44px 64px; }
.fft-stage.mid .fft-hint { font-size: 32px; }
.fft-q { width: 100%; max-width: 1500px; border-radius: 24px; background: radial-gradient(120% 120% at 50% 0%, #1f5240, #0d2a20 72%); box-shadow: inset 0 0 0 1px rgba(255,255,255,.1), 0 24px 50px rgba(0,0,0,.35); padding: 30px 56px; text-align: center; font-family: var(--serif); font-weight: 700; font-size: 54px; line-height: 1.2; letter-spacing: -.02em; }
.fft-q.small { font-size: 42px; padding: 20px 44px; }
.fft-blank { display: inline-block; min-width: 190px; border-bottom: 5px solid var(--gold); color: var(--gold); line-height: 1; margin: 0 6px; padding: 0 10px; text-align: center; transition: color .3s; }
.fft-blank.filled { border-bottom-color: #7fe0a6; color: #7fe0a6; animation: ffpop .5s cubic-bezier(.2,.9,.3,1.3); }
.fft-hint { font-size: 26px; color: var(--cream); text-align: center; }
.fft-hint b { color: var(--gold); }
.fft-bar { width: 640px; height: 8px; border-radius: 4px; background: rgba(255,255,255,.1); overflow: hidden; }
.fft-bar i { display: block; height: 100%; background: var(--gold); border-radius: 4px; transform-origin: left; animation: ffbar linear forwards; }
@keyframes ffbar { from { transform: scaleX(1); } to { transform: scaleX(0); } }
.fft-chips { display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; max-width: 1400px; }
.fft-chip { display: inline-flex; align-items: center; gap: 10px; padding: 10px 18px; border-radius: 999px; background: rgba(255,255,255,.06); box-shadow: inset 0 0 0 1px var(--line); font-weight: 700; font-size: 22px; color: rgba(241,239,232,.6); transition: background .25s, color .25s, transform .25s; }
.fft-chip .sw { width: 16px; height: 16px; border-radius: 50%; }
.fft-chip .ck { width: 26px; height: 26px; border-radius: 50%; border: 2px dashed rgba(255,255,255,.3); display: inline-flex; align-items: center; justify-content: center; font-size: 16px; color: #0d2a20; }
.fft-chip.done { background: rgba(47,158,98,.28); box-shadow: inset 0 0 0 1px rgba(127,224,166,.55); color: var(--cream); }
.fft-chip.done .ck { background: #7fe0a6; border: none; }
.fft-opts { width: 100%; max-width: 1560px; display: grid; gap: 14px; grid-template-columns: repeat(2, 1fr); flex: 1; min-height: 0; align-content: start; }
.fft-opts.three { grid-template-columns: repeat(3, 1fr); }
.fft-opt { position: relative; display: flex; flex-direction: column; justify-content: center; gap: 8px; border-radius: 20px; padding: 16px 22px 16px 80px; min-height: 96px; background: rgba(255,255,255,.07); box-shadow: inset 0 0 0 1px var(--line); transition: background .3s, box-shadow .3s, opacity .3s, transform .3s; }
.fft-opt .k { position: absolute; left: 20px; top: 50%; transform: translateY(-50%); width: 44px; height: 44px; border-radius: 12px; background: rgba(var(--gold-rgb), .16); color: var(--gold); font-family: var(--serif); font-weight: 800; font-size: 24px; display: flex; align-items: center; justify-content: center; }
.fft-opt .t { font-family: var(--serif); font-weight: 700; font-size: 38px; line-height: 1.12; letter-spacing: -.01em; overflow-wrap: anywhere; }
.fft-opts.three .fft-opt .t { font-size: 32px; }
.fft-opt .meta { font-size: 20px; font-weight: 600; color: var(--mint); display: flex; flex-wrap: wrap; gap: 6px 14px; align-items: center; }
.fft-opt .meta .who { display: inline-flex; align-items: center; gap: 8px; }
.fft-opt .meta .sw { width: 13px; height: 13px; border-radius: 50%; }
.fft-opt .tag { font-size: 13px; font-weight: 800; letter-spacing: 1.4px; text-transform: uppercase; padding: 3px 10px; border-radius: 999px; background: rgba(var(--gold-rgb), .2); color: var(--gold); }
.fft-opt.old { opacity: .72; }
.fft-opt.fib.shown { background: rgba(var(--gold-rgb), .1); box-shadow: inset 0 0 0 2px rgba(var(--gold-rgb), .5); }
.fft-opt.truth.shown { background: #1f7a4c; box-shadow: 0 0 0 4px #7fe0a6, 0 18px 50px rgba(47,158,98,.5); opacity: 1; }
.fft-opt.truth.shown .t { color: #fff; } .fft-opt.truth.shown .meta { color: #d6ffe6; } .fft-opt.truth.shown .k { background: rgba(255,255,255,.25); color: #fff; }
.fft-opt.truth.shown .tag { background: #fff; color: #17603c; }
.fft-opt.cur { opacity: 1; transform: scale(1.025); animation: ffpop .5s cubic-bezier(.2,.9,.3,1.3); z-index: 2; }
.fft-opt.dim { opacity: .35; }
.fft-fly { position: absolute; right: 26px; top: 14px; display: flex; flex-direction: column; gap: 4px; align-items: flex-end; pointer-events: none; }
.fft-fly span { font-family: var(--serif); font-weight: 800; font-size: 30px; color: #7fe0a6; text-shadow: 0 3px 14px rgba(0,0,0,.5); animation: fffly 2.6s ease-out forwards; white-space: nowrap; }
.fft-fly span.d1 { animation-delay: .25s; opacity: 0; animation-fill-mode: both; } .fft-fly span.d2 { animation-delay: .5s; opacity: 0; animation-fill-mode: both; } .fft-fly span.d3 { animation-delay: .75s; opacity: 0; animation-fill-mode: both; }
@keyframes fffly { 0% { transform: translateY(26px) scale(.7); opacity: 0; } 15% { opacity: 1; transform: translateY(0) scale(1.15); } 100% { transform: translateY(-6px) scale(1); opacity: 0; } }
.fft-opts.big { gap: 22px; grid-auto-rows: minmax(150px, 1fr); align-content: stretch; max-height: 560px; }
.fft-opts.big .fft-opt { min-height: 150px; }
.fft-opts.big .fft-opt .t { font-size: 50px; }
.fft-opts.big .fft-opt .meta { font-size: 26px; }
.fft-opts.big .fft-opt .tag { font-size: 16px; }
@keyframes ffpop { from { transform: scale(.94); } 60% { transform: scale(1.04); } }
@keyframes ffpulse { to { transform: scale(1.06); } }
.fft-scores { display: flex; gap: 10px; }
.fft-p { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; background: var(--panel); box-shadow: inset 0 0 0 1px var(--line); border-radius: 16px; padding: 10px 16px; position: relative; }
.fft-p .sw { width: 14px; height: 14px; border-radius: 50%; flex-shrink: 0; }
.fft-p .nm { font-weight: 700; font-size: 18px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fft-p .sc { font-family: var(--serif); font-weight: 800; font-size: 28px; font-variant-numeric: tabular-nums; }
.fft-scores.many { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px 10px; }
.fft-p .gain { position: absolute; right: 14px; top: -14px; font-family: var(--serif); font-weight: 800; font-size: 20px; color: var(--on-accent); background: #7fe0a6; border-radius: 999px; padding: 1px 10px; animation: ffpop .5s cubic-bezier(.2,.9,.3,1.3); }
.fft-end { font-family: var(--serif); font-size: 36px; font-weight: 700; color: var(--gold); text-align: center; }
/* personality: tabloid front page, black + yellow, newspaper clippings */
.fft-title { font-family: 'Abril Fatface', var(--serif), serif; font-weight: 400; font-size: 34px; background: var(--gold); color: #141414; padding: 0 14px; transform: rotate(-1.5deg); box-shadow: 3px 3px 0 #000; }
.fft-clock { font-family: 'Abril Fatface', var(--serif), serif; font-weight: 400; }
.fft-x2 { border-radius: 2px; background: #e02a2a; color: #fff; }
.fft-q { background: #fff; color: #141414; border-radius: 0; border: 6px solid #141414; box-shadow: 8px 8px 0 var(--gold), 8px 8px 0 2px #000; font-family: 'Abril Fatface', var(--serif), serif; font-weight: 400; text-transform: uppercase; letter-spacing: .01em; }
.fft-q { background-image: linear-gradient(var(--gold) 0 14px, transparent 14px); }
.fft-blank { color: #c4001a; border-bottom-color: #c4001a; }
.fft-blank.filled { color: #0a7a3a; border-bottom-color: #0a7a3a; }
.fft-hint { font-family: 'Abril Fatface', var(--serif), serif; }
.fft-opt { background: #f1ede0; color: #141414; border-radius: 1px; box-shadow: 4px 5px 0 rgba(0,0,0,.6); transform: rotate(-.5deg); border: 1px solid #b8b29a; }
.fft-opt:nth-child(even) { transform: rotate(.5deg); background: #e8e3d0; }
.fft-opt .k { background: #141414; color: var(--gold); border-radius: 2px; font-family: 'Abril Fatface', var(--serif), serif; font-weight: 400; }
.fft-opt .t { font-family: 'Abril Fatface', var(--serif), serif; font-weight: 400; letter-spacing: 0; }
.fft-opt .meta { color: #4a4638; }
.fft-opt .tag { background: #141414; color: var(--gold); border-radius: 2px; }
.fft-opt.fib.shown { background: #fff3a0; box-shadow: 4px 5px 0 rgba(0,0,0,.6), 0 0 0 3px #141414; }
.fft-opt.truth.shown { background: #b8f0c8; color: #06301a; box-shadow: 4px 5px 0 rgba(0,0,0,.6), 0 0 0 4px #0a7a3a; }
.fft-opt.truth.shown .t { color: #06301a; } .fft-opt.truth.shown .meta { color: #0a4a26; } .fft-opt.truth.shown .k { background: #0a7a3a; color: #fff; }
.fft-opt.truth.shown .tag { background: #0a7a3a; color: #fff; }
.fft-chip { background: #f1ede0; color: #141414; border-radius: 2px; box-shadow: 2px 3px 0 rgba(0,0,0,.5); }
.fft-chip.done { background: #fff3a0; color: #141414; }
.fft-p { background: #f1ede0; color: #141414; border-radius: 2px; box-shadow: 3px 4px 0 rgba(0,0,0,.55); }
.fft-p .sc { font-family: 'Abril Fatface', var(--serif), serif; font-weight: 400; }
.fft-end { font-family: 'Abril Fatface', var(--serif), serif; font-weight: 400; }
`;
function ensureCss() { if (!document.getElementById('ff-tv-css')) document.head.append(el('style', { id: 'ff-tv-css' }, css)); }

const LETTERS = 'ABCDEFGHI';
const S = { seq: null };
const fmt = (n) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString();

export const resultsBehind = true;

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = (id) => P.get(id)?.name || '?';
  const color = (id) => P.get(id)?.color || '#888';
  const who = (id) => el('span', { class: 'who' }, el('i', { class: 'sw', style: { background: color(id) } }), name(id));

  // Sounds for new events.
  if (v.event && S.seq !== v.event.seq) {
    if (S.seq !== null) {
      const f = { round: () => ctx.sfx.tick(), fib: () => ctx.sfx.tick(), pick: () => ctx.sfx.tick(), vote: () => ctx.sfx.rattle(), reveal: () => ctx.sfx.tick(),
        fooled: () => ctx.sfx.chime(false), nofool: () => ctx.sfx.tick(), truth: () => ctx.sfx.chime(true) }[v.event.kind];
      if (f) f();
    }
    S.seq = v.event.seq;
  }

  const filled = v.answer != null;
  const parts = (v.q || '').split('___');
  const blank = el('span', { class: `fft-blank${filled ? ' filled' : ''}` }, filled ? v.answer : ' ');
  const question = el('div', { class: `fft-q${(v.q || '').length > 90 ? ' small' : ''}` }, parts[0], blank, parts[1] || '');

  const clock = v.ends && ['write', 'vote'].includes(v.phase)
    ? el('div', { class: 'fft-clock' }, el('span', { class: 'lbl' }, v.phase === 'write' ? 'Write a fib' : 'Pick one'), el('span', { 'data-ends': String(v.ends), 'data-fmt': 's' }, ''))
    : null;
  const top = el('div', { class: 'fft-top' },
    el('div', { class: 'fft-title' }, 'Fib Finder'),
    el('div', { class: 'fft-round' }, `Round ${v.round} of ${v.rounds}`),
    v.mult > 1 ? el('div', { class: 'fft-x2' }, 'Final round: double points') : null,
    clock);

  const bar = () => {
    const ms = Math.max(0, (v.ends || 0) - ctx.now());
    return el('div', { class: 'fft-bar' }, el('i', { 'data-k': String(ms), style: { animationDuration: `${ms}ms` } }));
  };
  const chips = (doneList, verb) => el('div', { class: 'fft-chips' }, v.order.map(id => {
    const done = doneList.includes(id);
    return el('span', { class: `fft-chip${done ? ' done' : ''}` }, el('i', { class: 'sw', style: { background: color(id) } }), name(id), el('i', { class: 'ck' }, done ? '✓' : ''));
  }));

  let stage = [];
  if (v.phase === 'write') {
    stage = [question, el('div', { class: 'fft-hint' }, 'Write a ', el('b', {}, 'fake answer'), ' on your phone that could fool the others.'), bar(), chips(v.wrote)];
  } else if (v.phase === 'vote') {
    stage = [question, el('div', { class: 'fft-hint' }, 'Which one is ', el('b', {}, 'true'), '? Pick on your phone (not your own!).'), optionGrid(v, name, who, ctx), chips(v.voted)];
  } else if (v.phase === 'reveal' || v.phase === 'done') {
    stage = [question, optionGrid(v, name, who, ctx)];
  }

  const scores = el('div', { class: `fft-scores${v.order.length > 5 ? ' many' : ''}` }, v.order.map(id => el('div', { class: 'fft-p' },
    el('i', { class: 'sw', style: { background: color(id) } }), el('span', { class: 'nm' }, name(id)), el('span', { class: 'sc' }, fmt(v.scores[id] || 0)),
    v.phase === 'reveal' && v.roundGain && v.roundGain[id] ? el('span', { class: 'gain' }, `+${fmt(v.roundGain[id])}`) : null)));

  morph(root, el('div', { class: 'fft' }, top, el('div', { class: `fft-stage${v.phase === 'write' ? ' mid' : ''}`, 'data-k': `${v.phase}:${v.round}:${v.revealIdx}` }, stage), scores));
}

function optionGrid(v, name, who, ctx) {
  const reveal = v.phase === 'reveal' || v.phase === 'done';
  const n = v.options.length;
  return el('div', { class: `fft-opts${n > 4 ? ' three' : ' big'}` }, v.options.map((o, i) => {
    const cur = reveal && v.current === i;
    let cls = 'fft-opt';
    if (reveal) {
      if (o.shown) cls += ` shown ${o.kind === 'truth' ? 'truth' : 'fib'}${cur ? ' cur' : ' old'}`;
      else if (v.revealIdx > 0) cls += ' dim';
    }
    let meta = null, fly = null;
    if (o.shown) {
      const voters = o.voters || [];
      if (o.kind === 'truth') {
        meta = el('div', { class: 'meta' }, el('span', { class: 'tag' }, 'The truth'),
          voters.length ? [el('span', {}, 'Found by'), voters.map(who)] : el('span', {}, 'Nobody found it!'));
      } else {
        const authors = o.authors || [];
        meta = el('div', { class: 'meta' },
          authors.length ? [el('span', { class: 'tag' }, 'Fib by'), authors.map(who)] : el('span', { class: 'tag' }, 'House fib'),
          voters.length ? [el('span', {}, 'fooled'), voters.map(who)] : el('span', {}, 'fooled nobody'));
      }
      if (cur) {
        const gains = Object.entries(o.gains || {}).filter(([, p]) => p > 0);
        if (gains.length) fly = el('div', { class: 'fft-fly' }, gains.slice(0, 4).map(([id, p], j) => el('span', { class: `d${Math.min(j, 3)}` }, `${name(id)} +${fmt(p)}`)));
      }
    }
    return el('div', { class: cls }, el('span', { class: 'k' }, LETTERS[i]), el('div', { class: 't' }, o.text), meta, fly);
  }));
}
