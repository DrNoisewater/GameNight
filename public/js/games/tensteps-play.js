// Ten Steps — phone: your step panel, laydown helper, hits, discard.
import { el, morph, sfx } from '../net.js';
import { ensureCss, sortableRow, mergeOrder, handW } from './rummy-common.js';
import { CSS as TSCSS, tsCard, groupNode, groupTitle, NAME, stairs } from './tensteps-common.js';

const CSS = TSCSS + `
.tp-goal { flex-shrink: 0; background: linear-gradient(#fff3dc, #ffd9a8); color: #2a0c00; border: 3px solid #1a0b3a; border-radius: 16px; box-shadow: 0 4px 0 #130829; padding: 6px 12px 8px; display: flex; flex-direction: column; gap: 3px; }
.tp-goal .k { font-size: 13px; font-weight: 800; letter-spacing: 1.2px; text-transform: uppercase; color: #a3470f; }
.tp-goal .t { font-family: var(--serif); font-size: 19px; line-height: 1.15; }
.tp-goal .ts-stairs { margin-top: 6px; } .tp-goal .ts-stairs i { background: rgba(60,20,0,.14); } .tp-goal .ts-stairs i.d { background: linear-gradient(#6a2fb8, #4a1f90); box-shadow: inset 0 2px 0 rgba(255,255,255,.3); }
.tp-ps { flex-shrink: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; }
.tp-p { min-width: 0; display: flex; align-items: center; gap: 5px; background: linear-gradient(#4a2a8a, #321a66); border: 2px solid #1a0b3a; border-radius: 10px; padding: 2px 6px; font-size: 13px; line-height: 18px; white-space: nowrap; }
.tp-p b { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.tp-p.on { box-shadow: 0 0 0 2px var(--gold); } .tp-p.skip { opacity: .55; text-decoration: line-through; }
.tp-head { flex-shrink: 0; } .tp-head h1 { margin: 0; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tp-mid { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 8px; }
.tp-table { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; }
.tp-table .ts-grp { padding: 4px 4px 9px; border-radius: 9px; } .tp-table .ts-grp.mine { box-shadow: inset 0 0 0 2px var(--gold); } .tp-table .ts-grp.hot { box-shadow: 0 0 0 3px var(--mint); }
.tp-table .ts-card .as { font-size: 10px; bottom: -7px; padding: 0 3px; }
.tp-piles { display: flex; gap: 28px; justify-content: center; }
.tp-pile { display: flex; flex-direction: column; align-items: center; gap: 4px; border: 2px solid transparent; border-radius: 14px; background: none; padding: 5px 8px 3px; font-family: var(--serif); color: #ffcfa8; font-size: 14px; min-height: 44px; }
.tp-pile.go { border-color: var(--gold); background: rgba(var(--gold-rgb), .14); } .tp-pile:disabled { opacity: .7; }
.tp-box { background: linear-gradient(#4a2a8a, #321a66); border: 3px solid #1a0b3a; box-shadow: 0 4px 0 #130829; border-radius: 16px; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; flex-shrink: 0; }
.tp-box .row { display: flex; gap: 8px; } .tp-box .row .btn { flex: 1; min-width: 0; }
.tp-three { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.tp-three .btn { min-width: 0; padding: 0 4px !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tp-groups { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
.tp-big { height: 44px; flex-shrink: 0; padding-top: 0 !important; padding-bottom: 0 !important; font-family: var(--serif); font-weight: 400; font-size: 18px; border-radius: 14px; }
.tp-note { background: #fff3dc; color: #2a0c00; border: 3px solid #1a0b3a; box-shadow: 0 3px 0 #130829; border-radius: 14px; padding: 6px 12px; font-size: 14px; line-height: 1.3; text-align: center; flex-shrink: 0; }
.tp-slot { border: 2px dashed rgba(255,207,168,.5); background: none; color: var(--cream); border-radius: 12px; padding: 4px 8px; font-weight: 700; font-size: 14px; min-height: 44px; flex: 1; text-align: left; }
.tp-slot.on { border: 2px solid var(--gold); background: rgba(var(--gold-rgb), .14); }
.tp-act { flex-shrink: 0; min-height: 44px; display: flex; flex-direction: column; justify-content: center; }
.tp-act .muted { text-align: center; font-size: 14px; line-height: 1.3; }
.tp-hand .rc-it .tag { top: -9px; }
.tp-hand .rc-it.sel .ts-card { box-shadow: 0 0 0 3px var(--gold), 0 8px 14px rgba(0,0,0,.4); }
.tp-hand .rc-it.hot .ts-card { box-shadow: 0 0 0 3px var(--mint); }
.tp-res .prow { padding: 3px 0; }
`;
const S = { order: null, manual: false, sel: null, build: false, slot: 0, groups: [[], []], gkey: null, seen: null };
let last = null;
const redraw = () => { if (last) { render(last.app, last.v, last.ctx); last.ctx.shell?.(); } };
const cname = (c) => c.c === 'w' ? 'Wild' : c.c === 's' ? 'Skip' : `${NAME[c.c]} ${c.v}`;

