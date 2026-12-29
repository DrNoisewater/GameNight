// Go Fish — phone: pick a rank, pick a player, ask.
import { el, morph, sfx } from '../net.js';
import { CSS, cardNode, fitHand, handW } from './cards-common.js';

const css = CSS + `
.gfp-head { flex-shrink: 0; } .gfp-head h1 { margin: 0; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .gfp-head .sub { margin: 0; font-size: 14px; line-height: 18px; }
.gfp-mid { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; justify-content: center; }
.gfp-groups .gfp-group.on { transform: translateY(-10px); }
.gfp-groups .n { position: absolute; bottom: -7px; left: 4px; z-index: 2; border-radius: 999px; font-size: 13px; line-height: 16px; font-weight: 800; padding: 0 6px; }
.gfp-targets { flex-shrink: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.gfp-targets.many { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.gfp-t { min-width: 0; display: flex; align-items: center; gap: 6px; padding: 0 10px; font-size: 15px; font-weight: 600; min-height: 40px; color: var(--cream); white-space: nowrap; }
.gfp-t i { font-style: normal; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; text-align: left; }
.gfp-t small { font-size: 13px; font-weight: 700; }
.gfp-t:disabled { opacity: .4; }
.gfp-ask { flex-shrink: 0; height: 48px; font-size: 18px; padding-top: 0 !important; padding-bottom: 0 !important; white-space: nowrap; overflow: hidden; }
.gfp-last { color: var(--ink); padding: 8px 14px; font-size: 15px; line-height: 1.35; text-align: center; flex-shrink: 0; }
.gfp-last b { font-family: var(--serif); }
.gfp-books { flex-shrink: 0; display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 4px; min-height: 24px; font-size: 13px; color: var(--mint); }
.gfp-t { border-radius: 999px; background: rgba(7,70,120,.6); border: 2px solid rgba(160,220,255,.35); }
.gfp-t.on { background: #f4fbff; color: #05375c; border-color: var(--gold); box-shadow: 0 0 0 3px rgba(255,196,70,.4); }
.gfp-t.on small { color: #1d78b0; }
.gfp-last { background: #f4fbff; border-radius: 26px; box-shadow: 0 5px 0 rgba(0,50,100,.35); }
.gfp-group.on .pc-card { box-shadow: 0 0 0 3px #5fc0e8, 0 8px 14px rgba(0,30,70,.5); }
.gfp-group .n { background: #ffc446; color: #3a2000; border: 2px solid #fff; }
.gfp-books span { background: #ffc446; color: #3a2000; border-radius: 60% 40% 40% 60% / 50%; padding: 1px 9px; font-family: var(--serif); }
.gfp .pc-card.back { background: #f4fbff; }
.gfp .pc-card.back .bk { background: repeating-radial-gradient(circle at 50% 50%, #1d78b0 0 6px, #2a8cc8 6px 12px); box-shadow: inset 0 0 0 2px #ffd27a; color: #ffd27a; }
`;
function ensureCss() { if (!document.getElementById('gf-play-css')) document.head.append(el('style', { id: 'gf-play-css' }, css)); }
const S = { rank: null, target: null, seen: null, key: null };
let last = null;
const redraw = () => last?.ctx.rerender();

