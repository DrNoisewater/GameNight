// Spades — phone: bid (0 = nil), sorted hand with legal cards lit, play a card.
import { el, morph, sfx } from '../net.js';
import { ensureCss } from './rummy-common.js';
import { CSS as TCSS, trickTable, handGrid, fmtCard, isWide } from './hearts-common.js';

const CSS = TCSS + `
.spp-score { display: flex; gap: 8px; flex-shrink: 0; }
.spp-score > div { flex: 1; min-width: 0; background: var(--panel); padding: 2px 10px; display: flex; align-items: center; gap: 8px; }
.spp-score > div.me { box-shadow: inset 0 0 0 2px var(--gold); }
.spp-score b { line-height: 1.1; } .spp-score span { min-width: 0; font-size: 12px; color: var(--mint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.spp-big { height: 42px; font-size: 17px; flex-shrink: 0; padding-top: 0 !important; padding-bottom: 0 !important; }
.spp-head { flex-shrink: 0; } .spp-head h1 { margin: 0; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .spp-head .sub { margin: 0; font-size: 14px; line-height: 18px; }
.spp-mid { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; justify-content: center; }
.spp-box { padding: 10px; display: flex; flex-direction: column; gap: 8px; flex-shrink: 0; }
.spp-bids { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.spp-bids .btn { height: 46px; font-size: 20px; padding: 0 !important; }
.spp-bids .btn.nil { font-size: 14px; }
.spp-row { display: flex; justify-content: space-between; font-size: 16px; padding: 3px 0; } .spp-row.me { font-weight: 800; color: var(--gold); }
.spp-score > div { background: linear-gradient(160deg, #141826, #05060a); box-shadow: inset 0 0 0 2px #5f78a8, 0 0 12px rgba(110,150,230,.18); border-radius: 10px; }
.spp-score > div.me { box-shadow: inset 0 0 0 2px #d6e2ff, 0 0 14px rgba(160,195,255,.3); }
.spp-score b { font-family: var(--serif); font-weight: 400; font-size: 24px; color: #e6eeff; } .spp-score span { color: #8fc4ff; font-family: ui-monospace, 'Courier New', monospace; font-size: 13px; text-transform: uppercase; }
.spp-box { background: linear-gradient(160deg, #141826, #05060a); border: 2px solid #5f78a8; border-radius: 14px; }
.spp-bids .btn { font-family: var(--serif); font-weight: 400; background: linear-gradient(#e9eef8, #9eacc6); color: #0b1020; border-radius: 10px; }
.spp-bids .btn.nil { background: transparent; border: 2px solid #d6e2ff; color: #d6e2ff; font-family: ui-monospace, 'Courier New', monospace; font-weight: 800; font-size: 14px; letter-spacing: 0; text-transform: uppercase; }
.spp-big { font-family: var(--serif); font-weight: 400; font-size: 20px; border-radius: 12px; }
.spp-row.me { color: #bfe0ff; }
`;
const S = { sel: null, seen: null, gkey: null };
let last = null;
const redraw = () => { if (last) { render(last.app, last.v, last.ctx); last.ctx.shell?.(); } };

