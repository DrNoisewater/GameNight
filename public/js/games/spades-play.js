// Spades — phone: bid (0 = nil), sorted hand with legal cards lit, play a card.
import { el, put, sfx } from '../net.js';
import { ensureCss } from './rummy-common.js';
import { CSS as TCSS, trickTable, handGrid, fmtCard } from './hearts-common.js';

const CSS = TCSS + `
.sp-score { display: flex; gap: 8px; }
.sp-score > div { flex: 1; background: var(--panel); border-radius: 14px; padding: 8px 12px; display: flex; flex-direction: column; }
.sp-score > div.me { box-shadow: inset 0 0 0 2px var(--gold); }
.sp-score b { font-size: 26px; line-height: 1.1; } .sp-score span { font-size: 12px; color: var(--mint); }
.sp-big { height: 54px; font-size: 17px; }
.sp-box { background: var(--panel); border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 8px; }
.sp-bids { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.sp-bids .btn { height: 52px; font-size: 20px; padding: 0; }
.sp-bids .btn.nil { grid-column: span 2; font-size: 17px; }
.sp-row { display: flex; justify-content: space-between; font-size: 16px; padding: 3px 0; } .sp-row.me { font-weight: 800; color: var(--gold); }
`;
const S = { sel: null, seen: null, gkey: null };
let last = null;
const redraw = () => last && render(last.app, last.v, last.ctx);

