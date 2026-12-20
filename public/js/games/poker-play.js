// Texas Hold'em — phone: your hole cards and betting controls.
import { el, put, sfx } from '../net.js';
import { CSS, cardNode } from './cards-common.js';

const css = CSS + `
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
.pkp-raise { background: var(--panel); border-radius: 16px; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.pkp-raise input[type=range] { width: 100%; accent-color: #e6b85c; height: 30px; }
.pkp-quick { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.pkp-quick button { border: 2px solid rgba(246,238,220,.25); background: transparent; color: var(--cream); border-radius: 10px; padding: 8px 4px; font-weight: 700; font-size: 13px; min-height: 44px; }
.pkp-others { display: flex; flex-wrap: wrap; gap: 6px; }
.pkp-others > span { background: var(--panel); border-radius: 999px; padding: 5px 10px 5px 8px; font-size: 13px; font-weight: 600; display: inline-flex; gap: 6px; align-items: center; }
.pkp-others > span.on { background: var(--cream); color: var(--ink); }
.pkp-others > span.f { opacity: .45; }

.pkp-holes { background: repeating-linear-gradient(45deg, rgba(255,255,255,.012) 0 2px, transparent 2px 4px), radial-gradient(ellipse at 50% 30%, #86203a, #4a0e20 70%); border-radius: 26px; padding: 16px 0 14px; border: 4px solid #2a1012; box-shadow: 0 0 0 2px #d9b255, inset 0 0 30px rgba(0,0,0,.45), 0 8px 18px rgba(0,0,0,.4); }
.pkp-board { padding: 9px 8px; background: radial-gradient(ellipse at 50% 30%, #6a1a2f, #3d0b19); border-radius: 14px; box-shadow: inset 0 0 0 2px rgba(217,178,85,.55), inset 0 0 14px rgba(0,0,0,.4); }
.pkp-slot { border-color: rgba(217,178,85,.35); background: rgba(0,0,0,.15); }
.pkp .pc-card.back, .pkp-holes .pc-card.back { background: #f3e6c4; }
.pkp-holes .pc-card.back .bk { background: repeating-linear-gradient(45deg, #6a1427 0 5px, #7f1d33 5px 10px); box-shadow: inset 0 0 0 2px #d9b255; font-size: 0; }
.pkp-holes .pc-card.back .bk::after { content: '♠'; font-size: calc(var(--pc-w) * .42); color: #d9b255; }
.pkp-info { align-items: flex-end; text-transform: uppercase; font-size: 12px; letter-spacing: 2px; font-weight: 800; color: #e6c9cf; }
.pkp-info b { display: block; color: var(--gold); font-size: 30px; font-weight: 400; letter-spacing: 0; line-height: 1.05; text-shadow: 0 2px 0 rgba(0,0,0,.45); }
.pkp-info span:last-child { text-align: right; }
.pkp-hand { font-family: var(--serif); font-weight: 400; font-size: 22px; color: var(--gold); letter-spacing: .02em; }
.pkp-acts .btn { border-radius: 14px; }
.pkp-fold { background: linear-gradient(#3a1a1d, #1e0c0e) !important; color: #f1d6d0 !important; box-shadow: 0 5px 0 #0c0405, inset 0 0 0 2px #7b3b2b !important; }
.pkp-raise { background: linear-gradient(#2e1417, #190b0d); border: 2px solid #9a7630; }
.pkp-quick { gap: 8px; }
.pkp-quick button { height: 54px; border-radius: 50%; width: 54px; margin: 0 auto; padding: 0; font-size: 12px; color: #fff; border: 4px dashed #f5efe0; background: var(--cc); box-shadow: inset 0 0 0 3px var(--cc), 0 3px 0 rgba(0,0,0,.45); text-shadow: 0 1px 2px rgba(0,0,0,.7); letter-spacing: -.02em; }
.pkp-quick button:nth-child(1) { --cc: #3a6fb5; } .pkp-quick button:nth-child(2) { --cc: #2f8f5b; } .pkp-quick button:nth-child(3) { --cc: #c4442a; } .pkp-quick button:nth-child(4) { --cc: #25252d; }
.pkp-others > span { background: linear-gradient(#2e1417, #190b0d); box-shadow: inset 0 0 0 1px rgba(217,178,85,.45); }
.pkp-others > span.on { background: linear-gradient(#f8e8b4, #d8b256); color: #3a0d17; }
.pkp-raise input[type=range] { accent-color: #d9b255; }
`;
function ensureCss() { if (!document.getElementById('pk-play-css')) document.head.append(el('style', { id: 'pk-play-css' }, css)); }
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
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, "Texas Hold'em"), el('span', { class: 'muted', style: { fontSize: '13px' } }, `Hand ${v.handNo} · ${v.blinds.sb}/${v.blinds.bb}`));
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
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'poker', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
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
