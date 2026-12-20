// Call Bluff — phone: pick cards, the claim is automatic, and a big Call Bluff button during the window.
import { el, put, sfx } from '../net.js';
import { CSS, cardNode, rankLabel, plural } from './cheat-common.js';

const css = CSS + `
.chp-claim { background: var(--cream); color: var(--ink); border-radius: 18px; padding: 12px 16px; display: flex; align-items: center; gap: 14px; }
.chp-claim .big { font-family: var(--serif); font-size: 34px; font-weight: 800; line-height: 1; }
.chp-claim .l { font-size: 12px; letter-spacing: 1.4px; font-weight: 700; color: var(--ink-soft); text-transform: uppercase; }
.chp-claim .hold { margin-left: auto; text-align: right; font-size: 13px; color: var(--ink-soft); font-weight: 600; }
.chp-last { background: var(--panel); border-radius: 16px; padding: 12px 14px; font-size: 15px; line-height: 1.4; min-height: 90px; box-sizing: border-box; }
.chp-bar .chp-last { min-height: 0; }
.chp-last b { color: var(--gold); }
.chp-hand { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px 6px; padding: 8px 0 4px; justify-items: center; }
.chp-c { position: relative; border: 0; padding: 0; background: none; border-radius: 6px; transition: transform .12s; }
.chp-c.on { transform: translateY(-10px); }
.chp-c.on .pc-card { box-shadow: 0 0 0 3px var(--gold), 0 8px 14px rgba(0,0,0,.4); }
.chp-c.match::after { content: ''; position: absolute; left: 50%; bottom: -6px; width: 8px; height: 8px; margin-left: -4px; border-radius: 50%; background: var(--gold); }
.chp-c:disabled { opacity: .85; }
.chp-bar { position: sticky; bottom: 0; margin: 0 -16px; padding: 12px 16px calc(14px + env(safe-area-inset-bottom)); background: linear-gradient(rgba(8,22,17,0), rgba(8,22,17,.94) 22%); display: flex; flex-direction: column; gap: 8px; z-index: 5; }
.chp-bar .btn { height: 60px; font-size: 20px; }
.chp-call { height: 92px !important; font-size: 30px !important; background: #d9472f; color: #fff; box-shadow: 0 10px 28px rgba(217,71,47,.45), inset 0 1px 0 rgba(255,255,255,.3); letter-spacing: -.01em; }
.chp-call:hover:not(:disabled) { background: #e45a42; box-shadow: 0 10px 28px rgba(217,71,47,.55); }
.chp-call small { display: block; font-size: 14px; font-weight: 600; opacity: .85; margin-top: 2px; }
.chp-cd { font-weight: 800; color: var(--gold); }
.chp-res { border-radius: 16px; padding: 12px 14px; font-size: 16px; line-height: 1.4; }
.chp-res.liar { background: #7b2d2d; color: #ffe3dd; } .chp-res.honest { background: #1f5a3c; color: #dff5e8; }
.chp-res b { font-family: var(--serif); font-size: 22px; display: block; }
.chp-res .row { display: flex; gap: 6px; margin-top: 8px; }
.chp-res .row .pc-card.bad { box-shadow: 0 0 0 3px #e0573f; } .chp-res .row .pc-card.ok { box-shadow: 0 0 0 3px #4fbf8a; }
.chp-oth .prow { font-size: 15px; } .chp-oth .prow .c { margin-left: auto; color: var(--mint); font-weight: 700; }
.chp-oth .prow.now { color: var(--gold); }

.chp-claim { background: #f0e6d0; border-radius: 4px; border-left: 8px solid #e0273f; }
.chp-claim .big { text-transform: uppercase; letter-spacing: 2px; color: #b0192f; }
.chp-last { border-radius: 4px; background: #17111a; border: 2px solid #3a2a30; }
.chp-call { border-radius: 6px; background: #e0273f; border: 6px double #fff; text-transform: uppercase; letter-spacing: 6px; box-shadow: 0 0 0 4px #e0273f, 0 10px 24px rgba(0,0,0,.5); }
.chp-call:active:not(:disabled) { transform: rotate(-3deg) scale(.97); }
.chp-res { border-radius: 4px; border: 4px double currentColor; text-transform: none; }
.chp-res.liar { background: #2a0d12; color: #ff6a7a; } .chp-res.honest { background: #0e2218; color: #7fe0ae; }
.chp-bar { background: linear-gradient(rgba(10,6,14,0), rgba(10,6,14,.95) 22%); }
.chp .pc-card.back { background: #2a2230; }
.chp .pc-card.back .bk { background: repeating-linear-gradient(45deg, #1a1418 0 6px, #2a1219 6px 12px); box-shadow: inset 0 0 0 2px #e0273f; color: #e0273f; }
`;
function ensureCss() { if (!document.getElementById('ch-play-css')) document.head.append(el('style', { id: 'ch-play-css' }, css)); }
const S = { sel: new Set(), seen: null, turnKey: '' };
let last = null;
const redraw = () => last && render(last.app, last.v, last.ctx);

