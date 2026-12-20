// Texas Hold'em — phone: your hole cards and betting controls.
import { el, put, sfx } from '../net.js';
import { ensureCardCss, cardNode } from './cards-common.js';

const css = `
.pkp-holes { display: flex; justify-content: center; gap: 12px; padding: 6px 0; }
.pkp-holes .pc-card:nth-child(1) { transform: rotate(-4deg); } .pkp-holes .pc-card:nth-child(2) { transform: rotate(4deg); }
.pkp-holes.peek .pc-card { filter: blur(10px) brightness(.8); }
.pkp-board { display: flex; justify-content: center; gap: 5px; }
.pkp-slot { width: 52px; height: 73px; border-radius: 6px; border: 2px dashed rgba(246,238,220,.18); }
.pkp-info { display: flex; justify-content: space-between; font-size: 15px; color: var(--mint); }
.pkp-info b { color: var(--cream); font-family: var(--serif); font-size: 20px; }
.pkp-hand { text-align: center; font-weight: 700; color: var(--gold); min-height: 20px; }
.pkp-acts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.pkp-acts .btn { height: 56px; font-size: 18px; }
.pkp-fold { background: #7b3b2b !important; color: #fff !important; box-shadow: 0 5px 0 #4d2219 !important; }
.pkp-raise { background: rgba(0,0,0,.22); border-radius: 16px; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.pkp-raise input[type=range] { width: 100%; accent-color: #e6b85c; height: 30px; }
.pkp-quick { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.pkp-quick button { border: 2px solid rgba(246,238,220,.25); background: transparent; color: var(--cream); border-radius: 10px; padding: 8px 4px; font-weight: 700; font-size: 13px; min-height: 44px; }
.pkp-others { display: flex; flex-wrap: wrap; gap: 6px; }
.pkp-others > span { background: rgba(0,0,0,.22); border-radius: 999px; padding: 5px 10px 5px 8px; font-size: 13px; font-weight: 600; display: inline-flex; gap: 6px; align-items: center; }
.pkp-others > span.on { background: var(--cream); color: var(--ink); }
.pkp-others > span.f { opacity: .45; }
`;
function ensureCss() { ensureCardCss(); if (!document.getElementById('pk-play-css')) document.head.append(el('style', { id: 'pk-play-css' }, css)); }
const S = { raise: null, open: false, hidden: false, seen: null, hand: null, key: null, sig: null };
let last = null;
const redraw = () => last?.ctx.rerender();
const fmt = (n) => Number(n || 0).toLocaleString();

