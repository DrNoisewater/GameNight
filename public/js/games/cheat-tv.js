// Call Bluff — TV: the pile, the claim, the reveal.
import { el, morph } from '../net.js';
import { CSS, cardNode, rankLabel, plural, pileCards } from './cheat-common.js';

const css = CSS + `
.cht { display: flex; flex-direction: column; gap: 12px; height: 100%; position: relative; min-height: 0; }
.cht-top { display: flex; align-items: center; gap: 16px; }
.cht-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.cht-ribbon { display: flex; gap: 6px; justify-content: center; }
.cht-ribbon span { width: 44px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 20px; background: rgba(255,255,255,.07); color: var(--mint); }
.cht-ribbon span.now { background: var(--gold); color: var(--ink); transform: scale(1.18); box-shadow: 0 6px 16px rgba(var(--gold-rgb), .35); }
.cht-mid { flex: 1; display: flex; align-items: center; justify-content: center; gap: 56px; min-height: 0; }
.cht-pile { position: relative; width: 300px; height: 300px; flex-shrink: 0; }
.cht-pile.empty { border: 4px dashed rgba(255,255,255,.14); border-radius: 50%; }
.cht-pile .badge { position: absolute; left: 50%; bottom: -6px; transform: translateX(-50%); background: var(--ink); color: var(--cream); border-radius: 999px; padding: 6px 18px; font-size: 22px; font-weight: 800; white-space: nowrap; box-shadow: 0 0 0 2px rgba(255,255,255,.15); }
.cht-stage { width: 780px; min-height: 340px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; text-align: center; }
.cht-say { font-family: var(--serif); font-size: 50px; font-weight: 700; line-height: 1.1; }
.cht-say em { font-style: normal; color: var(--gold); }
.cht-sub { font-size: 26px; color: var(--mint); font-weight: 600; }
.cht-sub b { color: var(--cream); }
.cht-cards { display: flex; gap: 16px; justify-content: center; min-height: 160px; align-items: center; }
.cht-cards .pc-card { animation: ch-in .4s cubic-bezier(.2,.7,.3,1) both; }
.cht-cards .pc-card.flip { animation: ch-flip .45s ease both; }
.cht-cards .pc-card.ok { box-shadow: 0 0 0 6px #4fbf8a, 0 8px 18px rgba(0,0,0,.4); }
.cht-cards .pc-card.bad { box-shadow: 0 0 0 6px #e0573f, 0 8px 18px rgba(0,0,0,.4); }
.cht-timer { display: inline-flex; align-items: center; gap: 14px; background: rgba(0,0,0,.28); border-radius: 999px; padding: 10px 26px; font-size: 26px; font-weight: 700; }
.cht-timer b { color: var(--gold); font-size: 40px; min-width: 40px; }
.cht-timer b.low { color: #ff8e72; }
.cht-verdict { font-family: var(--serif); font-size: 64px; font-weight: 800; padding: 6px 34px; border-radius: 22px; animation: pop .35s ease both; }
.cht-verdict.liar { background: #b8442f; color: #fff; animation: pop .35s ease both, ch-shake .5s ease .3s; }
.cht-verdict.honest { background: #2f8f5b; color: #fff; }
.cht-ps { display: flex; gap: 12px; justify-content: center; }
.cht-p { flex: 1 1 0; max-width: 260px; min-width: 0; background: var(--panel); border-radius: 18px; padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; box-shadow: inset 0 0 0 2px transparent; }
.cht-p.on { box-shadow: inset 0 0 0 3px var(--gold); background: rgba(var(--gold-rgb), .14); }
.cht-p .hd { display: flex; align-items: center; gap: 10px; }
.cht-p .nm { font-weight: 700; font-size: 22px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cht-p .fan { display: flex; align-items: center; height: 60px; }
.cht-p .fan .pc-card + .pc-card { margin-left: -26px; }
.cht-p .ct { font-size: 20px; color: var(--mint); font-weight: 700; margin-left: 14px; }
.cht-p .ct b { color: var(--cream); font-size: 28px; }
.cht-p .tag { font-size: 16px; font-weight: 800; letter-spacing: .06em; border-radius: 999px; padding: 3px 10px; background: var(--gold); color: var(--ink); }

.cht-title { letter-spacing: 4px; text-transform: uppercase; color: #ff465a; text-shadow: 0 0 0 #000, 3px 3px 0 rgba(0,0,0,.6); }
.cht-ribbon span { border-radius: 2px; background: #1a1418; border: 2px solid #3a2a30; color: #c9b6d6; font-family: var(--serif); }
.cht-ribbon span.now { background: #e0273f; color: #fff; border-color: #fff; }
.cht-pile::before { content: ''; position: absolute; left: 50%; top: 50%; width: 520px; height: 520px; margin: -260px 0 0 -260px; border-radius: 50%; background: radial-gradient(circle, rgba(255,240,210,.34), rgba(255,240,210,.12) 45%, transparent 70%); pointer-events: none; }
.cht-pile.empty { border-color: rgba(255,240,210,.3); }
.cht-pile .badge { background: #000; border-radius: 2px; border: 2px solid #e0273f; font-family: var(--serif); letter-spacing: 2px; text-transform: uppercase; }
.cht-say { text-transform: uppercase; letter-spacing: 2px; }
.cht-stage { border-left: 6px solid #e0273f; padding-left: 30px; width: 750px; background: linear-gradient(90deg, rgba(0,0,0,.45), transparent); }
.cht-timer { border-radius: 2px; background: #000; border: 2px solid #e0273f; }
.cht-verdict { border-radius: 6px; text-transform: uppercase; letter-spacing: 8px; background: transparent !important; border: 8px double currentColor; transform: rotate(-6deg); box-shadow: none; padding: 4px 34px 8px; }
.cht-verdict.liar { color: #ff3b4f; } .cht-verdict.honest { color: #62d69b; }
.cht-p { border-radius: 4px; background: #17111a; border: 2px solid #3a2a30; }
.cht-p.on { background: #2a1219; border-color: #e0273f; box-shadow: 0 0 0 3px rgba(224,39,63,.3); }
.cht-p { position: relative; } .cht-p .tag { position: absolute; top: -13px; right: 8px; border-radius: 2px; background: #e0273f; color: #fff; }
.cht .pc-card.back { background: #2a2230; }
.cht .pc-card.back .bk { background: repeating-linear-gradient(45deg, #1a1418 0 6px, #2a1219 6px 12px); box-shadow: inset 0 0 0 2px #e0273f; color: #e0273f; }
`;
function ensureCss() { if (!document.getElementById('ch-tv-css')) document.head.append(el('style', { id: 'ch-tv-css' }, css)); }

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const prev = ctx.prev && ctx.prev.game === 'cheat' ? ctx.prev : null;
  const fresh = prev && prev.seq !== v.seq, ev = v.lastEvent;
  if (fresh && ev) {
    if (ev.kind === 'play') ctx.sfx.flip();
    if (ev.kind === 'call') { ctx.sfx.boom(); setTimeout(() => ctx.sfx.chime(!!(v.reveal && !v.reveal.honest)), 900); }
    if (ev.kind === 'over') ctx.sfx.chime();
  }
  const rn = (r) => rankLabel(v, r);
  const justPlayed = fresh && ev && ev.kind === 'play';

  let stage;
  if (v.phase === 'reveal' && v.reveal) {
    const r = v.reveal;
    stage = el('div', { class: 'cht-stage', 'data-k': `${v.phase}${v.phase === 'window' ? v.seq : ''}` },
      el('div', { class: 'cht-sub' }, el('b', {}, name(r.caller)), ' called Bluff on ', el('b', {}, name(r.claimer)), `\u2019s ${r.cards.length} \u00d7 ${rn(r.rank)}`),
      el('div', { class: 'cht-cards' }, r.cards.map((c, i) => cardNode(c, { w: 110, cls: `flip ${c.r === r.rank ? 'ok' : 'bad'}`, attrs: { style: { animationDelay: `${i * 0.25}s` } } }))),
      el('div', { class: `cht-verdict ${r.honest ? 'honest' : 'liar'}`, style: { animationDelay: `${r.cards.length * 0.25 + 0.2}s` } }, r.honest ? 'Honest!' : 'Bluff!'),
      el('div', { class: 'cht-sub' }, el('b', {}, name(r.loser)), ` takes the pile · ${plural(r.taken, 'card')}`));
  } else if (v.phase === 'window' && v.last) {
    stage = el('div', { class: 'cht-stage', 'data-k': `${v.phase}${v.phase === 'window' ? v.seq : ''}` },
      el('div', { class: 'cht-say' }, el('em', {}, name(v.last.pid)), ` plays ${v.last.n} × ${rn(v.last.rank)}`),
      el('div', { class: 'cht-cards' }, Array.from({ length: v.last.n }, (_, i) => cardNode(null, { w: 110, cls: justPlayed ? '' : '', attrs: { style: { animationDelay: `${i * .08}s`, transform: `rotate(${(i - (v.last.n - 1) / 2) * 6}deg)` } } }))),
      el('div', { class: 'cht-timer' }, 'Think they’re fibbing? Call Cheat!', el('b', { 'data-ends': String(v.ends), 'data-fmt': 's' }, '')));
  } else if (v.phase === 'play' && v.current) {
    stage = el('div', { class: 'cht-stage', 'data-k': `${v.phase}${v.phase === 'window' ? v.seq : ''}` },
      el('div', { class: 'cht-say' }, el('em', {}, name(v.current)), ' is up'),
      el('div', { class: 'cht-sub' }, 'Play 1 to 4 cards face down and claim they are ', el('b', {}, rn(v.required))),
      v.pile ? el('div', { class: 'cht-sub' }, `${plural(v.pile, 'card')} in the pile`) : el('div', { class: 'cht-sub' }, 'The pile is empty'));
  } else stage = el('div', { class: 'cht-stage', 'data-k': `${v.phase}${v.phase === 'window' ? v.seq : ''}` }, el('div', { class: 'cht-say' }, v.winner ? `${name(v.winner)} is out of cards!` : 'Game over'));

  const pileNode = el('div', { class: `cht-pile${v.pile ? '' : ' empty'}` }, pileCards(v.pile, 110), v.pile ? el('div', { class: 'badge' }, plural(v.pile, 'card')) : el('div', { class: 'badge' }, 'Empty pile'));
  const ribbon = el('div', { class: 'cht-ribbon' }, v.claimOrder.map(r => el('span', { class: r === v.required ? 'now' : '' }, r)));
  const ps = el('div', { class: 'cht-ps' }, v.order.map(id => {
    const n = v.counts[id], cur = id === v.current && v.phase === 'play';
    const tag = v.phase === 'window' && v.last?.pid === id ? 'CLAIMED' : v.phase === 'reveal' && v.reveal?.loser === id ? 'TOOK PILE' : null;
    return el('div', { class: `cht-p${cur ? ' on' : ''}` },
      el('div', { class: 'hd' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '16px', height: '16px' } }), el('span', { class: 'nm' }, name(id)), tag ? el('span', { class: 'tag' }, tag) : null),
      el('div', { class: 'fan' }, Array.from({ length: Math.min(n, 5) }, () => cardNode(null, { w: 42 })), el('span', { class: 'ct' }, el('b', {}, n), n === 1 ? ' card' : ' cards')));
  }));
  morph(root, el('div', { class: 'cht' },
    el('div', { class: 'cht-top' }, el('span', { class: 'cht-title' }, 'Cheat'),
      el('span', { class: 'chip' }, `Next rank: ${rn(v.required)}`),
      el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause')),
    ribbon,
    el('div', { class: 'cht-mid' }, pileNode, stage),
    ps));
}
export const resultsBehind = true;
