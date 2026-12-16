// Ten Steps — phone: your step panel, laydown helper, hits, discard.
import { el, put, sfx } from '../net.js';
import { ensureCss, sortableRow, mergeOrder } from './rummy-common.js';
import { CSS as TSCSS, tsCard, groupNode, groupTitle, NAME, stairs } from './tensteps-common.js';

const CSS = TSCSS + `
.tp-goal { background: var(--cream); color: var(--ink); border-radius: 18px; padding: 12px 14px; display: flex; flex-direction: column; gap: 6px; }
.tp-goal .k { font-size: 12px; font-weight: 800; letter-spacing: 1.4px; text-transform: uppercase; color: var(--gold-deep); }
.tp-goal .t { font-family: var(--serif); font-size: 24px; font-weight: 800; line-height: 1.15; }
.tp-dots { display: flex; gap: 4px; } .tp-dots i { flex: 1; height: 8px; border-radius: 4px; background: rgba(19,29,25,.15); } .tp-dots i.d { background: var(--mint); } .tp-dots i.n { background: var(--gold); }
.tp-ps { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 2px; }
.tp-p { flex: 0 0 auto; background: var(--panel); border-radius: 12px; padding: 6px 10px; font-size: 12px; line-height: 1.3; min-width: 78px; }
.tp-p.on { box-shadow: inset 0 0 0 2px var(--gold); } .tp-p b { display: block; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 96px; }
.tp-table { display: flex; gap: 8px 10px; flex-wrap: wrap; }
.tp-piles { display: flex; gap: 14px; justify-content: center; }
.tp-pile { display: flex; flex-direction: column; align-items: center; gap: 6px; border: 2px solid transparent; border-radius: 14px; background: none; padding: 6px 8px; color: var(--cream); font-size: 13px; font-weight: 700; min-height: 44px; }
.tp-pile.go { border-color: var(--gold); background: rgba(var(--gold-rgb), .14); } .tp-pile:disabled { opacity: .7; }
.tp-box { background: var(--panel); border-radius: 14px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
.tp-box .row { display: flex; gap: 8px; flex-wrap: wrap; } .tp-box .row .btn { flex: 1; min-width: 120px; }
.tp-big { height: 54px; font-size: 17px; }
.tp-note { background: var(--cream); color: var(--ink); border-radius: 14px; padding: 10px 14px; font-size: 15px; line-height: 1.35; }
.tp-slot { border: 2px dashed rgba(255,255,255,.25); background: none; color: var(--cream); border-radius: 12px; padding: 8px 10px; font-weight: 700; font-size: 14px; min-height: 44px; flex: 1; text-align: left; }
.tp-slot.on { border: 2px solid var(--gold); background: rgba(var(--gold-rgb), .14); }
.tp-hand .rc-row { gap: 14px 6px; }
.tp-goal { background: linear-gradient(#fff3dc, #ffd9a8); border: 4px solid #1a0b3a; border-radius: 22px; box-shadow: 0 5px 0 #130829; padding-top: 14px; }
.tp-goal .k { color: #c4561c; } .tp-goal .t { font-weight: 400; color: #2a0c00; font-size: 26px; }
.tp-goal .ts-stairs { margin-top: 10px; } .tp-goal .ts-stairs i { background: rgba(60,20,0,.14); } .tp-goal .ts-stairs i.d { background: linear-gradient(#6a2fb8, #4a1f90); box-shadow: inset 0 2px 0 rgba(255,255,255,.3); }
.tp-p { background: linear-gradient(#4a2a8a, #321a66); border: 2px solid #1a0b3a; border-radius: 14px; box-shadow: 0 3px 0 #130829; }
.tp-p.on { box-shadow: 0 0 0 3px var(--gold), 0 3px 0 #130829; }
.tp-box { background: linear-gradient(#4a2a8a, #321a66); border: 3px solid #1a0b3a; box-shadow: 0 4px 0 #130829; border-radius: 16px; }
.tp-note { background: #fff3dc; border: 3px solid #1a0b3a; box-shadow: 0 3px 0 #130829; }
.tp-big { font-family: var(--serif); font-weight: 400; font-size: 20px; border-radius: 16px; }
.tp-slot { border-color: rgba(255,207,168,.5); border-radius: 14px; } .tp-slot.on { border-color: var(--gold); }
.tp-pile { font-family: var(--serif); font-weight: 400; color: #ffcfa8; }
.tp-pile.go { border-color: var(--gold); box-shadow: 0 0 10px rgba(var(--gold-rgb), .4); }
`;
const S = { order: null, manual: false, sel: null, build: false, slot: 0, groups: [[], []], gkey: null, seen: null };
let last = null;
const redraw = () => last && render(last.app, last.v, last.ctx);
const cname = (c) => c.c === 'w' ? 'Wild' : c.c === 's' ? 'Skip' : `${NAME[c.c]} ${c.v}`;

