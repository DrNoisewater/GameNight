// Deal Night — phone: your hand, tap a card for options, pay picker, and the Not Today! prompt.
import { el, put, sfx } from '../net.js';
import { CSS, cardNode, setTile, describe, waiting, isLight } from './dealnight-common.js';

const css = CSS + `
.dnp { display: flex; flex-direction: column; gap: 12px; padding-bottom: 6px; }
.dnp .pill { display: inline-flex; align-items: center; gap: 6px; background: rgba(255,255,255,.1); border-radius: 999px; padding: 6px 12px; font-size: 14px; font-weight: 700; }
.dnp .pill i { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--gold); } .dnp .pill i.on { background: var(--gold); }
.dnp-status { font-family: var(--serif); font-size: 26px; font-weight: 700; line-height: 1.1; }
.dnp-say { background: var(--cream); color: var(--ink); border-radius: 14px; padding: 10px 12px; font-size: 15px; line-height: 1.3; font-weight: 600; }
.dnp-say small { display: block; font-weight: 500; color: var(--ink-soft); }
.dnp-wait { background: rgba(228,87,74,.18); border: 1.5px solid #e4574a; border-radius: 14px; padding: 10px 12px; font-size: 15px; font-weight: 600; display: flex; align-items: center; gap: 10px; }
.dnp-wait .t { margin-left: auto; font-family: var(--serif); font-weight: 800; }
.dnp-opp { background: var(--panel); border-radius: 14px; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; }
.dnp-opp.on { box-shadow: 0 0 0 2px var(--gold); }
.dnp-opp .hd { display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 15px; }
.dnp-opp .hd span.s { margin-left: auto; font-size: 13px; color: var(--mint); font-weight: 600; }
.dnp-sets { display: flex; flex-wrap: wrap; gap: 6px; }
.dnp-sets button { border: none; background: none; padding: 0; color: inherit; font: inherit; }
.dnp-dock { position: sticky; bottom: 0; margin: 0 -14px; padding: 10px 14px calc(10px + env(safe-area-inset-bottom)); background: linear-gradient(180deg, rgba(8,20,15,0), rgba(8,20,15,.96) 18%); display: flex; flex-direction: column; gap: 8px; z-index: 5; }
.dnp-hand { display: flex; gap: 8px; overflow-x: auto; padding: 12px 4px 6px; -webkit-overflow-scrolling: touch; scroll-snap-type: x proximity; }
.dnp-hand > button { border: none; background: none; padding: 0; scroll-snap-align: start; border-radius: 10px; transition: transform .12s; flex: 0 0 auto; min-width: 44px; }
.dnp-hand > button.on { transform: translateY(-10px); }
.dnp-hand > button.on .dn-card { box-shadow: 0 0 0 3px var(--gold), 0 8px 14px rgba(0,0,0,.4); }
.dnp-hand.dim > button { opacity: .6; }
.dnp-ov { position: fixed; inset: 0; z-index: 50; background: rgba(4,10,8,.74); display: flex; align-items: flex-end; justify-content: center; }
.dnp-ov.mid { align-items: center; }
.dnp-sheet { width: 100%; max-width: 480px; max-height: 88vh; overflow-y: auto; background: #12281f; border-radius: 22px 22px 0 0; padding: 16px 16px calc(18px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 10px; box-shadow: 0 -10px 40px rgba(0,0,0,.5); animation: dnup .2s ease; }
.dnp-ov.mid .dnp-sheet { border-radius: 22px; margin: 16px; width: auto; }
@keyframes dnup { from { transform: translateY(30px); opacity: 0; } }
.dnp-sheet h2 { margin: 0; font-family: var(--serif); font-size: 21px; }
.dnp-sheet .sub { color: var(--mint); font-size: 14px; margin-top: -6px; }
.dnp-top { display: flex; gap: 14px; align-items: center; }
.dnp-opt { min-height: 50px; border-radius: 14px; border: 2px solid transparent; background: rgba(255,255,255,.08); color: var(--cream); font-size: 16px; font-weight: 700; padding: 8px 14px; display: flex; align-items: center; gap: 10px; text-align: left; width: 100%; }
.dnp-opt:disabled { opacity: .4; }
.dnp-opt.pri { background: var(--gold); color: var(--ink); }
.dnp-opt .dot { width: 22px; height: 22px; border-radius: 6px; flex-shrink: 0; box-shadow: inset 0 0 0 2px rgba(0,0,0,.25); }
.dnp-opt .r { margin-left: auto; font-size: 14px; opacity: .8; }
.dnp-opt.on { border-color: var(--gold); background: rgba(244,185,66,.2); }
.dnp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 8px; }
.dnp-pick { border: 2px solid transparent; background: rgba(255,255,255,.06); border-radius: 12px; padding: 6px; display: flex; flex-direction: column; align-items: center; gap: 4px; color: var(--cream); font-size: 12px; min-height: 44px; }
.dnp-pick.on { border-color: var(--gold); background: rgba(244,185,66,.22); }
.dnp-pick .sm { font-size: 11px; opacity: .8; }
.dnp-tot { font-family: var(--serif); font-size: 26px; font-weight: 800; }
.dnp-tot.ok { color: var(--gold); }
.dnp-sec { font-size: 12px; letter-spacing: 1.4px; text-transform: uppercase; color: var(--gold); font-weight: 700; margin-top: 4px; }
`;
function ensureCss() { if (!document.getElementById('dn-play-css')) document.head.append(el('style', { id: 'dn-play-css' }, css)); }

