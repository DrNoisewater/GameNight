// Spoons: TV. The ring of players with incoming-card counts, the spoons in the middle, letters, and the big moment
// when someone is left out.
import { el, morph } from '../net.js';
import { CSS as COMMON, cardNode, spoonNode, letterTiles } from './spoons-common.js';

const css = COMMON + `
.sp { position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; gap: 8px; min-height: 0; }
.sp-top { display: flex; align-items: center; gap: 16px; }
.sp-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.sp-table { position: relative; width: 100%; flex: 1; min-height: 0; }
.sp-mid { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 640px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 12px; }
.sp-spoons { display: flex; gap: 18px; align-items: flex-end; justify-content: center; min-height: 150px; flex-wrap: wrap; --sw: 46px; }
.sp-slot { width: 46px; height: 138px; position: relative; }
.sp-slot.empty { border-radius: 23px; border: 3px dashed rgba(255,255,255,.1); }
.sp-slot.gone .sp-spoon { animation: sp-gone .8s ease both; }
.sp-slot .sp-spoon { position: absolute; inset: 0; }
.sp-open .sp-slot:not(.empty) .sp-spoon { animation: sp-wobble .5s ease-in-out infinite alternate; }
@keyframes sp-wobble { from { transform: rotate(-5deg); } to { transform: rotate(5deg); } }
.sp-say { font-family: var(--serif); font-size: 46px; font-weight: 700; line-height: 1.1; min-height: 56px; }
.sp-say em { font-style: normal; color: var(--gold); }
.sp-sub { font-size: 26px; color: var(--mint); font-weight: 600; min-height: 32px; }
.sp-sub b { color: var(--cream); }
.sp-sub.hot { color: var(--gold); font-weight: 800; }
.sp-seat { position: absolute; width: 300px; transform: translate(-50%, -50%); background: var(--panel); border-radius: 20px; padding: 10px 14px; display: flex; flex-direction: column; gap: 6px; box-shadow: inset 0 0 0 2px transparent; transition: box-shadow .2s, background .2s; }
.sp-seat .hd { display: flex; align-items: center; gap: 10px; }
.sp-seat .nm { font-weight: 800; font-size: 24px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sp-seat .tag { font-size: 12px; font-weight: 800; letter-spacing: .06em; border-radius: 999px; padding: 3px 9px; background: rgba(255,255,255,.12); color: var(--cream); }
.sp-seat .tag.dl { background: var(--gold); color: var(--ink); }
.sp-seat .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 58px; }
.sp-seat .inq { display: flex; align-items: center; color: var(--mint); font-size: 17px; font-weight: 700; gap: 8px; }
.sp-seat .inq .stack { display: flex; }
.sp-seat .inq .stack .pc-card + .pc-card { margin-left: -24px; }
.sp-seat.got { background: rgba(79,191,138,.2); box-shadow: inset 0 0 0 3px #4fbf8a; }
.sp-seat.loser { background: rgba(200,67,47,.25); box-shadow: inset 0 0 0 3px #e0573f; animation: sp-shake .5s ease .1s; }
.sp-seat.out { opacity: .38; filter: grayscale(.9); }
.sp-seat .spn { display: none; }
.sp-seat.got .spn { display: block; --sw: 16px; margin-left: auto; }
.sp-seat.got .spn .sp-spoon { transform: rotate(35deg); }
.sp-seat.early { animation: sp-shake .5s ease; box-shadow: inset 0 0 0 3px #e0a53f; }
.sp-flow { position: absolute; inset: 0; pointer-events: none; }
.sp-over { position: absolute; inset: 0; z-index: 5; display: flex; align-items: center; justify-content: center; background: rgba(var(--shade-rgb), .78); }
.sp-over .card { background: var(--panel); border-radius: 36px; padding: 40px 64px; text-align: center; display: flex; flex-direction: column; gap: 18px; align-items: center; box-shadow: 0 20px 80px rgba(0,0,0,.6), inset 0 0 0 3px var(--gold); animation: sp-pop .5s ease both; }
.sp-over.out .card { box-shadow: 0 20px 80px rgba(0,0,0,.6), inset 0 0 0 4px #e0573f; }
.sp-over .big { font-family: var(--serif); font-size: 96px; font-weight: 800; color: var(--cream); line-height: 1; }
.sp-over .big.red { color: #ff8e72; }
.sp-over .mid { font-size: 34px; color: var(--mint); font-weight: 600; }
.sp-over .mid b { color: var(--cream); }
.sp-ready { font-family: var(--serif); font-size: 72px; font-weight: 800; color: var(--gold); }

.sp-title { text-shadow: 0 3px 0 rgba(0,0,0,.45); }
.sp-table { border-radius: 28px; border: 6px solid #fff; box-shadow: 0 0 0 4px #b81f2a, 0 10px 30px rgba(0,0,0,.45); background-color: #fff8f2; background-image: linear-gradient(90deg, rgba(200,30,40,.42) 50%, transparent 50%), linear-gradient(rgba(200,30,40,.42) 50%, transparent 50%); background-size: 80px 80px; }
.sp-mid { background: #fffaf0; color: var(--ink); border: 8px double #b81f2a; border-radius: 120px; padding: 26px 56px 24px; width: 640px; box-shadow: 0 8px 0 rgba(0,0,0,.25), inset 0 0 0 6px #fffaf0, inset 0 0 0 9px rgba(184,31,42,.35); }
.sp-say { color: #b81f2a; } .sp-say em { color: #b81f2a; }
.sp-sub { color: #5a3a3a; font-size: 22px; } .sp-sub b { color: #b81f2a; } .sp-sub.hot { color: #d12a2a; }
.sp-ready { color: #b81f2a; }
.sp-slot.empty { border-color: rgba(184,31,42,.25); }
.sp-seat { background: #fffaf0; color: var(--ink); border: 3px solid #b81f2a; border-radius: 12px; box-shadow: 0 5px 0 rgba(0,0,0,.3); }
.sp-seat .tag { background: #b81f2a; color: #fff; } .sp-seat .tag.dl { background: #f0a928; color: #2a1800; }
.sp-seat .inq { color: #7a3a3a; }
.sp-seat .sp-letters i { background: #f3e0e0; color: #c9a8a8; box-shadow: none; }
.sp-seat .sp-letters i.on { background: #b81f2a; color: #fff; }
.sp-seat.got { background: #dff5e6; border-color: #2f9a5e; box-shadow: 0 5px 0 rgba(0,0,0,.3); }
.sp-seat.loser { background: #ffd9d2; border-color: #b81f2a; box-shadow: 0 5px 0 rgba(0,0,0,.3); }
.sp-over { background: rgba(var(--shade-rgb), .85); }
.sp-over .card { background: #fffaf0; color: var(--ink); border-radius: 20px; box-shadow: 0 20px 80px rgba(0,0,0,.6), inset 0 0 0 8px #fffaf0, inset 0 0 0 12px #b81f2a; padding: 52px 72px; }
.sp-over .big, .sp-over .big.red { color: #b81f2a; } .sp-over .mid { color: #5a3a3a; } .sp-over .mid b { color: #b81f2a; }
.sp-over .sp-letters i { background: #f3e0e0; color: #c9a8a8; box-shadow: none; } .sp-over .sp-letters i.on { background: #b81f2a; color: #fff; }
.sp .pc-card.back { background: #fff; }
.sp .pc-card.back .bk { background: repeating-linear-gradient(45deg, #b81f2a 0 8px, #fff 8px 16px); box-shadow: inset 0 0 0 2px #b81f2a; color: #b81f2a; }
`;
function ensureCss() { if (!document.getElementById('sp-tv-css')) document.head.append(el('style', { id: 'sp-tv-css' }, css)); }

