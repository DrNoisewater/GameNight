// Hearts — TV: scores, the trick in the middle, passing direction, hand summary.
import { el, morph } from '../net.js';
import { ensureCss } from './rummy-common.js';
import { CSS as TCSS, trickTable, SYM } from './hearts-common.js';

const CSS = TCSS + `
.hrt { display: flex; flex-direction: column; gap: 14px; height: 100%; }
.hrt-top { display: flex; align-items: baseline; gap: 14px; height: 50px; flex-shrink: 0; }
.hrt-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.hrt-row { flex: 1; display: flex; gap: 24px; min-height: 0; }
.hrt-side { width: 400px; display: flex; flex-direction: column; gap: 10px; }
.hrt-p { background: var(--panel); border: 3px solid transparent; border-radius: 18px; padding: 10px 18px; display: flex; align-items: center; gap: 14px; }
.hrt-p.on { border-color: var(--gold); }
.hrt-p.lead .big { color: var(--mint); }
.hrt-p .nm { flex: 1; font-size: 26px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hrt-p .nm small { display: block; font-size: 17px; font-weight: 600; color: var(--mint); }
.hrt-p .big { font-family: var(--serif); font-size: 62px; font-weight: 800; line-height: 1; }
.hrt-center { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; }
.hrt-say { background: var(--cream); color: var(--ink); border-radius: 22px; padding: 0 28px; font-size: 30px; line-height: 66px; height: 66px; box-sizing: border-box; font-weight: 600; text-align: center; max-width: 900px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-shrink: 0; }
.hrt-say b { font-family: var(--serif); }
.hrt-chip { flex-shrink: 0; height: 44px; box-sizing: border-box; display: inline-flex; gap: 10px; align-items: center; background: rgba(0,0,0,.3); border-radius: 999px; padding: 6px 22px; font-size: 24px; font-weight: 700; }
.hrt .tk-table { width: 780px; }
.hrt .tk-seat .nm { padding: 4px 16px; }
.hrt-pass { display: flex; flex-direction: column; align-items: center; gap: 18px; }
.hrt-arrow { font-size: 150px; line-height: 1; color: var(--gold); animation: htslide 1.6s ease-in-out infinite; }
@keyframes htslide { 50% { transform: translateX(26px); } }
.hrt-ready { display: flex; gap: 14px; flex-wrap: wrap; justify-content: center; }
.hrt-ready span { font-size: 26px; font-weight: 700; border-radius: 999px; padding: 6px 20px; background: rgba(0,0,0,.28); }
.hrt-ready span.ok { background: var(--mint); color: var(--ink); }
.hrt-sum { background: var(--panel); border-radius: 22px; padding: 22px 36px; min-width: 700px; display: flex; flex-direction: column; gap: 6px; }
.hrt-sum .r { display: grid; grid-template-columns: 1fr 140px 160px; font-size: 34px; gap: 12px; align-items: center; } .hrt-sum .r.h { font-size: 20px; color: var(--mint); }
.hrt-sum .r b { text-align: right; } .hrt-sum .r span:nth-child(2) { text-align: right; }
.hrt-sum .r.moon b { color: var(--gold); }
.hrt-title { color: #ffb3c3; text-shadow: 0 2px 0 rgba(0,0,0,.45); }
.hrt-title::after { content: ' ♥'; font-size: .6em; color: #ff6f8f; vertical-align: .15em; }
.hrt-p { position: relative; background: linear-gradient(135deg, #fdf1f3, #efc6d1); color: #4a0a1e; border: 3px solid #c9708b; border-radius: 20px; box-shadow: 0 5px 0 rgba(0,0,0,.3), inset 0 0 0 3px rgba(255,255,255,.6); }
.hrt-p .nm { font-family: var(--serif); font-weight: 400; } .hrt-p .nm small { font-family: var(--sans); color: #8a3a52; font-weight: 700; }
.hrt-p .big { color: #a01c40; font-weight: 400; }
.hrt-p.lead .big { color: #a01c40; } .hrt-p.lead::after { content: '♥'; position: absolute; right: 12px; top: 2px; font-size: 20px; color: #e0476b; }
.hrt-p.on { border-color: #ffd36b; box-shadow: 0 0 0 5px rgba(var(--gold-rgb), .5), 0 5px 0 rgba(0,0,0,.3), inset 0 0 0 3px rgba(255,255,255,.6); }
.hrt-say { background: #fdf1f3; color: #4a0a1e; border: 3px double #c9708b; font-weight: 600; }
.hrt-say b { color: #a01c40; }
.hrt-say.qs { background: #17030a; color: #ffd7de; border: 3px solid #e0476b; } .hrt-say.qs b { color: #ff8da3; }
.hrt-chip { background: rgba(30,2,14,.55); box-shadow: inset 0 0 0 1px rgba(240,169,187,.4); font-family: var(--serif); font-weight: 400; }
.hrt-chip.qs { background: #17030a; color: #ffd7de; box-shadow: inset 0 0 0 2px #e0476b, 0 0 18px rgba(224,71,107,.5); animation: hrtqs .5s ease both; }
.hrt-chip.qs b { font-size: 30px; line-height: 1; color: #fff; }
@keyframes hrtqs { 0% { transform: scale(.6); opacity: 0; } 60% { transform: scale(1.12) rotate(-2deg); } 100% { transform: none; opacity: 1; } }
.hrt .tk-table { padding: 22px 34px; }
.hrt-sum { background: linear-gradient(#fdf1f3, #f0c9d3); color: #4a0a1e; border: 4px double #c9708b; border-radius: 26px; }
.hrt-sum .r { border-bottom: 1px dashed rgba(160,28,64,.3); padding-bottom: 4px; } .hrt-sum .r.h { color: #a01c40; border-bottom: 2px solid #c9708b; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; }
.hrt-sum .r b { font-family: var(--serif); font-weight: 400; color: #a01c40; font-size: 40px; } .hrt-sum .r.moon b { color: #e0476b; }
.hrt-sum .muted { color: #8a3a52; }
.hrt-ready span { background: rgba(30,2,14,.55); box-shadow: inset 0 0 0 1px rgba(240,169,187,.4); } .hrt-ready span.ok { background: #fdf1f3; color: #a01c40; }
.hrt-arrow { color: #ff8da3; text-shadow: 0 6px 0 rgba(0,0,0,.35); }
`;
const ARROW = { left: '→', right: '←', across: '↑', none: '' };