export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const me = ctx.pid;
  const rn = (r) => v.rankName[r];
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Go Fish'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `${v.deck} in the pond`));
  if (!v.order.includes(me)) { morph(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }

  if (S.key !== ctx.gameKey) { S.key = ctx.gameKey; S.rank = null; S.target = null; S.seen = null; }
  const ev = v.lastEvent;
  if (ev && S.seen !== ev.seq) {
    if (S.seen !== null) {
      if (ev.target === me && ev.got) { try { navigator.vibrate?.([60, 40, 60]); } catch {} }
      if (ev.by === me) { ev.got || ev.lucky ? sfx.chime() : sfx.splash(); }
    }
    S.seen = ev.seq;
  }

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    morph(app, header,
      el('div', {}, el('h1', {}, r?.win ? 'You won!' : 'Game over'), el('div', { class: 'sub' }, `You made ${r?.label}.`)),
      el('div', { class: 'panel' }, v.results.map((x, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
        el('span', { class: 'swatch', style: { background: P.get(x.id)?.color } }), el('span', {}, name(x.id)), el('b', { style: { marginLeft: 'auto' } }, x.label)))),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'gofish', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const mine = v.current === me;
  const groups = [];
  for (const c of v.hand) { const g = groups.find(x => x.r === c.r); g ? g.cards.push(c) : groups.push({ r: c.r, cards: [c] }); }
  if (S.rank && !groups.some(g => g.r === S.rank)) S.rank = null;
  const others = v.order.filter(id => id !== me);
  if (S.target && !others.includes(S.target)) S.target = null;
  if (!S.target && mine) { const live = others.filter(id => v.counts[id]); if (live.length === 1) S.target = live[0]; }

  let lastNode = null;
  if (ev) {
    const who = ev.by === me ? 'You' : name(ev.by), whom = ev.target === me ? 'you' : name(ev.target);
    lastNode = el('div', { class: 'gfp-last' }, el('b', {}, who), ` asked ${whom} for ${rn(ev.rank)} — `,
      ev.got ? `got ${ev.got}!` : ev.lucky ? 'went fishing and caught one!' : ev.drew === false ? 'the pond is empty!' : 'go fish!',
      ev.books?.length ? el('div', { style: { fontWeight: 700, marginTop: '4px' } }, `${who} made a book of ${ev.books.map(rn).join(' & ')}!`) : null);
  }

  // one card per rank (with how many you hold), so even a big hand fits
  const hw = handW(60);
  const hand = fitHand(groups.map(g => el('button', {
    class: `gfp-group${S.rank === g.r ? ' on' : ''}`, 'aria-label': `${g.cards.length} ${rn(g.r)}`,
    onclick: () => { if (!mine) return; sfx.tick(); S.rank = S.rank === g.r ? null : g.r; redraw(); },
  }, cardNode(g.cards[0], { w: hw, small: true }), g.cards.length > 1 ? el('span', { class: 'n' }, `×${g.cards.length}`) : null)), { w: hw, one: 6, max: 7, cls: 'gfp-groups' });

  const myBooks = v.books[me];
  morph(app, el('div', { class: 'onescreen gfp' }, header,
    el('div', { class: 'gfp-head' }, el('h1', {}, mine ? 'Your turn' : `${name(v.current)}'s turn`), el('div', { class: 'sub' }, mine ? 'Pick a card, then who to ask.' : 'Hold tight, you might be asked!')),
    el('div', { class: 'gfp-mid' }, lastNode),
    el('div', { class: 'gfp-books' }, myBooks.length ? [`Books ${myBooks.length}:`, myBooks.map(r => el('span', {}, rn(r)))] : 'No books yet: collect four of a rank.'),
    hand,
    mine ? el('div', { class: `gfp-targets${others.length > 4 && groups.length > 6 ? ' many' : ''}` }, others.map(id => el('button', { class: `gfp-t${S.target === id ? ' on' : ''}`, disabled: !v.counts[id], onclick: () => { sfx.tick(); S.target = id; redraw(); } },
      el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '10px', height: '10px' } }), el('i', {}, name(id)), el('small', {}, `${v.counts[id]}`)))) : null,
    mine ? el('button', { class: 'btn wide gfp-ask', disabled: !S.rank || !S.target, onclick: () => {
      const a = { type: 'ask', target: S.target, rank: S.rank }; S.rank = null;
      sfx.flip(); ctx.act(a).catch(() => {});
    } }, S.rank && S.target ? `Ask ${name(S.target)} for ${rn(S.rank)}` : !S.rank ? 'Pick a card' : 'Pick a player') : null));
}
