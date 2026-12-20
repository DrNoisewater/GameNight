// Spoons: phone. Your cards big: tap one to pass it left. A giant spoon button grabs a spoon.
import { el, put, sfx } from '../net.js';
import { CSS as COMMON, cardNode, spoonNode, letterTiles, rankOf } from './spoons-common.js';

const css = COMMON + `
.spp-status { background: var(--panel); border-radius: 16px; padding: 10px 14px; font-size: 16px; line-height: 1.35; min-height: 24px; }
.spp-status b { color: var(--gold); }
.spp-status.hot { background: rgba(var(--gold-rgb), .18); box-shadow: inset 0 0 0 2px var(--gold); }
.spp-status.bad { background: rgba(200,67,47,.25); box-shadow: inset 0 0 0 2px #e0573f; }
.spp-hand { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px 8px; justify-items: center; padding: 10px 0 4px; }
.spp-c { border: 0; padding: 0; background: none; border-radius: 12px; min-width: 48px; min-height: 48px; transition: transform .12s; touch-action: manipulation; }
.spp-c:active:not(:disabled) { transform: translateY(-14px) scale(.96); }
.spp-c.fresh { animation: sp-in .35s cubic-bezier(.2,.7,.3,1) both; }
.spp-c.match .pc-card { box-shadow: 0 0 0 3px var(--gold), 0 6px 14px rgba(0,0,0,.4); }
.spp-slot { width: 88px; height: 123px; border-radius: 10px; border: 3px dashed rgba(255,255,255,.18); display: flex; align-items: center; justify-content: center; text-align: center; font-size: 13px; color: var(--mint); font-weight: 700; padding: 6px; }
.spp-meta { display: flex; justify-content: space-between; font-size: 14px; color: var(--mint); font-weight: 600; margin-top: 2px; }
.spp-meta b { color: var(--cream); }
.spp-bar { position: sticky; bottom: 0; margin: 0 -16px; padding: 14px 16px calc(14px + env(safe-area-inset-bottom)); background: linear-gradient(rgba(8,22,17,0), rgba(8,22,17,.95) 22%); z-index: 5; }
.spp-spoon { width: 100%; height: 88px; border-radius: 26px; border: 0; display: flex; align-items: center; justify-content: center; gap: 16px; font-family: var(--serif); font-size: 34px; font-weight: 800; color: var(--ink); background: linear-gradient(#f6e6b0, #e2c36a); box-shadow: 0 8px 24px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.5); touch-action: manipulation; }
.spp-spoon:active:not(:disabled) { transform: scale(.97); }
.spp-spoon .sp-spoon { --sw: 22px; transform: rotate(-35deg); }
.spp-spoon.go { animation: sp-pulse .7s ease-in-out infinite; background: linear-gradient(#ffd96b, #f0a928); }
.spp-spoon.have { background: linear-gradient(#8fe0b3, #4fbf8a); animation: none; }
.spp-spoon:disabled:not(.have) { background: #1d2f27; color: rgba(241,239,232,.4); box-shadow: inset 0 0 0 1.5px var(--line); }
.spp-oth .prow { font-size: 15px; gap: 10px; }
.spp-oth .prow .l { margin-left: auto; }
.spp-oth .prow.has { color: #8fe0b3; }
.spp-oth .prow.out { opacity: .4; }

.spp-status { background: #fffaf0; color: var(--ink); border: 3px solid #b81f2a; border-radius: 12px; }
.spp-status b { color: #b81f2a; }
.spp-status.hot { background: #ffe9a8; box-shadow: none; } .spp-status.bad { background: #ffd9d2; box-shadow: none; }
.spp-slot { border-color: rgba(255,255,255,.4); border-radius: 10px; }
.spp-spoon { border-radius: 40px 40px 40px 40px / 50%; border: 4px solid #8a929c; background: linear-gradient(#f4f6f8, #b9c0c9 55%, #d9dee4); }
.spp-spoon.go { background: linear-gradient(#fff, #c4cbd4 55%, #eef1f4); border-color: #ffd96b; }
.spp-spoon.have { background: linear-gradient(#8fe0b3, #4fbf8a); border-color: #2f9a5e; }
.spp-spoon .sp-spoon { --sw: 26px; }
.spp-bar { background: linear-gradient(rgba(59,15,18,0), rgba(59,15,18,.95) 22%); }
.spp .pc-card.back { background: #fff; }
.spp .pc-card.back .bk { background: repeating-linear-gradient(45deg, #b81f2a 0 8px, #fff 8px 16px); box-shadow: inset 0 0 0 2px #b81f2a; color: #b81f2a; }
`;
function ensureCss() { if (!document.getElementById('sp-play-css')) document.head.append(el('style', { id: 'sp-play-css' }, css)); }
const S = { seen: null, open: false, round: 0, ids: new Set() };

function buzz(p) { try { navigator.vibrate?.(p); } catch {} }

