// Wild Cards — phone: your private hand.
import { el, put, sfx } from '../net.js';
import { CSS, cardNode, HEX, NAME, label } from './wildcards-common.js';

const css = CSS + `
.wcp-top { display: flex; align-items: center; gap: 14px; }
.wcp-top .info { flex: 1; min-width: 0; }
.wcp-status { font-family: var(--serif); font-size: 26px; font-weight: 700; line-height: 1.1; }
.wcp-sub { font-size: 14px; color: var(--mint); margin-top: 4px; }
.wcp-hand { display: grid; grid-template-columns: repeat(auto-fill, minmax(64px, 1fr)); gap: 10px 8px; padding-top: 10px; }
.wcp-hand .slot { display: flex; justify-content: center; }
.wcp-hand .wc-card { transition: transform .15s, opacity .15s, filter .15s; cursor: pointer; }
.wcp-hand .wc-card.dim { filter: saturate(.35) brightness(.75); }
.wcp-hand .wc-card.ok { transform: translateY(-6px); }
.wcp-hand .wc-card.sel { transform: translateY(-14px) scale(1.06); box-shadow: 0 0 0 3px var(--gold), 0 10px 18px rgba(0,0,0,.35); }
.wcp-hand .wc-card.new { animation: pop .35s ease; }
.wcp-btns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.wcp-big { height: 58px; font-size: 19px !important; }
.wcp-call { background: #e2553a !important; color: #fff !important; box-shadow: 0 5px 0 #8f2f1d !important; font-size: 24px !important; height: 72px; animation: wcpl .5s ease-in-out infinite alternate; }
@keyframes wcpl { to { transform: scale(1.03); } }
.wcp-colors { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.wcp-colors button { height: 84px; border: none; border-radius: 18px; color: #fff; font-size: 20px; font-weight: 800; box-shadow: 0 5px 0 rgba(0,0,0,.25); }
.wcp-others { display: flex; flex-wrap: wrap; gap: 6px; }
.wcp-others > span { background: var(--panel); border-radius: 999px; padding: 5px 10px 5px 8px; font-size: 13px; font-weight: 600; display: inline-flex; gap: 6px; align-items: center; }
.wcp-others > span.on { background: var(--cream); color: var(--ink); }
.wcp-others span b { font-family: var(--serif); font-size: 15px; }
`;
function ensureCss() { if (!document.getElementById('wc-play-css')) document.head.append(el('style', { id: 'wc-play-css' }, css)); }

