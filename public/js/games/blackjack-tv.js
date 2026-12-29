// Blackjack — TV: the dealer, the shoe and every seat at the table.
import { el, morph } from '../net.js';
import { CSS, cardNode, chipNode, totalText, resultText, signed } from './blackjack-common.js';

const css = CSS + `
.bjt { display: flex; flex-direction: column; gap: 10px; height: 100%; position: relative; min-height: 0; }
.bjt-top { display: flex; align-items: center; gap: 16px; }
.bjt-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.bjt-dealer { display: flex; align-items: center; justify-content: center; gap: 40px; min-height: 196px; }
.bjt-dealer .who { display: flex; flex-direction: column; align-items: center; gap: 8px; min-width: 130px; }
.bjt-dealer .who b { font-family: var(--serif); font-size: 30px; }
.bjt-hand { display: flex; align-items: center; }
.bjt-hand .pc-card + .pc-card { margin-left: var(--bj-over, calc(var(--pc-w) * -.5)); }
.bjt-hand.dealer .pc-card + .pc-card { margin-left: calc(var(--pc-w) * -.3); }
.bjt-shoe { position: relative; width: 120px; height: 150px; }
.bjt-shoe .pc-card { position: absolute; }
.bjt-shoe .n { position: absolute; left: 0; right: 0; bottom: -26px; text-align: center; color: var(--mint); font-size: 18px; }
.bjt-banner { text-align: center; font-family: var(--serif); font-size: 38px; font-weight: 700; min-height: 52px; line-height: 52px; }
.bjt-banner small { font-family: var(--sans); font-size: 22px; color: var(--mint); font-weight: 600; margin-left: 12px; }
.bjt-banner .cd { color: var(--gold); margin-left: 12px; }
.bjt-banner .cd.low { color: #ff8e72; }
.bjt-seats { flex: 1; display: flex; gap: 12px; min-height: 0; align-items: flex-start; justify-content: center; }
.bjt-seat { min-height: 330px; flex: 1 1 0; max-width: 340px; min-width: 0; background: var(--panel); border-radius: 20px; padding: 12px 12px 14px; display: flex; flex-direction: column; gap: 8px; box-shadow: inset 0 0 0 2px transparent; transition: box-shadow .2s, background .2s; }
.bjt-seat.on { box-shadow: inset 0 0 0 3px var(--gold), 0 0 28px rgba(var(--gold-rgb), .3); background: rgba(var(--gold-rgb), .12); }
.bjt-seat.out { opacity: .45; }
.bjt-seat .hd { display: flex; align-items: center; gap: 8px; min-width: 0; }
.bjt-seat .nm { font-weight: 700; font-size: 22px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bjt-seat .bank { font-size: 18px; color: var(--mint); font-weight: 700; }
.bjt-seat .bank b { color: var(--cream); }
.bjt-bet { display: flex; align-items: center; gap: 10px; min-height: 46px; font-size: 18px; color: var(--mint); font-weight: 600; }
.bjt-hands { display: flex; flex-wrap: wrap; gap: 10px 14px; align-content: flex-start; justify-content: center; flex: 1; }
.bjt-h { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 4px 6px 6px; border-radius: 12px; }
.bjt-h.cur { background: rgba(var(--gold-rgb), .22); }
.bjt-h .meta { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; justify-content: center; }
.bjt-net { font-weight: 800; font-size: 22px; text-align: center; }
.bjt-net.up { color: var(--gold); } .bjt-net.dn { color: #ff9a85; }
.bjt-wait { color: var(--mint); font-size: 20px; text-align: center; padding-top: 24px; }

.bjt-title { color: var(--gold); text-shadow: 0 2px 0 rgba(0,0,0,.5); letter-spacing: .02em; }
.bjt-dealer { position: relative; padding-top: 26px; box-sizing: border-box; }
.bjt-dealer::before { content: ''; position: absolute; left: 50%; top: 0; width: 480px; height: 18px; margin-left: -240px; border-radius: 4px 4px 9px 9px; border: 3px solid #7a6026; background: repeating-linear-gradient(90deg, #3a6fb5 0 14px, #f5efe0 14px 16px, #2f8f5b 16px 30px, #f5efe0 30px 32px, #b8442f 32px 46px, #f5efe0 46px 48px, #25252d 48px 62px, #f5efe0 62px 64px, #7a4aa8 64px 78px, #f5efe0 78px 80px); box-shadow: 0 4px 8px rgba(0,0,0,.45); }
.bjt-dealer .who b { color: var(--gold); font-weight: 400; letter-spacing: .06em; text-transform: uppercase; font-size: 26px; }
.bjt-shoe { height: 130px; } .bjt-shoe .n { bottom: -20px; } .bjt-shoe .pc-card { z-index: 1; }
.bjt-shoe::after { content: ''; position: absolute; left: -6px; top: 78px; width: 132px; height: 48px; z-index: 2; border-radius: 6px 6px 14px 14px; background: linear-gradient(160deg, #3a4170, #10152e 70%); border: 2px solid #8a6f2c; box-shadow: 0 6px 10px rgba(0,0,0,.5); }
.bjt-banner { color: var(--gold); text-shadow: 0 2px 0 rgba(0,0,0,.45); font-weight: 400; letter-spacing: .02em; }
.bjt-arc { height: 58px; flex-shrink: 0; display: flex; justify-content: center; color: rgba(var(--gold-rgb), .85); margin-top: -4px; }
.bjt-arc svg { width: 1000px; max-width: 100%; height: 58px; overflow: visible; }
.bjt-arc text { font-family: var(--serif); font-size: 25px; letter-spacing: 7px; fill: rgba(var(--gold-rgb), .85); }
.bjt-seat { background: rgba(8,14,56,.45); box-shadow: inset 0 0 0 2px rgba(var(--gold-rgb), .28), inset 0 0 30px rgba(0,0,0,.3); border-radius: 26px 26px 60px 60px / 26px 26px 34px 34px; }
.bjt-seat.on { box-shadow: inset 0 0 0 3px var(--gold), 0 0 24px rgba(var(--gold-rgb), .3); background: rgba(var(--gold-rgb), .12); }
.bjt-seat .nm { font-family: var(--serif); font-weight: 400; font-size: 24px; letter-spacing: .02em; }
.bjt-seat .bank b { font-family: var(--serif); font-weight: 400; color: var(--gold); font-size: 22px; }
.bjt-ring { display: inline-flex; align-items: center; justify-content: center; width: 66px; height: 66px; border-radius: 50%; border: 3px double rgba(var(--gold-rgb), .8); box-sizing: border-box; background: rgba(0,0,0,.2); }
.bjt-net { font-family: var(--serif); font-weight: 400; font-size: 30px; }
.bjt-h.cur { background: rgba(var(--gold-rgb), .2); border-radius: 18px; }
`;
let ARC = null;
const arc = () => ARC || (ARC = el('div', { class: 'bjt-arc', html: '<svg viewBox="0 0 1000 70" aria-hidden="true"><path id="bjarc" d="M30 6 Q500 92 970 6" fill="none"/><path d="M30 14 Q500 100 970 14" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".5"/><text><textPath href="#bjarc" xlink:href="#bjarc" startOffset="50%" text-anchor="middle">BLACKJACK PAYS 3 TO 2 · DEALER STANDS ON 17</textPath></text></svg>' }));
function ensureCss() { if (!document.getElementById('bj-tv-css')) document.head.append(el('style', { id: 'bj-tv-css' }, css)); }

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const prev = ctx.prev && ctx.prev.game === 'blackjack' ? ctx.prev : null;
  const fresh = prev && prev.seq !== v.seq;
  const ev = v.lastEvent;
  if (fresh && ev) {
    if (['deal', 'hit', 'dealerhit', 'double', 'split', 'reveal'].includes(ev.kind)) ctx.sfx.flip();
    if (ev.kind === 'bust') ctx.sfx.splash();
    if (ev.kind === 'bet') ctx.sfx.tick();
    if (ev.kind === 'settle') setTimeout(() => ctx.sfx.chime(Object.values(v.net).some(n => n > 0)), 200);
  }
  const n = v.order.length;
  const cw = n <= 2 ? 130 : n <= 4 ? 104 : n <= 5 ? 90 : 68;
  const seq = prev && prev.seq === v.seq;

  // Dealer
  const d = v.dealer;
  const prevD = prev?.dealer;
  const dCards = d.cards.map((c, i) => {
    const isNew = prevD && (i >= prevD.cards.length || (prevD.cards[i] === null && c !== null)) && !seq;
    return cardNode(c, { w: 104, cls: isNew ? (prevD && i < prevD.cards.length ? 'bj-card-flip' : 'bj-card-new') : '' });
  });
  const dealer = el('div', { class: 'bjt-dealer' },
    el('div', { class: 'who' }, el('b', {}, 'Dealer'), d.cards.length ? el('span', { class: `bj-tot${d.total > 21 ? ' bust' : ''}` }, d.hidden ? `${d.total} + ?` : d.bj ? 'Blackjack' : d.total > 21 ? `${d.total} bust` : totalText(d)) : null),
    el('div', { class: 'bjt-hand dealer', style: { minWidth: '260px', minHeight: '146px' } }, dCards),
    el('div', { class: 'bjt-shoe' }, cardNode(null, { w: 80, attrs: { style: { left: '4px', top: '10px', transform: 'rotate(-6deg)' } } }), cardNode(null, { w: 80, attrs: { style: { left: '14px', top: '6px' } } }), el('div', { class: 'n' }, `${v.shoe} in shoe`)));

  // Banner
  const cd = v.ends ? el('span', { class: 'cd', 'data-ends': String(v.ends), 'data-fmt': 's' }, '') : null;
  let banner;
  if (v.phase === 'bet') banner = el('div', { class: 'bjt-banner' }, 'Place your bets', cd);
  else if (v.phase === 'play' && v.turn) banner = el('div', { class: 'bjt-banner' }, `${name(v.turn.pid)}'s turn`, cd);
  else if (v.phase === 'dealer') banner = el('div', { class: 'bjt-banner' }, d.hidden ? 'Dealer turns the hole card…' : 'Dealer draws to 17');
  else if (v.phase === 'payout') banner = el('div', { class: 'bjt-banner' }, d.bj ? 'Dealer has blackjack' : d.total > 21 ? 'Dealer busts!' : `Dealer stands on ${d.total}`);
  else banner = el('div', { class: 'bjt-banner' }, 'Game over');
  if (v.reshuffled === v.round && v.phase === 'bet') banner.append(el('small', {}, 'new shoe shuffled'));

  // Seats: a long hand overlaps more, so it stays inside its player's box.
  const room = Math.min(340, (1580 - 12 * (n - 1)) / n) - 26;
  const over = (k, w) => -Math.round(Math.max(w * .5, k > 1 ? w - (room - w) / (k - 1) : 0));
  const seats = el('div', { class: 'bjt-seats' }, v.order.map(id => {
    const seated = v.seated.includes(id);
    const hs = v.hands[id] || [];
    const cur = v.turn && v.turn.pid === id;
    const body = [];
    if (!seated) body.push(el('div', { class: 'bjt-wait' }, v.chips[id] < 10 ? 'Out of chips' : 'Sitting out'));
    else if (v.phase === 'bet') body.push(el('div', { class: 'bjt-bet' }, v.bets[id] != null ? [el('span', { class: 'bjt-ring' }, chipNode(v.bets[id], 46)), 'Bet in'] : 'Choosing a bet…'));
    else {
      body.push(el('div', { class: 'bjt-hands' }, hs.map((h, hi) => {
        const pc = prev?.hands?.[id]?.[hi]?.cards.length ?? 0;
        const hw = hs.length > 1 ? Math.round(cw * (hs.length > 2 ? .72 : .84)) : cw;
        return el('div', { class: `bjt-h${cur && v.turn.h === hi ? ' cur' : ''}`, style: { '--pc-w': `${hw}px` } },
          el('div', { class: 'bjt-hand', style: { '--bj-over': `${over(h.cards.length, hw)}px` } }, h.cards.map((c, ci) => cardNode(c, { w: hw, cls: prev && !seq && ci >= pc ? 'bj-card-new' : '' }))),
          el('div', { class: 'meta' }, el('span', { class: `bj-tot${h.total > 21 ? ' bust' : h.total === 21 ? ' good' : ''}` }, totalText(h)),
            (v.phase === 'payout' || h.state === 'bust' || h.state === 'bj') && resultText(h) ? el('span', { class: `bj-res ${h.result || h.state}` }, resultText(h)) : null,
            chipNode(h.bet, 34)));
      })));
      if (v.phase === 'payout' && v.net[id] != null) body.push(el('div', { class: `bjt-net ${v.net[id] > 0 ? 'up' : v.net[id] < 0 ? 'dn' : ''}` }, v.net[id] === 0 ? 'Even' : signed(v.net[id])));
    }
    return el('div', { class: `bjt-seat${cur ? ' on' : ''}${seated ? '' : ' out'}` },
      el('div', { class: 'hd' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), el('span', { class: 'nm' }, name(id))),
      el('div', { class: 'bank' }, el('b', {}, v.chips[id]), ' chips'),
      body);
  }));

  morph(root, el('div', { class: 'bjt' },
    el('div', { class: 'bjt-top' }, el('span', { class: 'bjt-title' }, 'Blackjack'),
      el('span', { class: 'chip' }, `Round ${Math.min(v.round, v.rounds)} of ${v.rounds}`),
      el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause')),
    dealer, banner, arc(), seats));
}
export const resultsBehind = true;