export function render(app, v, ctx) {
  ensureCss('ts-play-css', CSS);
  last = { app, v, ctx };
  const P = ctx.players, me = ctx.pid;
  const name = (id) => id === me ? 'You' : (P.get(id)?.name || '?');
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Ten Steps'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `Hand ${v.handNo}`));
  if (!v.order.includes(me)) { put(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }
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
  const strip = el('div', { class: 'tp-ps' }, v.order.map(id => el('div', { class: `tp-p${id === v.current ? ' on' : ''}` },
    el('b', {}, name(id)), `Step ${Math.min(10, v.stepNo[id])}${v.laid[id] ? ' ✓' : ''}`, el('br'), `${v.counts[id]} cards · ${v.scores[id]}`, v.skipped[id] ? el('br') : null, v.skipped[id] ? 'misses a turn' : null)));

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    put(app, header, el('div', {}, el('h1', {}, r?.win ? 'You won!' : 'Game over'), el('div', { class: 'sub' }, v.resultNote)),
      el('div', { class: 'panel' }, v.results.map((x, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1), el('span', { class: 'swatch', style: { background: P.get(x.id)?.color } }), el('span', {}, name(x.id)), el('b', { style: { marginLeft: 'auto', fontSize: '13px' } }, x.label)))),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'tensteps', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const stepNo = v.stepNo[me];
  const goal = el('div', { class: 'tp-goal' }, el('div', { class: 'k' }, `Your step · ${stepNo} of 10${v.laid[me] ? ' · laid down' : ''}`), el('div', { class: 't' }, v.phaseText[stepNo - 1]),
    stairs(stepNo, { h: 46, color: P.get(me)?.color, cls: 'tp-dots' }));

  if (v.phase === 'scored') {
    const rdy = v.ready[me], res = v.result;
    put(app, header, strip, el('div', {}, el('h1', {}, res.out === me ? 'You went out!' : `${name(res.out)} went out`), el('div', { class: 'sub' }, 'Points for cards left in hand. Only players who laid down move up a step.')),
      el('div', { class: 'panel' }, v.order.map(id => el('div', { class: 'prow' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), el('span', {}, name(id)), el('span', { class: 'muted', style: { marginLeft: '8px', fontSize: '12px' } }, res.advanced[id] ? 'moves up' : 'stays'), el('b', { style: { marginLeft: 'auto' } }, `+${res.pts[id]} = ${v.scores[id]}`)))),
      goal,
      el('button', { class: 'btn wide tp-big', disabled: rdy, onclick: () => act({ type: 'next' }) }, rdy ? 'Waiting for the others…' : 'Next hand'),
      v.nextAt ? el('div', { class: 'muted', style: { textAlign: 'center', fontSize: '13px' } }, 'Next hand in ', el('span', { 'data-ends': v.nextAt, 'data-fmt': 's' }, ''), 's') : null);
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
  const table = v.table.length ? el('div', { class: 'tp-table' }, v.table.map(g => el('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } },
    el('span', { class: 'muted', style: { fontSize: '11px' } }, `${name(g.owner)} · ${groupTitle(g)}`),
    groupNode(g, { w: 34, extra: `${g.owner === me ? 'mine ' : ''}${hitIds.has(g.gid) ? 'hot' : ''}`, onTap: hitIds.has(g.gid) ? () => {
      const e = hitIds.get(g.gid), id = selCard.id; S.sel = null;
      act({ type: 'hit', card: id, group: g.gid, end: e[0] });
    } : null })))) : null;

  const top = v.discardTop;
  const piles = el('div', { class: 'tp-piles' },
    el('button', { class: `tp-pile${drawStep ? ' go' : ''}`, disabled: !drawStep, onclick: () => act({ type: 'draw', from: 'deck' }) }, tsCard({ c: 'b', v: 0 }, { w: 54 }), drawStep ? 'Draw' : `Deck · ${v.deck}`),
    el('button', { class: `tp-pile${drawStep && top && top.c !== 's' ? ' go' : ''}`, disabled: !(drawStep && top && top.c !== 's'), onclick: () => act({ type: 'draw', from: 'discard' }) },
      top ? tsCard(top, { w: 54 }) : el('div', { style: { width: '54px', height: '76px' } }), drawStep && top && top.c !== 's' ? 'Take this' : 'Discard'));

  const hand = sortableRow(ids, (id) => {
    const c = byId.get(id); const sl = S.build ? slotOf(id) : -1;
    return el('div', {}, tsCard(c, { w: 50 }), sl >= 0 ? el('span', { class: 'tag' }, String.fromCharCode(65 + sl)) : null);
  }, {
    cls: 'tp-hand',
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
  if (drawStep) box = el('div', { class: 'tp-note' }, 'Draw a card from the deck or take the top discard.');
  else if (playStep && !v.laid[me]) {
    const nSlots = phase.length;
    if (S.build) {
      box = el('div', { class: 'tp-box' }, el('div', { class: 'row' }, phase.map((p, i) => el('button', { class: `tp-slot${S.slot === i ? ' on' : ''}`, onclick: () => { S.slot = i; redraw(); } }, `${String.fromCharCode(65 + i)}: ${p}`, el('br'), el('span', { class: 'muted' }, `${S.groups[i].length} picked`)))),
        el('div', { class: 'muted', style: { fontSize: '13px' } }, 'Pick a group above, then tap its cards in your hand.'),
        el('div', { class: 'row' }, el('button', { class: 'btn ghost tp-big', onclick: () => { S.build = false; S.groups = [[], []]; redraw(); } }, 'Cancel'),
          el('button', { class: 'btn tp-big', disabled: S.groups.slice(0, nSlots).some(g => !g.length), onclick: () => { const g = S.groups.slice(0, nSlots); S.build = false; S.groups = [[], []]; act({ type: 'laydown', groups: g }); } }, 'Lay down')));
    } else if (v.hint) {
      box = el('div', { class: 'tp-box' }, el('div', { style: { fontWeight: 800 } }, 'You can complete your step!'),
        v.hint.map((g, i) => el('div', {}, el('div', { class: 'muted', style: { fontSize: '12px', marginBottom: '2px' } }, phase[i]), el('div', { class: 'ts-grp', style: { '--ov': '14px', width: 'fit-content' } }, g.map(id => tsCard(byId.get(id), { w: 34 }))))),
        el('div', { class: 'row' }, el('button', { class: 'btn tp-big', onclick: () => act({ type: 'laydown', groups: v.hint }) }, 'Lay it down'),
          el('button', { class: 'btn ghost tp-big', onclick: () => { S.build = true; S.slot = 0; S.groups = [[], []]; redraw(); } }, 'Pick my own')));
    } else box = el('div', { class: 'tp-note' }, `Not there yet: you need ${v.phaseText[stepNo - 1].toLowerCase()}. Keep drawing — wilds help.`,
      el('div', { style: { marginTop: '8px' } }, el('button', { class: 'btn ghost', style: { height: '44px' }, onclick: () => { S.build = true; S.slot = 0; S.groups = [[], []]; redraw(); } }, 'Try my own cards')));
  }
  let discard = null;
  if (playStep && !S.build) {
    if (!selCard) discard = el('div', { class: 'muted', style: { textAlign: 'center', fontSize: '14px' } }, v.laid[me] ? 'Tap a card to hit it on the table (glowing groups) or discard it.' : 'Tap a card to discard it when you are done.');
    else if (selCard.c === 's' && foes.length) discard = el('div', { class: 'tp-box' }, el('div', { style: { fontWeight: 700 } }, 'Skip who?'), el('div', { class: 'row' }, foes.map(f => el('button', { class: 'btn tp-big', onclick: () => { const id = S.sel; S.sel = null; act({ type: 'discard', card: id, target: f }); } }, name(f)))));
    else discard = el('button', { class: 'btn wide tp-big', onclick: () => { const id = S.sel; S.sel = null; act({ type: 'discard', card: id }); } }, `Discard ${cname(selCard)}`);
  }
  const hitNote = hitFor.length ? el('div', { class: 'tp-note' }, `Tap a glowing group to hit ${cname(selCard)} on it.`) : null;

  put(app, header, strip,
    el('div', {}, el('h1', {}, mine ? (drawStep ? 'Your turn: draw' : 'Your move') : `${name(v.current)}'s turn`), el('div', { class: 'sub' }, mine ? '' : 'Hold tight.')),
    goal, piles, table, hitNote, box, hand, discard);
}
