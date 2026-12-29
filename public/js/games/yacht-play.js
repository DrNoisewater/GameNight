// Yacht — phone / PC controller.
import { el, dieFace, morph, sfx } from '../net.js';

const css = `
.yp-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; flex-shrink: 0; }
.yp-head h1 { margin: 0; font-size: 26px; line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.yp-head .sub { margin: 2px 0 0; font-size: 14px; line-height: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.yp-sum { flex-shrink: 0; text-align: right; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: var(--mint); }
.yp-sum b { display: block; font-family: var(--serif); font-size: 28px; line-height: 1; letter-spacing: 0; color: var(--cream); }
.yp-dice { flex-shrink: 0; display: flex; justify-content: center; gap: 10px; box-sizing: border-box; padding: 12px 10px 6px; border-radius: 12px; background: repeating-linear-gradient(0deg, #9b7447 0 30px, #6b4a28 30px 33px), #9b7447; box-shadow: 0 0 0 3px #5a3b1c, inset 0 5px 12px rgba(0,0,0,.45); }
.yp-dice .slot { width: 17%; max-width: 68px; display: flex; flex-direction: column; align-items: center; }
.yp-dice .die { width: 100%; height: auto; aspect-ratio: 1; border-radius: 22%; border-width: 3px; box-shadow: 0 4px 0 #c9b893; padding: 0; }
.yp-dice .die.held { transform: translateY(-5px); border-color: #b3261e; box-shadow: 0 0 0 2px #b3261e, 0 7px 0 #c9b893; }
.yp-dice .die-label { font-size: 10px; line-height: 12px; height: 12px; margin-top: 3px; color: #fff3d0; }
.yp-go { flex-shrink: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 8px; }
.yp-go .btn { min-height: 50px; padding: 4px 8px; font-size: 17px; line-height: 1.15; margin: 0; }
.yp-go .btn small { display: block; font-size: 12px; font-weight: 600; opacity: .85; }
.yp-cats { flex: 1 1 0; min-height: 0; max-height: 500px; display: grid; grid-auto-flow: column; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: repeat(7, minmax(0, 1fr)); gap: 5px 8px; }
.yp-cat { display: flex; justify-content: space-between; align-items: center; gap: 7px; min-height: 0; margin: 0; padding: 0 10px; border-radius: 6px; border: 2px solid #c9a766; background: linear-gradient(180deg, #fbf8ee, #f1ead6); color: #0f2342; font-size: 15px; font-weight: 600; text-align: left; }
.yp-cat span { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.yp-cat b { font-family: var(--serif); font-size: 19px; }
.yp-cat .die { width: 22px; height: 22px; border-radius: 5px; border: 1.5px solid #0f2342; box-shadow: none; flex-shrink: 0; }
.yp-cat .die .pip { width: 21%; height: 21%; }
.yp-cat.best { border-color: #b3261e; box-shadow: 0 0 0 1px #b3261e; }
.yp-cat.best b { color: #b3261e; }
.yp-cat.best b::before { content: '\\2605 '; font-size: 13px; }
.yp-cat.poor b { color: #8a7a6a; }
.yp-cat.on { background: #b3261e; border-color: #fff; color: #fff; box-shadow: 0 0 0 2px #b3261e; }
.yp-cat.on b { color: #fff; }
.yp-cat.on .die { background: #fff; }
.yp-cat.used, .yp-cat.bonus { background: rgba(251,248,238,.1); border-color: rgba(201,167,102,.35); color: #b9cdec; font-weight: 500; }
.yp-cat.used .die { opacity: .55; }
.yp-cat.used b { color: #fff; } .yp-cat.zero b { color: #c9a29a; }
.yp-cat.bonus { border-style: dashed; font-size: 14px; } .yp-cat.bonus b { font-size: 16px; }
.yp-keys { font-size: 13px; color: var(--mint); text-align: center; flex-shrink: 0; }
`;
function ensureCss() {
  if (document.getElementById('yacht-play-css')) return;
  document.head.append(el('style', { id: 'yacht-play-css' }, css));
}

let picked = null, pickedFor = null, tumble = {};
const isFine = matchMedia('(pointer: fine)').matches;

