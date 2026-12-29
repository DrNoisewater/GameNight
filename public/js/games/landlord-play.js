// Landlords — phone: roll, buy or bid, manage properties, build trades.
import { el, put, dieFace, sfx } from '../net.js';
import { CSS, GCOL, money, colorOf, tokenIcon, eventText, deed } from './landlord-common.js';

const css = CSS + `
.llp-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; min-width: 0; flex-shrink: 0; } .llp-top > * { min-width: 0; }
.llp-cash { background: #e4eccb; color: #1f5a2a; border: 3px double #3a6b3a; border-radius: 8px; padding: 0 10px; font-family: var(--serif); font-size: 24px; line-height: 30px; font-weight: 800; box-shadow: 0 3px 0 rgba(0,0,0,.3); white-space: nowrap; font-variant-numeric: tabular-nums; }
.llp-meta { font-size: 13px; line-height: 17px; color: var(--mint); text-align: right; white-space: nowrap; }
.llp-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; flex-shrink: 0; }
.llp-tabs button { min-height: 40px; border-radius: 6px 6px 0 0; border: 0; background: rgba(255,255,255,.06); color: var(--cream); font-weight: 700; font-size: 15px; position: relative; }
.llp-tabs button.on { background: var(--gold); color: #1b1405; }
.llp-tabs b { position: absolute; top: 4px; right: 8px; background: #d9453b; color: #fff; border-radius: 999px; min-width: 20px; height: 20px; font-size: 13px; line-height: 20px; }
.llp-body { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; gap: 8px; }
.llp-box { flex: 1 1 0; min-height: 0; overflow-y: auto; background: var(--panel); border-radius: 14px; padding: 8px 10px; box-shadow: inset 0 0 0 1px var(--line); display: flex; flex-direction: column; gap: 8px; }
.llp-box > * { flex-shrink: 0; }
.llp-big { font-family: var(--serif); font-size: 21px; line-height: 1.15; font-weight: 700; text-align: center; text-shadow: 0 2px 0 rgba(0,0,0,.3); }
.llp-sub { font-size: 14px; line-height: 1.25; color: var(--mint); text-align: center; }
.llp-btn { min-height: 46px; font-size: 17px; padding: 4px 8px; margin: 0; }
.llp-row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.llp-row3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.llp-dice { display: flex; gap: 14px; justify-content: center; padding-bottom: 6px; }
.llp-dice .ll-die { width: 52px; height: 52px; border-radius: 12px; }
.llp-give { margin-top: auto; min-height: 40px; font-size: 14px; padding: 4px; flex-shrink: 0; }
.llp-box .ll-deed::before { display: none; }
.llp-box .ll-deed-h { font-size: 16px; padding: 4px 8px; }
.llp-box .ll-deed-b { display: grid; grid-template-columns: 1fr 1fr; grid-column-gap: 14px; column-gap: 14px; padding: 4px 10px 0; }
.llp-box .ll-deed-r { font-size: 13px; padding: 0; white-space: nowrap; }
.llp-box .ll-deed-n { grid-column: 1 / -1; font-size: 13px; line-height: 1.2; padding: 2px 0; }
.llp-box .ll-deed-p { font-size: 14px; padding: 0 0 4px; }
.llp-prop { display: flex; flex-direction: column; gap: 4px; background: #f7f2e4; color: #171f1b; border-radius: 6px; border: 3px double #2a2a2a; border-left: 10px solid #888; padding: 4px 8px 6px; }
.llp-prop .nm { font-weight: 800; font-size: 15px; display: flex; justify-content: space-between; gap: 8px; white-space: nowrap; }
.llp-prop .nm span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.llp-prop .nm small { font-weight: 600; color: #5d6b64; font-size: 13px; }
.llp-prop button { min-height: 36px; border-radius: 8px; border: 0; font-weight: 700; font-size: 13px; padding: 2px; background: #e9e1c8; color: #171f1b; }
.llp-prop button:disabled { opacity: .35; }
.llp-prop button.go { background: var(--gold); color: #1b1405; }
.llp-prop button.sell { background: #e8a79f; }
.llp-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.llp-chip { min-height: 36px; max-width: 100%; padding: 0 10px; border-radius: 10px; border: 2px solid transparent; background: rgba(255,255,255,.07); color: var(--cream); font-weight: 600; font-size: 14px; display: inline-flex; align-items: center; gap: 6px; }
.llp-chip i { width: 14px; height: 14px; border-radius: 4px; display: block; flex-shrink: 0; }
.llp-chip.on { border-color: var(--gold); background: rgba(var(--gold-rgb), .18); }
.llp-step { display: flex; align-items: center; gap: 8px; justify-content: space-between; }
.llp-step button { width: 56px; min-height: 40px; border-radius: 12px; border: 0; background: rgba(255,255,255,.1); color: var(--cream); font-size: 22px; font-weight: 800; }
.llp-step b { font-family: var(--serif); font-size: 20px; }
.llp-h { font-size: 13px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: var(--mint); }
.llp-offer { background: #fbf5e0; color: #171f1b; border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 8px; box-shadow: inset 0 0 0 3px var(--gold); flex-shrink: 0; }
.llp-offer b { font-size: 17px; } .llp-offer .btn.ghost { color: #171f1b; box-shadow: inset 0 0 0 2px #171f1b; }
.llp-log { font-size: 13px; line-height: 17px; color: var(--mint); flex-shrink: 0; }
.llp-log div { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.llp-log div:last-child { color: var(--cream); font-weight: 600; }
.llp-foot { height: 34px; overflow: hidden; }
`;
function ensureCss() { if (!document.getElementById('ll-play-css')) document.head.append(el('style', { id: 'll-play-css' }, css)); }

