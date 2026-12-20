// Blackjack — phone: place a bet, then Hit / Stand / Double / Split on your own hand.
import { el, put, sfx } from '../net.js';
import { CSS, cardNode, chipNode, totalText, resultText, signed } from './blackjack-common.js';

const css = CSS + `
.bjp-dealer { display: flex; align-items: center; gap: 12px; }
.bjp-dealer .pc-card + .pc-card { margin-left: -22px; }
.bjp-dealer .l { font-size: 12px; letter-spacing: 1.4px; font-weight: 700; color: var(--mint); text-transform: uppercase; }
.bjp-hands { display: flex; flex-direction: column; gap: 10px; }
.bjp-h { display: flex; align-items: center; gap: 14px; padding: 10px 12px; border-radius: 16px; background: rgba(0,0,0,.2); box-shadow: inset 0 0 0 2px transparent; }
.bjp-h.cur { box-shadow: inset 0 0 0 3px var(--gold); background: rgba(var(--gold-rgb), .12); }
.bjp-h .cards { display: flex; }
.bjp-h .cards .pc-card + .pc-card { margin-left: -30px; }
.bjp-h .info { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; min-width: 0; }
.bjp-h .bet { font-size: 14px; color: var(--mint); font-weight: 600; }
.bjp-acts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.bjp-acts .btn { height: 64px; font-size: 21px; padding: 0 10px; }
.bjp-acts .btn.sec { height: 54px; font-size: 17px; }
.bjp-chips { display: flex; justify-content: space-between; gap: 6px; }
.bjp-chips button { background: none; border: 0; padding: 0; border-radius: 50%; }
.bjp-chips button:active .bj-chip { transform: scale(.92); }
.bjp-bet { font-family: var(--serif); font-size: 54px; font-weight: 800; text-align: center; line-height: 1; }
.bjp-bet small { display: block; font-family: var(--sans); font-size: 13px; color: var(--mint); font-weight: 600; letter-spacing: .04em; margin-top: 6px; }
.bjp-row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.bjp-row2 .btn { height: 48px; font-size: 16px; }
.bjp-banner { border-radius: 16px; padding: 12px 14px; font-size: 16px; line-height: 1.4; background: var(--cream); color: var(--ink); }
.bjp-banner b { font-family: var(--serif); font-size: 20px; }
.bjp-banner.gold { background: var(--gold); }
.bjp-banner .cd { font-weight: 800; }
.bjp-oth .prow { font-size: 15px; }
.bjp-oth .prow .c { margin-left: auto; color: var(--mint); font-weight: 700; }

.bjp-pn { background: radial-gradient(ellipse at 50% 0%, #1b2c80, #0c1550 85%); border: 2px solid rgba(var(--gold-rgb), .45); border-radius: 20px; box-shadow: inset 0 0 26px rgba(0,0,0,.4); }
.bjp-dealer .l { font-family: var(--serif); font-size: 15px; font-weight: 400; letter-spacing: 3px; color: var(--gold); }
.bjp-h { background: rgba(8,14,56,.5); box-shadow: inset 0 0 0 2px rgba(var(--gold-rgb), .22); border-radius: 20px 20px 40px 40px / 20px 20px 24px 24px; }
.bjp-h.cur { box-shadow: inset 0 0 0 3px var(--gold); background: rgba(var(--gold-rgb), .14); }
.bjp-bet { color: var(--gold); font-weight: 400; text-shadow: 0 3px 0 rgba(0,0,0,.45); }
.bjp-acts .btn { font-family: var(--serif); font-weight: 400; border-radius: 16px; letter-spacing: .02em; }
.bjp-acts .btn.sec { font-family: var(--sans); font-weight: 800; }
.bjp-banner { border-radius: 18px 18px 36px 36px / 18px 18px 22px 22px; border: 3px double rgba(8,14,56,.35); }
.bjp-banner.gold { border-color: rgba(8,14,56,.45); }
.bjp-banner b { font-weight: 400; }
.bjp-oth .prow .c { font-family: var(--serif); font-weight: 400; color: var(--gold); }
`;
function ensureCss() { if (!document.getElementById('bj-play-css')) document.head.append(el('style', { id: 'bj-play-css' }, css)); }
const S = { bet: 0, round: -1, seen: null, turnKey: '' };
let last = null;
const redraw = () => last && render(last.app, last.v, last.ctx);