export function render(app, v, ctx) {
  ensureCss();
  const P = ctx.players, name = id => P.get(id)?.name || '?', me = ctx.pid;
  const act = (m) => ctx.act(m).catch(() => {});
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Spoons'),
    el('span', { class: 'muted', style: { fontSize: '14px' } }, v.phase === 'ready' ? 'Starting…' : `Round ${v.round} · ${v.spoons} spoon${v.spoons === 1 ? '' : 's'} left`));
  if (!v.order.includes(me)) { put(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }
  const myLetters = el('div', { style: { display: 'flex', justifyContent: 'center' } }, letterTiles(v.word, v.letters[me], 34));

  // Events: buzz when spoons start to go.
  const ev = v.lastEvent;
  if (ev && S.seen !== ev.seq) {
    if (S.seen !== null) {
      if (ev.kind === 'grab' && ev.pid !== me) { sfx.boom(); if (ev.first) buzz([120, 60, 120, 60, 200]); else buzz(60); }
      else if (ev.kind === 'grab') { sfx.chime(true); buzz(40); }
      else if (ev.kind === 'early' && ev.pid === me) { sfx.rattle(); buzz([200]); }
      else if (ev.kind === 'loser' && ev.pid === me) { sfx.chime(false); buzz([300, 100, 300]); }
    }
    S.seen = ev.seq;
  }

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    put(app, header,
      el('div', {}, el('h1', {}, r?.win ? 'You won!' : 'Game over'), el('div', { class: 'sub' }, r?.win ? 'Last player standing.' : `You were ${r?.label.toLowerCase()}.`)),
      el('div', { class: 'panel' }, v.results.map((x, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
        el('span', { class: 'swatch', style: { background: P.get(x.id)?.color } }), el('span', {}, name(x.id)), el('b', { style: { marginLeft: 'auto' } }, x.label)))),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'spoons', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const isOut = !!v.out[me], hand = v.hand || [];
  const got = v.grabbed.includes(me), inPlay = v.phase === 'play' && !isOut;
  const mine = v.set ? v.set : null;
  const others = el('div', { class: 'panel spp-oth' }, v.order.filter(id => id !== me).map(id => el('div', { class: `prow${v.grabbed.includes(id) ? ' has' : ''}${v.out[id] ? ' out' : ''}` },
    el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), el('span', {}, name(id)),
    v.grabbed.includes(id) ? el('span', {}, ' · spoon!') : null, el('span', { class: 'l' }, letterTiles(v.word, v.letters[id], 18)))));

  if (isOut) {
    put(app, header, el('div', { class: 'spp-status bad' }, el('b', {}, "You're out. "), 'Watch the TV to see who wins.'), myLetters, others);
    return;
  }

  let statusCls = 'spp-status', status;
  if (v.phase === 'ready') status = el('span', {}, el('b', {}, 'Get ready! '), 'Starting in ', el('b', { 'data-ends': String(v.startsAt), 'data-fmt': 's' }, ''));
  else if (v.phase === 'reveal') {
    const r = v.roundResult, lost = r && r.loser === me;
    statusCls += lost ? ' bad' : '';
    status = lost ? el('span', {}, el('b', {}, 'No spoon for you! '), `You get a letter: ${v.word.slice(0, r.letters)}`)
      : el('span', {}, el('b', {}, `${name(r.loser)} was left out. `), 'Next round starting…');
  } else if (got) { statusCls += ' hot'; status = el('span', {}, el('b', {}, 'You got a spoon! '), 'Safe this round.'); }
  else if (v.open) { statusCls += ' hot'; status = el('span', {}, el('b', {}, 'Spoons are going! '), 'Grab one NOW!'); }
  else if (mine) { statusCls += ' hot'; status = el('span', {}, el('b', {}, 'Four of a kind! '), 'Grab a spoon!'); }
  else status = el('span', {}, hand.length >= 5 ? el('span', {}, el('b', {}, 'Tap a card '), `to pass it to ${v.passTo ? name(v.passTo) : 'the discards'}.`) : 'Waiting for a card to come in…');

  // Cards: sorted so matching ranks sit together.
  const cnt = rankOf(hand);
  const sorted = hand.slice().sort((a, b) => cnt[b.r] - cnt[a.r] || (a.r < b.r ? -1 : a.r > b.r ? 1 : 0) || a.id - b.id);
  const canPass = inPlay && hand.length >= 5 && !got;
  const newOnes = new Set(hand.filter(c => !S.ids.has(c.id)).map(c => c.id));
  if (v.round !== S.round) { S.round = v.round; newOnes.clear(); }
  S.ids = new Set(hand.map(c => c.id));
  const slots = sorted.map(c => el('button', {
    class: `spp-c${newOnes.has(c.id) ? ' fresh' : ''}${cnt[c.r] >= 3 ? ' match' : ''}`, disabled: !canPass, 'aria-label': `Pass ${c.r}`,
    onclick: () => act({ type: 'pass', card: c.id }),
  }, cardNode(c, { w: 88 })));
  while (slots.length < 5) slots.push(el('div', { class: 'spp-slot' }, v.phase === 'play' ? (v.incoming ? 'Card arriving…' : 'Waiting for a card') : ''));

  // The giant spoon.
  const early = v.lockUntil && Date.now() < v.lockUntil;
  const btn = el('button', {
    class: `spp-spoon${got ? ' have' : v.open || mine ? ' go' : ''}`, disabled: !inPlay || got,
    onclick: () => { if (!got) act({ type: 'grab' }); },
  }, spoonNode(), got ? 'Got a spoon!' : 'GRAB A SPOON');

  put(app, header, el('div', { class: statusCls }, status), myLetters,
    el('div', { class: 'panel' },
      el('div', { class: 'spp-hand' }, slots),
      el('div', { class: 'spp-meta' }, el('span', {}, 'Incoming: ', el('b', {}, String(v.incoming || 0))), el('span', {}, v.passTo ? ['Passing to ', el('b', {}, name(v.passTo))] : 'Passing to the discards'))),
    others,
    el('div', { class: 'spp-bar' }, btn,
      !v.open && !mine && inPlay ? el('div', { class: 'muted', style: { textAlign: 'center', fontSize: '13px', marginTop: '6px' } }, early ? 'Too early! That cost you a letter.' : 'Grabbing before anyone has four of a kind costs a letter.') : null));
}