export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  const P = ctx.players, name = id => P.get(id)?.name || '?', me = ctx.pid;
  const rn = (r) => rankLabel(v, r);
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Cheat'), el('span', { class: 'muted', style: { fontSize: '14px' } }, v.pile ? `${plural(v.pile, 'card')} in pile` : 'Pile is empty'));
  if (!v.order.includes(me)) { put(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    put(app, header,
      el('div', {}, el('h1', {}, r?.win ? 'You won!' : `${name(v.winner)} won`), el('div', { class: 'sub' }, r?.win ? 'You got rid of every card.' : `You had ${r?.label}.`)),
      el('div', { class: 'panel' }, v.results.map((x, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
        el('span', { class: 'swatch', style: { background: P.get(x.id)?.color } }), el('span', {}, name(x.id)), el('b', { style: { marginLeft: 'auto' } }, x.label)))),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'cheat', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const ev = v.lastEvent;
  if (ev && S.seen !== ev.seq) {
    if (S.seen !== null) {
      if (ev.kind === 'call') { if (ev.pid === me || ev.claimer === me) sfx.boom(); }
      else if (ev.kind === 'play' && ev.pid !== me) sfx.flip();
    }
    S.seen = ev.seq;
  }

  const hand = v.hand || [];
  for (const id of [...S.sel]) if (!hand.some(c => c.id === id)) S.sel.delete(id);
  const myTurn = v.phase === 'play' && v.current === me;
  const key = myTurn ? `${v.seq}` : '';
  if (key && key !== S.turnKey) { try { navigator.vibrate?.(60); } catch {} }
  S.turnKey = key;
  if (!myTurn) S.sel.clear();
  const holdN = hand.filter(c => c.r === v.required).length;

  const claim = el('div', { class: 'chp-claim' },
    el('div', {}, el('div', { class: 'l' }, v.phase === 'play' ? (myTurn ? 'You claim' : 'Claim is') : 'Next claim'), el('div', { class: 'big' }, rn(v.required))),
    el('div', { class: 'hold' }, `You hold`, el('br'), `${holdN} of them`));

  const cd = v.ends ? el('span', { class: 'chp-cd', 'data-ends': String(v.ends), 'data-fmt': 's' }, '') : null;
  let lastNode = null, bar = null;
  if (v.phase === 'window' && v.last) {
    const mine = v.last.pid === me, passed = (v.passed || []).includes(me);
    lastNode = el('div', { class: 'chp-last' }, el('b', {}, mine ? 'You' : name(v.last.pid)), ` played ${v.last.n} face down, claiming ${v.last.n} × ${rn(v.last.rank)}. `, cd, 's');
    if (mine) bar = el('div', { class: 'chp-bar' }, el('div', { class: 'chp-last', style: { textAlign: 'center' } }, 'Waiting to see if anyone calls Bluff…'));
    else bar = el('div', { class: 'chp-bar' },
      el('button', { class: 'btn chp-call', disabled: passed, onclick: () => ctx.act({ type: 'call' }).catch(() => {}) }, 'Call Bluff!', el('small', {}, `Challenge ${name(v.last.pid)}'s ${v.last.n} × ${rn(v.last.rank)}`)),
      el('button', { class: 'btn ghost', style: { height: '48px', fontSize: '16px' }, disabled: passed, onclick: () => ctx.act({ type: 'pass' }).catch(() => {}) }, passed ? 'Waiting for the others…' : 'Looks fine'));
  } else if (v.phase === 'reveal' && v.reveal) {
    const r = v.reveal;
    lastNode = el('div', { class: `chp-res ${r.honest ? 'honest' : 'liar'}` },
      el('b', {}, r.honest ? 'It was honest!' : 'Caught bluffing!'),
      `${name(r.caller)} called ${name(r.claimer)}'s ${r.cards.length} × ${rn(r.rank)}. `, el('strong', {}, r.loser === me ? 'You take' : `${name(r.loser)} takes`), ` the pile (${plural(r.taken, 'card')}).`,
      el('div', { class: 'row' }, r.cards.map(c => cardNode(c, { w: 44, cls: c.r === r.rank ? 'ok' : 'bad' }))));
  } else if (v.phase === 'play') {
    lastNode = el('div', { class: 'chp-last' }, myTurn ? el('span', {}, el('b', {}, 'Your turn. '), `Tap 1 to 4 cards to play face down as ${rn(v.required)}. Not holding any? Bluff!`) : el('span', {}, 'Waiting for ', el('b', {}, name(v.current)), ` to play ${rn(v.required)}…`));
    if (myTurn) {
      const n = S.sel.size;
      bar = el('div', { class: 'chp-bar' }, el('button', { class: 'btn wide', disabled: !n, onclick: () => { const ids = [...S.sel]; S.sel.clear(); ctx.act({ type: 'play', cards: ids }).catch(() => {}); redraw(); } },
        n ? `Play ${plural(n, 'card')} as ${rn(v.required)}` : 'Pick cards to play'));
    }
  }

  const handNode = el('div', { class: 'chp-hand' }, hand.map(c => el('button', {
    class: `chp-c${S.sel.has(c.id) ? ' on' : ''}${c.r === v.required ? ' match' : ''}`, disabled: !myTurn, 'aria-pressed': S.sel.has(c.id) ? 'true' : 'false',
    onclick: () => { if (S.sel.has(c.id)) S.sel.delete(c.id); else if (S.sel.size < 4) S.sel.add(c.id); else return; redraw(); },
  }, cardNode(c, { w: 52 }))));

  put(app, header, claim, lastNode,
    el('div', { class: 'panel' }, el('label', {}, `Your hand · ${hand.length}`), handNode),
    el('div', { class: 'panel chp-oth' }, v.order.filter(id => id !== me).map(id => el('div', { class: `prow${v.current === id && v.phase === 'play' ? ' now' : ''}` },
      el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), el('span', {}, name(id)), el('span', { class: 'c' }, plural(v.counts[id], 'card'))))),
    bar);
}