export function render(app, v, ctx) {
  ensureCss();
  const cur = ctx.players.get(v.current);
  const mine = v.current === ctx.pid;
  const turnKey = `${v.round}:${v.current}`;
  if (pickedFor !== turnKey) { picked = null; pickedFor = turnKey; }
  if (picked && !(picked in v.potentials)) picked = null;

  const myCard = v.cards[ctx.pid] || {};
  const myScore = v.scores[ctx.pid]?.total ?? 0;
  const header = el('div', { class: 'bar' },
    el('span', { class: 'eyebrow' }, 'Yacht'),
    el('span', { class: 'muted', style: { fontSize: '13px' } }, `Round ${v.round} of ${v.rounds}`));

  if (v.finished) {
    const ranks = [...v.order].sort((a, b) => v.scores[b].total - v.scores[a].total);
    const won = v.winners.includes(ctx.pid);
    morph(app, header,
      el('div', {}, el('h1', {}, won ? 'You won!' : 'Game over'), el('div', { class: 'sub' }, `You scored ${myScore}. Play again from the TV or below.`)),
      el('div', { class: 'panel' }, ranks.map((id, i) => {
        const p = ctx.players.get(id);
        return el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1), el('span', { class: 'swatch', style: { background: p?.color } }),
          el('span', {}, p?.name || '?'), el('b', { style: { marginLeft: 'auto', fontFamily: 'var(--serif)', fontSize: '20px' } }, v.scores[id].total));
      })),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'yacht' }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  // Dice that were just rolled tumble once: a new data-k makes them new elements, so the animation starts again.
  if (tumble.key !== ctx.gameKey) tumble = { key: ctx.gameKey, roll: v.rollId, k: [] };
  if (tumble.roll !== v.rollId) { tumble.roll = v.rollId; v.dice.forEach((_, i) => { if (!v.held[i]) tumble.k[i] = v.rollId; }); }
  const dice = v.dice.map((d, i) => {
    const held = v.rolled && v.held[i], can = mine && v.rolled && v.rollsLeft > 0;
    const attrs = { class: `die${held ? ' held' : ''}${v.rolled ? '' : ' blank'}${tumble.k[i] ? ' rolling' : ''}`, 'data-k': tumble.k[i] || null };
    return el('div', { class: 'slot' },
      can ? el('button', { ...attrs, 'aria-label': `Die ${i + 1}: ${d}${held ? ', held' : ''}`, onclick: () => { sfx.tick(); ctx.act({ type: 'hold', index: i }).catch(() => {}); } }, dieFace(d)) : el('div', attrs, dieFace(d)),
      el('span', { class: 'die-label' }, held ? 'HELD' : ''));
  });

  const showPots = mine && v.rolled;
  const bestPts = showPots ? Math.max(0, ...Object.values(v.potentials)) : 0;
  const cats = v.cats.map(c => {
    const icon = c.upper ? el('i', { class: 'die' }, dieFace(c.upper)) : null, pts = myCard[c.id];
    if (pts != null) return el('div', { class: `yp-cat used${pts === 0 ? ' zero' : ''}`, 'aria-label': `${c.name}: taken, ${pts} points` }, icon, el('span', {}, c.name), el('b', {}, pts));
    if (!showPots) return el('div', { class: 'yp-cat', 'aria-label': `${c.name}: open` }, icon, el('span', {}, c.name));
    const pot = v.potentials[c.id], best = bestPts > 0 && pot === bestPts;
    return el('button', { class: `yp-cat${best ? ' best' : ''}${pot === 0 ? ' poor' : ''}${picked === c.id ? ' on' : ''}`, 'aria-label': `${c.name}: would score ${pot}`,
      onclick: () => { sfx.flip(); picked = picked === c.id ? null : c.id; render(app, v, ctx); ctx.shell(); } }, icon, el('span', {}, c.name), el('b', {}, pot));
  });
  const my = v.scores[ctx.pid];
  if (my) cats.splice(6, 0, el('div', { class: 'yp-cat bonus', 'aria-label': 'Bonus: 35 points for 63 or more on the left side' }, el('span', {}, 'Bonus at 63'), el('b', {}, my.upperBonus ? '+35' : `${my.upper}`)));

  const pickedCat = picked && v.cats.find(c => c.id === picked);
  const allHeld = v.rolled && v.held.every(Boolean);
  const left = v.rollsLeft === 1 ? '1 roll left' : `${v.rollsLeft} rolls left`;
  const status = !mine ? (v.rolled ? `Roll ${3 - v.rollsLeft} of 3` : 'Waiting for the first roll')
    : v.joker ? 'Extra Yacht: +100! Pick any box' : !v.rolled ? 'Roll to start' : v.rollsLeft ? 'Tap dice to hold them, or pick a box' : 'Pick a box to score';
  morph(app, el('div', { class: 'onescreen yp' }, header,
    el('div', { class: 'yp-head' }, el('div', { style: { minWidth: 0 } }, el('h1', {}, mine ? 'Your turn!' : `${cur?.name || 'Someone'}'s turn`), el('div', { class: 'sub' }, status)),
      my ? el('div', { class: 'yp-sum' }, 'Your score', el('b', {}, myScore)) : null),
    el('div', { class: 'yp-dice' }, dice),
    mine ? el('div', { class: 'yp-go' },
      el('button', { class: 'btn', disabled: v.rollsLeft <= 0 || allHeld, onclick: () => { sfx.rattle(); ctx.act({ type: 'roll' }).catch(() => {}); } },
        !v.rolled ? 'Roll dice' : v.rollsLeft <= 0 ? 'Out of rolls' : allHeld ? 'Let go of a die' : 'Roll again', v.rollsLeft > 0 && !allHeld ? el('small', {}, left) : null),
      el('button', { class: 'btn ghost', disabled: !pickedCat, onclick: () => { const c = picked; picked = null; sfx.chime(v.potentials[c] > 0); ctx.act({ type: 'score', cat: c }).catch(() => {}); } },
        pickedCat ? [`Score ${v.potentials[picked]}`, el('small', {}, pickedCat.name)] : v.rolled ? 'Tap a box below' : 'Your score card')) : null,
    my ? el('div', { class: 'yp-cats' }, cats) : el('div', { class: 'sub' }, "You're watching this game."),
    mine && isFine ? el('div', { class: 'yp-keys' }, 'Keyboard: R roll · 1–5 hold · Enter scores the selected box') : null));
}

export function hotkey(key, v, ctx) {
  if (v.current !== ctx.pid || v.finished) return false;
  if (key === 'r' || key === 'R' || key === ' ') { ctx.act({ type: 'roll' }).catch(() => {}); return true; }
  if (/^[1-5]$/.test(key) && v.rolled && v.rollsLeft > 0) { ctx.act({ type: 'hold', index: Number(key) - 1 }).catch(() => {}); return true; }
  if (key === 'Enter' && picked && picked in v.potentials) { const c = picked; picked = null; ctx.act({ type: 'score', cat: c }).catch(() => {}); return true; }
  return false;
}
