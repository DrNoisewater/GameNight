// Wild Cards — phone: your private hand.
import { el, morph, sfx } from '../net.js';
import { CSS, cardNode, colorDot, HEX, NAME, label } from './wildcards-common.js';
import { fitHand, handW, rivals, HAND_CSS, RIVALS_CSS } from './cards-common.js';

const css = CSS + HAND_CSS + RIVALS_CSS + `
.wcp-top { flex-shrink: 0; display: flex; align-items: center; gap: 12px; }
.wcp-top .info { flex: 1; min-width: 0; }
.wcp-status { font-family: var(--serif); font-size: 24px; font-weight: 700; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wcp-sub { font-size: 14px; color: var(--mint); margin-top: 2px; white-space: nowrap; overflow: hidden; }
.wcp-mid { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 6px; }
.wcp-hand .slot { cursor: pointer; }
.wcp-hand .wc-card { transition: opacity .15s, filter .15s; }
.wcp-hand .wc-card.dim { filter: saturate(.35) brightness(.72); }
.wcp-hand .slot .ok { transform: translateY(-6px); }
.wcp-hand .slot .sel { transform: translateY(-12px); }
.wcp-hand .wc-card.new { animation: pop .35s ease; }
.wcp-act { flex-shrink: 0; display: flex; flex-direction: column; gap: 6px; min-height: 92px; justify-content: flex-end; }
.wcp-btns { display: flex; gap: 8px; } .wcp-btns .btn { flex: 1; min-width: 0; }
.wcp-act .btn { height: 43px; flex-shrink: 0; font-size: 18px; padding-top: 0; padding-bottom: 0; white-space: nowrap; }
.wcp-act .wcp-call { height: 50px; background: #e2553a; color: #fff; box-shadow: 0 4px 0 #8f2f1d; font-size: 22px; overflow: hidden; text-overflow: ellipsis; animation: wcpl .5s ease-in-out infinite alternate; }
@keyframes wcpl { to { transform: scale(1.03); } }
.wcp-pick { flex-shrink: 0; background: #000; border: 3px solid #fff; border-radius: 20px; padding: 8px; display: flex; flex-direction: column; gap: 6px; }
.wcp-pick .t { display: flex; align-items: center; justify-content: space-between; font-weight: 800; font-size: 15px; color: var(--cream); padding: 0 4px; }
.wcp-pick .t button { background: none; border: 1px solid rgba(246,238,220,.4); color: var(--cream); border-radius: 999px; font-size: 13px; padding: 5px 12px; min-height: 36px; }
.wcp-colors { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.wcp-colors button { min-height: 62px; border: 3px solid #fff; border-radius: 18px; color: #fff; font-size: 13px; font-weight: 800; box-shadow: 0 3px 0 rgba(0,0,0,.35); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; line-height: 1.1; padding: 2px; }
.wcp-colors button.y { color: #2b2118; }
.wcp-colors button b { font-size: 17px; }
.wcp-foot { flex-shrink: 0; font-size: 13px; line-height: 16px; text-align: center; color: var(--mint); }
.wcp .rv > div { background: #15121c; border: 1px solid #3a3446; } .wcp .rv > div.on { background: #fff; color: #111; }
.wcp-status { background: linear-gradient(90deg, #ff5a63, #ffd23c, #3fd27f, #4a8dff); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent; }

`;
function ensureCss() { if (!document.getElementById('wc-play-css')) document.head.append(el('style', { id: 'wc-play-css' }, css)); }

const S = { sel: null, wildFor: null, seen: new Set(), round: null };
let last = null;
const redraw = () => last?.ctx.rerender();

function play(card, color) {
  const { ctx } = last;
  S.sel = null; S.wildFor = null;
  sfx.flip();
  ctx.act({ type: 'play', id: card.id, color }).catch(() => {});
}

