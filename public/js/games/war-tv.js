// War — TV: two big cards flip face to face, war drama, card-count bars.
import { el, morph } from '../net.js';
import { CSS as CARD_CSS, cardNode } from './cards-common.js';

const css = CARD_CSS + `
.wt { display: flex; flex-direction: column; height: 100%; gap: 14px; position: relative; }
.wt-top { display: flex; align-items: center; gap: 16px; }
.wt-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.wt-banner { text-align: center; font-family: var(--serif); font-size: 40px; min-height: 52px; color: var(--cream); }
.wt-banner b { color: var(--gold); }
.wt-banner.war { color: #ff6a3d; animation: wtshake .35s linear infinite; }
@keyframes wtshake { 0%,100% { transform: translateX(0) } 25% { transform: translateX(-4px) } 75% { transform: translateX(4px) } }
.wt-arena { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 300px 1fr; align-items: center; justify-items: center; position: relative; }
.wt-side { display: flex; flex-direction: column; align-items: center; gap: 18px; transition: transform .5s, opacity .5s, filter .5s; }
.wt-side.win { transform: scale(1.06); }
.wt-side.lose { opacity: .55; filter: saturate(.5); }
.wt-name { display: flex; align-items: center; gap: 12px; font-size: 34px; font-weight: 800; }
.wt-name .swatch { width: 26px; height: 26px; }
.wt-slot { position: relative; width: 300px; height: 420px; perspective: 1400px; }
.wt-slot.winring::after { content: ''; position: absolute; inset: -14px; border-radius: 30px; border: 6px solid var(--gold); box-shadow: 0 0 40px 8px rgba(230,184,92,.7); animation: wtglow .7s ease-in-out infinite alternate; pointer-events: none; }
@keyframes wtglow { to { box-shadow: 0 0 70px 18px rgba(230,184,92,.9); } }
.wt-3d { position: absolute; inset: 0; transform-style: preserve-3d; }
.wt-3d.turned { transform: rotateY(180deg); }
.wt-3d.turn { animation: wtturn .75s cubic-bezier(.3,1.2,.5,1) forwards; }
@keyframes wtturn { from { transform: rotateY(0deg) translateY(-30px); } 60% { transform: rotateY(180deg) translateY(-70px); } to { transform: rotateY(180deg) translateY(0); } }
.wt-3d > .face { position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.wt-3d > .front { transform: rotateY(180deg); }
.wt-ready { display: inline-block; white-space: nowrap; font-weight: 800; font-size: 22px; padding: 4px 18px; border-radius: 999px; background: #1b140e; border: 2px solid var(--mint); color: var(--mint); }
.wt-ready.yes { border-color: var(--gold); color: var(--gold); }
.wt-ready.wait { animation: wtpulse 1s ease-in-out infinite alternate; }
@keyframes wtpulse { to { transform: scale(1.08); } }
.wt-mid { display: flex; flex-direction: column; align-items: center; gap: 14px; }
.wt-pot { position: relative; width: 170px; height: 238px; }
.wt-pot .pc-card { position: absolute; left: 0; top: 0; box-shadow: 0 2px 6px rgba(0,0,0,.4); }
.wt-pot.none { opacity: .25; }
.wt-potn { font-weight: 800; font-size: 24px; color: var(--cream); text-align: center; }
.wt-wartext { font-family: var(--serif); font-weight: 700; font-size: 84px; color: #ff6a3d; text-shadow: 0 0 30px #ff3a1a, 0 4px 0 #6b1a0a; animation: wtwar .5s ease-in-out infinite alternate; line-height: 1; }
@keyframes wtwar { from { transform: scale(.95) rotate(-4deg); } to { transform: scale(1.12) rotate(4deg); } }
.wt-bar { display: flex; flex-direction: column; gap: 8px; flex-shrink: 0; }
.wt-bar .nums { display: flex; justify-content: space-between; font-family: var(--serif); font-size: 44px; font-weight: 700; align-items: baseline; }
.wt-bar .nums small { font-family: var(--sans); font-size: 20px; font-weight: 700; color: var(--mint); margin-left: 10px; }
.wt-track { display: flex; height: 40px; border-radius: 20px; overflow: hidden; background: rgba(0,0,0,.4); border: 2px solid rgba(246,238,220,.18); }
.wt-track i { display: block; height: 100%; transition: width 1s cubic-bezier(.3,1,.4,1); }
.wt-track .gap { flex: 1; background: transparent; }
.wt-fx { position: absolute; left: 50%; top: 45%; transform: translate(-50%, -50%); z-index: 6; pointer-events: none; font-family: var(--serif); font-weight: 700; font-size: 140px; color: var(--gold); white-space: nowrap; background: rgba(20,15,10,.9); padding: 16px 50px 22px; border-radius: 30px; border: 4px solid currentColor; text-align: center; line-height: 1; animation: wtfx 1.8s ease forwards; }
.wt-fx.war { color: #ff6a3d; }
.wt-fx small { display: block; font-size: 36px; margin-top: 10px; color: var(--cream); font-family: var(--sans); font-weight: 700; }
@keyframes wtfx { 0% { transform: translate(-50%, -50%) scale(.3); opacity: 0 } 15% { transform: translate(-50%, -50%) scale(1.1); opacity: 1 } 80% { opacity: 1 } 100% { opacity: 0 } }

.wt-title { letter-spacing: 6px; text-transform: uppercase; padding: 2px 16px; border: 3px solid var(--gold); border-radius: 4px; }
.wt-banner { text-transform: uppercase; letter-spacing: 3px; }
.wt-arena { background: radial-gradient(ellipse at 50% 50%, rgba(0,0,0,.28), transparent 70%); border-top: 4px dashed rgba(233,205,140,.3); border-bottom: 4px dashed rgba(233,205,140,.3); }
.wt-arena::before { content: ''; position: absolute; left: 50%; top: 6%; bottom: 6%; width: 0; border-left: 4px dashed rgba(233,205,140,.25); }
.wt-name { background: linear-gradient(#cdbd8b, #a89868); color: #2a2416; padding: 4px 26px 4px 18px; border-radius: 40px 8px 8px 40px; border: 3px solid #2a2416; text-transform: uppercase; letter-spacing: 3px; font-size: 30px; box-shadow: 0 4px 0 rgba(0,0,0,.4); }
.wt-slot { border-radius: 24px; }
.wt-side.win .wt-slot { transform: scale(1.05); }
.wt-ready { border-radius: 4px; text-transform: uppercase; letter-spacing: 3px; background: rgba(0,0,0,.5); }
.wt-ready.yes { background: var(--gold); color: #1d1608; border-color: #1d1608; }
.wt-pot .pc-card { box-shadow: 0 2px 0 rgba(0,0,0,.5); }
.wt-potn { text-transform: uppercase; letter-spacing: 2px; font-size: 20px; }
.wt-bar .nums { letter-spacing: 2px; }
.wt-track { border-radius: 6px; height: 34px; background: repeating-linear-gradient(45deg, rgba(0,0,0,.45) 0 10px, rgba(0,0,0,.3) 10px 20px); border: 3px solid #2a2416; }
.wt-fx { border-radius: 6px; background: rgba(25,20,8,.94); border: 6px solid currentColor; text-transform: uppercase; letter-spacing: 6px; box-shadow: inset 0 0 0 4px rgba(0,0,0,.6); }
.wt-fx.war { background: #5a1608; color: #ffb48c; text-shadow: 0 0 24px #ff3a1a, 0 6px 0 #2a0a04; }
.wt-fx.war small { color: #ffe0c8; }
.wt .pc-card.back { background: #e9dfc0; }
.wt .pc-card.back .bk { background: repeating-linear-gradient(45deg, #6b6a3a 0 8px, #5a5a30 8px 16px); box-shadow: inset 0 0 0 2px #e9cd8c; color: #e9cd8c; }
`;
function ensureCss() { if (!document.getElementById('war-tv-css')) document.head.append(el('style', { id: 'war-tv-css' }, css)); }

