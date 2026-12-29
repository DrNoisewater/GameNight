// Texas Hold'em — phone: your hole cards and betting controls.
import { el, morph, sfx } from '../net.js';
import { CSS, cardNode, isWide } from './cards-common.js';

const css = CSS + `
.pkp-holes { flex-shrink: 0; display: flex; justify-content: center; gap: 12px; background: repeating-linear-gradient(45deg, rgba(255,255,255,.012) 0 2px, transparent 2px 4px), radial-gradient(ellipse at 50% 30%, #86203a, #4a0e20 70%); border-radius: 22px; padding: 8px 0; border: 3px solid #2a1012; box-shadow: 0 0 0 2px #d9b255, inset 0 0 30px rgba(0,0,0,.45); }
.pkp-holes .pc-card:nth-child(1) { transform: rotate(-4deg); } .pkp-holes .pc-card:nth-child(2) { transform: rotate(4deg); }
.pkp-holes.peek .pc-card { filter: blur(10px) brightness(.8); }
.pkp-holes .pc-card.back { background: #f3e6c4; }
.pkp-holes .pc-card.back .bk { background: repeating-linear-gradient(45deg, #6a1427 0 5px, #7f1d33 5px 10px); box-shadow: inset 0 0 0 2px #d9b255; font-size: 0; }
.pkp-holes .pc-card.back .bk::after { content: '♠'; font-size: calc(var(--pc-w) * .42); color: #d9b255; }
.pkp-board { flex-shrink: 0; align-self: center; display: flex; justify-content: center; gap: 5px; padding: 6px 8px; background: radial-gradient(ellipse at 50% 30%, #6a1a2f, #3d0b19); border-radius: 12px; box-shadow: inset 0 0 0 2px rgba(217,178,85,.55), inset 0 0 14px rgba(0,0,0,.4); }
.pkp-slot { width: 46px; height: 64px; box-sizing: border-box; border-radius: 5px; border: 2px dashed rgba(217,178,85,.35); background: rgba(0,0,0,.15); }
.pkp-info { flex-shrink: 0; display: flex; justify-content: space-between; align-items: baseline; text-transform: uppercase; font-size: 13px; letter-spacing: 1.5px; font-weight: 800; color: #e6c9cf; }
.pkp-info b { color: var(--gold); font-family: var(--serif); font-size: 26px; font-weight: 400; letter-spacing: 0; line-height: 1.1; margin-left: 6px; }
.pkp-hand { flex-shrink: 0; text-align: center; font-weight: 700; color: var(--gold); font-size: 15px; line-height: 20px; height: 20px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pkp-mid { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 6px; }
.pkp-say { flex-shrink: 0; font-family: var(--serif); font-size: 22px; line-height: 28px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pkp-slot.wide { width: 80px; height: 112px; }
.pkp-acts { flex-shrink: 0; display: flex; gap: 8px; min-height: 50px; }
.pkp-acts .btn { flex: 1; min-width: 0; height: 50px; padding: 0 4px !important; font-size: 18px; border-radius: 14px; white-space: nowrap; }
.pkp-fold { background: linear-gradient(#3a1a1d, #1e0c0e) !important; color: #f1d6d0 !important; box-shadow: 0 4px 0 #0c0405, inset 0 0 0 2px #7b3b2b !important; }
.pkp-raise { flex-shrink: 0; background: linear-gradient(#2e1417, #190b0d); border: 2px solid #9a7630; border-radius: 16px; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; }
.pkp-raise input[type=range] { width: 100%; accent-color: #d9b255; height: 28px; margin: 0; }
.pkp-quick { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.pkp-quick button { height: 48px; width: 48px; margin: 0 auto; padding: 0; border-radius: 50%; font-weight: 700; font-size: 13px; letter-spacing: -.02em; color: #fff; border: 3px dashed #f5efe0; background: var(--cc); box-shadow: inset 0 0 0 3px var(--cc), 0 3px 0 rgba(0,0,0,.45); text-shadow: 0 1px 2px rgba(0,0,0,.7); }
.pkp-quick button:nth-child(1) { --cc: #3a6fb5; } .pkp-quick button:nth-child(2) { --cc: #2f8f5b; } .pkp-quick button:nth-child(3) { --cc: #c4442a; } .pkp-quick button:nth-child(4) { --cc: #25252d; }
.pkp-others { flex-shrink: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 6px; }
.pkp-others > span { min-width: 0; background: linear-gradient(#2e1417, #190b0d); box-shadow: inset 0 0 0 1px rgba(217,178,85,.45); border-radius: 999px; padding: 1px 8px; font-size: 13px; line-height: 19px; font-weight: 600; display: flex; gap: 4px; align-items: center; white-space: nowrap; }
.pkp-others > span i { font-style: normal; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.pkp-others > span.on { background: linear-gradient(#f8e8b4, #d8b256); color: #3a0d17; }
.pkp-others > span.f { opacity: .45; }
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
  if (!v.order.includes(me)) { morph(app, header, el('div', { class: 'spect' }, "You're watching this table.")); return; }
  if (S.key !== ctx.gameKey) { S.key = ctx.gameKey; S.raise = null; S.open = false; S.hidden = false; S.seen = null; S.sig = null; }
  const sig = `${v.handNo}|${v.stage}|${v.current}`; // new hand, street or turn: start the raise panel fresh
  if (S.sig !== sig) { S.sig = sig; S.raise = null; S.open = false; }
  const mine = v.current === me;
  if (mine && S.seen !== v.seq) { if (ctx.prev?.current !== me) { try { navigator.vibrate?.([40, 30, 40]); } catch {} } }
  S.seen = v.seq;

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    morph(app, header,
      el('div', {}, el('h1', {}, r?.win ? 'You won the table!' : 'Game over'), el('div', { class: 'sub' }, `You finished with ${r?.label}.`)),
      el('div', { class: 'panel' }, v.results.map((x, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
        el('span', { class: 'swatch', style: { background: P.get(x.id)?.color } }), el('span', {}, name(x.id)), el('b', { style: { marginLeft: 'auto' } }, x.label)))),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'poker', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const out = !v.inHand[me];
  const raising = mine && S.open && v.legal?.canRaise && !v.betweenHands;
  // hole cards take whatever height the screen can spare
  const hw = Math.round(Math.max(56, Math.min(isWide() ? 170 : 104, (window.innerHeight - 440) / 1.4) - (raising ? 20 : 0)));
  const holes = el('div', { class: `pkp-holes${S.hidden ? ' peek' : ''}`, onclick: () => { sfx.flip(); S.hidden = !S.hidden; redraw(); } },
    v.hole ? v.hole.map(c => cardNode(c, { w: hw })) : [cardNode(null, { w: hw }), cardNode(null, { w: hw })]);
  const board = el('div', { class: 'pkp-board' }, Array.from({ length: 5 }, (_, i) => v.board[i] ? cardNode(v.board[i], { w: isWide() ? 80 : 46, small: true }) : el('div', { class: isWide() ? 'pkp-slot wide' : 'pkp-slot' })));
  const rivals = v.order.filter(id => id !== me);
  const others = el('div', { class: 'pkp-others' }, rivals.map(id => el('span', { class: `${id === v.current ? 'on' : ''}${v.folded[id] || !v.inHand[id] ? ' f' : ''}` },
    el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '9px', height: '9px' } }), el('i', {}, name(id)), el('b', { style: { fontFamily: 'var(--serif)' } }, fmt(v.chips[id])))));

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
    if (!raising) actions.push(el('div', { class: 'pkp-acts' },
      el('button', { class: 'btn pkp-fold', onclick: () => { sfx.flip(); ctx.act({ type: 'fold' }).catch(() => {}); } }, 'Fold'),
      el('button', { class: 'btn', onclick: () => { sfx.rattle(); ctx.act({ type: L.canCheck ? 'check' : 'call' }).catch(() => {}); } }, L.canCheck ? 'Check' : `Call ${fmt(L.toCall)}`),
      L.canRaise ? el('button', { class: 'btn ghost', onclick: () => { sfx.tick(); S.open = true; redraw(); } }, v.currentBet ? 'Raise…' : 'Bet…') : null));
    if (L.canRaise) {
      if (!raising) { /* closed */ }
      else {
        const set = (x) => { sfx.tick(); S.raise = Math.round(Math.min(Math.max(x, L.minRaiseTo), L.maxRaiseTo)); redraw(); };
        const range = el('input', { type: 'range', min: String(L.minRaiseTo), max: String(L.maxRaiseTo), step: '1', value: String(S.raise), 'aria-label': 'Raise amount',
          oninput: (e) => { S.raise = Number(e.target.value); const b = app.querySelector('.pkp-go'); if (b) b.textContent = goLabel(); } });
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

  if (mine && v.legal && !v.betweenHands && !actions.length) actions.push(el('div', { class: 'pkp-acts' }));
  morph(app, el('div', { class: 'onescreen' }, header,
    el('div', { class: 'pkp-info' }, el('span', {}, 'Your chips', el('b', {}, fmt(v.chips[me]))), el('span', {}, 'Pot', el('b', {}, fmt(v.pot)))),
    el('div', { class: 'pkp-mid' }, holes,
      el('div', { class: 'pkp-hand' }, v.myHand && !v.folded[me] ? v.myHand : v.hole ? (S.hidden ? 'Tap your cards to peek' : 'Tap your cards to hide them') : ''),
      board),
    el('div', { class: 'pkp-say' }, status),
    actions.length ? actions : el('div', { class: 'pkp-acts' }), raising ? null : others));
}
