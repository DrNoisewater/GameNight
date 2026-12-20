// Euchre — phone: your hand with legal cards lit, bidding prompts, play a card.
import { el, put, sfx } from '../net.js';
import { ensureCss, cardNode, fmtCard, SYM, isRedSuit } from './rummy-common.js';
import { CSS as ECSS, trickTable, suitText, SUIT_WORD, bowerOf } from './euchre-common.js';

const CSS = ECSS + `
.ep-score { display: flex; gap: 8px; }
.ep-score > div { flex: 1; background: var(--panel); border-radius: 14px; padding: 8px 12px; display: flex; flex-direction: column; }
.ep-score > div.me { box-shadow: inset 0 0 0 2px var(--gold); }
.ep-score b { font-size: 26px; line-height: 1.1; } .ep-score span { font-size: 12px; color: var(--mint); }
.ep-dock { position: sticky; bottom: 0; z-index: 5; margin: 0 -16px; padding: 14px 16px calc(10px + env(safe-area-inset-bottom)); background: linear-gradient(rgba(36,18,9,0), rgba(36,18,9,.96) 18%); display: flex; flex-direction: column; gap: 8px; }
.ep-hand { display: flex; gap: 6px; justify-content: center; padding: 14px 0 8px; }
.ep-hand .it { position: relative; transition: transform .12s; touch-action: manipulation; background: none; border: none; padding: 0; }
.ep-hand .it.sel { transform: translateY(-14px); }
.ep-hand .it.sel .pc-card { box-shadow: 0 0 0 3px var(--gold), 0 8px 14px rgba(0,0,0,.4); }
.ep-hand .it.ok .pc-card { box-shadow: 0 0 0 2px var(--mint), 0 5px 10px rgba(0,0,0,.35); }
.ep-hand .it.no .pc-card { opacity: .4; }
.ep-box { background: var(--panel); border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 8px; }
.ep-box .row { display: flex; gap: 8px; flex-wrap: wrap; } .ep-box .row .btn { flex: 1; min-width: 100px; }
.ep-big { height: 54px; font-size: 17px; }
.ep-note { background: var(--cream); color: var(--ink); border-radius: 14px; padding: 10px 14px; font-size: 15px; line-height: 1.35; }
.ep-note b.red, .ep-box b.red { color: #c4442a; }
.ep-suits { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.ep-suits .btn { height: 54px; font-size: 18px; }
.ep-chk { display: flex; align-items: center; gap: 10px; font-size: 15px; min-height: 44px; }
.ep-chk input { width: 24px; height: 24px; }
.ep-score > div { background: repeating-linear-gradient(transparent 0 21px, rgba(70,110,170,.28) 21px 22px), linear-gradient(#f8efd6, #ecdcb4); color: #3a1d0c; border-top: 7px solid #b3382a; border-radius: 6px; box-shadow: 0 3px 0 rgba(0,0,0,.35); }
.ep-score > div.me { box-shadow: 0 0 0 3px var(--gold), 0 3px 0 rgba(0,0,0,.35); }
.ep-score b { font-family: var(--serif); font-weight: 400; font-size: 30px; } .ep-score span { color: #7a4a22; font-weight: 700; }
.ep-hand { background: linear-gradient(180deg, #7a4a2a, #4a2812); border-radius: 14px; box-shadow: 0 0 0 2px #2a1508, inset 0 0 0 2px rgba(255,220,170,.25); padding: 16px 4px 10px; }
.ep-hand .it.bw .pc-card { box-shadow: 0 0 0 3px #ffcf5a, 0 0 12px rgba(255,207,90,.6); }
.ep-hand .it .bwt { position: absolute; left: 50%; bottom: -8px; transform: translateX(-50%); z-index: 3; background: #ffcf5a; color: #3a1d0c; font-size: 9px; font-weight: 900; letter-spacing: .04em; padding: 0 5px; border-radius: 3px; white-space: nowrap; }
.ep-box { background: linear-gradient(180deg, #6a4026, #43250f); border: 2px solid #b98550; border-radius: 12px; }
.ep-note { background: #fbf2dc; border: 3px dashed #b3562c; }
.ep-big { font-family: var(--serif); font-weight: 400; font-size: 20px; border-radius: 12px; }
.ep-suits .btn { font-family: var(--serif); font-weight: 400; font-size: 20px; }
.eu-trump { font-family: var(--serif); }
`;
const S = { sel: null, alone: false, seen: null, gkey: null };
let last = null;
const redraw = () => last && render(last.app, last.v, last.ctx);

