// Go Fish — phone: pick a rank, pick a player, ask.
import { el, put, sfx } from '../net.js';
import { CSS, cardNode } from './cards-common.js';

const css = CSS + `
.gfp-groups { display: flex; flex-wrap: wrap; gap: 14px 10px; padding-top: 6px; }
.gfp-group { position: relative; display: flex; border: none; background: none; padding: 0 0 6px; border-radius: 10px; transition: transform .15s; }
.gfp-group .pc-card + .pc-card { margin-left: -42px; }
.gfp-group.on { transform: translateY(-10px); }
.gfp-group.on .pc-card { box-shadow: 0 0 0 3px var(--gold), 0 8px 14px rgba(0,0,0,.35); }
.gfp-group .n { position: absolute; bottom: -6px; right: -4px; background: var(--ink); color: var(--cream); border-radius: 999px; font-size: 12px; font-weight: 800; padding: 2px 7px; }
.gfp-targets { display: flex; flex-wrap: wrap; gap: 8px; }
.gfp-t { display: inline-flex; align-items: center; gap: 8px; border: 2px solid transparent; background: var(--panel); color: var(--cream); border-radius: 999px; padding: 10px 14px; font-size: 15px; font-weight: 600; min-height: 46px; }
.gfp-t.on { border-color: var(--gold); background: rgba(230,184,92,.18); }
.gfp-t small { color: var(--mint); font-weight: 500; }
.gfp-t:disabled { opacity: .4; }
.gfp-last { background: var(--cream); color: var(--ink); border-radius: 16px; padding: 12px 14px; font-size: 15px; line-height: 1.4; }
.gfp-last b { font-family: var(--serif); }
.gfp-books { display: flex; flex-wrap: wrap; gap: 5px; }
.gfp-books span { background: var(--gold); color: var(--ink); font-weight: 800; font-size: 13px; border-radius: 6px; padding: 3px 8px; }

.gfp-t { border-radius: 999px; background: rgba(7,70,120,.6); border: 2px solid rgba(160,220,255,.35); }
.gfp-t.on { background: #f4fbff; color: #05375c; border-color: var(--gold); box-shadow: 0 0 0 3px rgba(255,196,70,.4); }
.gfp-t.on small { color: #1d78b0; }
.gfp-last { background: #f4fbff; border-radius: 26px; box-shadow: 0 5px 0 rgba(0,50,100,.35); }
.gfp-group.on .pc-card { box-shadow: 0 0 0 3px #5fc0e8, 0 8px 14px rgba(0,30,70,.5); }
.gfp-group .n { background: #ffc446; color: #3a2000; border: 2px solid #fff; }
.gfp-books span { background: #ffc446; color: #3a2000; border-radius: 60% 40% 40% 60% / 50%; padding: 3px 10px; font-family: var(--serif); }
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
  if (!v.order.includes(me)) { put(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }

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
    put(app, header,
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

  const hand = el('div', { class: 'gfp-groups' }, groups.map(g => el('button', {
    class: `gfp-group${S.rank === g.r ? ' on' : ''}`, 'aria-label': `${g.cards.length} ${rn(g.r)}`,
    onclick: () => { if (!mine) return; S.rank = S.rank === g.r ? null : g.r; redraw(); },
  }, g.cards.map(c => cardNode(c, { w: 62 })), g.cards.length > 1 ? el('span', { class: 'n' }, `×${g.cards.length}`) : null)));

  const myBooks = v.books[me];
  put(app, header,
    el('div', {}, el('h1', {}, mine ? 'Your turn' : `${name(v.current)}'s turn`), el('div', { class: 'sub' }, mine ? 'Pick a rank from your hand, then who to ask.' : 'Hold tight — you might be asked!')),
    lastNode,
    hand,
    mine ? el('div', { class: 'gfp-targets' }, others.map(id => el('button', { class: `gfp-t${S.target === id ? ' on' : ''}`, disabled: !v.counts[id], onclick: () => { S.target = id; redraw(); } },
      el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), name(id), el('small', {}, `${v.counts[id]}`)))) : null,
    mine ? el('button', { class: 'btn wide', style: { height: '58px', fontSize: '19px' }, disabled: !S.rank || !S.target, onclick: () => {
      const a = { type: 'ask', target: S.target, rank: S.rank }; S.rank = null;
      ctx.act(a).catch(() => {});
    } }, S.rank && S.target ? `Ask ${name(S.target)} for ${rn(S.rank)}` : !S.rank ? 'Pick a rank' : 'Pick a player') : null,
    myBooks.length ? el('div', { class: 'panel' }, el('label', {}, `Your books · ${myBooks.length}`), el('div', { class: 'gfp-books' }, myBooks.map(r => el('span', {}, rn(r))))) : null);
}
