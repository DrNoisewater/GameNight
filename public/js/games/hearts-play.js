// Hearts — phone: sorted hand with legal cards lit, pass three cards, play a card.
import { el, morph, sfx } from '../net.js';
import { ensureCss } from './rummy-common.js';
import { CSS as TCSS, trickTable, handGrid, fmtCard, isWide } from './hearts-common.js';

const CSS = TCSS + `
.hrp-score { display: flex; gap: 6px; flex-shrink: 0; }
.hrp-score > div { flex: 1; background: var(--panel); border-radius: 12px; padding: 2px 4px; display: flex; flex-direction: column-reverse; align-items: center; justify-content: center; gap: 0; min-width: 0; }
.hrp-score > div.me { box-shadow: inset 0 0 0 2px var(--gold); }
.hrp-score b { font-size: 18px; line-height: 1.1; } .hrp-score span { max-width: 100%; font-size: 13px; color: var(--mint); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hrp-big { height: 42px; font-size: 17px; flex-shrink: 0; padding-top: 0 !important; padding-bottom: 0 !important; }
.hrp-head { flex-shrink: 0; } .hrp-head h1 { margin: 0; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .hrp-head .sub { margin: 0; font-size: 14px; line-height: 18px; min-height: 36px; }
.hrp-mid { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; justify-content: center; }
.hrp-note { background: var(--cream); color: var(--ink); border-radius: 14px; padding: 10px 14px; font-size: 15px; line-height: 1.35; }
.hrp-box { background: var(--panel); border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 6px; flex-shrink: 0; }
.hrp-row { display: flex; justify-content: space-between; font-size: 16px; padding: 3px 0; } .hrp-row.me { font-weight: 800; color: var(--gold); }
.hrp-score > div { background: linear-gradient(#fdf1f3, #efc6d1); color: #4a0a1e; box-shadow: inset 0 0 0 2px #c9708b; }
.hrp-score > div.me { box-shadow: inset 0 0 0 3px #e0476b, 0 0 0 2px var(--gold); }
.hrp-score b { font-family: var(--serif); font-weight: 400; color: #a01c40; font-size: 20px; } .hrp-score span { color: #8a3a52; font-weight: 700; }
.hrp-note, .hrp-box { background: linear-gradient(#fdf1f3, #f0c9d3); color: #4a0a1e; border: 3px double #c9708b; }
.hrp-row.me { color: #a01c40; } .hrp-box .muted { color: #8a3a52; }
.hrp-big { font-family: var(--serif); font-weight: 400; font-size: 20px; border-radius: 16px; }
`;
const S = { sel: [], seen: null, gkey: null };
let last = null;
const redraw = () => { if (last) { render(last.app, last.v, last.ctx); last.ctx.shell?.(); } };
const DIR_TEXT = { left: 'to the player on your left', right: 'to the player on your right', across: 'to the player across from you', none: '' };