export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const me = ctx.pid;
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, "Game Night · Texas Hold'em"), el('span', { class: 'muted', style: { fontSize: '13px' } }, `Hand ${v.handNo} · ${v.blinds.sb}/${v.blinds.bb}`));
  if (!v.order.includes(me)) { put(app, header, el('div', { class: 'spect' }, "You're watching this table.")); return; }
  if (S.key !== ctx.gameKey) { S.key = ctx.gameKey; S.raise = null; S.open = false; S.hidden = false; S.seen = null; S.sig = null; }
  const sig = `${v.handNo}|${v.stage}|${v.current}`; // new hand, street or turn: start the raise panel fresh
  if (S.sig !== sig) { S.sig = sig; S.raise = null; S.open = false; }
  const mine = v.current === me;
  if (mine && S.seen !== v.seq) { if (ctx.prev?.current !== me) { try { navigator.vibrate?.([40, 30, 40]); } catch {} } }
  S.seen = v.seq;

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    put(app, header,
      el('div', {}, el('h1', {}, r?.win ? 'You won the table!' : 'Game over'), el('div', { class: 'sub' }, `You finished with ${r?.label}.`)),
      el('div', { class: 'panel' }, v.results.map((x, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
        el('span', { class: 'swatch', style: { background: P.get(x.id)?.color } }), el('span', {}, name(x.id)), el('b', { style: { marginLeft: 'auto' } }, x.label)))),
      el('button', { class: 'btn wide', onclick: () => ctx.act({ type: 'start', game: 'poker', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const out = !v.inHand[me];
  const holes = el('div', { class: `pkp-holes${S.hidden ? ' peek' : ''}`, onclick: () => { S.hidden = !S.hidden; redraw(); } },
    v.hole ? v.hole.map(c => cardNode(c, { w: 112 })) : [cardNode(null, { w: 112 }), cardNode(null, { w: 112 })]);
  const board = el('div', { class: 'pkp-board' }, Array.from({ length: 5 }, (_, i) => v.board[i] ? cardNode(v.board[i], { w: 52, small: true }) : el('div', { class: 'pkp-slot' })));
  const others = el('div', { class: 'pkp-others' }, v.order.filter(id => id !== me).map(id => el('span', { class: `${id === v.current ? 'on' : ''}${v.folded[id] || !v.inHand[id] ? ' f' : ''}` },
    el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '10px', height: '10px' } }), name(id).slice(0, 8), el('b', { style: { fontFamily: 'var(--serif)' } }, fmt(v.chips[id])))));

  let status;
  if (out) status = v.busted.includes(me) ? "You're out of chips — watch the rest on the TV." : 'Sitting out this hand.';
  else if (v.betweenHands) {
    const won = (v.winners || []).some(w => w.ids.includes(me));
    status = won ? `You won ${fmt(v.winners.filter(w => w.ids.includes(me)).reduce((a, w) => a + Math.floor(w.amount / w.ids.length), 0))}!` : 'Next hand coming up…';
  } else if (v.folded[me]) status = 'You folded this hand.';
  else if (mine) status = 'Your move';
  else status = v.current ? `${name(v.current)} is thinking…` : 'Dealing…';

  const actions = [];
  if (mine && v.legal && !v.betweenHands) {
    const L = v.legal;
    const pot = v.pot;
    if (S.raise == null) S.raise = L.minRaiseTo;
    S.raise = Math.min(Math.max(S.raise, L.minRaiseTo), L.maxRaiseTo);
    actions.push(el('div', { class: 'pkp-acts' },
      el('button', { class: 'btn pkp-fold', onclick: () => { sfx.flip(); ctx.act({ type: 'fold' }).catch(() => {}); } }, 'Fold'),
      el('button', { class: 'btn', onclick: () => { sfx.rattle(); ctx.act({ type: L.canCheck ? 'check' : 'call' }).catch(() => {}); } }, L.canCheck ? 'Check' : `Call ${fmt(L.toCall)}`)));
    if (L.canRaise) {
      if (!S.open) actions.push(el('button', { class: 'btn ghost wide', onclick: () => { S.open = true; redraw(); } }, v.currentBet ? 'Raise…' : 'Bet…'));
      else {
        const set = (x) => { S.raise = Math.round(Math.min(Math.max(x, L.minRaiseTo), L.maxRaiseTo)); redraw(); };
        const range = el('input', { type: 'range', min: String(L.minRaiseTo), max: String(L.maxRaiseTo), step: '1', value: String(S.raise), 'aria-label': 'Raise amount' });
        range.addEventListener('input', () => { S.raise = Number(range.value); const b = app.querySelector('.pkp-go'); if (b) b.textContent = goLabel(); });
        const goLabel = () => S.raise >= L.maxRaiseTo ? `All in · ${fmt(L.maxRaiseTo)}` : `${v.currentBet ? 'Raise to' : 'Bet'} ${fmt(S.raise)}`;
        actions.push(el('div', { class: 'pkp-raise' },
          el('div', { class: 'pkp-quick' },
            el('button', { onclick: () => set(L.minRaiseTo) }, 'Min'),
            el('button', { onclick: () => set(v.currentBet + (pot + L.toCall) / 2) }, '½ Pot'),
            el('button', { onclick: () => set(v.currentBet + pot + L.toCall) }, 'Pot'),
            el('button', { onclick: () => set(L.maxRaiseTo) }, 'All in')),
          range,
          el('div', { class: 'pkp-acts' },
            el('button', { class: 'btn ghost', onclick: () => { S.open = false; redraw(); } }, 'Cancel'),
            el('button', { class: 'btn pkp-go', onclick: () => { sfx.rattle(); const to = S.raise; S.open = false; ctx.act({ type: to >= L.maxRaiseTo ? 'allin' : 'raise', to }).catch(() => {}); } }, goLabel()))));
      }
    }
  }

  put(app, header,
    el('div', { class: 'pkp-info' }, el('span', {}, 'Your chips ', el('b', {}, fmt(v.chips[me]))), el('span', {}, 'Pot ', el('b', {}, fmt(v.pot)))),
    holes,
    el('div', { class: 'pkp-hand' }, v.myHand && !v.folded[me] ? v.myHand : v.hole ? 'Tap your cards to hide them' : ''),
    board,
    el('div', { class: 'bgp-status', style: { fontFamily: 'var(--serif)', fontSize: '24px', fontWeight: 700, textAlign: 'center' } }, status),
    mine && v.legal && !v.legal.canCheck ? el('div', { class: 'muted', style: { textAlign: 'center', fontSize: '14px', marginTop: '-10px' } }, `${fmt(v.legal.toCall)} to call`) : null,
    ...actions, others);
}