const S = { lockUntil: 0, baseSeq: 0, lastSeq: null, tab: 'play', to: null, gc: 0, tc: 0, gp: new Set(), tp: new Set(), sure: false, sent: false };

export function render(app, v, ctx) {
  ensureCss();
  const P = ctx.players, me = ctx.pid;
  const name = id => P.get(id)?.name || '?';
  const act = (a) => { ctx.act(a).catch(() => {}); };
  const redo = () => ctx.rerender();
  // a roll is being shown on the TV: hold the buttons until it has finished, and show what happened here
  if (S.lastSeq !== null && v.seq !== S.lastSeq && v.hold > 1200 && v.rseq !== S.lastR) { S.lockUntil = Date.now() + v.hold; S.baseSeq = S.lastSeq; setTimeout(() => { try { ctx.rerender(); } catch (e) { /* gone */ } }, v.hold + 80); }
  S.lastSeq = v.seq; S.lastR = v.rseq;
  const inGame = v.order.includes(me);
  const out = v.bankrupt[me];
  const mine = v.current === me;
  const idx = v.order.indexOf(me);
  const myOffers = v.trades.filter(t => t.to === me);
  const myOut = v.trades.find(t => t.from === me);

  const header = el('div', { class: 'llp-top bar' },
    el('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } }, inGame ? tokenIcon(idx, P.get(me)?.color || '#ddd', 30) : null,
      el('div', {}, el('div', { class: 'llp-cash' }, out ? 'Bankrupt' : inGame ? money(v.cash[me]) : 'Watching'))),
    el('div', { class: 'llp-meta' }, el('div', {}, v.rounds ? `Round ${v.round} of ${v.rounds}` : `Round ${v.round}`), el('div', {}, [inGame ? `Worth ${money(v.worth[me])}` : '', v.jackpot ? `Pot ${money(v.pot)}` : ''].filter(Boolean).join(' · '))));
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Landlords'));

  if (v.finished) {
    const win = v.winner === me;
    put(app, bar, header, el('div', { class: 'llp-box', style: { flex: 'none' } }, el('div', { class: 'llp-big' }, win ? 'You win Marlow Bay!' : `${name(v.winner)} wins`), el('div', { class: 'llp-sub' }, v.resultNote),
      ...v.results.map(r => el('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: '17px' } }, el('span', {}, name(r.id)), el('b', {}, r.label)))),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'landlord', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  // incoming offers show on every tab
  const offers = myOffers.map(t => {
    const part = (o) => [...o.props.map(i => v.board[i].n), o.cash ? money(o.cash) : null].filter(Boolean).join(' + ') || 'nothing';
    return el('div', { class: 'llp-offer' }, el('b', {}, `${name(t.from)} offers a deal`), el('div', {}, `You get: ${part(t.give)}`), el('div', {}, `You give: ${part(t.get)}`),
      el('div', { class: 'llp-row2' }, el('button', { class: 'btn llp-btn', onclick: () => { sfx.chime(true); act({ type: 'trade_answer', id: t.id, accept: true }); } }, 'Accept'),
        el('button', { class: 'btn ghost llp-btn', onclick: () => act({ type: 'trade_answer', id: t.id, accept: false }) }, 'Decline')));
  });

  const tabs = el('div', { class: 'llp-tabs' }, [['play', 'Play'], ['props', 'My streets'], ['trade', 'Trade']].map(([k, l]) =>
    el('button', { class: S.tab === k ? 'on' : '', onclick: () => { S.tab = k; S.sure = false; redo(); } }, l, k === 'trade' && myOffers.length ? el('b', {}, String(myOffers.length)) : null)));

  let body;
  if (!inGame) body = el('div', { class: 'llp-box' }, el('div', { class: 'llp-sub' }, 'You are watching this game.'));
  else if (S.tab === 'props') body = propsTab(v, ctx, out, act, redo);
  else if (S.tab === 'trade') body = tradeTab(v, ctx, out, act, redo, name, myOut);
  else body = playTab(v, ctx, out, mine, act, redo, name);

  // an offer waiting for me takes the middle of the screen until answered
  if (offers.length && S.tab !== 'props') body = el('div', { class: 'llp-box' }, offers);
  const list = app.querySelector('.llp-box'), at = list && list.dataset.tab === S.tab ? list.scrollTop : 0;
  const box = body.classList.contains('llp-box') ? body : body.querySelector('.llp-box');
  if (box) box.dataset.tab = S.tab;
  put(app, el('div', { class: 'onescreen' }, bar, header, inGame ? tabs : null, el('div', { class: 'llp-body' }, body),
    el('div', { class: 'llp-log llp-foot' }, v.log.slice(-2).map(e => el('div', {}, eventText(e, name, v.board))))));
  if (box) box.scrollTop = at;
}

function playTab(v, ctx, out, mine, act, redo, name) {
  const me = ctx.pid, b = (i) => v.board[i];
  const kids = [];
  if (S.lockUntil > Date.now() && v.phase !== 'auction' && !out) {
    const recent = v.log.filter(e => e.seq > S.baseSeq), roll = [...recent].reverse().find(e => e.k === 'roll');
    const left = S.lockUntil - Date.now(), tumbling = left > 0 && Date.now() - (S.lockUntil - (v.hold || 0)) < 1500;
    return el('div', { class: 'llp-box' }, el('div', { class: 'llp-big' }, roll ? `${roll.pid === me ? 'You' : name(roll.pid)} rolled ${roll.d[0] + roll.d[1]}` : 'Moving...'),
      el('div', { class: 'llp-dice' }, v.dice.map(n => el('div', { class: `ll-die${tumbling ? ' rolling' : ''}` }, dieFace(n)))),
      el('div', { class: 'llp-log' }, recent.filter(e => e.k !== 'roll').map(e => el('div', {}, eventText(e, name, v.board)))),
      el('div', { class: 'llp-sub' }, mine ? 'Your buttons unlock when the TV has finished showing this.' : 'Watch the TV'));
  }
  if (out) return el('div', { class: 'llp-box' }, el('div', { class: 'llp-big' }, 'You are out'), el('div', { class: 'llp-sub' }, 'Watch the rest on the TV.'));
  const dice = el('div', { class: 'llp-dice' }, v.dice.map(n => el('div', { class: 'll-die' }, dieFace(n))));
  if (v.phase === 'auction') {
    const a = v.auction, prop = b(a.sq), cash = v.cash[me], top = a.bidder === me;
    const bid = (inc) => el('button', { class: 'btn llp-btn', disabled: top || a.bid + inc > cash, onclick: () => { sfx.tick(); act({ type: 'bid', amount: a.bid + inc }); } }, `+${inc}`);
    return el('div', { class: 'llp-box' }, el('div', { class: 'llp-h' }, 'Auction'), deed(prop, v, a.sq),
      el('div', { class: 'llp-big' }, a.bidder ? `${money(a.bid)} · ${top ? 'you lead' : name(a.bidder)}` : 'No bids yet'),
      el('div', { class: 'llp-sub' }, 'Time left ', el('b', { 'data-ends': String(a.ends), 'data-fmt': 's' }, ''), 's'),
      el('div', { class: 'llp-row3' }, bid(10), bid(50), bid(100)),
      el('div', { class: 'llp-sub' }, top ? 'Highest bid is yours.' : `Your cash: ${money(cash)}`));
  }
  if (mine && v.phase === 'roll') {
    const jailed = v.jail[me] !== undefined;
    kids.push(el('div', { class: 'llp-big' }, jailed ? 'You are in the Holding Cells' : v.again ? 'Doubles! Roll again' : 'Your turn'));
    kids.push(el('button', { class: 'btn llp-btn', onclick: () => { sfx.rattle(); act({ type: 'roll' }); } }, jailed ? 'Roll for doubles' : 'Roll the dice'));
    if (jailed) {
      kids.push(el('div', { class: 'llp-row2' }, el('button', { class: 'btn ghost llp-btn', disabled: v.cash[me] < 50, onclick: () => { sfx.play('coin'); act({ type: 'jailpay' }); } }, 'Pay $50'),
        el('button', { class: 'btn ghost llp-btn', disabled: !v.jcards[me], onclick: () => act({ type: 'jailcard' }) }, `Use card${v.jcards[me] ? ` (${v.jcards[me]})` : ''}`)));
    }
    kids.push(dice);
  } else if (mine && v.phase === 'buy') {
    const prop = b(v.buy.sq);
    kids.push(el('div', { class: 'llp-big' }, 'Buy it?'), deed(prop, v, v.buy.sq),
      el('div', { class: 'llp-row2' }, el('button', { class: 'btn llp-btn', disabled: v.cash[me] < prop.p, onclick: () => { sfx.play('register'); act({ type: 'buy' }); } }, `Buy ${money(prop.p)}`),
        el('button', { class: 'btn ghost llp-btn', onclick: () => { sfx.tick(); act({ type: 'auction' }); } }, 'Auction it')),
      v.cash[me] < prop.p ? el('div', { class: 'llp-sub' }, 'Not enough cash. Mortgage something or auction it.') : null);
  } else if (mine && v.phase === 'debt') {
    const d = v.debt, ok = v.cash[me] >= d.amt;
    kids.push(el('div', { class: 'llp-big' }, `You owe ${money(d.amt)}`), el('div', { class: 'llp-sub' }, ok ? 'You can cover it now.' : `You have ${money(v.cash[me])}. Mortgage streets or sell houses on My streets.`),
      el('button', { class: 'btn llp-btn', disabled: !ok, onclick: () => act({ type: 'pay' }) }, `Pay ${money(d.amt)}`),
      el('button', { class: 'btn ghost llp-btn', onclick: () => { S.tab = 'props'; redo(); } }, 'Raise cash'));
  } else if (mine && v.phase === 'end') {
    kids.push(el('div', { class: 'llp-big' }, `On ${b(v.pos[me]).n}`), el('div', { class: 'llp-sub' }, 'Build, mortgage or trade first if you like.'),
      el('button', { class: 'btn llp-btn', onclick: () => { sfx.tick(); act({ type: 'end' }); } }, 'End turn'), dice);
  } else {
    kids.push(el('div', { class: 'llp-big' }, `${name(v.current)}'s turn`), el('div', { class: 'llp-sub' }, v.phase === 'buy' ? 'Deciding whether to buy' : v.phase === 'debt' ? 'Raising cash' : 'Wait for your turn. You can still build and trade.'), dice);
  }
  if (!out) kids.push(el('button', { class: 'btn ghost llp-give', style: { opacity: S.sure ? 1 : .6 }, disabled: v.phase === 'auction', onclick: () => { if (S.sure) { S.sure = false; act({ type: 'resign' }); } else { S.sure = true; redo(); } } }, S.sure ? 'Tap again to give up' : 'Give up'));
  return el('div', { class: 'llp-box' }, kids);
}

function propsTab(v, ctx, out, act, redo) {
  const me = ctx.pid, can = v.can || {};
  const list = v.board.map((b, i) => i).filter(i => v.own[i] === me);
  if (!list.length) return el('div', { class: 'llp-box' }, el('div', { class: 'llp-sub' }, 'You do not own anything yet. Land on a street and buy it!'));
  return el('div', { class: 'llp-box', style: { padding: '6px' } }, list.map(i => {
    const b = v.board[i], c = can[i] || {}, h = v.hs[i];
    const btns = [];
    if (b.t === 'prop') {
      btns.push(el('button', { class: 'go', disabled: !c.b, onclick: () => { sfx.play('woodKnock'); act({ type: 'build', sq: i }); } }, `Build ${money(v.house[b.g])}`));
      btns.push(el('button', { class: 'sell', disabled: !c.s, onclick: () => { sfx.play('coin'); act({ type: 'sell', sq: i }); } }, `Sell +${money(v.house[b.g] / 2)}`));
    }
    btns.push(v.mort[i] ? el('button', { class: 'go', disabled: !c.u, onclick: () => act({ type: 'unmortgage', sq: i }) }, `Unmortgage ${money(c.uc || 0)}`)
      : el('button', { disabled: !c.m, onclick: () => { sfx.play('paper'); act({ type: 'mortgage', sq: i }); } }, `Mortgage +${money(b.p / 2)}`));
    return el('div', { class: 'llp-prop', style: { borderLeftColor: colorOf(b) } },
      el('div', { class: 'nm' }, el('span', {}, b.n), el('small', {}, v.mort[i] ? 'Mortgaged' : h === 5 ? 'Hotel' : h ? `${h} house${h > 1 ? 's' : ''}` : money(b.p))),
      el('div', { class: btns.length === 3 ? 'llp-row3' : 'llp-row2' }, btns));
  }));
}

function tradeTab(v, ctx, out, act, redo, name, myOut) {
  const me = ctx.pid;
  const others = v.order.filter(id => id !== me && !v.bankrupt[id]);
  if (out) return el('div', { class: 'llp-box' }, el('div', { class: 'llp-sub' }, 'You are out of the game.'));
  if (!others.includes(S.to)) { S.to = others[0] || null; S.gp = new Set(); S.tp = new Set(); }
  const ownedBy = (id) => v.board.map((b, i) => i).filter(i => v.own[i] === id && !(v.board[i].g && ownerHouses(v, v.board[i].g)));
  const chips = (id, set) => el('div', { class: 'llp-chips' }, ownedBy(id).length ? ownedBy(id).map(i => el('button', { class: `llp-chip${set.has(i) ? ' on' : ''}`, onclick: () => { if (set.has(i)) set.delete(i); else set.add(i); redo(); } },
    el('i', { style: { background: colorOf(v.board[i]) } }), v.board[i].n)) : el('span', { class: 'llp-sub' }, 'Nothing tradeable (sell houses first)'));
  const step = (key, max) => el('div', { class: 'llp-step' }, el('button', { onclick: () => { S[key] = Math.max(0, S[key] - 50); redo(); } }, '−'), el('b', {}, money(S[key])),
    el('button', { onclick: () => { S[key] = Math.min(max, S[key] + 50); redo(); } }, '+'));
  const pending = myOut ? el('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, el('div', { class: 'llp-h' }, `Waiting for ${name(myOut.to)} to answer`),
    el('button', { class: 'btn ghost llp-btn', onclick: () => act({ type: 'trade_cancel' }) }, 'Cancel offer')) : null;
  if (!others.length) return el('div', { class: 'llp-box' }, el('div', { class: 'llp-sub' }, 'Nobody to trade with.'));
  const empty = !S.gc && !S.tc && !S.gp.size && !S.tp.size;
  return el('div', { class: 'llp-body' }, el('div', { class: 'llp-box' }, pending, el('div', { class: 'llp-h' }, 'Trade with'),
      el('div', { class: 'llp-chips' }, others.map(id => el('button', { class: `llp-chip${S.to === id ? ' on' : ''}`, onclick: () => { S.to = id; S.tp = new Set(); redo(); } }, tokenIcon(v.order.indexOf(id), ctx.players.get(id)?.color || '#ddd', 22), name(id)))),
      el('div', { class: 'llp-h' }, 'You give'), chips(me, S.gp), step('gc', v.cash[me]),
      el('div', { class: 'llp-h' }, `${name(S.to)} gives`), chips(S.to, S.tp), step('tc', v.cash[S.to] || 0)),
      el('button', { class: 'btn llp-btn', disabled: empty, onclick: () => { act({ type: 'trade', to: S.to, give: { cash: S.gc, props: [...S.gp] }, get: { cash: S.tc, props: [...S.tp] } }); S.gc = 0; S.tc = 0; S.gp = new Set(); S.tp = new Set(); S.tab = 'play'; sfx.play('paper'); } }, 'Send offer'));
}
const ownerHouses = (v, g) => v.board.some((b, i) => b.g === g && v.hs[i] > 0);