export function render(root, v, ctx) {
  ensureCss('hrt-tv-css', CSS);
  const P = ctx.players, name = (id) => P.get(id)?.name || '?';
  const ev = v.lastEvent;
  if (ev && ctx.prev && ctx.prev.seq !== v.seq) {
    if (ev.kind === 'play' || ev.kind === 'deal') ctx.sfx.flip();
    else if (ev.kind === 'swap' || ev.kind === 'score') ctx.sfx.chime();
    else if (ev.kind === 'trick') (ev.pts ? ctx.sfx.splash?.() : ctx.sfx.chime());
  }
  const head = el('div', { class: 'hrt-top' }, el('span', { class: 'hrt-title' }, 'Hearts'),
    el('span', { class: 'muted', style: { fontSize: '20px', marginLeft: '12px' } }, `Hand ${v.handNo} · game ends at ${v.target}${v.current ? ` · ${name(v.current)}'s turn` : ''}`),
    el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause'));
  const min = Math.min(...v.order.map(id => v.scores[id]));
  const side = el('div', { class: 'hrt-side' }, v.order.map(id => el('div', { class: `hrt-p${id === v.current ? ' on' : ''}${v.scores[id] === min ? ' lead' : ''}` },
    el('div', { class: 'nm' }, name(id), el('small', {}, v.phase === 'pass' ? (v.passed[id] ? 'passed' : 'choosing…') : `This hand: ${v.pts[id]}${id === v.dealer ? ' · dealer' : ''}`)),
    el('div', { class: 'big' }, String(v.scores[id])))));

  let say = '', center;
  const me0 = v.order[0];
  const tc = v.phase === 'trickEnd' && v.lastTrick ? v.lastTrick.cards : v.trick;
  const qs = (tc || []).some(t => t.card.r === 'Q' && t.card.s === 's');
  const hearts = qs ? el('span', { class: 'hrt-chip qs' }, el('b', {}, SYM.s), 'The Black Lady: 13 points!') : el('span', { class: 'hrt-chip' }, el('span', { style: { color: v.broken ? '#ef6a55' : 'rgba(255,255,255,.4)' } }, SYM.h), v.broken ? 'Hearts broken' : 'Hearts not broken');
  if (v.phase === 'pass') {
    center = el('div', { class: 'hrt-center' }, el('div', { class: 'hrt-pass' },
      el('div', { class: 'hrt-say' }, `Pass three cards ${v.passDir === 'across' ? 'across the table' : `to the ${v.passDir}`}`),
      el('div', { class: 'hrt-arrow' }, ARROW[v.passDir]),
      el('div', { class: 'hrt-ready' }, v.order.map(id => el('span', { class: v.passed[id] ? 'ok' : '' }, `${name(id)}${v.passed[id] ? ' ✓' : ''}`)))));
  } else if (v.phase === 'scored') {
    const r = v.result;
    center = el('div', { class: 'hrt-center' },
      r.moon ? el('div', { class: 'hrt-say' }, el('b', {}, name(r.moon)), ' shot the moon! Everyone else gets 26.') : null,
      el('div', { class: 'hrt-sum' }, el('div', { class: 'r h' }, el('span', {}, 'Hand over'), el('span', {}, 'Points'), el('span', {}, 'Total')),
        v.order.map(id => el('div', { class: `r${r.moon === id ? ' moon' : ''}` }, el('span', {}, name(id)), el('span', {}, `+${r.delta[id]}`), el('b', {}, String(v.scores[id])))),
        v.nextAt ? el('div', { class: 'muted', style: { fontSize: '22px', marginTop: '8px' } }, 'Next hand in ', el('span', { 'data-ends': v.nextAt, 'data-fmt': 's' }, ''), 's — or tap Next on your phone') : null));
  } else {
    if (v.phase === 'trickEnd') say = [el('b', {}, name(v.lastTrick.winner)), v.lastTrick.pts ? ` takes the trick and ${v.lastTrick.pts} point${v.lastTrick.pts > 1 ? 's' : ''}.` : ' takes the trick.'];
    else if (v.leader && v.trickNo === 0) say = [el('b', {}, name(v.leader)), ' leads the 2 of clubs.'];
    else if (v.leader) say = [el('b', {}, name(v.leader)), ' leads.'];
    center = el('div', { class: 'hrt-center' }, hearts, trickTable(v, me0, P, { w: 110, fs: 22, you: false, theme: 'tk-h' }), el('div', { class: `hrt-say${qs ? ' qs' : ''}`, style: say ? null : { visibility: 'hidden' } }, say || ' '));
  }
  morph(root, el('div', { class: 'hrt' }, head, el('div', { class: 'hrt-row' }, side, center)));
}
export const resultsBehind = true;