export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  const P = ctx.players, name = id => P.get(id)?.name || '?', me = ctx.pid;
  const chips = v.chips[me] ?? 0;
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, `Blackjack · round ${Math.min(v.round, v.rounds)}/${v.rounds}`),
    el('span', { class: 'muted', style: { fontSize: '14px' } }, v.order.includes(me) ? `${chips} chips` : ''));
  if (!v.order.includes(me)) { put(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    put(app, header,
      el('div', {}, el('h1', {}, r?.win ? 'You won!' : 'Game over'), el('div', { class: 'sub' }, `You finished with ${r?.label}.`)),
      el('div', { class: 'panel bjp-pn' }, v.results.map((x, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
        el('span', { class: 'swatch', style: { background: P.get(x.id)?.color } }), el('span', {}, name(x.id)), el('b', { style: { marginLeft: 'auto' } }, x.label)))),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'blackjack', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  // sounds / buzz on key moments (not on first paint)
  const ev = v.lastEvent;
  if (ev && S.seen !== ev.seq) {
    if (S.seen !== null) {
      if (ev.kind === 'settle') { const n = v.net[me]; if (n > 0) sfx.chime(); else if (n < 0) sfx.chime(false); }
      else if (ev.pid === me && ['hit', 'double', 'split', 'bust'].includes(ev.kind)) sfx.flip();
    }
    S.seen = ev.seq;
  }
  const seated = v.seated.includes(me);
  const hands = v.hands[me] || [];
  const myTurn = v.phase === 'play' && v.turn && v.turn.pid === me;
  const key = myTurn ? `${v.round}:${v.turn.h}:${hands[v.turn.h]?.cards.length}` : '';
  if (key && key !== S.turnKey) { try { navigator.vibrate?.(40); } catch {} }
  S.turnKey = key;
  if (S.round !== v.round) {
    S.round = v.round;
    if (S.bet < 10) S.bet = 10; // otherwise keep last round's bet
  }
  const maxBet = Math.min(v.rules.maxBet, Math.floor(chips / 10) * 10);
  S.bet = Math.max(0, Math.min(S.bet, maxBet));

  const d = v.dealer;
  const dealer = el('div', { class: 'panel bjp-pn' }, el('div', { class: 'bjp-dealer' },
    el('div', {}, el('div', { class: 'l' }, 'Dealer'), d.cards.length ? el('span', { class: `bj-tot${d.total > 21 ? ' bust' : ''}`, style: { marginTop: '6px' } }, d.hidden ? `${d.total} + ?` : d.bj ? 'BJ' : totalText(d)) : null),
    el('div', { style: { display: 'flex', minHeight: '73px' } }, d.cards.length ? d.cards.map(c => cardNode(c, { w: 52 })) : el('span', { class: 'muted', style: { alignSelf: 'center', fontSize: '14px' } }, 'Waiting for bets'))));

  const handNodes = hands.map((h, hi) => el('div', { class: `bjp-h${myTurn && v.turn.h === hi ? ' cur' : ''}` },
    el('div', { class: 'cards' }, h.cards.map(c => cardNode(c, { w: 62 }))),
    el('div', { class: 'info' },
      el('span', { class: `bj-tot${h.total > 21 ? ' bust' : h.total === 21 ? ' good' : ''}` }, totalText(h)),
      resultText(h) && (v.phase === 'payout' || h.state === 'bust' || h.state === 'bj' || h.result) ? el('span', { class: `bj-res ${h.result || h.state}` }, resultText(h)) : null,
      el('span', { class: 'bet' }, `Bet ${h.bet}${h.doubled ? ' (doubled)' : ''}`))));

  const cd = v.ends ? el('span', { class: 'cd', 'data-ends': String(v.ends), 'data-fmt': 's' }, '') : null;
  let controls = null, note = null;
  if (!seated) {
    note = el('div', { class: 'bjp-banner' }, el('b', {}, chips < 10 ? "You're out of chips" : 'Sitting out this round'), el('div', {}, 'Watch the rest of the round on the TV.'));
  } else if (v.phase === 'bet') {
    if (v.bets[me] != null) {
      note = el('div', { class: 'bjp-banner' }, el('b', {}, `Bet placed: ${v.bets[me]}`), el('div', {}, 'Waiting for the others… ', cd, 's'));
    } else {
      const add = (n) => () => { S.bet = Math.min(maxBet, S.bet + n); redraw(); };
      controls = el('div', { class: 'panel bjp-pn' },
        el('div', { class: 'bjp-bet' }, String(S.bet), el('small', {}, `Your bet · table limit ${v.rules.maxBet} · `, cd, 's')),
        el('div', { class: 'bjp-chips' }, [10, 20, 50, 100].map(n => el('button', { 'aria-label': `Add ${n}`, disabled: S.bet + n > maxBet, style: { opacity: S.bet + n > maxBet ? .35 : 1 }, onclick: add(n) }, chipNode(n, 62)))),
        el('div', { class: 'bjp-row2' },
          el('button', { class: 'btn ghost', onclick: () => { S.bet = 0; redraw(); } }, 'Clear'),
          el('button', { class: 'btn ghost', onclick: () => { S.bet = maxBet; redraw(); } }, 'Max bet')),
        el('button', { class: 'btn wide', style: { height: '60px', fontSize: '20px' }, disabled: S.bet < 10, onclick: () => ctx.act({ type: 'bet', amount: S.bet }).catch(() => {}) }, S.bet >= 10 ? `Place bet · ${S.bet}` : 'Add chips to bet'));
    }
  } else if (v.phase === 'play') {
    if (myTurn) {
      const h = hands[v.turn.h], two = h.cards.length === 2;
      const canDouble = two && chips >= h.bet, canSplit = two && h.cards[0].r === h.cards[1].r && chips >= h.bet && hands.length < 4;
      const go = (type) => () => ctx.act({ type }).catch(() => {});
      controls = el('div', { class: 'panel bjp-pn' },
        el('div', { style: { fontWeight: 700 } }, hands.length > 1 ? `Your turn · hand ${v.turn.h + 1} of ${hands.length} · ` : 'Your turn · ', cd, 's'),
        el('div', { class: 'bjp-acts' },
          el('button', { class: 'btn', onclick: go('hit') }, 'Hit'),
          el('button', { class: 'btn', style: { background: 'var(--cream)' }, onclick: go('stand') }, 'Stand'),
          el('button', { class: 'btn ghost sec', disabled: !canDouble, onclick: go('double') }, 'Double'),
          el('button', { class: 'btn ghost sec', disabled: !canSplit, onclick: go('split') }, 'Split')));
    } else {
      note = el('div', { class: 'bjp-banner' }, v.turn ? [el('b', {}, `${name(v.turn.pid)}'s turn`), el('div', {}, hands.some(h => h.state === 'play') ? 'You are up after them.' : 'Your hand is done.')] : 'Dealing…');
    }
  } else if (v.phase === 'dealer') {
    note = el('div', { class: 'bjp-banner' }, el('b', {}, 'Dealer plays'), el('div', {}, 'Watch the TV.'));
  } else if (v.phase === 'payout') {
    const n = v.net[me] ?? 0;
    note = el('div', { class: `bjp-banner${n > 0 ? ' gold' : ''}` }, el('b', {}, n > 0 ? `You won ${n}!` : n < 0 ? `You lost ${-n}` : 'Even this round'), el('div', {}, v.round >= v.rounds ? 'That was the last round.' : 'Next round starting…'));
  }

  const others = v.order.filter(id => id !== me);
  put(app, header, dealer,
    hands.length ? el('div', { class: 'bjp-hands' }, handNodes) : null,
    controls, note,
    others.length ? el('div', { class: 'panel bjp-oth' }, el('label', {}, 'Table'), others.map(id => el('div', { class: 'prow' },
      el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), el('span', {}, name(id)),
      el('span', { class: 'c' }, v.hands[id]?.length ? v.hands[id].map(h => h.total > 21 ? 'bust' : h.total).join(' / ') + ' · ' : '', `${v.chips[id]}`)))) : null);
}