export function render(app, v, ctx) {
  ensureCss('sp-play-css', CSS);
  last = { app, v, ctx };
  const P = ctx.players, me = ctx.pid;
  const name = (id) => id === me ? 'You' : (P.get(id)?.name || '?');
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Spades'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `Hand ${v.handNo} · first to ${v.target}`));
  if (!v.order.includes(me)) { put(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }
  const gkey = `${v.order.join()}:${v.handNo}`;
  if (S.gkey !== gkey) { S.gkey = gkey; S.sel = null; }
  const act = (a) => ctx.act(a).catch(() => {});
  const t = v.teams[me], mate = v.order.find(id => v.teams[id] === t && id !== me);
  const ev = v.lastEvent;
  if (ev && S.seen !== ev.seq) {
    if (S.seen !== null) {
      if (ev.kind === 'play' && ev.by !== me) sfx.flip?.();
      if (ev.kind === 'trick') (v.teams[ev.winner] === t ? sfx.chime() : sfx.flip?.());
      if (ev.kind === 'bid' || ev.kind === 'bidsIn' || ev.kind === 'score') sfx.chime();
    }
    S.seen = ev.seq;
  }
  const bagTxt = (i) => `${v.bags[i]} bag${v.bags[i] === 1 ? '' : 's'}`;
  const scores = el('div', { class: 'sp-score' },
    el('div', { class: 'me' }, el('b', {}, v.scores[t]), el('span', {}, `Us${mate ? ` with ${name(mate)}` : ''} · ${bagTxt(t)}`)),
    el('div', {}, el('b', {}, v.scores[1 - t]), el('span', {}, `Them · ${bagTxt(1 - t)}`)));

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    put(app, header, el('div', {}, el('h1', {}, r?.win ? 'Your team won!' : 'Game over'), el('div', { class: 'sub' }, v.resultNote)), scores,
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'spades', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const phase = v.phase, mine = v.current === me;
  const hand = v.hand || [];
  const legal = v.legal ? new Set(v.legal) : null;
  if (S.sel && !hand.some(c => c.id === S.sel)) S.sel = null;
  if (!(mine && phase === 'play')) S.sel = null;
  const sel = S.sel ? hand.find(c => c.id === S.sel) : null;
  const grid = handGrid(hand, {
    cls: (c) => (S.sel === c.id ? 'sel' : mine && phase === 'play' ? (legal.has(c.id) ? 'ok' : 'no') : ''),
    onTap: (c) => { if (!mine || phase !== 'play' || !legal.has(c.id)) return; S.sel = S.sel === c.id ? null : c.id; redraw(); },
  });
  const bidTxt = (id) => v.bids[id] === null ? '' : v.bids[id] === 0 ? 'nil' : String(v.bids[id]);
  const tags = (pid) => [v.bids[pid] !== null ? { text: v.bids[pid] === 0 ? 'nil' : `bid ${v.bids[pid]}`, ok: pid === me } : null, phase !== 'bid' && v.bids[pid] !== null ? `won ${v.tricks[pid]}` : null].filter(Boolean);

  let title = '', sub = '', box = null;
  if (phase === 'bid') {
    title = mine ? 'Your bid' : `${name(v.current)} is bidding…`;
    const seen = v.order.filter(id => v.bids[id] !== null).map(id => `${name(id)} ${bidTxt(id)}`).join(' · ');
    sub = mate && v.bids[mate] !== null ? `${name(mate)} bid ${bidTxt(mate)}.` : 'How many tricks will you win? Count your spades and aces.';
    if (mine) box = el('div', { class: 'sp-box' }, el('div', { class: 'sp-bids' },
      el('button', { class: 'btn ghost nil', onclick: () => act({ type: 'bid', n: 0 }) }, 'Nil (win none)'),
      Array.from({ length: 13 }, (_, i) => i + 1).map(n => el('button', { class: 'btn', onclick: () => act({ type: 'bid', n }) }, String(n)))));
    else if (seen) box = el('div', { class: 'sp-box' }, v.order.filter(id => v.bids[id] !== null).map(id => el('div', { class: `sp-row${id === me ? ' me' : ''}` }, el('span', {}, name(id)), el('span', {}, bidTxt(id)))));
  } else if (phase === 'play' || phase === 'trickEnd') {
    title = phase === 'trickEnd' ? `${name(v.lastTrick.winner)} take${v.lastTrick.winner === me ? '' : 's'} the trick` : mine ? 'Your play' : `${name(v.current)}'s turn`;
    sub = `Team bid ${v.teamBids[t]} · won ${v.teamTricks[t]}${v.bids[me] === 0 ? ' · you are nil' : ''}`;
    if (mine) {
      if (!v.trick.length && !v.broken && hand.some(c => c.s !== 's')) sub = 'You lead. Spades are not broken yet.';
      box = el('button', { class: 'btn wide sp-big', disabled: !sel, onclick: () => { const id = S.sel; S.sel = null; act({ type: 'play', card: id }); } }, sel ? `Play ${fmtCard(sel)}` : 'Tap a lit card');
    }
  } else if (phase === 'scored') {
    const r = v.result.teams[t], o = v.result.teams[1 - t];
    title = r.delta >= 0 ? `Your team scores ${r.delta}` : `Your team loses ${-r.delta}`;
    sub = `You bid ${r.bid || 'nil'} and won ${r.tricks}.${r.penalty ? ' Ten bags: -100.' : ''}`;
    const rdy = v.ready[me];
    box = el('div', { class: 'sp-box' },
      r.nil.map(n => el('div', { class: 'sp-row' }, el('span', {}, `${name(n.pid)} nil`), el('span', {}, n.ok ? '+100' : '-100'))),
      el('div', { class: 'sp-row' }, el('span', {}, 'Them'), el('span', {}, `${o.delta >= 0 ? '+' : ''}${o.delta}`)),
      el('button', { class: 'btn wide sp-big', disabled: rdy, onclick: () => act({ type: 'next' }) }, rdy ? 'Waiting for the others…' : 'Next hand'),
      v.nextAt ? el('div', { class: 'muted', style: { textAlign: 'center', fontSize: '13px' } }, 'Next hand in ', el('span', { 'data-ends': v.nextAt, 'data-fmt': 's' }, ''), 's') : null);
  }
  put(app, header, scores, el('div', {}, el('h1', {}, title), el('div', { class: 'sub' }, sub)),
    phase === 'scored' ? null : trickTable(v, me, P, { w: 50, fs: 12, tags }), box, phase === 'scored' ? null : grid);
}