export function render(app, v, ctx) {
  ensureCss('eu-play-css', CSS);
  last = { app, v, ctx };
  const P = ctx.players, me = ctx.pid;
  const name = (id) => id === me ? 'You' : (P.get(id)?.name || '?');
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Euchre'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `Hand ${v.handNo} · first to ${v.target}`));
  if (!v.order.includes(me)) { put(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }
  const gkey = `${v.order.join()}:${v.handNo}`;
  if (S.gkey !== gkey) { S.gkey = gkey; S.sel = null; S.alone = false; }
  const act = (a) => ctx.act(a).catch(() => {});
  const myTeam = v.teams[me];

  const ev = v.lastEvent;
  if (ev && S.seen !== ev.seq) {
    if (S.seen !== null) {
      if (ev.kind === 'play' && ev.by !== me) sfx.flip?.();
      if (ev.kind === 'trick') (v.teams[ev.winner] === myTeam ? sfx.chime() : sfx.splash?.());
      if (ev.kind === 'trump') { sfx.chime(); }
      if (ev.kind === 'score') (v.result.by === myTeam ? sfx.chime() : sfx.splash?.());
    }
    S.seen = ev.seq;
  }
  const mates = v.order.filter(id => v.teams[id] === myTeam && id !== me).map(name);
  const scores = el('div', { class: 'ep-score' },
    el('div', { class: 'me' }, el('b', {}, v.scores[myTeam]), el('span', {}, `Us${mates.length ? ` with ${mates[0]}` : ''}`)),
    el('div', {}, el('b', {}, v.scores[1 - myTeam]), el('span', {}, 'Them')));

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    put(app, header, el('div', {}, el('h1', {}, r?.win ? 'Your team won!' : r ? 'The other team won' : 'Game over'), el('div', { class: 'sub' }, v.resultNote)), scores,
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'euchre', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const phase = v.phase, mine = v.current === me;
  const trump = v.trump;
  const rank = (c) => ({ A: 6, K: 5, Q: 4, J: 3, '10': 2, '9': 1 }[c.r]);
  const eff = (c) => (trump && c.r === 'J' && c.s === ({ s: 'c', c: 's', h: 'd', d: 'h' })[trump] ? trump : c.s);
  const hand = [...v.hand].sort((a, b) => {
    const ta = trump && eff(a) === trump ? 1 : 0, tb = trump && eff(b) === trump ? 1 : 0;
    if (ta !== tb) return tb - ta;
    return eff(a).localeCompare(eff(b)) || (ta ? power(b, trump) - power(a, trump) : rank(b) - rank(a));
  });
  function power(c, t) { return c.r === 'J' && c.s === t ? 100 : c.r === 'J' && eff(c) === t ? 99 : rank(c); }
  const legal = v.legal ? new Set(v.legal) : null;
  if (S.sel && !hand.some(c => c.id === S.sel)) S.sel = null;
  if (!(mine && (phase === 'play' || phase === 'discard'))) S.sel = null;
  const selCard = S.sel ? hand.find(c => c.id === S.sel) : null;

  const handNode = el('div', { class: 'ep-hand' }, hand.map(c => el('button', {
    class: `it${bowerOf(c, trump) ? ' bw' : ''}${S.sel === c.id ? ' sel' : ''}${mine && phase === 'play' ? (legal.has(c.id) ? ' ok' : ' no') : ''}`, 'aria-label': fmtCard(c),
    onclick: () => { if (!mine || !(phase === 'play' || phase === 'discard')) return; if (phase === 'play' && !legal.has(c.id)) return; S.sel = S.sel === c.id ? null : c.id; redraw(); },
  }, cardNode(c, { w: 58, small: true }), bowerOf(c, trump) ? el('span', { class: 'bwt' }, bowerOf(c, trump).replace(' BOWER', '')) : null)));

  // status + prompts
  let title = '', sub = '', box = null;
  const maker = v.maker ? name(v.maker) : '';
  const trumpChip = trump ? el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, el('span', { class: 'eu-trump' }, 'Trump ', suitText(trump)), el('span', { class: 'eu-trump' }, `${maker} ${v.alone ? 'went alone' : 'called it'}`)) : null;
  if (phase === 'bid1') {
    title = mine ? 'Order it up?' : `${name(v.current)} is deciding…`;
    sub = `The turned-up card is the ${fmtCard(v.upcard)}. ${v.dealer === me ? 'You are the dealer.' : `${name(v.dealer)} deals.`}`;
    if (mine) box = el('div', { class: 'ep-box' }, el('div', {}, 'Make ', suitText(v.upcard.s), v.dealer === me ? ' trump and pick it up?' : ' trump and have the dealer pick it up?'),
      el('div', { class: 'row' }, el('button', { class: 'btn ep-big', onclick: () => act({ type: 'order', alone: false }) }, 'Order it up'), el('button', { class: 'btn ghost ep-big', onclick: () => act({ type: 'pass' }) }, 'Pass')),
      el('button', { class: 'btn ghost wide', style: { height: '46px' }, onclick: () => act({ type: 'order', alone: true }) }, 'Order up and go alone'));
  } else if (phase === 'bid2') {
    title = mine ? 'Name trump' : `${name(v.current)} is deciding…`;
    sub = `Everyone passed on ${SUIT_WORD[v.turnedDown]}. ${v.dealer === me ? 'You must name a suit.' : 'Name another suit or pass.'}`;
    if (mine) box = el('div', { class: 'ep-box' }, el('div', { class: 'ep-suits' }, ['s', 'h', 'd', 'c'].filter(s => s !== v.turnedDown).map(s => el('button', { class: 'btn', style: { color: isRedSuit(s) ? '#c4442a' : 'var(--ink)' }, onclick: () => { const a = S.alone; S.alone = false; act({ type: 'call', suit: s, alone: a }); } }, `${SYM[s]} ${SUIT_WORD[s]}`))),
      el('label', { class: 'ep-chk' }, el('input', { type: 'checkbox', checked: S.alone, onchange: (e) => { S.alone = e.target.checked; } }), 'Go alone with the next suit I tap'),
      v.dealer === me ? null : el('button', { class: 'btn ghost wide', style: { height: '46px' }, onclick: () => act({ type: 'pass' }) }, 'Pass'));
  } else if (phase === 'discard') {
    title = mine ? 'Pick up and discard' : `${name(v.dealer)} picks up the ${fmtCard(v.upcard)}`;
    sub = mine ? `You took the ${fmtCard(v.upcard)}. Tap a card to throw away.` : 'Hold tight.';
    if (mine) box = el('button', { class: 'btn wide ep-big', disabled: !selCard, onclick: () => { const id = S.sel; S.sel = null; act({ type: 'discard', card: id }); } }, selCard ? `Discard ${fmtCard(selCard)}` : 'Pick a card to discard');
  } else if (phase === 'play' || phase === 'trickEnd') {
    title = phase === 'trickEnd' ? `${name(v.lastTrick.winner)} win${v.lastTrick.winner === me ? '' : 's'} the trick` : mine ? 'Your play' : `${name(v.current)}'s turn`;
    sub = `Tricks: us ${sum(v, myTeam)} · them ${sum(v, 1 - myTeam)}`;
    if (mine) box = el('button', { class: 'btn wide ep-big', disabled: !selCard, onclick: () => { const id = S.sel; S.sel = null; act({ type: 'play', card: id }); } }, selCard ? `Play ${fmtCard(selCard)}` : 'Tap a lit card');
  } else if (phase === 'scored') {
    const r = v.result, us = r.by === myTeam;
    title = us ? `Your team scores ${r.pts}` : `They score ${r.pts}`;
    sub = r.kind === 'euchre' ? `Euchred! ${name(r.maker)}'s team took only ${r.won}.` : r.kind === 'march' ? 'All five tricks!' : r.kind === 'alone' ? 'Alone and all five tricks!' : `${r.won} tricks for the makers.`;
    const rdy = v.ready[me];
    box = el('div', {}, el('button', { class: 'btn wide ep-big', disabled: rdy, onclick: () => act({ type: 'next' }) }, rdy ? 'Waiting for the others…' : 'Next hand'),
      v.nextAt ? el('div', { class: 'muted', style: { textAlign: 'center', fontSize: '13px', marginTop: '6px' } }, 'Next hand in ', el('span', { 'data-ends': v.nextAt, 'data-fmt': 's' }, ''), 's') : null);
  }
  const sitting = v.sitOut === me ? el('div', { class: 'ep-note' }, 'You are sitting out: your partner went alone.') : null;
  put(app, header, scores, el('div', {}, el('h1', {}, title), el('div', { class: 'sub' }, sub)), trumpChip,
    phase === 'scored' ? null : trickTable(v, me, P, { w: 44, fs: 12 }), sitting, phase === 'scored' ? box : (phase === 'play' || phase === 'trickEnd' || phase === 'discard') ? el('div', { class: 'ep-dock' }, box, handNode) : el('div', { style: { display: 'contents' } }, box, handNode));
}
function sum(v, t) { return v.order.reduce((a, id) => a + (v.teams[id] === t ? v.tricks[id] : 0), 0); }
