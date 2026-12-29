// Crazy Eights — TV table: draw pile, discard pile with the current suit, every player's hand size and score.
import { el, morph } from '../net.js';
import { CSS as CARD_CSS, cardNode, suitSvg, SUIT_NAME } from './cards-common.js';

const css = CARD_CSS + `
.cet { display: flex; flex-direction: column; height: 100%; gap: 14px; position: relative; }
.cet-top { display: flex; align-items: baseline; gap: 16px; }
.cet-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.cet-banner { text-align: center; font-size: 26px; color: var(--mint); min-height: 34px; }
.cet-banner b { color: var(--cream); }
.cet-table { flex: 1; display: flex; align-items: center; justify-content: center; gap: 110px; position: relative; min-height: 0; padding-right: 130px; }
.cet-deck { position: relative; width: 170px; height: 238px; }
.cet-deck .pc-card { position: absolute; }
.cet-deck .n { position: absolute; bottom: -42px; left: 0; right: 0; text-align: center; color: var(--cream); font-size: 19px; font-weight: 700; }
.cet-pile { position: relative; width: 250px; height: 350px; }
.cet-pile .pc-card { position: absolute; left: 0; top: 0; }
.cet-top-card { animation: celand .45s cubic-bezier(.2,1.3,.4,1); }
@keyframes celand { from { transform: translateY(-150px) rotate(-30deg) scale(1.2); opacity: 0; } }
.cet-suit { position: absolute; right: -150px; top: 70px; width: 130px; text-align: center; }
.cet-suit .disc { width: 124px; height: 124px; margin: 0 auto; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fffdf6, #f3e6c8); border: 6px solid var(--gold); box-shadow: 0 0 0 4px #c2321f, 0 6px 14px rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; }
.cet-suit .s { width: 74px; height: 74px; display: block; }
.cet-suit .s span, .cet-suit .s svg { width: 74px; height: 74px; }
.cet-suit .rb { display: inline-block; margin-top: 12px; background: #c2321f; color: #fff; font-family: var(--serif); font-size: 22px; letter-spacing: 1px; padding: 3px 14px; border-radius: 6px; white-space: nowrap; box-shadow: 0 3px 0 rgba(0,0,0,.35); }
.cet-suit.pop .disc { animation: cesuit .7s cubic-bezier(.2,1.5,.4,1); }
@keyframes cesuit { from { transform: scale(.3) rotate(-90deg); } }
.cet-eight { position: absolute; left: -26px; top: -22px; z-index: 3; width: 74px; height: 74px; border-radius: 50%; background: #c2321f; color: #fff7e0; border: 4px solid #fff7e0; font-family: var(--serif); font-size: 52px; line-height: 66px; text-align: center; box-shadow: 0 4px 10px rgba(0,0,0,.5); transform: rotate(-12deg); }
.cet-eight.pop { animation: ceeight .6s cubic-bezier(.2,1.6,.4,1); }
@keyframes ceeight { from { transform: scale(.2) rotate(-80deg); opacity: 0; } }
.cet-title { background: repeating-linear-gradient(90deg, #c2321f 0 18px, #fff7e0 18px 36px) left bottom / 100% 6px no-repeat; padding-bottom: 6px; letter-spacing: 1px; text-shadow: 0 3px 0 rgba(0,0,0,.4); }
.cet-banner { font-family: var(--serif); letter-spacing: .5px; }
.cet-table::before { content: ''; position: absolute; left: 50%; top: 50%; width: 560px; height: 360px; margin: -180px 0 0 -280px; border-radius: 50%; background: radial-gradient(ellipse at center, rgba(255,247,224,.16), transparent 70%); pointer-events: none; }
.cet-players { display: grid; gap: 12px; margin-top: 56px; }
.cet-p { position: relative; background: var(--panel); border: 3px solid transparent; border-radius: 18px; padding: 12px 16px; display: flex; flex-direction: column; gap: 8px; min-width: 0; transition: background .3s; }
.cet-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); box-shadow: 0 0 0 4px rgba(230,184,92,.25); }
.cet-p .hd { display: flex; align-items: center; gap: 10px; }
.cet-p .nm { font-weight: 700; font-size: 22px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cet-p .ct { font-family: var(--serif); font-weight: 700; font-size: 30px; }
.cet-p .sc { font-size: 15px; font-weight: 700; opacity: .8; }
.cet-fan { display: flex; height: 56px; }
.cet-fan .pc-card { margin-right: -24px; box-shadow: 0 2px 6px rgba(0,0,0,.3); }
.cet-p .last { position: absolute; top: -12px; right: 12px; background: #e2553a; color: #fff; font-size: 13px; font-weight: 800; letter-spacing: 1.5px; padding: 3px 10px; border-radius: 999px; animation: cepulse .6s ease-in-out infinite alternate; }
@keyframes cepulse { to { transform: scale(1.1); } }
.cet-flash { position: absolute; left: 50%; top: 40%; transform: translate(-50%, -50%); z-index: 6; pointer-events: none; font-family: var(--serif); font-weight: 700; font-size: 110px; white-space: nowrap; background: rgba(20,15,10,.9); padding: 14px 44px 18px; border-radius: 28px; border: 3px solid currentColor; animation: ceflash 1.7s ease forwards; text-align: center; line-height: 1; }
.cet-flash small { display: block; font-size: 34px; margin-top: 8px; color: var(--cream); }
@keyframes ceflash { 0% { transform: translate(-50%, -50%) scale(.4); opacity: 0 } 15% { transform: translate(-50%, -50%) scale(1.1); opacity: 1 } 75% { opacity: 1 } 100% { opacity: 0 } }
.cet-round { position: absolute; inset: 0; z-index: 8; background: rgba(var(--shade-rgb), .94); border-radius: 24px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 22px; padding: 30px; }
.cet-round h2 { font-family: var(--serif); font-size: 64px; margin: 0; color: var(--gold); }
.cet-round .sub { font-size: 28px; color: var(--cream); }
.cet-rows { display: flex; flex-direction: column; gap: 10px; width: min(1300px, 100%); }
.cet-row { display: flex; align-items: center; gap: 16px; background: var(--panel); border-radius: 16px; padding: 10px 18px; }
.cet-row.win { background: var(--cream); color: var(--ink); }
.cet-row .nm { font-weight: 700; font-size: 24px; width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cet-row .hand { display: flex; flex: 1; min-width: 0; }
.cet-row .hand .pc-card { margin-right: -22px; }
.cet-row .pt { font-family: var(--serif); font-size: 30px; font-weight: 700; width: 130px; text-align: right; }
.cet-row .tot { font-size: 20px; font-weight: 700; width: 130px; text-align: right; }

.cet-flash { background: #c2321f; color: #fff7e0 !important; border: 6px solid #fff7e0; border-radius: 18px; box-shadow: 0 0 0 6px #c2321f, 0 14px 30px rgba(0,0,0,.5); text-shadow: 0 4px 0 rgba(0,0,0,.3); }
.cet-flash small { color: #fff7e0; }
.cet-round h2 { text-shadow: 0 4px 0 rgba(0,0,0,.4); }
.cet-row { background: #fff3d6; color: var(--ink); border: 2px solid #c2321f; }
.cet-row.win { background: #ffd36b; }
.cet-p { background: #fff3d6; color: var(--ink); border: 3px solid #c2321f; border-radius: 14px; box-shadow: inset 0 0 0 3px #fff3d6, inset 0 0 0 5px rgba(194,50,31,.5); }
.cet-p.on { background: #ffd36b; border-color: #7a1d10; box-shadow: inset 0 0 0 3px #ffd36b, inset 0 0 0 5px #c2321f, 0 0 0 4px rgba(255,180,40,.5); }
.cet-p .sc { color: #7a1d10; }
.cet-p .ct { color: #c2321f; }
.cet .pc-card.back { background: #fff7e0; }
.cet .pc-card.back .bk { background: repeating-linear-gradient(45deg, #c2321f 0 8px, #a82a19 8px 16px); box-shadow: inset 0 0 0 2px #fff3d6; color: #fff3d6; }
`;
function ensureCss() { if (!document.getElementById('ce-tv-css')) document.head.append(el('style', { id: 'ce-tv-css' }, css)); }