const FACE_W = 300;
let animatedRev = -1, lastSeq = -1;

function slotNode(card, turn, winring) {
  if (!card) return el('div', { class: 'wt-slot' }, cardNode(null, { w: FACE_W }));
  return el('div', { class: `wt-slot${winring ? ' winring' : ''}` },
    el('div', { class: `wt-3d ${turn ? 'turn' : 'turned'}` },
      el('div', { class: 'face back' }, cardNode(null, { w: FACE_W })),
      el('div', { class: 'face front' }, cardNode(card, { w: FACE_W }))));
}

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const [a, b] = v.order;
  const ev = v.lastEvent;
  const fresh = ev && ev.seq !== lastSeq;
  lastSeq = ev ? ev.seq : lastSeq;
  const r = v.reveal;
  const turn = !!(r && v.rev !== animatedRev);
  if (r) animatedRev = v.rev;

  let fx = null, banner;
  if (fresh) {
    if (ev.kind === 'flip' || ev.kind === 'tie') { ctx.sfx.flip(); setTimeout(() => ctx.sfx.flip(), 250); }
    if (ev.kind === 'tie') { ctx.sfx.boom(); }
    if (ev.kind === 'war') { ctx.sfx.rattle(); fx = { cls: 'war', t: 'WAR!', s: 'Three cards face down… then flip again!' }; }
    if (ev.kind === 'take') { ctx.sfx.chime(); if (ev.war) fx = { cls: '', t: `${name(ev.winner)} wins the war!`, s: `+${ev.n} cards` }; }
    if (ev.kind === 'end') ctx.sfx.chime();
  }
  const total = v.counts[a] + v.counts[b] + v.potCount[a] + v.potCount[b];
  const warOn = v.wars > 0;

  if (v.finished) banner = el('span', {}, v.winner ? el('span', {}, el('b', {}, name(v.winner)), v.why === 'time' ? ' has the most cards!' : ' won every card!') : 'It’s a tie!');
  else if (v.phase === 'reveal') {
    if (r.winner) banner = el('span', {}, el('b', {}, name(r.winner)), ' takes the cards!');
    else banner = el('span', {}, 'Same card!');
  } else if (warOn) banner = el('div', { class: 'wt-banner war', style: { minHeight: 0 } }, 'WAR! Flip again!');
  else if (v.flipped[a] || v.flipped[b]) banner = el('span', {}, `Waiting for ${name(v.flipped[a] ? b : a)}…`);
  else banner = el('span', {}, 'Tap Flip on your phone!');

  const side = (id) => {
    const card = r ? r.cards[id] : null;
    const isWin = !!r && r.winner === id, isLose = !!r && r.winner && r.winner !== id;
    const ready = r ? null : v.flipped[id] ? el('span', { class: 'wt-ready yes' }, 'READY!') : el('span', { class: 'wt-ready wait' }, 'Waiting to flip…');
    return el('div', { class: `wt-side${isWin ? ' win' : ''}${isLose ? ' lose' : ''}` },
      el('div', { class: 'wt-name' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), name(id)),
      ready || el('span', { class: 'wt-ready', style: { visibility: 'hidden' } }, '.'),
      slotNode(card, turn, isWin));
  };

  const potTotal = v.potCount[a] + v.potCount[b];
  const stack = Math.min(potTotal, 8);
  const pot = el('div', { class: `wt-pot${potTotal ? '' : ' none'}` }, Array.from({ length: Math.max(stack, 1) }, (_, i) =>
    cardNode(null, { w: 170, attrs: { style: { transform: `translate(${(i % 2 ? 1 : -1) * i * 2}px, ${-i * 4}px) rotate(${(i - stack / 2) * 3}deg)` } } })));
  const mid = el('div', { class: 'wt-mid' },
    warOn && !v.finished ? el('div', { class: 'wt-wartext' }, 'WAR!') : el('div', { style: { fontFamily: 'var(--serif)', fontSize: '54px', color: 'var(--gold)', letterSpacing: '6px', textShadow: '0 4px 0 rgba(0,0,0,.5)' } }, 'VS'),
    pot, el('div', { class: 'wt-potn' }, potTotal ? `${potTotal} card${potTotal === 1 ? '' : 's'} in the pot` : ''));

  const col = id => P.get(id)?.color || '#888';
  const bar = el('div', { class: 'wt-bar' },
    el('div', { class: 'nums' }, el('span', {}, v.counts[a], el('small', {}, name(a))), el('span', {}, el('small', { style: { margin: '0 10px 0 0' } }, name(b)), v.counts[b])),
    el('div', { class: 'wt-track' }, el('i', { style: { width: `${v.counts[a] / total * 100}%`, background: col(a) } }), el('i', { class: 'gap', style: { flex: 1, width: 'auto' } }), el('i', { style: { width: `${v.counts[b] / total * 100}%`, background: col(b) } })));

  morph(root, el('div', { class: 'wt' },
    el('div', { class: 'wt-top' }, el('span', { class: 'wt-title' }, 'War'),
      v.quick && v.endsAt ? el('span', { class: 'chip' }, 'Time left ', el('b', { 'data-ends': v.endsAt, style: { marginLeft: '6px' } }, '5:00')) : el('span', { class: 'chip' }, 'Full game'),
      el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause')),
    el('div', { class: 'wt-banner' }, banner),
    el('div', { class: 'wt-arena' }, side(a), mid, side(b)),
    bar,
    fx ? el('div', { class: `wt-fx ${fx.cls}`, 'data-k': String(ev.seq) }, fx.t, el('small', {}, fx.s)) : null));
}
export const resultsDelay = 2600;