export const resultsDelay = 6500;
export const resultsBehind = true;

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const prev = ctx.prev && ctx.prev.game === 'spoons' ? ctx.prev : null;
  const fresh = prev && prev.seq !== v.seq, ev = v.lastEvent;
  if (fresh && ev) {
    if (ev.kind === 'pass') ctx.sfx.flip();
    if (ev.kind === 'grab') { ctx.sfx.boom(); }
    if (ev.kind === 'early') ctx.sfx.rattle();
    if (ev.kind === 'loser') setTimeout(() => ctx.sfx.chime(false), 200);
    if (ev.kind === 'over') ctx.sfx.chime();
  }

  const n = v.order.length;
  const seats = v.order.map((id, i) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const fx = 0.5 + 0.5 * Math.cos(ang), fy = 0.5 + 0.5 * Math.sin(ang); // seats stay fully inside the cloth
    const inRing = v.ring.includes(id), isOut = !!v.out[id];
    const got = v.grabbed.includes(id), loser = v.roundResult && v.roundResult.loser === id;
    const earlyNow = fresh && ev && ev.kind === 'early' && ev.pid === id;
    const q = inRing ? v.queued[id] || 0 : 0;
    const cls = `sp-seat${isOut ? ' out' : ''}${got ? ' got' : ''}${loser && (v.phase === 'reveal' || v.finished) ? ' loser' : ''}${earlyNow ? ' early' : ''}`;
    return el('div', { class: cls, style: { left: `calc(166px + (100% - 332px) * ${fx.toFixed(4)})`, top: `calc(76px + (100% - 152px) * ${fy.toFixed(4)})` } },
      el('div', { class: 'hd' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '18px', height: '18px' } }), el('span', { class: 'nm' }, name(id)),
        isOut ? el('span', { class: 'tag' }, 'OUT') : (inRing && v.ring[0] === id && v.phase !== 'ready' ? el('span', { class: 'tag dl' }, 'DEALER') : null),
        el('span', { class: 'spn' }, spoonNode())),
      el('div', { class: 'row' }, letterTiles(v.word, v.letters[id], 28, (fresh && ev && (ev.kind === 'loser' || ev.kind === 'early') && ev.pid === id)),
        inRing && !isOut ? el('span', { class: 'inq' }, q ? el('span', { class: 'stack' }, Array.from({ length: Math.min(q, 3) }, () => cardNode(null, { w: 34 }))) : null,
          el('span', {}, q ? `${q} in` : '')) : null));
  });

  const spoonRow = el('div', { class: `sp-spoons${v.open ? ' sp-open' : ''}` }, Array.from({ length: Math.max(v.spoonsTotal, 1) }, (_, i) => {
    const present = i < v.spoons;
    const goneNow = !present && i === v.spoons && fresh && ev && ev.kind === 'grab';
    return el('div', { class: `sp-slot${present ? '' : goneNow ? ' gone' : ' empty'}` }, present || goneNow ? spoonNode() : null);
  }));

  let say = '', sub = '', hot = false;
  if (v.phase === 'ready') { say = 'Get ready!'; sub = 'Pass cards, grab spoons. Don\'t be last!'; }
  else if (v.phase === 'play' || v.phase === 'reveal' || v.finished) {
    if (ev && ev.kind === 'early' && v.phase === 'play') { say = ''; sub = `${name(ev.pid)} grabbed too early and gets a letter!`; hot = true; }
    else if (ev && ev.kind === 'grab' && v.phase === 'play') { say = `${name(ev.pid)} grabbed a spoon!`; sub = ev.left === 1 ? 'Only one spoon left!' : `${ev.left} spoons left. Grab one!`; hot = true; }
    else if (v.open) { sub = `${v.spoons} spoon${v.spoons === 1 ? '' : 's'} left. Grab one!`; hot = true; }
    else sub = 'Pass fast. Four of a kind wins a spoon.';
  }
  const mid = el('div', { class: 'sp-mid' }, el('div', { class: 'sp-say' }, say ? el('span', {}, say) : null), spoonRow,
    v.phase === 'ready' ? el('div', { class: 'sp-ready', 'data-ends': String(v.startsAt), 'data-fmt': 's' }, '') : null,
    el('div', { class: `sp-sub${hot ? ' hot' : ''}` }, sub));

  let over = null;
  if ((v.phase === 'reveal' || v.finished) && v.roundResult) {
    const r = v.roundResult, out = r.outNow.includes(r.loser);
    over = el('div', { class: `sp-over${out ? ' out' : ''}` }, el('div', { class: 'card' },
      el('div', { class: 'mid' }, 'No spoon left for'),
      el('div', { class: `big${out ? ' red' : ''}` }, name(r.loser)),
      out ? el('div', { class: 'mid' }, el('b', {}, `Spelled ${v.word}`), ' and is out of the game!')
        : el('div', { class: 'mid' }, 'Gets a letter'),
      letterTiles(v.word, r.letters, 64, true),
      v.finished ? null : el('div', { class: 'mid', style: { fontSize: '26px' } }, 'Next round in ', el('b', { 'data-ends': String(v.revealEnds), 'data-fmt': 's' }, ''))));
  }

  morph(root, el('div', { class: 'sp' },
    el('div', { class: 'sp-top' }, el('span', { class: 'sp-title' }, 'Spoons'), el('span', { class: 'chip' }, `Round ${v.round}`),
      el('span', { class: 'chip' }, v.short ? 'Short game: out at S-P-O' : 'Out when you spell SPOONS'),
      el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause')),
    el('div', { class: 'sp-table' }, seats, mid, over)));
}