const handPts = (cards) => cards.reduce((a, c) => a + (c.r === '8' ? 50 : ['J', 'Q', 'K'].includes(c.r) ? 10 : c.r === 'A' ? 1 : Number(c.r)), 0);
const SUIT_COL = { s: '#2b2118', c: '#2b2118', h: '#c4442a', d: '#c4442a' };

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const ev = v.lastEvent;
  const fresh = !!(ev && ctx.prev && ctx.prev.seq !== v.seq);
  let flash = null;
  if (fresh) {
    if (ev.kind === 'play') {
      ctx.sfx.flip();
      if (ev.card.r === '8') { flash = ['WILD 8!', '#e6b85c', `${name(ev.pid)} picks ${SUIT_NAME[ev.suit]}`]; ctx.sfx.chime(); }
      else if (ev.left === 1) { flash = ['LAST CARD!', '#e2553a', name(ev.pid)]; ctx.sfx.chime(); }
    } else if (ev.kind === 'draw') { ctx.sfx.rattle(); if (ev.n > 2) flash = [`Draw ${ev.n}!`, '#e2553a', `${name(ev.pid)} had no match`]; }
    else if (ev.kind === 'pass') flash = ['PASS', '#a6c4b6', `${name(ev.pid)} can’t play`];
    else if (ev.kind === 'roundend') ctx.sfx.chime();
  }

  const top = v.top;
  const topNode = cardNode(top, { w: 250, cls: fresh && ev.kind === 'play' ? 'cet-top-card' : '', attrs: { 'data-k': String(top.id), style: { transform: `rotate(${(top.id % 9) - 4}deg)` } } });
  const n = v.order.length, cur = v.current;
  const players = el('div', { class: 'cet-players', style: { gridTemplateColumns: `repeat(${Math.min(n, 4)}, minmax(0, 1fr))` } }, v.order.map(id => {
    const c = v.counts[id];
    return el('div', { class: `cet-p${id === cur ? ' on' : ''}` },
      c === 1 && !v.finished ? el('span', { class: 'last' }, 'LAST CARD') : null,
      el('div', { class: 'hd' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '18px', height: '18px' } }),
        el('span', { class: 'nm' }, name(id)), v.target ? el('span', { class: 'sc' }, `${v.scores[id]} pts`) : null, el('span', { class: 'ct' }, c)),
      el('div', { class: 'cet-fan' }, Array.from({ length: Math.min(c, 14) }, () => cardNode(null, { w: 40 }))));
  }));

  let banner;
  if (v.finished) banner = el('span', {}, 'Game over');
  else if (v.phase === 'roundend') banner = el('span', {}, 'Round over');
  else if (ev && ev.kind === 'draw' && ev.pid === cur) banner = el('span', {}, el('b', {}, name(cur)), ev.n ? ` drew ${ev.n} card${ev.n === 1 ? '' : 's'}…` : ' has to pass…');
  else banner = el('span', {}, el('b', {}, name(cur)), "'s turn");

  let overlay = null;
  const rr = v.roundResult;
  if (rr && v.phase === 'roundend') {
    overlay = el('div', { class: 'cet-round' },
      el('h2', {}, `${name(rr.winner)} wins the round!`),
      el('div', { class: 'sub' }, rr.stalled ? `Nobody could move. +${rr.points} points for the lightest hand.` : `Out of cards: +${rr.points} points`),
      el('div', { class: 'cet-rows' }, v.order.map(id => el('div', { class: `cet-row${id === rr.winner ? ' win' : ''}` },
        el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), el('span', { class: 'nm' }, name(id)),
        el('div', { class: 'hand' }, rr.hands[id].map(c => cardNode(c, { w: 56 }))),
        el('span', { class: 'pt' }, id === rr.winner ? 'Out!' : `${handPts(rr.hands[id])} pts`),
        el('span', { class: 'tot' }, `Total ${v.scores[id]}`)))),
      el('div', { class: 'muted', style: { fontSize: '22px' } }, v.target ? `First to ${v.target} wins. Next round starting…` : ''));
  }

  const eightPlayed = fresh && ev.kind === 'play' && ev.card.r === '8';
  const suitChip = el('div', { class: `cet-suit${eightPlayed ? ' pop' : ''}` },
    el('div', { class: 'disc' }, el('span', { class: 's' }, suitSvg(v.suit, SUIT_COL[v.suit]))), el('span', { class: 'rb' }, `Play ${SUIT_NAME[v.suit]}`));
  const eightBadge = top.r === '8' ? el('div', { class: `cet-eight${eightPlayed ? ' pop' : ''}` }, '8') : null;

  morph(root, el('div', { class: 'cet' },
    el('div', { class: 'cet-top' }, el('span', { class: 'cet-title' }, 'Crazy Eights'),
      el('span', { class: 'chip' }, v.target ? `Round ${v.round} · first to ${v.target}` : 'Single round'),
      el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause')),
    el('div', { class: 'cet-banner' }, banner),
    el('div', { class: 'cet-table' },
      el('div', { class: 'cet-deck' }, cardNode(null, { w: 170, attrs: { style: { transform: 'translate(-6px, -6px)' } } }), cardNode(null, { w: 170, attrs: { style: { transform: 'translate(-3px, -3px)' } } }), cardNode(null, { w: 170 }),
        el('div', { class: 'n' }, `${v.deck} to draw`)),
      el('div', { class: 'cet-pile' }, topNode, eightBadge, suitChip)),
    players,
    flash ? el('div', { class: 'cet-flash', 'data-k': String(v.seq), style: { color: flash[1] } }, flash[0], flash[2] ? el('small', {}, flash[2]) : null) : null,
    overlay));
}
export const resultsDelay = 2500;
