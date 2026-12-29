// Gin Rummy — phone: sorted hand with deadwood, draw / discard / knock, layoffs.
import { el, morph, sfx } from '../net.js';
import { ensureCss, sortableRow, mergeOrder, cardNode, meldRow, fmtCard, handW } from './rummy-common.js';

const CSS = `
.gp-score { display: flex; gap: 8px; flex-shrink: 0; }
.gp-score > div { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: center; gap: 10px; padding: 0 10px; background: radial-gradient(ellipse at 50% 0%, #1d5f5e, #0b2c2e 80%); border: 2px solid rgba(205,178,122,.6); border-radius: 18px; }
.gp-score > div.me { border-color: #fff3c4; box-shadow: 0 0 0 2px rgba(var(--gold-rgb), .5); }
.gp-score b { font-family: var(--serif); font-weight: 400; color: #fff3da; font-size: 24px; line-height: 1.3; text-shadow: 0 0 8px rgba(127,242,230,.5); }
.gp-score span { min-width: 0; font-size: 13px; color: var(--mint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gp-head { flex-shrink: 0; } .gp-head h1 { margin: 0; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .gp-head .sub { margin: 0; font-size: 14px; line-height: 18px; min-height: 36px; }
.gp-mid { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 6px; }
.gp-table { display: flex; gap: 16px; justify-content: center; align-items: flex-start; align-self: center; background: radial-gradient(ellipse at 50% 30%, #1f6664, #0b2c2e 75%); border-radius: 40px; padding: 6px 26px; box-shadow: 0 0 0 3px #b9955a, 0 0 0 5px #1a1008, inset 0 0 26px rgba(0,0,0,.45); }
.gp-pile { display: flex; flex-direction: column; align-items: center; gap: 3px; border: 2px solid transparent; border-radius: 14px; background: none; padding: 4px 8px 2px; font-family: var(--serif); letter-spacing: .03em; color: #f3e9d2; font-size: 13px; min-height: 44px; }
.gp-pile.go { border-color: #7ff2e6; background: rgba(127,242,230,.12); box-shadow: 0 0 10px rgba(127,242,230,.4); }
.gp-pile:disabled { opacity: .7; }
.gp-table .pc-card.back { background: #f6edd6; }
.gp-table .pc-card.back .bk { background: repeating-linear-gradient(45deg, #0f5f5c 0 5px, #137a76 5px 10px); box-shadow: inset 0 0 0 2px #f3e9d2; font-size: 0; }
.gp-table .pc-card.back .bk::after { content: '♪'; font-size: calc(var(--pc-w) * .4); color: #f3e9d2; }
.gp-note { background: #fbf4e2; color: var(--ink); border: 3px double #b9955a; border-radius: 14px; padding: 4px 12px; font-size: 14px; line-height: 1.35; text-align: center; }
.gp-btns { flex-shrink: 0; display: flex; flex-direction: column; gap: 6px; min-height: 46px; justify-content: center; }
.gp-btns .row { display: flex; gap: 8px; } .gp-btns .row .btn { flex: 1; min-width: 0; }
.gp-big { height: 46px; flex-shrink: 0; padding-top: 0 !important; padding-bottom: 0 !important; font-family: var(--serif); font-weight: 400; font-size: 17px; line-height: 1.15; border-radius: 14px; }
.gp-sum { display: flex; flex-direction: column; gap: 6px; background: radial-gradient(ellipse at 50% 0%, #1d5f5e, #0b2c2e 85%); border: 2px solid rgba(205,178,122,.5); border-radius: 18px; padding: 8px 10px; }
.gp-sum .nm { font-family: var(--serif); font-size: 15px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px; }
.gp-sum .rc-melds { gap: 4px 8px; } .gp-sum .rc-grp { padding: 3px; }
.gp-hand { padding: 12px 6px 9px; background: linear-gradient(#0e3a3b, #071b1d); border-radius: 16px; box-shadow: inset 0 0 0 2px rgba(205,178,122,.4); }
.gp-hand .rc-it .tag { left: 2px; transform: none; }
.gp-hand .rc-it.sel { transform: translateY(-10px); }
.gp-bar { flex-shrink: 0; display: flex; gap: 8px; justify-content: center; align-items: center; min-height: 32px; }
.gp-neon { display: inline-flex; align-items: baseline; gap: 6px; font-family: var(--serif); font-size: 13px; letter-spacing: 2px; text-transform: uppercase; color: #cfeeea; padding: 1px 12px; border-radius: 12px; border: 2px solid rgba(127,242,230,.55); }
.gp-neon b { font-weight: 400; font-size: 22px; color: #eafffb; }
.gp-neon.lit { color: #eafffb; border-color: #7ff2e6; box-shadow: 0 0 10px rgba(127,242,230,.6), inset 0 0 8px rgba(127,242,230,.3); }
.gp-neon.lit b { color: #ffd9a8; }
`;
const S = { order: null, manual: false, sel: null, selKey: null, prev: null, fresh: new Set(), seen: null, pick: null };
let last = null;
const redraw = () => { if (last) { render(last.app, last.v, last.ctx); last.ctx.shell?.(); } };