export function render(app, v, ctx) {
  ensureCss('spades-play-css', CSS);
  last = { app, v, ctx };
  const P = ctx.players, me = ctx.pid;
  const name = (id) => id === me ? 'You' : (P.get(id)?.name || '?');
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Spades'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `Hand ${v.handNo} · first to ${v.target}`));
  if (!v.order.includes(me)) { morph(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }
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
  const scores = el('div', { class: 'spp-score' },
    el('div', { class: 'me' }, el('b', {}, v.scores[t]), el('span', {}, `Us · ${bagTxt(t)}`)),
    el('div', {}, el('b', {}, v.scores[1 - t]), el('span', {}, `Them · ${bagTxt(1 - t)}`)));

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    morph(app, header, el('div', {}, el('h1', {}, r?.win ? 'Your team won!' : r ? 'The other team won' : 'Game over'), el('div', { class: 'sub' }, v.resultNote)), scores,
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
    theme: 'tks',
    cls: (c) => (S.sel === c.id ? 'sel' : mine && phase === 'play' ? (legal.has(c.id) ? 'ok' : 'no') : ''),
    onTap: (c) => { if (!mine || phase !== 'play' || !legal.has(c.id)) return; S.sel = S.sel === c.id ? null : c.id; redraw(); },
  });
  const bidTxt = (id) => v.bids[id] === null ? '' : v.bids[id] === 0 ? 'nil' : String(v.bids[id]);
  const tags = (pid) => [v.bids[pid] !== null ? { text: v.bids[pid] === 0 ? 'nil' : phase === 'bid' ? `bid ${v.bids[pid]}` : String(v.bids[pid]), ok: pid === me } : null].filter(Boolean);

  let title = '', sub = '', box = null;
  if (phase === 'bid') {
    title = mine ? 'Your bid' : `${name(v.current)} is bidding…`;
    sub = mate && v.bids[mate] !== null ? `Your partner ${name(mate)} bid ${bidTxt(mate)}.` : mine ? 'How many tricks will you win? Nil is none.' : `Your partner is ${mate ? name(mate) : 'across'}.`;
    if (mine) box = el('div', { class: 'spp-box' }, el('div', { class: 'spp-bids' },
      el('button', { class: 'btn ghost nil', 'aria-label': 'Nil: win no tricks', onclick: () => act({ type: 'bid', n: 0 }) }, 'Nil'),
      Array.from({ length: 13 }, (_, i) => i + 1).map(n => el('button', { class: 'btn', onclick: () => act({ type: 'bid', n }) }, String(n)))));
  } else if (phase === 'play' || phase === 'trickEnd') {
    title = phase === 'trickEnd' ? `${name(v.lastTrick.winner)} take${v.lastTrick.winner === me ? '' : 's'} the trick` : mine ? 'Your play' : `${name(v.current)}'s turn`;
    sub = `Team bid ${v.teamBids[t]} · won ${v.teamTricks[t]}${v.bids[me] === 0 ? ' · you are nil' : ''}`;
    if (mine) {
      if (!v.trick.length && !v.broken && hand.some(c => c.s !== 's')) sub = 'You lead. Spades are not broken yet.';
      box = el('button', { class: 'btn wide spp-big', disabled: !sel, onclick: () => { const id = S.sel; S.sel = null; act({ type: 'play', card: id }); } }, sel ? `Play ${fmtCard(sel)}` : 'Tap a lit card');
    }
  } else if (phase === 'scored') {
    const r = v.result.teams[t], o = v.result.teams[1 - t];
    title = r.delta >= 0 ? `Your team scores ${r.delta}` : `Your team loses ${-r.delta}`;
    sub = `You bid ${r.bid || 'nil'} and won ${r.tricks}.${r.penalty ? ' Ten bags: -100.' : ''}`;
    const rdy = v.ready[me];
    box = el('div', { class: 'spp-box' },
      r.nil.map(n => el('div', { class: 'spp-row' }, el('span', {}, `${name(n.pid)} nil`), el('span', {}, n.ok ? '+100' : '-100'))),
      el('div', { class: 'spp-row' }, el('span', {}, 'Them'), el('span', {}, `${o.delta >= 0 ? '+' : ''}${o.delta}`)),
      el('button', { class: 'btn wide spp-big', disabled: rdy, onclick: () => act({ type: 'next' }) }, rdy ? 'Waiting for the others…' : 'Next hand'),
      v.nextAt ? el('div', { class: 'muted', style: { textAlign: 'center', fontSize: '13px' } }, 'Next hand in ', el('span', { 'data-ends': v.nextAt, 'data-fmt': 's' }, ''), 's') : null);
  }
  const mini = window.innerHeight < 800;
  morph(app, el('div', { class: 'onescreen' }, header, scores, el('div', { class: 'spp-head' }, el('h1', {}, title), el('div', { class: 'sub' }, sub)),
    el('div', { class: 'spp-mid' }, phase === 'scored' || (mine && phase === 'bid') ? null : trickTable(v, me, P, { w: isWide() ? (window.innerHeight < 900 ? 44 : 60) : mini ? 30 : 36, fs: isWide() ? 16 : 13, tags, theme: 'tk-s', mini })),
    box, phase === 'scored' ? null : grid));
}