const S = { sel: null, wildFor: null, seen: new Set(), round: null };
let last = null;
const redraw = () => last && render(last.app, last.v, last.ctx);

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
  if (S.round !== ctx.room.game?.seats?.join() + v.order.join()) { S.round = ctx.room.game?.seats?.join() + v.order.join(); S.seen = new Set(); S.sel = null; S.wildFor = null; }
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Wild Cards'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `${v.deck} in deck`));
  const others = el('div', { class: 'wcp-others' }, v.order.filter(id => id !== me).map(id => el('span', { class: id === v.current ? 'on' : '' },
    el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '10px', height: '10px' } }), name(id).slice(0, 9), el('b', {}, v.counts[id]))));

  if (!v.order.includes(me)) {
    put(app, header, others, el('div', { class: 'spect' }, "You're watching this game. Follow along on the TV."));
    return;
  }
  if (v.finished) {
    const won = v.winner === me;
    put(app, header,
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

  // Colour picker (choosing for a wild — either before playing it, or the server asks)
  if (v.mustColor || S.wildFor) {
    const card = S.wildFor ? v.hand.find(c => c.id === S.wildFor) : null;
    put(app, header,
      el('div', {}, el('h1', {}, 'Pick a colour'), el('div', { class: 'sub' }, card ? `For your ${label(card)}` : 'For the wild you played')),
      el('div', { class: 'wcp-colors' }, ['r', 'y', 'g', 'b'].map(c => el('button', { style: { background: HEX[c] }, onclick: () => {
        if (card) play(card, c); else { S.wildFor = null; ctx.act({ type: 'color', color: c }).catch(() => {}); }
      } }, NAME[c]))),
      card ? el('button', { class: 'btn ghost wide', onclick: () => { S.wildFor = null; redraw(); } }, 'Cancel') : null);
    return;
  }

  const topCard = cardNode(v.top, { w: 62 });
  let status, sub;
  if (mine) {
    status = v.drawnId ? 'Play it or keep it?' : v.pending ? `Stack or take ${v.pending}` : playable.size ? 'Your turn' : 'No match — draw a card';
    sub = el('span', {}, 'Colour: ', el('b', { style: { color: HEX[v.color] } }, NAME[v.color]));
  } else {
    status = `${name(v.current)}'s turn`;
    sub = el('span', {}, 'Colour: ', el('b', { style: { color: HEX[v.color] } }, NAME[v.color]), v.counts[me] === 1 ? ' · one card left!' : '');
  }

  const hand = el('div', { class: 'wcp-hand' }, v.hand.map(c => {
    const ok = playable.has(c.id);
    const cls = [mine ? (ok ? 'ok' : 'dim') : '', S.sel === c.id ? 'sel' : '', !firstLook && fresh.has(c.id) ? 'new' : ''].join(' ');
    const node = cardNode(c, { w: 66, cls, attrs: { role: 'button', tabindex: '0', onclick: () => {
      if (!mine) return;
      if (!ok) { ctx.toast(v.pending ? `Stack a draw card, or take ${v.pending}` : `Needs ${NAME[v.color]} or a ${label(v.top)}`); return; }
      if (S.sel === c.id) { if (c.c === 'w') { S.wildFor = c.id; redraw(); } else play(c); return; }
      S.sel = c.id; redraw();
    } } });
    return el('div', { class: 'slot' }, node);
  }));

  const selCard = S.sel && v.hand.find(c => c.id === S.sel);
  const lc = v.lastCall;
  const buttons = [];
  if (lc && lc.pid === me) buttons.push(el('button', { class: 'btn wide wcp-call', onclick: () => ctx.act({ type: 'call' }).catch(() => {}) }, 'LAST CARD!'));
  else if (lc && lc.pid !== me) buttons.push(el('button', { class: 'btn wide wcp-call', style: { fontSize: '20px' }, onclick: () => ctx.act({ type: 'catch' }).catch(() => {}) }, `Catch ${name(lc.pid)}!`));
  if (mine) {
    if (selCard) buttons.push(el('button', { class: 'btn wide wcp-big', onclick: () => { if (selCard.c === 'w') { S.wildFor = selCard.id; redraw(); } else play(selCard); } }, `Play ${selCard.c === 'w' ? label(selCard) : NAME[selCard.c] + ' ' + label(selCard)}`));
    buttons.push(el('div', { class: 'wcp-btns' },
      v.drawnId
        ? el('button', { class: 'btn ghost', onclick: () => ctx.act({ type: 'keep' }).catch(() => {}) }, 'Keep it')
        : el('button', { class: `btn ${playable.size ? 'ghost' : ''}`, onclick: () => { S.sel = null; ctx.act({ type: 'draw' }).catch(() => {}); } }, v.pending ? `Take ${v.pending}` : 'Draw a card'),
      el('button', { class: 'btn ghost', disabled: !selCard, onclick: () => { S.sel = null; redraw(); } }, 'Deselect')));
  }

  put(app, header,
    el('div', { class: 'wcp-top' }, topCard, el('div', { class: 'info' }, el('div', { class: 'wcp-status' }, status), el('div', { class: 'wcp-sub' }, sub))),
    others, hand, ...buttons,
    el('div', { class: 'muted', style: { fontSize: '13px', textAlign: 'center' } }, `${v.hand.length} card${v.hand.length === 1 ? '' : 's'} · tap a card, tap again to play`));
}
