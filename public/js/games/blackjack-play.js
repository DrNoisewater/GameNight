// Blackjack — phone: place a bet, then Hit / Stand / Double / Split on your own hand.
import { el, morph, sfx } from '../net.js';
import { CSS, cardNode, chipNode, totalText, resultText, signed } from './blackjack-common.js';
import { rivals, RIVALS_CSS } from './cards-common.js';

const css = CSS + RIVALS_CSS + `
.bjp-dealer { display: flex; align-items: center; gap: 12px; }
.bjp-dealer .pc-card + .pc-card { margin-left: -18px; }
.bjp-dealer .l { font-size: 12px; font-weight: 700; color: var(--mint); text-transform: uppercase; }
.bjp-pn { flex-shrink: 0; padding: 8px 12px !important; }
.bjp-mid { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 6px; }
.bjp-hands { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; }
.bjp-hands.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.bjp-h { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 6px 8px; min-width: 0; }
.bjp-h .cards { display: flex; min-width: 0; }
.bjp-h .cards .pc-card + .pc-card { margin-left: -34px; }
.bjp-hands.two .bjp-h { flex-direction: column; gap: 3px; }
.bjp-h .info { display: flex; flex-direction: column; gap: 3px; align-items: center; flex-shrink: 0; }
.bjp-h .bet { font-size: 13px; color: var(--mint); font-weight: 600; white-space: nowrap; }
.bjp-acts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.bjp-acts .btn { height: 52px; font-size: 20px; padding: 0 10px; }
.bjp-acts .btn.sec { height: 42px; font-size: 16px; }
.bjp-chips { display: flex; justify-content: space-around; gap: 6px; }
.bjp-chips button { background: none; border: 0; padding: 0; border-radius: 50%; }
.bjp-chips button:active .bj-chip { transform: scale(.92); }
.bjp-bet { font-family: var(--serif); font-size: 36px; font-weight: 800; text-align: center; line-height: 1.05; }
.bjp-bet small { display: block; font-family: var(--sans); font-size: 13px; color: var(--mint); font-weight: 600; }
.bjp-row2 { display: flex; gap: 8px; }
.bjp-row2 .btn { flex: 1; height: 44px; font-size: 16px; padding: 0 4px; }
.bjp-row2 .btn.go { flex: 2; font-size: 17px; }
.bjp-banner { flex-shrink: 0; padding: 8px 14px; font-size: 15px; line-height: 1.35; background: var(--cream); color: var(--ink); text-align: center; }
.bjp-banner b { font-family: var(--serif); font-size: 20px; }
.bjp-banner.gold { background: var(--gold); }
.bjp-banner .cd { font-weight: 800; }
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
.bjp-rv b { font-family: var(--serif); font-weight: 400; color: var(--gold); }
`;
function ensureCss() { if (!document.getElementById('bj-play-css')) document.head.append(el('style', { id: 'bj-play-css' }, css)); }
const S = { bet: 0, round: -1, seen: null, turnKey: '' };
let last = null;
const redraw = () => { if (last) { render(last.app, last.v, last.ctx); last.ctx.shell?.(); } };

export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  const P = ctx.players, name = id => P.get(id)?.name || '?', me = ctx.pid;
  const chips = v.chips[me] ?? 0;
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, `Blackjack · round ${Math.min(v.round, v.rounds)}/${v.rounds}`),
    el('span', { class: 'muted', style: { fontSize: '14px' } }, v.order.includes(me) ? `${chips} chips` : ''));
  if (!v.order.includes(me)) { morph(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    morph(app, header,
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
    el('div', { style: { display: 'flex', minHeight: '62px', alignItems: 'center' } }, d.cards.length ? d.cards.map(c => cardNode(c, { w: 44 })) : el('span', { class: 'muted', style: { alignSelf: 'center', fontSize: '14px' } }, 'Waiting for bets'))));

  const handNodes = hands.map((h, hi) => el('div', { class: `bjp-h${myTurn && v.turn.h === hi ? ' cur' : ''}` },
    el('div', { class: 'cards' }, h.cards.map(c => cardNode(c, { w: hands.length > 1 ? 44 : 60 }))),
    el('div', { class: 'info' },
      el('span', { class: `bj-tot${h.total > 21 ? ' bust' : h.total === 21 ? ' good' : ''}` }, totalText(h)),
      resultText(h) && (v.phase === 'payout' || h.state === 'bust' || h.state === 'bj' || h.result) ? el('span', { class: `bj-res ${h.result || h.state}` }, resultText(h)) : null,
      el('span', { class: 'bet' }, `Bet ${h.bet}${h.doubled ? ' ×2' : ''}`))));

  const cd = v.ends ? el('span', { class: 'cd', 'data-ends': String(v.ends), 'data-fmt': 's' }, '') : null;
  let controls = null, note = null;
  if (!seated) {
    note = el('div', { class: 'bjp-banner' }, el('b', {}, chips < 10 ? "You're out of chips" : 'Sitting out this round'), el('div', {}, 'Watch the rest of the round on the TV.'));
  } else if (v.phase === 'bet') {
    if (v.bets[me] != null) {
      note = el('div', { class: 'bjp-banner' }, el('b', {}, `Bet placed: ${v.bets[me]}`), el('div', {}, 'Waiting for the others… ', cd, 's'));
    } else {
      const add = (n) => () => { sfx.tick(); S.bet = Math.min(maxBet, S.bet + n); redraw(); };
      controls = el('div', { class: 'panel bjp-pn' },
        el('div', { class: 'bjp-bet' }, String(S.bet), el('small', {}, `Your bet · table limit ${v.rules.maxBet} · `, cd, 's')),
        el('div', { class: 'bjp-chips' }, [10, 20, 50, 100].map(n => el('button', { 'aria-label': `Add ${n}`, disabled: S.bet + n > maxBet, style: { opacity: S.bet + n > maxBet ? .35 : 1 }, onclick: add(n) }, chipNode(n, 54)))),
        el('div', { class: 'bjp-row2' },
          el('button', { class: 'btn ghost', onclick: () => { sfx.flip(); S.bet = 0; redraw(); } }, 'Clear'),
          el('button', { class: 'btn ghost', onclick: () => { sfx.rattle(); S.bet = maxBet; redraw(); } }, 'Max'),
          el('button', { class: 'btn go', disabled: S.bet < 10, onclick: () => { sfx.rattle(); ctx.act({ type: 'bet', amount: S.bet }).catch(() => {}); } }, S.bet >= 10 ? `Place bet · ${S.bet}` : 'Add chips')));
    }
  } else if (v.phase === 'play') {
    if (myTurn) {
      const h = hands[v.turn.h], two = h.cards.length === 2;
      const canDouble = two && chips >= h.bet, canSplit = two && h.cards[0].r === h.cards[1].r && chips >= h.bet && hands.length < 4;
      const go = (type) => () => { sfx.tick(); ctx.act({ type }).catch(() => {}); };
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
  morph(app, el('div', { class: 'onescreen bjp' }, header, dealer,
    el('div', { class: 'bjp-mid' }, hands.length ? el('div', { class: `bjp-hands${hands.length > 1 ? ' two' : ''}` }, handNodes) : null),
    controls, note,
    others.length ? rivals(others.map(id => ({ name: name(id), color: P.get(id)?.color, on: v.turn?.pid === id,
      n: `${v.hands[id]?.length ? v.hands[id].map(h => h.total > 21 ? 'bust' : h.total).join('/') + ' · ' : ''}${v.chips[id]}` })), 'bjp-rv') : null));
}