export function render(app, v, ctx) {
  ensureCss('hearts-play-css', CSS);
  last = { app, v, ctx };
  const P = ctx.players, me = ctx.pid;
  const name = (id) => id === me ? 'You' : (P.get(id)?.name || '?');
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Hearts'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `Hand ${v.handNo} · to ${v.target}`));
  if (!v.order.includes(me)) { morph(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }
  const gkey = `${v.order.join()}:${v.handNo}:${v.phase === 'pass' ? 'p' : 'x'}`;
  if (S.gkey !== gkey) { S.gkey = gkey; S.sel = []; }
  const act = (a) => ctx.act(a).catch(() => {});
  const ev = v.lastEvent;
  if (ev && S.seen !== ev.seq) {
    if (S.seen !== null) {
      if (ev.kind === 'play' && ev.by !== me) sfx.flip?.();
      if (ev.kind === 'swap') sfx.chime();
      if (ev.kind === 'trick') (ev.pts ? (ev.winner === me ? sfx.splash?.() : sfx.chime()) : sfx.flip?.());
      if (ev.kind === 'score') sfx.chime();
    }
    S.seen = ev.seq;
  }
  const scores = el('div', { class: 'hrp-score' }, v.order.map(id => el('div', { class: id === me ? 'me' : '' }, el('b', {}, v.scores[id]), el('span', {}, name(id)))));

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    morph(app, header, el('div', {}, el('h1', {}, r?.win ? 'You win!' : 'Game over'), el('div', { class: 'sub' }, v.resultTitle)), scores,
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'hearts', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const phase = v.phase, mine = v.current === me;
  const hand = v.hand || [];
  const legal = v.legal ? new Set(v.legal) : null;
  const passing = phase === 'pass' && !v.passed[me];
  S.sel = S.sel.filter(id => hand.some(c => c.id === id));
  if (!passing && !mine) S.sel = [];
  const recv = new Set(v.received || []);

  const grid = handGrid(hand, {
    theme: 'tkh',
    cls: (c) => (S.sel.includes(c.id) ? 'sel' : mine ? (legal.has(c.id) ? 'ok' : 'no') : ''),
    isNew: (c) => recv.has(c.id),
    onTap: (c) => {
      if (passing) { S.sel = S.sel.includes(c.id) ? S.sel.filter(x => x !== c.id) : S.sel.length < 3 ? [...S.sel, c.id] : [...S.sel.slice(1), c.id]; redraw(); return; }
      if (!mine || !legal.has(c.id)) return;
      S.sel = S.sel[0] === c.id ? [] : [c.id]; redraw();
    },
  });

  let title = '', sub = '', box = null;
  if (phase === 'pass') {
    title = passing ? 'Pass three cards' : 'Waiting for the others…';
    sub = passing ? `Send them ${DIR_TEXT[v.passDir]}. Lose high hearts and the Q♠.` : 'Your cards are on their way.';
    if (passing) box = el('button', { class: 'btn wide hrp-big', disabled: S.sel.length !== 3, onclick: () => { const cards = S.sel; S.sel = []; act({ type: 'pass', cards }); } }, S.sel.length === 3 ? 'Pass these 3 cards' : `Pick ${3 - S.sel.length} more`);
  } else if (phase === 'play' || phase === 'trickEnd') {
    const sel = S.sel[0] ? hand.find(c => c.id === S.sel[0]) : null;
    if (phase === 'trickEnd') { title = `${name(v.lastTrick.winner)} take${v.lastTrick.winner === me ? '' : 's'} the trick`; sub = v.lastTrick.pts ? `${v.lastTrick.pts} point${v.lastTrick.pts > 1 ? 's' : ''} in it.` : 'No points in it.'; }
    else { title = mine ? 'Your play' : `${name(v.current)}'s turn`; sub = mine ? (v.trick.length === 0 ? (v.trickNo === 0 ? 'You hold the 2 of clubs. Lead it.' : v.broken ? 'You lead the trick.' : 'You lead. Hearts are not broken yet.') : 'Follow suit if you can.') : `Points this hand: you ${v.pts[me]}`; }
    if (mine) box = el('button', { class: 'btn wide hrp-big', disabled: !sel, onclick: () => { const id = S.sel[0]; S.sel = []; act({ type: 'play', card: id }); } }, sel ? `Play ${fmtCard(sel)}` : 'Tap a lit card');
  } else if (phase === 'scored') {
    const r = v.result;
    title = r.moon ? (r.moon === me ? 'You shot the moon!' : `${name(r.moon)} shot the moon!`) : 'Hand over';
    sub = r.moon ? 'Everyone else gets 26.' : '';
    const rdy = v.ready[me];
    box = el('div', { class: 'hrp-box' }, v.order.map(id => el('div', { class: `hrp-row${id === me ? ' me' : ''}` }, el('span', {}, name(id)), el('span', {}, `+${r.delta[id]} → ${v.scores[id]}`))),
      el('button', { class: 'btn wide hrp-big', disabled: rdy, onclick: () => act({ type: 'next' }) }, rdy ? 'Waiting for the others…' : 'Next hand'),
      v.nextAt ? el('div', { class: 'muted', style: { textAlign: 'center', fontSize: '13px' } }, 'Next hand in ', el('span', { 'data-ends': v.nextAt, 'data-fmt': 's' }, ''), 's') : null);
  }
  const tags = (pid) => [phase === 'pass' && v.passed[pid] ? { text: 'ready', ok: true } : null, v.pts[pid] > 0 && phase !== 'pass' ? String(v.pts[pid]) : null].filter(Boolean);
  const mini = window.innerHeight < 800;
  morph(app, el('div', { class: 'onescreen' }, header, scores, el('div', { class: 'hrp-head' }, el('h1', {}, title), el('div', { class: 'sub' }, sub)),
    el('div', { class: 'hrp-mid' }, phase === 'scored' || phase === 'pass' ? null : trickTable(v, me, P, { w: isWide() ? (window.innerHeight < 900 ? 44 : 60) : mini ? 30 : 36, fs: isWide() ? 16 : 13, tags, theme: 'tk-h', mini })),
    box, phase === 'scored' ? null : grid));
}