export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const me = ctx.pid;
  if (S.round !== ctx.gameKey) { S.round = ctx.gameKey; S.seen = new Set(); S.sel = null; S.wildFor = null; }
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Wild Cards'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `${v.deck} in deck`));
  const others = rivals(v.order.filter(id => id !== me).map(id => ({ name: name(id), color: P.get(id)?.color, n: v.counts[id], on: id === v.current })));

  if (!v.order.includes(me)) {
    morph(app, header, others, el('div', { class: 'spect' }, "You're watching this game. Follow along on the TV."));
    return;
  }
  if (v.finished) {
    const won = v.winner === me;
    morph(app, header,
      el('div', {}, el('h1', {}, won ? 'You won!' : `${name(v.winner)} won`), el('div', { class: 'sub' }, won ? 'Every card played.' : `You had ${v.counts[me]} card${v.counts[me] === 1 ? '' : 's'} left.`)),
      el('div', { class: 'panel' }, v.results.map((r, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
        el('span', { class: 'swatch', style: { background: P.get(r.id)?.color } }), el('span', {}, name(r.id)), el('b', { style: { marginLeft: 'auto' } }, r.label)))),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'wildcards', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const mine = v.current === me;
  const playable = new Set(v.playable || []);
  if (S.sel && !v.hand.some(c => c.id === S.sel)) S.sel = null;
  const firstLook = !S.seen.size;
  const fresh = new Set(v.hand.filter(c => !S.seen.has(c.id)).map(c => c.id));
  v.hand.forEach(c => S.seen.add(c.id));
  if (mine && ctx.prev && ctx.prev.current !== me) { try { navigator.vibrate?.([40, 30, 40]); } catch {} }

  // Colour picker: compact bar above the hand (hand stays visible)
  const picking = !!(v.mustColor || S.wildFor);
  const pickCard = S.wildFor ? v.hand.find(c => c.id === S.wildFor) : null;
  const cnt = c => v.hand.filter(h => h.c === c).length;
  const picker = picking ? el('div', { class: 'wcp-pick' },
    el('div', { class: 't' }, el('span', {}, pickCard ? `Pick a colour for ${label(pickCard)}` : 'Pick a colour'),
      pickCard ? el('button', { onclick: () => { S.wildFor = null; redraw(); } }, 'Cancel') : null),
    el('div', { class: 'wcp-colors' }, ['r', 'y', 'g', 'b'].map(c => el('button', { class: c, style: { background: HEX[c] }, 'aria-label': `${NAME[c]}, ${cnt(c)} in hand`, onclick: () => {
      if (pickCard) play(pickCard, c); else { S.wildFor = null; ctx.act({ type: 'color', color: c }).catch(() => {}); }
    } }, el('span', { style: { display: 'flex', alignItems: 'center', gap: '4px' } }, colorDot(c, 16), NAME[c]), el('b', {}, cnt(c)))))) : null;

  const topCard = cardNode(v.top, { w: 44 });
  let status, sub;
  if (mine) {
    status = v.drawnId ? 'Play it or keep it?' : v.pending ? `Stack or take ${v.pending}` : playable.size ? 'Your turn' : 'No match — draw a card';
    sub = el('span', {}, 'Colour: ', el('b', { style: { color: HEX[v.color] } }, NAME[v.color]));
  } else {
    status = `${name(v.current)}'s turn`;
    sub = el('span', {}, 'Colour: ', el('b', { style: { color: HEX[v.color] } }, NAME[v.color]), v.counts[me] === 1 ? ' · one card left!' : '');
  }

  const n = v.hand.length, hw = handW(n > 20 ? 46 : n > 7 ? 52 : 62);
  const hand = fitHand(v.hand.map(c => {
    const ok = playable.has(c.id);
    const cls = [mine && !picking ? (ok ? 'ok' : 'dim') : '', S.sel === c.id ? 'sel' : '', !firstLook && fresh.has(c.id) ? 'new' : ''].join(' ');
    const node = cardNode(c, { w: hw, cls });
    return el('div', { class: 'slot', role: 'button', tabindex: '0', 'aria-label': `${c.c === 'w' ? '' : NAME[c.c] + ' '}${label(c)}`, onclick: () => {
      if (!mine || picking) return;
      if (!ok) { ctx.toast(v.pending ? `Stack a draw card, or take ${v.pending}` : `Needs ${NAME[v.color]} or a ${label(v.top)}`); return; }
      if (S.sel === c.id) { if (c.c === 'w') { S.wildFor = c.id; redraw(); } else play(c); return; }
      S.sel = c.id; sfx.tick(); redraw();
    } }, node);
  }), { w: hw, one: 6, max: 10, cls: 'wcp-hand' });

  const selCard = S.sel && v.hand.find(c => c.id === S.sel);
  const lc = v.lastCall;
  const buttons = [];
  if (lc && lc.pid === me) buttons.push(el('button', { class: 'btn wide wcp-call', onclick: () => { sfx.chime(true); ctx.act({ type: 'call' }).catch(() => {}); } }, 'LAST CARD!'));
  else if (lc && lc.pid !== me) buttons.push(el('button', { class: 'btn wide wcp-call', style: { fontSize: '20px' }, onclick: () => { sfx.boom(); ctx.act({ type: 'catch' }).catch(() => {}); } }, `Catch ${name(lc.pid)}!`));
  if (mine && !picking) {
    if (selCard) buttons.push(el('button', { class: 'btn wide', onclick: () => { if (selCard.c === 'w') { S.wildFor = selCard.id; redraw(); } else play(selCard); } }, `Play ${selCard.c === 'w' ? label(selCard) : NAME[selCard.c] + ' ' + label(selCard)}`));
    buttons.push(el('div', { class: 'wcp-btns' },
      v.drawnId
        ? el('button', { class: 'btn ghost', onclick: () => ctx.act({ type: 'keep' }).catch(() => {}) }, 'Keep it')
        : el('button', { class: `btn ${playable.size ? 'ghost' : ''}`, onclick: () => { S.sel = null; ctx.act({ type: 'draw' }).catch(() => {}); } }, v.pending ? `Take ${v.pending}` : 'Draw a card'),
      el('button', { class: 'btn ghost', disabled: !selCard, onclick: () => { S.sel = null; redraw(); } }, 'Deselect')));
  }

  morph(app, el('div', { class: 'onescreen wcp' }, header,
    el('div', { class: 'wcp-top' }, topCard, el('div', { class: 'info' }, el('div', { class: 'wcp-status' }, status), el('div', { class: 'wcp-sub' }, sub))),
    others, el('div', { class: 'wcp-mid' }, picker), hand, el('div', { class: 'wcp-act' }, buttons),
    el('div', { class: 'wcp-foot' }, `${v.hand.length} card${v.hand.length === 1 ? '' : 's'} · tap a card, tap again to play`)));
}