const S = { sel: null, pay: new Set(), disc: new Set(), seen: null, promptKey: null, discard: false, key: null };
let last = null;
const redraw = () => last && render(last.app, last.v, last.ctx);

export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  const P = ctx.players, m = v.meta, me = ctx.pid;
  const name = id => id === me ? 'You' : (P.get(id)?.name || '?');
  const nm = id => P.get(id)?.name || '?';
  const header = el('div', { class: 'bar', style: { justifyContent: 'space-between' } }, el('span', { class: 'eyebrow' }, 'Deal Night'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `Deck ${v.deck}`));
  if (!v.order.includes(me)) { put(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }

  const ev = v.lastEvent;
  if (ev && S.seen !== ev.seq) {
    if (S.seen !== null) {
      if (ev.kind === 'nope' || ev.kind === 'blocked') sfx.splash(); else if (ev.kind === 'win') sfx.chime(); else sfx.flip();
      if (ev.target === me || ev.against === me) { try { navigator.vibrate && navigator.vibrate([60, 40, 60]); } catch (e) {} }
    }
    S.seen = ev.seq;
  }

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    put(app, header,
      el('div', {}, el('h1', {}, r && r.win ? 'You won!' : 'Game over'), el('div', { class: 'sub' }, v.resultNote || `${nm(v.results[0].id)} won with ${v.results[0].label}.`)),
      el('div', { class: 'panel' }, v.results.map((x, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
        el('span', { class: 'swatch', style: { background: P.get(x.id)?.color } }), el('span', {}, nm(x.id)), el('b', { style: { marginLeft: 'auto' } }, x.label)))),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'dealnight', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const pend = v.pend;
  const mine = v.current === me && !pend;
  const hand = [...v.hand].sort((a, b) => ({ p: 0, w: 1, a: 2, m: 3 }[a.k] - { p: 0, w: 1, a: 2, m: 3 }[b.k]) || (a.c || '').localeCompare(b.c || '') || a.v - b.v);
  if (S.sel && (!mine || !hand.some(c => c.id === S.sel.card))) S.sel = null;
  if (!mine) { S.discard = false; }
  const act = (a) => { S.sel = null; S.discard = false; ctx.act(a).catch(() => {}); redraw(); };
  const play = (card, rest) => act({ type: 'play', card: card.id, ...rest });
  const left = v.maxPlays - v.plays;

  // ---- main page ----
  const say = describe(ev, nm, m, me), wait = waiting(pend, nm, m, me);
  const opps = v.order.filter(id => id !== me);
  const status = pend && pend.cur ? (pend.cur === me ? 'You owe a payment' : `${nm(v.current)}'s action`) : mine ? 'Your turn' : `${nm(v.current)}'s turn`;
  const myWild = (s) => mine ? s.cards.filter(c => c.k === 'w') : [];
  const page = el('div', { class: 'dnp' },
    el('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } }, el('div', { class: 'dnp-status' }, status),
      el('span', { class: 'pill', style: { marginLeft: 'auto' } }, Array.from({ length: v.maxPlays }, (_, i) => el('i', { class: i < v.plays ? 'on' : '' })), `${v.plays}/${v.maxPlays}`)),
    say ? el('div', { class: 'dnp-say' }, say.big, say.small ? el('small', {}, say.small) : null) : null,
    wait ? el('div', { class: 'dnp-wait' }, el('span', {}, wait.text), wait.ends ? el('span', { class: 't', 'data-ends': wait.ends, 'data-fmt': 's' }, '') : null) : null,
    opps.map(id => el('div', { class: `dnp-opp${id === v.current ? ' on' : ''}` },
      el('div', { class: 'hd' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), nm(id), el('span', { class: 's' }, `${v.full[id]}/${m.win} sets · bank ${v.bankTotal[id]}M · ${v.counts[id]} cards`)),
      v.table[id].length ? el('div', { class: 'dnp-sets' }, v.table[id].map(s => setTile(s, m, { scale: .72 }))) : null)),
    el('div', { class: `dnp-opp${v.current === me ? ' on' : ''}` },
      el('div', { class: 'hd' }, el('span', { class: 'swatch', style: { background: P.get(me)?.color } }), 'Your table', el('span', { class: 's' }, `${v.full[me]}/${m.win} sets · bank ${v.bankTotal[me]}M`)),
      v.table[me].length ? el('div', { class: 'dnp-sets' }, v.table[me].map(s => el('button', { disabled: !myWild(s).length, onclick: () => { S.sel = { card: myWild(s)[0].id, move: true }; redraw(); } }, setTile(s, m, { scale: .9 })))) : el('div', { class: 'muted', style: { fontSize: '14px' } }, 'Properties you play appear here.')),
  );

  const dock = el('div', { class: 'dnp-dock' },
    el('div', { class: `dnp-hand${mine ? '' : ' dim'}` }, hand.map(c => el('button', { class: S.sel && S.sel.card === c.id && !S.sel.move ? 'on' : '', 'aria-label': 'card', onclick: () => { if (!mine) return; S.sel = S.sel && S.sel.card === c.id ? null : { card: c.id }; redraw(); } }, cardNode(c, m, { w: 92 })))),
    mine ? el('button', { class: 'btn wide', style: { height: '54px', fontSize: '18px' }, onclick: () => {
      if (hand.length > m.handLimit) { S.discard = true; S.disc = new Set(); redraw(); } else act({ type: 'end' });
    } }, `End turn · ${v.plays}/${v.maxPlays} played${hand.length > m.handLimit ? ` · discard ${hand.length - m.handLimit}` : ''}`) : null);

  // ---- sheets ----
  function head(card, title, sub) {
    return [el('div', { class: 'dnp-top' }, cardNode(card, m, { w: 78 }), el('div', {}, el('h2', {}, title), sub ? el('div', { class: 'sub' }, sub) : null))];
  }
  function cancel() { return el('button', { class: 'btn ghost wide', onclick: () => { S.sel = null; redraw(); } }, 'Cancel'); }
  function shell(...kids) { return el('div', { class: 'dnp-ov', onclick: (e) => { if (e.target.classList.contains('dnp-ov')) { S.sel = null; redraw(); } } }, el('div', { class: 'dnp-sheet' }, kids.flat())); }
  const dot = (c) => el('span', { class: 'dot', style: { background: m.colors[c].hex } });
  const cardsOf = (id, pred) => { const out = []; for (const s of v.table[id]) if (pred(s)) for (const c of s.cards) out.push({ s, c }); return out; };
  const notFull = (s) => !(s.cards.length >= m.colors[s.color].size && s.cards.some(c => c.k === 'p'));
  const isFullSet = (s) => !notFull(s);
  const pickCard = ({ s, c }, on, click) => el('button', { class: `dnp-pick${on ? ' on' : ''}`, onclick: click }, cardNode(c, m, { w: 56 }), el('span', { class: 'sm' }, m.colors[s.color].name));
  const targetChips = (cb, filter = () => true) => el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px' } }, opps.filter(filter).map(id => el('button', { class: 'dnp-opt', style: { width: 'auto' }, onclick: () => cb(id) }, el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), nm(id), el('span', { class: 'r' }, `${v.bankTotal[id]}M`))));

  function sheet() {
    const sel = S.sel;
    if (sel.move) {
      const c = v.table[me].flatMap(s => s.cards).find(x => x.id === sel.card); if (!c) { S.sel = null; return null; }
      const cur = v.table[me].find(s => s.cards.some(x => x.id === c.id)).color;
      return shell(head(c, 'Move wildcard', 'Free: does not use a play.'), el('div', { class: 'dnp-sec' }, 'Move to'),
        c.cs.filter(x => x !== cur).map(x => el('button', { class: 'dnp-opt', onclick: () => act({ type: 'move', card: c.id, color: x }) }, dot(x), m.colors[x].name)), cancel());
    }
    const card = hand.find(c => c.id === sel.card);
    const canPlay = left > 0;
    const bank = card.k !== 'p' && card.k !== 'w' ? el('button', { class: 'dnp-opt', disabled: !canPlay, onclick: () => play(card, { as: 'bank' }) }, card.k === 'm' ? `Add to bank (${card.v}M)` : `Bank as money (${card.v}M)`) : null;
    if (card.k === 'm') return shell(head(card, `${card.v}M`, 'Money goes to your bank.'), el('button', { class: 'dnp-opt pri', disabled: !canPlay, onclick: () => play(card, { as: 'bank' }) }, `Add to bank (${card.v}M)`), cancel());
    if (card.k === 'p') return shell(head(card, m.colors[card.c].name, `Set of ${m.colors[card.c].size}`), el('button', { class: 'dnp-opt pri', disabled: !canPlay, onclick: () => play(card, { as: 'prop' }) }, dot(card.c), 'Play to my table'), cancel());
    if (card.k === 'w') return shell(head(card, card.any ? 'Any-district wildcard' : 'Wildcard', 'Pick the district. You can move it later on your turn.'),
      card.cs.map(x => el('button', { class: 'dnp-opt', disabled: !canPlay, onclick: () => play(card, { as: 'prop', color: x }) }, dot(x), m.colors[x].name, el('span', { class: 'r' }, `${v.table[me].filter(s => s.color === x).reduce((a, s) => a + s.cards.length, 0)} owned`))), cancel());
    const A = m.actions[card.a], t = head(card, A.name, A.text), step = sel.step || 'start';
    const back = () => { S.sel = { card: card.id }; redraw(); };
    const set = (patch) => { S.sel = { ...sel, ...patch }; redraw(); };
    const nothing = (txt) => el('div', { class: 'muted' }, txt);
    switch (card.a) {
      case 'collect': case 'party': return shell(t, el('button', { class: 'dnp-opt pri', disabled: !canPlay, onclick: () => play(card, { as: 'action' }) }, card.a === 'collect' ? 'Play: draw 2' : 'Play: everyone pays 2M'), bank, cancel());
      case 'nope': return shell(t, el('div', { class: 'muted' }, 'Keep it to cancel an action someone plays against you.'), bank, cancel());
      case 'double': return shell(t, el('div', { class: 'muted' }, 'Choose a Rent card, then add Double Up there.'), bank, cancel());
      case 'payday': return shell(t, el('div', { class: 'dnp-sec' }, 'Who pays 5M?'), targetChips(id => play(card, { as: 'action', target: id })), bank, cancel());
      case 'swipe': {
        const list = opps.flatMap(id => cardsOf(id, notFull).map(x => ({ ...x, id })));
        return shell(t, el('div', { class: 'dnp-sec' }, 'Steal which property?'), list.length ? opps.map(id => { const ls = list.filter(x => x.id === id); return ls.length ? [el('div', { class: 'sub' }, nm(id)), el('div', { class: 'dnp-grid' }, ls.map(x => pickCard(x, false, () => play(card, { as: 'action', target: id, theirs: x.c.id }))))] : null; }) : nothing('Nobody has a property outside a full set.'), bank, cancel());
      }
      case 'swap': {
        const mineList = cardsOf(me, notFull);
        if (step === 'start') return shell(t, el('div', { class: 'dnp-sec' }, 'Give which of yours?'), mineList.length ? el('div', { class: 'dnp-grid' }, mineList.map(x => pickCard(x, false, () => set({ step: 'theirs', mine: x.c.id })))) : nothing('You have no property outside a full set.'), bank, cancel());
        return shell(t, el('div', { class: 'dnp-sec' }, 'Take which of theirs?'), opps.map(id => { const ls = cardsOf(id, notFull); return ls.length ? [el('div', { class: 'sub' }, nm(id)), el('div', { class: 'dnp-grid' }, ls.map(x => pickCard(x, false, () => play(card, { as: 'action', target: id, mine: sel.mine, theirs: x.c.id }))))] : null; }),
          el('button', { class: 'btn ghost wide', onclick: back }, 'Back'), cancel());
      }
      case 'takeover': {
        const list = opps.flatMap(id => v.table[id].filter(isFullSet).map(s => ({ id, s })));
        return shell(t, el('div', { class: 'dnp-sec' }, 'Take which full set?'), list.length ? list.map(({ id, s }) => el('button', { class: 'dnp-opt', disabled: !canPlay, onclick: () => play(card, { as: 'action', target: id, set: s.id }) }, dot(s.color), m.colors[s.color].name, el('span', { class: 'r' }, nm(id)))) : nothing('Nobody has a full set yet.'), bank, cancel());
      }
      case 'annex': case 'tower': {
        const ok = v.table[me].filter(s => isFullSet(s) && !m.colors[s.color].noHouse && (card.a === 'annex' ? !s.house : s.house && !s.hotel));
        return shell(t, el('div', { class: 'dnp-sec' }, 'Build on which set?'), ok.length ? ok.map(s => el('button', { class: 'dnp-opt', disabled: !canPlay, onclick: () => play(card, { as: 'action', set: s.id }) }, dot(s.color), m.colors[s.color].name)) : nothing(card.a === 'annex' ? 'You need a full set (not Metro Line or Grid Works).' : 'You need a full set with an Annex.'), bank, cancel());
      }
      case 'rent': case 'rentany': {
        const sets = v.table[me].filter(s => card.a === 'rentany' || card.cs.includes(s.color));
        const dbls = hand.filter(c => c.a === 'double'), nd = Math.min(sel.nd || 0, dbls.length, left - 1);
        const maxD = Math.min(dbls.length, left - 1);
        const rentOf = (s) => (m.colors[s.color].rent[Math.min(s.cards.length, m.colors[s.color].size) - 1] + (s.house ? 3 : 0) + (s.hotel ? 4 : 0)) * Math.pow(2, nd);
        const go = (s, target) => play(card, { as: 'action', set: s.id, target, doubles: dbls.slice(0, nd).map(c => c.id) });
        if (step === 'target') {
          const s = v.table[me].find(x => x.id === sel.set);
          return shell(t, el('div', { class: 'dnp-sec' }, `Charge ${rentOf(s)}M to`), targetChips(id => go(s, id)), el('button', { class: 'btn ghost wide', onclick: () => set({ step: 'start' }) }, 'Back'), cancel());
        }
        return shell(t,
          maxD > 0 ? el('div', { class: 'dnp-opt', style: { justifyContent: 'space-between' } }, 'Double Up', el('span', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
            el('button', { class: 'btn ghost', style: { width: '44px', height: '44px' }, disabled: nd <= 0, onclick: () => set({ nd: nd - 1 }) }, '-'), el('b', {}, `x${nd}`),
            el('button', { class: 'btn ghost', style: { width: '44px', height: '44px' }, disabled: nd >= maxD, onclick: () => set({ nd: nd + 1 }) }, '+'))) : null,
          el('div', { class: 'dnp-sec' }, card.a === 'rent' ? 'Charge everyone for which set?' : 'Which set pays out?'),
          sets.length ? sets.map(s => el('button', { class: 'dnp-opt', disabled: !canPlay, onclick: () => card.a === 'rentany' ? set({ step: 'target', set: s.id }) : go(s) }, dot(s.color), m.colors[s.color].name, el('span', { class: 'r' }, `${rentOf(s)}M${card.a === 'rent' ? ' each' : ''}`))) : nothing(card.a === 'rent' ? 'You have no property in these districts.' : 'You have no properties yet.'),
          bank, cancel());
      }
    }
    return null;
  }

  function nopeOverlay() {
    const p = pend;
    const what = p.nt % 2 === 1 ? `${nm(p.cur)} played Not Today! against your ${m.actions[p.card.a].name}.` :
      p.kind === 'rent' ? `${nm(p.by)} charges you ${p.amount}M rent.` : p.kind === 'party' ? `${nm(p.by)} is throwing a Party: you owe 2M.` : p.kind === 'payday' ? `${nm(p.by)} called Payday: you owe 5M.` :
      p.kind === 'swipe' ? `${nm(p.by)} wants to Swipe one of your properties.` : p.kind === 'swap' ? `${nm(p.by)} wants a Swap with you.` : `${nm(p.by)} is trying to take over one of your sets!`;
    return el('div', { class: 'dnp-ov mid' }, el('div', { class: 'dnp-sheet' },
      el('div', { class: 'eyebrow' }, 'Not Today!?'), el('h2', {}, what),
      el('div', { style: { display: 'flex', alignItems: 'center', gap: '12px' } }, cardNode({ id: 0, k: 'a', a: 'nope', v: 4 }, m, { w: 70 }), el('div', { class: 'dnp-tot ok' }, el('span', { 'data-ends': p.ends, 'data-fmt': 's' }, ''), 's')),
      el('button', { class: 'dnp-opt pri', style: { minHeight: '58px', justifyContent: 'center', fontSize: '19px' }, disabled: !v.canNope, onclick: () => act({ type: 'react', nope: true }) }, 'Not Today!'),
      el('button', { class: 'dnp-opt', style: { justifyContent: 'center' }, onclick: () => act({ type: 'react', nope: false }) }, p.nt % 2 === 1 ? 'Let it go' : 'Accept')));
  }

  function payOverlay() {
    const p = pend, amount = p.amount;
    const items = [];
    for (const c of v.bank[me]) items.push({ c, where: 'Bank' });
    for (const s of v.table[me]) { for (const c of s.cards) items.push({ c, where: m.colors[s.color].name, full: s.cards.length >= m.colors[s.color].size }); if (s.house) items.push({ c: s.house, where: 'Annex' }); if (s.hotel) items.push({ c: s.hotel, where: 'Tower' }); }
    const total = items.reduce((a, x) => a + x.c.v, 0);
    const everything = total <= amount;
    const sel = everything ? new Set(items.map(x => x.c.id)) : S.pay;
    const sum = items.filter(x => sel.has(x.c.id)).reduce((a, x) => a + x.c.v, 0);
    const redundant = items.filter(x => sel.has(x.c.id) && sum - x.c.v >= amount);
    const ok = everything || (sum >= amount && !redundant.length);
    const msg = everything ? 'You owe everything you have.' : sum < amount ? `Pick ${amount - sum}M more.` : redundant.length ? 'No change is given: remove cards you do not need.' : 'Ready to pay.';
    const suggest = () => {
      const bank = items.filter(x => x.where === 'Bank').sort((a, b) => b.c.v - a.c.v), rest = items.filter(x => x.where !== 'Bank').sort((a, b) => (a.full ? 1 : 0) - (b.full ? 1 : 0) || a.c.v - b.c.v);
      let pick = [], s = 0; for (const x of [...bank, ...rest]) { if (s >= amount) break; if (x.c.v > 0) { pick.push(x); s += x.c.v; } }
      for (const x of [...pick].sort((a, b) => a.c.v - b.c.v)) if (s - x.c.v >= amount) { pick = pick.filter(y => y !== x); s -= x.c.v; }
      S.pay = new Set(pick.map(x => x.c.id)); redraw();
    };
    return el('div', { class: 'dnp-ov' }, el('div', { class: 'dnp-sheet' },
      el('div', { class: 'eyebrow' }, `${nm(p.by)} is collecting`), el('h2', {}, `You owe ${amount}M`),
      el('div', { class: `dnp-tot${ok ? ' ok' : ''}` }, `${sum}M of ${amount}M`), el('div', { class: 'sub' }, msg),
      el('div', { class: 'dnp-grid' }, items.map(x => el('button', { class: `dnp-pick${sel.has(x.c.id) ? ' on' : ''}`, disabled: everything, onclick: () => { if (S.pay.has(x.c.id)) S.pay.delete(x.c.id); else S.pay.add(x.c.id); redraw(); } }, cardNode(x.c, m, { w: 56 }), el('span', { class: 'sm' }, x.where)))),
      !everything ? el('button', { class: 'btn ghost wide', onclick: suggest }, 'Pick for me') : null,
      el('button', { class: 'btn wide', style: { height: '56px' }, disabled: !ok, onclick: () => { const ids = [...sel]; S.pay = new Set(); act({ type: 'pay', ids }); } }, everything ? 'Hand it all over' : `Pay ${sum}M`)));
  }

  function discardOverlay() {
    const need = hand.length - m.handLimit;
    const ok = S.disc.size === need;
    return shell(el('div', { class: 'eyebrow' }, 'Hand limit'), el('h2', {}, `Discard ${need} card${need === 1 ? '' : 's'}`), el('div', { class: 'sub' }, `You can keep ${m.handLimit}.`),
      el('div', { class: 'dnp-grid' }, hand.map(c => el('button', { class: `dnp-pick${S.disc.has(c.id) ? ' on' : ''}`, onclick: () => { if (S.disc.has(c.id)) S.disc.delete(c.id); else if (S.disc.size < need) S.disc.add(c.id); redraw(); } }, cardNode(c, m, { w: 56 })))),
      el('button', { class: 'btn wide', disabled: !ok, onclick: () => act({ type: 'end', discard: [...S.disc] }) }, `Discard and end turn`),
      el('button', { class: 'btn ghost wide', onclick: () => { S.discard = false; redraw(); } }, 'Back'));
  }

  // ---- overlays ----
  let ov = null;
  const key = pend ? `${pend.kind}${pend.cur}${pend.stage}${pend.nt}${pend.resp}${v.seq}` : null;
  if (pend && pend.stage === 'pay' && pend.cur === me) ov = payOverlay();
  else if (pend && pend.stage === 'react' && pend.resp === me) ov = nopeOverlay();
  else if (mine && S.discard) ov = discardOverlay();
  else if (mine && S.sel) ov = sheet();
  if (ov && key && S.promptKey !== key) { S.promptKey = key; S.pay = new Set(); try { navigator.vibrate && navigator.vibrate(120); } catch (e) {} sfx.chime(); }
  if (!pend) S.promptKey = null;
  put(app, header, page, dock, ov);
}