export function resultText(v, name) {
  const r = v.result; if (!r) return '';
  const opp = (id) => v.order.find(i => i !== id);
  if (r.kind === 'draw') return 'The stock ran out. Nobody scores this hand.';
  if (r.kind === 'gin') return `${name(r.by)} went gin: 25 bonus + ${r.dw[opp(r.by)]} deadwood = ${r.delta[r.by]}.`;
  if (r.kind === 'undercut') return `Undercut! ${name(r.by)} had ${r.dw[r.by]} against the knock of ${r.dw[r.knocker]}: 25 + ${r.dw[r.knocker] - r.dw[r.by]} = ${r.delta[r.by]}.`;
  return `${name(r.by)} knocked with ${r.dw[r.by]} against ${r.dw[opp(r.by)]}: +${r.delta[r.by]}.`;
}

export function render(app, v, ctx) {
  ensureCss('gin-play-css', CSS);
  last = { app, v, ctx };
  const P = ctx.players, me = ctx.pid;
  const name = (id) => id === me ? 'You' : (P.get(id)?.name || '?');
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Gin Rummy'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `Hand ${v.handNo} · first to ${v.target}`));
  if (!v.order.includes(me)) { morph(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }
  const opp = v.order.find(i => i !== me);
  const gkey = `${v.order.join()}:${v.handNo}`;
  if (S.gkey !== gkey) { S.gkey = gkey; S.order = null; S.manual = false; S.sel = null; S.prev = null; S.fresh = new Set(); }

  // light feedback for new events
  const ev = v.lastEvent;
  if (ev && S.seen !== ev.seq) {
    if (S.seen !== null) {
      if (ev.by && ev.by !== me && (ev.kind === 'discard' || ev.kind === 'draw')) sfx.flip?.();
      if (ev.kind === 'knock' || ev.kind === 'gin') { sfx.chime(); try { navigator.vibrate?.([50, 40, 50]); } catch (_) {} }
      if (ev.kind === 'score') (v.result?.by === me ? sfx.chime() : sfx.splash?.());
    }
    S.seen = ev.seq;
  }

  const scores = el('div', { class: 'gp-score' }, [me, opp].map(id => el('div', { class: id === me ? 'me' : '' }, el('b', {}, v.scores[id]), el('span', {}, `${name(id)}${id === me ? '' : ''} · ${v.wins[id]} won`))));

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    morph(app, header, el('div', {}, el('h1', {}, r?.win ? 'You won!' : 'Game over'), el('div', { class: 'sub' }, v.resultNote)),
      el('div', { class: 'panel' }, v.results.map((x, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
        el('span', { class: 'swatch', style: { background: P.get(x.id)?.color } }), el('span', {}, name(x.id)),
        el('span', { class: 'muted', style: { fontSize: '12px', marginLeft: '8px' } }, `${v.final[x.id].line} + ${v.final[x.id].box} + ${v.final[x.id].game}`), el('b', { style: { marginLeft: 'auto' } }, x.score)))),
      el('div', { class: 'muted', style: { fontSize: '12px' } }, 'Hand points + 25 per hand won + game bonus'),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'ginrummy', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const act = (a) => ctx.act(a).catch(() => {});
  const mine = v.current === me;
  const phase = v.phase;
  const byId = new Map(v.hand.map(c => [c.id, c]));
  const autoIds = v.hand.map(c => c.id);

  // which cards are new since the last view
  const idsNow = new Set(autoIds);
  if (S.prev && autoIds.some(i => !S.prev.has(i))) S.fresh = new Set(autoIds.filter(i => !S.prev.has(i)));
  S.fresh = new Set([...S.fresh].filter(i => idsNow.has(i)));
  S.prev = idsNow;

  const ids = S.manual ? mergeOrder(S.order, autoIds) : autoIds;
  if (S.sel && !byId.has(S.sel)) S.sel = null;
  // pre-select the suggested discard
  const key = `${v.seq}:${phase}`;
  if (phase === 'discard' && mine && S.selKey !== key && !S.sel) S.sel = v.suggest;
  if (!(phase === 'discard' && mine)) S.sel = phase === 'layoff' ? S.sel : null;
  S.selKey = key;
  const meldOf = new Map(); v.melds.forEach((m, i) => m.forEach(id => meldOf.set(id, i)));
  const breaks = new Set(S.manual ? [] : v.melds.map(m => m[m.length - 1]));
  const lay = phase === 'layoff' && mine ? new Map(v.layoffs.map(l => [l.id, l.melds])) : null;
  const canKnockSel = phase === 'discard' && mine && S.sel && v.after[S.sel] <= 10 && S.sel !== v.takenId;

  const hw = handW(54);
  const hand = sortableRow(ids, (id) => {
    const c = byId.get(id);
    return el('div', {}, cardNode(c, { w: hw, small: true }), el('span', { class: `mk${meldOf.has(id) ? ' m' : ''}` }),
      phase === 'discard' && mine && id === v.suggest && S.sel !== id ? el('span', { class: 'tag' }, 'best') : null);
  }, {
    cls: 'gp-hand', fit: { w: hw, one: 6, max: 11 },
    itemCls: (id) => [S.sel === id ? 'sel' : '', breaks.has(id) ? 'brk' : '', S.fresh.has(id) && phase !== 'scored' ? 'new' : '', lay ? (lay.has(id) ? 'hot' : 'dim') : ''].join(' '),
    onOrder: (list) => { S.order = list; S.manual = true; redraw(); },
    onTap: (id) => {
      if (phase === 'discard' && mine) { S.sel = S.sel === id ? null : id; redraw(); }
      else if (lay) {
        const ms = lay.get(id); if (!ms) return;
        if (ms.length === 1) { act({ type: 'layoff', card: id, meld: ms[0] }); S.pick = null; S.sel = null; }
        else { S.sel = id; redraw(); }
      }
    },
  });

  // ---- status text
  const topCard = v.discardTop[v.discardTop.length - 1];
  let title, sub;
  if (phase === 'scored') { title = v.result?.kind === 'draw' ? 'Hand drawn' : `${name(v.result.by)} ${v.result.by === me ? 'win' : 'wins'} the hand`; sub = resultText(v, name); }
  else if (phase === 'layoff') {
    title = mine ? 'Lay off cards' : `${name(v.current)} is laying off`;
    sub = mine ? 'Tap a glowing card to add it to their melds, then press Done.' : `You knocked with ${v.reveal.dw[me]} deadwood. Wait for the count.`;
  } else if (phase === 'upcard') { title = mine ? 'Take the upcard?' : `${name(v.current)} decides…`; sub = mine ? `The first card is ${fmtCard(topCard)}. Take it or pass.` : 'Choosing whether to take the first card.'; }
  else if (phase === 'draw') { title = mine ? 'Your turn: draw' : `${name(v.current)}'s turn`; sub = mine ? (v.stockOnly ? 'Both passed, so draw from the stock.' : 'Draw from the stock or take the top discard.') : 'Hold tight.'; }
  else { title = mine ? 'Now discard' : `${name(v.current)}'s turn`; sub = mine ? 'Tap a card to throw away, or knock if you can.' : 'Hold tight.'; }

  // ---- table piles
  const piles = el('div', { class: 'gp-table' },
    el('button', { class: `gp-pile${mine && phase === 'draw' ? ' go' : ''}`, disabled: !(mine && phase === 'draw'), 'aria-label': 'Draw from the stock', onclick: () => { sfx.flip(); act({ type: 'drawStock' }); } },
      cardNode(null, { w: 46 }), mine && phase === 'draw' ? 'Draw stock' : `Stock · ${v.stock}`),
    el('button', { class: `gp-pile${mine && phase === 'draw' && !v.stockOnly ? ' go' : ''}`, disabled: !(mine && phase === 'draw' && !v.stockOnly), 'aria-label': 'Take the top discard', onclick: () => { sfx.flip(); act({ type: 'drawDiscard' }); } },
      topCard ? cardNode(topCard, { w: 46 }) : el('div', { style: { width: '46px', height: '64px' } }), mine && phase === 'draw' && !v.stockOnly ? 'Take this' : 'Discard'));

  // ---- reveal summary (layoff and scored)
  const sum = v.reveal ? el('div', { class: 'gp-sum' }, [v.reveal.by, v.order.find(i => i !== v.reveal.by)].filter(id => !(phase === 'layoff' && mine && id === me)).map(id => el('div', {},
    el('div', { class: 'nm' }, el('span', {}, name(id) + (id === v.reveal.by ? ' · knocked' : '')), el('span', { class: 'rc-chip' }, `${v.reveal.dw[id]} deadwood`)),
    meldRow(v.reveal.hands[id], { w: 28, laid: v.reveal.laid })))) : null;

  // ---- buttons
  let btns = null;
  if (phase === 'upcard' && mine) btns = el('div', { class: 'row' }, el('button', { class: 'btn gp-big', onclick: () => act({ type: 'take' }) }, `Take ${fmtCard(topCard)}`), el('button', { class: 'btn ghost gp-big', onclick: () => act({ type: 'pass' }) }, 'Pass'));
  else if (phase === 'discard' && mine) {
    const sc = S.sel ? byId.get(S.sel) : null;
    btns = el('div', { class: 'row' },
      el('button', { class: 'btn wide gp-big', disabled: !sc || S.sel === v.takenId, onclick: () => { const id = S.sel; S.sel = null; act({ type: 'discard', card: id }); } },
        !sc ? 'Pick a card to discard' : S.sel === v.takenId ? "Can't throw that one back" : `Discard ${fmtCard(sc)}`),
      canKnockSel ? el('button', { class: 'btn wide gp-big', style: { background: 'var(--mint)', color: 'var(--ink)' }, onclick: () => { const id = S.sel; S.sel = null; act({ type: 'knock', card: id }); } },
        v.after[S.sel] === 0 ? 'Go gin!' : `Knock with ${v.after[S.sel]}`) : null);
  } else if (phase === 'layoff' && mine) {
    const sel = S.sel && lay?.get(S.sel);
    btns = el('div', {},
      sel && sel.length > 1 ? el('div', { class: 'gp-note' }, `Where should ${fmtCard(byId.get(S.sel))} go?`, el('div', { class: 'row', style: { marginTop: '8px', flexWrap: 'wrap' } },
        sel.map(mi => el('button', { class: 'btn gp-big', onclick: () => { const id = S.sel; S.sel = null; act({ type: 'layoff', card: id, meld: mi }); } },
          v.reveal.hands[v.reveal.by].melds[mi].cards.map(fmtCard).join(' '))))) : null,
      el('div', { class: 'row' }, el('button', { class: 'btn ghost gp-big', disabled: !v.layoffs.length, onclick: () => act({ type: 'layoffAll' }) }, 'Lay off all'), el('button', { class: 'btn gp-big', onclick: () => act({ type: 'done' }) }, 'Done')));
  } else if (phase === 'scored') {
    const rdy = v.ready[me];
    btns = el('div', {}, el('button', { class: 'btn wide gp-big', disabled: rdy, onclick: () => act({ type: 'next' }) }, rdy ? 'Waiting for the other player…' : 'Next hand'),
      v.nextAt ? el('div', { class: 'muted', style: { textAlign: 'center', fontSize: '13px', marginTop: '6px' } }, 'Next hand starts in ', el('span', { 'data-ends': v.nextAt, 'data-fmt': 's' }, ''), 's') : null);
  }

  const dwChip = phase === 'scored' || phase === 'layoff' ? null : el('div', { class: 'gp-bar' },
    el('span', { class: `gp-neon${v.dw <= 10 ? ' lit' : ''}` }, 'Deadwood', el('b', {}, String(v.dw))),
    el('span', { class: 'rc-chip' }, `Them: ${v.counts[opp]}`),
    el('button', { class: 'rc-chip', style: { border: 'none', minHeight: '36px' }, onclick: () => { sfx.flip(); S.manual = false; S.order = null; redraw(); } }, 'Sort'));

  // the other player's last move takes the place of the hint
  if (ev && phase !== 'scored' && phase !== 'layoff' && ev.by && ev.by !== me && ['discard', 'draw', 'pass'].includes(ev.kind))
    sub = `${name(ev.by)} ${ev.kind === 'pass' ? 'passed' : ev.kind === 'discard' ? `discarded ${fmtCard(ev.card)}` : ev.from === 'discard' ? `took the ${fmtCard(ev.card)}` : 'drew from the stock'}. ${phase === 'draw' && mine ? 'Draw or take.' : ''}`;

  morph(app, el('div', { class: 'onescreen' }, header, scores,
    el('div', { class: 'gp-head' }, el('h1', {}, title), el('div', { class: 'sub' }, sub)),
    el('div', { class: 'gp-mid' }, phase === 'scored' || phase === 'layoff' ? sum : piles),
    phase === 'scored' ? null : hand, dwChip, el('div', { class: 'gp-btns' }, btns)));
}