export function render(app, v, ctx) {
  ensureCss('ts-play-css', CSS);
  last = { app, v, ctx };
  const P = ctx.players, me = ctx.pid;
  const name = (id) => id === me ? 'You' : (P.get(id)?.name || '?');
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Ten Steps'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `Hand ${v.handNo}`));
  if (!v.order.includes(me)) { morph(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }
  const gkey = `${v.order.join()}:${v.handNo}`;
  if (S.gkey !== gkey) { Object.assign(S, { gkey, order: null, manual: false, sel: null, build: false, slot: 0, groups: [[], []] }); }
  const act = (a) => ctx.act(a).catch(() => {});

  const ev = v.lastEvent;
  if (ev && S.seen !== ev.seq) {
    if (S.seen !== null) {
      if (ev.kind === 'laydown' || ev.kind === 'out') sfx.chime();
      else if (ev.by && ev.by !== me) sfx.flip?.();
      if (ev.kind === 'discard' && ev.target === me) { try { navigator.vibrate?.([80, 40, 80]); } catch (_) {} sfx.splash?.(); }
    }
    S.seen = ev.seq;
  }
  const strip = el('div', { class: 'tp-ps' }, v.order.map(id => el('div', { class: `tp-p${id === v.current ? ' on' : ''}${v.skipped[id] ? ' skip' : ''}`, 'aria-label': `${name(id)}: step ${Math.min(10, v.stepNo[id])}, ${v.counts[id]} cards` },
    el('b', {}, name(id)), el('span', { class: 'muted' }, `${v.laid[id] ? '✓' : 'S'}${Math.min(10, v.stepNo[id])}·${v.counts[id]}`))));

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    morph(app, header, el('div', {}, el('h1', {}, r?.win ? 'You won!' : 'Game over'), el('div', { class: 'sub' }, v.resultNote)),
      el('div', { class: 'panel' }, v.results.map((x, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1), el('span', { class: 'swatch', style: { background: P.get(x.id)?.color } }), el('span', {}, name(x.id)), el('b', { style: { marginLeft: 'auto', fontSize: '13px' } }, x.label)))),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'tensteps', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const stepNo = v.stepNo[me];
  const goal = el('div', { class: 'tp-goal' }, el('div', { class: 'k' }, `Your step · ${stepNo} of 10${v.laid[me] ? ' · done' : ''}`), el('div', { class: 't' }, v.phaseText[stepNo - 1]),
    stairs(stepNo, { h: 20, color: P.get(me)?.color }));

  if (v.phase === 'scored') {
    const rdy = v.ready[me], res = v.result;
    morph(app, el('div', { class: 'onescreen' }, header,
      el('div', { class: 'tp-head' }, el('h1', {}, res.out === me ? 'You went out!' : `${name(res.out)} went out`), el('div', { class: 'sub' }, 'Cards left in hand add points. Laid down? Move up.')),
      el('div', { class: 'tp-mid' }, el('div', { class: 'panel tp-res' }, v.order.map(id => el('div', { class: 'prow' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), el('span', {}, name(id)), el('span', { class: 'muted', style: { marginLeft: '8px', fontSize: '13px' } }, res.advanced[id] ? 'moves up' : 'stays'), el('b', { style: { marginLeft: 'auto' } }, `+${res.pts[id]} = ${v.scores[id]}`))))),
      el('button', { class: 'btn wide tp-big', disabled: rdy, onclick: () => act({ type: 'next' }) }, rdy ? 'Waiting for the others…' : 'Next hand'),
      v.nextAt ? el('div', { class: 'muted', style: { textAlign: 'center', fontSize: '13px' } }, 'Next hand in ', el('span', { 'data-ends': v.nextAt, 'data-fmt': 's' }, ''), 's') : null));
    return;
  }

  const mine = v.current === me, drawStep = mine && v.step === 'draw', playStep = mine && v.step === 'play';
  const byId = new Map(v.hand.map(c => [c.id, c]));
  const autoIds = v.hand.map(c => c.id);
  const ids = S.manual ? mergeOrder(S.order, autoIds) : autoIds;
  if (S.sel && !byId.has(S.sel)) S.sel = null;
  S.groups = S.groups.map(g => g.filter(i => byId.has(i)));
  if (!playStep) { S.sel = null; S.build = false; }
  const selCard = S.sel ? byId.get(S.sel) : null;
  const slotOf = (id) => S.groups.findIndex(g => g.includes(id));
  const phase = v.phaseText[stepNo - 1].split(' + ');
  const hitFor = selCard && playStep && v.laid[me] ? (v.hits[selCard.id] || []) : [];

  // table of laid groups
  const hitIds = new Map(hitFor.map(h => [h.g, h.e]));
  // Only needed on the phone when I can hit; the TV shows it the rest of the time.
  const gw = v.table.length > 7 ? 22 : 28;
  const table = playStep && v.laid[me] && v.table.length ? el('div', { class: 'tp-table' }, v.table.map(g => groupNode(g, { w: gw, ov: Math.round(gw * .45), extra: `${g.owner === me ? 'mine ' : ''}${hitIds.has(g.gid) ? 'hot' : ''}`, onTap: hitIds.has(g.gid) ? () => {
      const e = hitIds.get(g.gid), id = selCard.id; S.sel = null;
      act({ type: 'hit', card: id, group: g.gid, end: e[0] });
    } : null }))) : null;

  const top = v.discardTop;
  const piles = el('div', { class: 'tp-piles' },
    el('button', { class: `tp-pile${drawStep ? ' go' : ''}`, disabled: !drawStep, onclick: () => act({ type: 'draw', from: 'deck' }) }, tsCard({ c: 'b', v: 0 }, { w: 48 }), drawStep ? 'Draw' : `Deck · ${v.deck}`),
    el('button', { class: `tp-pile${drawStep && top && top.c !== 's' ? ' go' : ''}`, disabled: !(drawStep && top && top.c !== 's'), onclick: () => act({ type: 'draw', from: 'discard' }) },
      top ? tsCard(top, { w: 48 }) : el('div', { style: { width: '48px', height: '67px' } }), drawStep && top && top.c !== 's' ? 'Take this' : 'Discard'));

  const hw = handW(52);
  const hand = sortableRow(ids, (id) => {
    const c = byId.get(id); const sl = S.build ? slotOf(id) : -1;
    return el('div', {}, tsCard(c, { w: hw }), sl >= 0 ? el('span', { class: 'tag' }, String.fromCharCode(65 + sl)) : null);
  }, {
    cls: 'tp-hand', fit: { w: hw, one: 6, max: 11 },
    itemCls: (id) => `${S.sel === id && !S.build ? 'sel' : ''} ${S.build && slotOf(id) >= 0 ? 'hot' : ''}`,
    onOrder: (l) => { S.order = l; S.manual = true; redraw(); },
    onTap: (id) => {
      if (!playStep) return;
      if (S.build) { const had = slotOf(id); S.groups = S.groups.map(g => g.filter(i => i !== id)); if (had !== S.slot) S.groups[S.slot].push(id); redraw(); }
      else { S.sel = S.sel === id ? null : id; redraw(); }
    },
  });

  // action area
  let box = null;
  const foes = v.order.filter(i => i !== me && !v.skipped[i]);
  if (playStep && !v.laid[me]) {
    const nSlots = phase.length;
    if (S.build) {
      box = el('div', { class: 'tp-box' }, el('div', { class: 'row' }, phase.map((p, i) => el('button', { class: `tp-slot${S.slot === i ? ' on' : ''}`, onclick: () => { S.slot = i; redraw(); } }, `${String.fromCharCode(65 + i)}: ${p}`, el('br'), el('span', { class: 'muted' }, `${S.groups[i].length} picked`)))),
        el('div', { class: 'muted', style: { fontSize: '13px', textAlign: 'center' } }, 'Pick a group, then tap its cards.'),
        el('div', { class: 'row' }, el('button', { class: 'btn ghost tp-big', onclick: () => { S.build = false; S.groups = [[], []]; redraw(); } }, 'Cancel'),
          el('button', { class: 'btn tp-big', disabled: S.groups.slice(0, nSlots).some(g => !g.length), onclick: () => { const g = S.groups.slice(0, nSlots); S.build = false; S.groups = [[], []]; act({ type: 'laydown', groups: g }); } }, 'Lay down')));
    } else if (v.hint) {
      box = el('div', { class: 'tp-box' }, el('div', { style: { fontWeight: 800, textAlign: 'center' } }, 'You can complete your step!'),
        el('div', { class: 'tp-groups' }, v.hint.map(g => el('div', { class: 'ts-grp', style: { '--ov': '15px', padding: '4px' } }, g.map(id => tsCard(byId.get(id), { w: 28 }))))),
        el('div', { class: 'row' }, el('button', { class: 'btn tp-big', onclick: () => act({ type: 'laydown', groups: v.hint }) }, 'Lay it down'),
          el('button', { class: 'btn ghost tp-big', onclick: () => { S.build = true; S.slot = 0; S.groups = [[], []]; redraw(); } }, 'Pick my own')));
    } else box = el('div', { class: 'tp-note' }, 'Not there yet. Keep drawing: wilds help.',
      el('div', { style: { marginTop: '4px' } }, el('button', { class: 'btn ghost', style: { height: '40px', padding: '0 14px', color: '#2a0c00', fontSize: '15px' }, onclick: () => { S.build = true; S.slot = 0; S.groups = [[], []]; redraw(); } }, 'Try my own cards')));
  }
  let discard = null;
  if (playStep && !S.build) {
    if (!selCard) discard = el('div', { class: 'muted' }, v.laid[me] ? 'Tap a card: hit it on a glowing group, or discard it.' : 'Tap a card to discard it when you are done.');
    else if (selCard.c === 's' && foes.length) discard = el('div', { class: 'tp-box' }, el('div', { style: { fontWeight: 700 } }, 'Skip who?'), el('div', { class: 'tp-three' }, foes.map(f => el('button', { class: 'btn tp-big', onclick: () => { const id = S.sel; S.sel = null; act({ type: 'discard', card: id, target: f }); } }, name(f)))));
    else discard = el('button', { class: 'btn wide tp-big', onclick: () => { const id = S.sel; S.sel = null; act({ type: 'discard', card: id }); } }, `Discard ${cname(selCard)}`);
  }
  const skipping = !!(selCard && selCard.c === 's' && foes.length && playStep && !S.build);
  if (skipping) box = null;
  const act2 = drawStep ? el('div', { class: 'muted' }, 'Draw from the deck or take the top discard.')
    : discard || (mine ? null : el('div', { class: 'muted' }, 'Hold tight. Watch the TV.'));

  morph(app, el('div', { class: 'onescreen' }, header, strip,
    el('div', { class: 'tp-head' }, el('h1', {}, mine ? (drawStep ? 'Your turn: draw' : 'Your move') : `${name(v.current)}'s turn`)),
    (v.laid[me] && playStep) || skipping || S.build ? null : goal,
    el('div', { class: 'tp-mid' }, playStep ? [table, box] : piles),
    el('div', { class: 'tp-act' }, S.build ? null : act2), hand));
}
