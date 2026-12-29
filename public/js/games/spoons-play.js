// Spoons: phone. Your cards big: tap one to pass it left. A giant spoon button grabs a spoon.
import { el, morph, sfx } from '../net.js';
import { CSS as COMMON, cardNode, spoonNode, letterTiles, rankOf } from './spoons-common.js';

const css = COMMON + `
.spp-status { flex-shrink: 0; background: #fffaf0; color: var(--ink); border: 3px solid #b81f2a; border-radius: 12px; padding: 6px 12px; font-size: 16px; line-height: 20px; min-height: 40px; display: flex; flex-direction: column; justify-content: center; text-align: center; }
.spp-status b { color: #b81f2a; }
.spp-status.hot { background: #ffe9a8; } .spp-status.bad { background: #ffd9d2; }
.spp-letrow { flex-shrink: 0; display: flex; justify-content: center; }
.spp-table { flex-shrink: 0; display: flex; flex-direction: column; gap: 6px; padding: 10px 6px 6px; border-radius: 16px; background: rgba(0,0,0,.25); }
.spp-hand { display: flex; gap: 4px; justify-content: center; }
.spp-c { border: 0; padding: 0; background: none; border-radius: 8px; transition: transform .12s; touch-action: manipulation; }
.spp-c:active:not(:disabled) { transform: translateY(-10px) scale(.96); }
.spp-c.fresh { animation: sp-in .35s cubic-bezier(.2,.7,.3,1) both; }
.spp-c.match .pc-card { box-shadow: 0 0 0 3px var(--gold), 0 6px 14px rgba(0,0,0,.4); }
.spp-slot { box-sizing: border-box; border-radius: 8px; border: 2px dashed rgba(255,255,255,.4); display: flex; align-items: center; justify-content: center; text-align: center; font-size: 13px; line-height: 1.2; color: var(--mint); font-weight: 700; }
.spp-meta { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; color: var(--mint); font-weight: 600; white-space: nowrap; }
.spp-meta span { min-width: 0; overflow: hidden; text-overflow: ellipsis; } .spp-meta b { color: var(--cream); }
.spp-others { flex-shrink: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 6px; }
.spp-oth { min-width: 0; display: flex; align-items: center; gap: 5px; background: rgba(0,0,0,.25); border-radius: 8px; padding: 2px 6px; font-size: 13px; line-height: 20px; white-space: nowrap; }
.spp-oth > i { font-style: normal; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.spp-oth .sp-letters { gap: 1px; } .spp-oth .sp-letters i { border-radius: 3px; }
.spp-oth.has { color: #8fe0b3; box-shadow: inset 0 0 0 1.5px #8fe0b3; } .spp-oth.out { opacity: .4; }
.spp-bar { flex: 1 1 0; min-height: 64px; display: flex; flex-direction: column; gap: 4px; }
.spp-spoon { flex: 1 1 0; min-height: 0; max-height: 190px; margin: auto 0; width: 100%; display: flex; align-items: center; justify-content: center; gap: 16px; font-family: var(--serif); font-size: 30px; font-weight: 800; color: var(--ink); border-radius: 40px / 50%; border: 4px solid #8a929c; background: linear-gradient(#f4f6f8, #b9c0c9 55%, #d9dee4); box-shadow: 0 6px 18px rgba(0,0,0,.4); touch-action: manipulation; overflow: hidden; }
.spp-spoon:active:not(:disabled) { transform: scale(.97); }
.spp-spoon .sp-spoon { --sw: 20px; transform: rotate(-35deg); }
.spp-spoon.go { background: linear-gradient(#fff, #c4cbd4 55%, #eef1f4); border-color: #ffd96b; box-shadow: 0 0 0 4px rgba(255,217,107,.45), 0 6px 18px rgba(0,0,0,.4); animation: sp-throb .7s ease-in-out infinite; }
@keyframes sp-throb { 50% { transform: scale(1.03); } }
.spp-spoon.have { background: linear-gradient(#8fe0b3, #4fbf8a); border-color: #2f9a5e; }
.spp-spoon:disabled:not(.have) { background: #1d2f27; color: rgba(241,239,232,.45); border-color: rgba(255,255,255,.12); }
.spp-warn { flex-shrink: 0; text-align: center; font-size: 13px; line-height: 16px; height: 16px; color: var(--mint); }
.spp .pc-card.back { background: #fff; }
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
  if (!v.order.includes(me)) { morph(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }
  const myLetters = el('div', { style: { display: 'flex', justifyContent: 'center' } }, letterTiles(v.word, v.letters[me], 28));
  myLetters.className = 'spp-letrow';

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
    morph(app, header,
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
  const others = el('div', { class: 'spp-others' }, v.order.filter(id => id !== me).map(id => el('div', { class: `spp-oth${v.grabbed.includes(id) ? ' has' : ''}${v.out[id] ? ' out' : ''}`, 'aria-label': `${name(id)}${v.grabbed.includes(id) ? ' has a spoon' : ''}` },
    el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '10px', height: '10px' } }), el('i', {}, name(id)), letterTiles(v.word, v.letters[id], 12))));

  if (isOut) {
    morph(app, el('div', { class: 'onescreen' }, header, el('div', { class: 'spp-status bad' }, el('b', {}, "You're out. "), 'Watch the TV to see who wins.'), myLetters, others));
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
  const cw = Math.min(window.innerWidth >= 700 ? 110 : 64, Math.floor((Math.min(window.innerWidth, 700) - 60) / 5));
  const slots = sorted.map(c => el('button', {
    class: `spp-c${newOnes.has(c.id) ? ' fresh' : ''}${cnt[c.r] >= 3 ? ' match' : ''}`, disabled: !canPass, 'aria-label': `Pass ${c.r}`,
    onclick: () => { sfx.flip(); act({ type: 'pass', card: c.id }); },
  }, cardNode(c, { w: cw })));
  while (slots.length < 5) slots.push(el('div', { class: 'spp-slot', style: { width: `${cw}px`, height: `${Math.round(cw * 1.4)}px` } }, v.phase === 'play' ? (v.incoming ? 'Coming…' : 'Wait') : ''));

  // The giant spoon.
  const early = v.lockUntil && Date.now() < v.lockUntil;
  const btn = el('button', {
    class: `spp-spoon${got ? ' have' : v.open || mine ? ' go' : ''}`, disabled: !inPlay || got,
    onclick: () => { if (!got) { sfx.tick(); act({ type: 'grab' }); } },
  }, spoonNode(), got ? 'Got a spoon!' : 'GRAB A SPOON');

  morph(app, el('div', { class: 'onescreen' }, header, el('div', { class: statusCls }, status), myLetters,
    el('div', { class: 'spp-table' },
      el('div', { class: 'spp-hand' }, slots),
      el('div', { class: 'spp-meta' }, el('span', {}, 'Incoming: ', el('b', {}, String(v.incoming || 0))), el('span', {}, v.passTo ? ['Passing to ', el('b', {}, name(v.passTo))] : 'Passing to the discards'))),
    others,
    el('div', { class: 'spp-bar' }, btn,
      el('div', { class: 'spp-warn' }, !v.open && !mine && inPlay ? (early ? 'Too early! That cost you a letter.' : 'Grab too early and you get a letter.') : ''))));
}
