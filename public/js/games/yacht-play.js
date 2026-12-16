// Yacht — phone / PC controller.
import { el, dieFace, put } from '../net.js';

const css = `
.yp-dice { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; }
.yp-dice .slot { display: flex; flex-direction: column; align-items: center; gap: 6px; }
.yp-dice .die { width: 100%; height: auto; aspect-ratio: 1; max-width: 76px; border-radius: 15px; border-width: 3px; box-shadow: 0 5px 0 #c9b893; }
.yp-dice .die.held { transform: translateY(-8px); }
.yp-dice .die-label { font-size: 11px; height: 13px; }
.yp-dice { box-sizing: border-box; padding: 12px 10px 4px; border-radius: 12px; background: repeating-linear-gradient(0deg, #9b7447 0 30px, #6b4a28 30px 33px), #9b7447; box-shadow: 0 0 0 3px #5a3b1c, inset 0 5px 12px rgba(0,0,0,.45); }
.yp-dice .die-label { color: #fff3d0; }
.yp-cat { background: linear-gradient(180deg, #fbf8ee, #f1ead6); color: #0f2342; border: 2px solid #c9a766; border-radius: 6px; }
.yp-cat small { color: #4a6288; opacity: 1; }
.yp-cat.used { background: rgba(251,248,238,.12); border-color: rgba(201,167,102,.35); color: #a9c1e6; }
.yp-cat.on { background: #fff; border-color: #b3261e; box-shadow: 0 0 0 2px #b3261e; }
.yp-cat.open { border-color: #c9a766; }
.yp-cat.best { border-color: #b3261e; box-shadow: 0 0 0 1px #b3261e; }
.yp-cat.best b::before { color: #b3261e; }
.yp-cat.poor b, .yp-cat.zero b { color: #8a7a6a; }
.yp-roll { height: 62px; font-size: 20px; }
.yp-cats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.yp-cat { display: flex; justify-content: space-between; align-items: center; gap: 6px; min-height: 50px; padding: 0 14px; border-radius: 12px; border: 2px solid transparent; background: var(--panel); color: var(--cream); font-size: 15px; font-weight: 500; text-align: left; }
.yp-cat b { font-family: var(--serif); font-size: 20px; }
.yp-cat.used { background: transparent; border-color: rgba(246,238,220,.15); color: #9fb3a7; cursor: default; }
.yp-cat.used b { font-size: 17px; }
.yp-cat.zero b { color: #c9a29a; }
.yp-cat.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.yp-cat.open { border-color: rgba(246,238,220,.45); }
.yp-cat.best { border-color: var(--gold); box-shadow: 0 0 0 1px var(--gold); }
.yp-cat.best b::before { content: '\\2605 '; color: var(--gold); font-size: 14px; }
.yp-cat.on b::before { color: #8a5a00; }
.yp-cat.poor b { color: #c9a29a; }
.yp-cat.used span { text-decoration: line-through; text-decoration-color: rgba(159,179,167,.5); }
.yp-cat small { display: block; font-size: 11px; font-weight: 400; opacity: .7; }
.yp-left { display: flex; justify-content: space-between; align-items: baseline; font-size: 14px; color: var(--mint); padding: 0 4px; }
.yp-left b { color: var(--gold); font-size: 16px; }
.yp-score { min-height: 56px; font-size: 18px; margin-bottom: 14px; }
.yp-cat.closed { cursor: default; }
.yp-total { display: flex; justify-content: space-between; align-items: baseline; font-size: 15px; color: var(--mint); padding: 0 4px; }
.yp-total b { font-family: var(--serif); font-size: 26px; color: var(--cream); }
.yp-keys { font-size: 13px; color: var(--mint); text-align: center; }
.yp-wait { background: var(--panel); border-radius: 18px; padding: 16px; display: flex; flex-direction: column; gap: 12px; align-items: center; }
.yp-wait .die { width: 48px; height: 48px; border-radius: 10px; border-width: 2px; box-shadow: 0 3px 0 #c9b893; }
.yp-wait .die.held { transform: translateY(-5px); }
`;
function ensureCss() {
  if (document.getElementById('yacht-play-css')) return;
  document.head.append(el('style', { id: 'yacht-play-css' }, css));
}

let picked = null, pickedFor = null;
const isFine = matchMedia('(pointer: fine)').matches;

export function render(app, v, ctx) {
  ensureCss();
  const me = ctx.players.get(ctx.pid);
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
    put(app, header,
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

  const dice = (big) => v.dice.map((d, i) => {
    const held = v.rolled && v.held[i];
    const cls = `die${held ? ' held' : ''}${v.rolled ? '' : ' blank'}`;
    const can = big && mine && v.rolled && v.rollsLeft > 0;
    const face = can
      ? el('button', { class: cls, 'aria-label': `Die ${i + 1}: ${d}${held ? ', held' : ''}`, onclick: () => ctx.act({ type: 'hold', index: i }).catch(() => {}) }, dieFace(d))
      : el('div', { class: cls }, dieFace(d));
    return big ? el('div', { class: 'slot' }, face, el('span', { class: 'die-label' }, held ? 'HELD' : '')) : face;
  });

  const openCount = v.cats.filter(c => myCard[c.id] == null).length;
  const showPots = mine && v.rolled;
  const bestPts = showPots ? Math.max(0, ...Object.values(v.potentials)) : 0;
  const cats = v.cats.map(c => {
    const used = myCard[c.id] != null;
    if (used) return el('div', { class: `yp-cat used${myCard[c.id] === 0 ? ' zero' : ''}`, 'aria-label': `${c.name}: taken, ${myCard[c.id]} points` }, el('span', {}, c.name), el('b', {}, myCard[c.id]));
    if (!showPots) return el('div', { class: 'yp-cat open closed', 'aria-label': `${c.name}: open` }, el('span', {}, c.name), el('b', {}, '\u2013'));
    const pot = v.potentials[c.id];
    const best = bestPts > 0 && pot === bestPts;
    return el('button', { class: `yp-cat open${best ? ' best' : ''}${pot === 0 ? ' poor' : ''}${picked === c.id ? ' on' : ''}`, 'aria-label': `${c.name}: would score ${pot}`,
      onclick: () => { picked = picked === c.id ? null : c.id; render(app, v, ctx); } },
      el('span', {}, c.name), el('b', {}, pot));
  });
  const leftBar = el('div', { class: 'yp-left' }, el('span', {}, 'Open boxes (bright) \u00b7 taken (dim)'), el('b', {}, `${openCount} left`));

  if (!mine) {
    put(app, header,
      el('div', {}, el('h1', {}, `${cur?.name || 'Someone'}'s turn`),
        el('div', { class: 'sub' }, v.rolled ? `Roll ${3 - v.rollsLeft} of 3` : 'Waiting for the first roll')),
      el('div', { class: 'yp-wait' }, el('div', { style: { display: 'flex', gap: '10px' } }, dice(false))),
      el('div', { class: 'yp-total' }, el('span', {}, `Your scorecard · ${me?.name || ''}`), el('b', {}, myScore)),
      leftBar, el('div', { class: 'yp-cats' }, cats));
    return;
  }

  const rollsText = !v.rolled ? '3 rolls this turn' : v.rollsLeft ? `${v.rollsLeft} roll${v.rollsLeft > 1 ? 's' : ''} left` : 'no rolls left';
  const allHeld = v.rolled && v.held.every(Boolean);
  const pickedCat = picked && v.cats.find(c => c.id === picked);
  put(app, header,
    el('div', {}, el('h1', {}, `Your turn, ${me?.name || ''}`),
      el('div', { class: 'sub' }, v.joker ? 'Extra Yacht! +100, and straights & full house score full points' : v.rolled ? `Tap dice to hold · ${rollsText}` : 'Roll to start your turn')),
    el('div', { class: 'yp-dice' }, dice(true)),
    el('button', { class: 'btn wide yp-roll', disabled: v.rollsLeft <= 0 || allHeld, onclick: () => ctx.act({ type: 'roll' }).catch(() => {}) },
      !v.rolled ? 'Roll dice' : v.rollsLeft <= 0 ? 'Out of rolls' : allHeld ? 'Release a die to roll' : 'Roll again'),
    el('div', { class: 'yp-total' }, el('span', {}, v.rolled ? 'Pick a box to score' : 'Your scorecard'), el('b', {}, myScore)),
    leftBar,
    el('div', { class: 'yp-cats' }, cats),
    el('button', { class: 'btn ghost wide yp-score', disabled: !pickedCat, onclick: () => { const c = picked; picked = null; ctx.act({ type: 'score', cat: c }).catch(() => {}); } },
      pickedCat ? `Confirm: ${pickedCat.name} for ${v.potentials[picked]}` : (v.rolled ? 'Tap a box, then confirm' : 'Pick a box')),
    ...(isFine ? [el('div', { class: 'yp-keys' }, 'Keyboard: R roll · 1–5 hold · Enter scores the selected box')] : []));
}

export function hotkey(key, v, ctx) {
  if (v.current !== ctx.pid || v.finished) return false;
  if (key === 'r' || key === 'R' || key === ' ') { ctx.act({ type: 'roll' }).catch(() => {}); return true; }
  if (/^[1-5]$/.test(key) && v.rolled && v.rollsLeft > 0) { ctx.act({ type: 'hold', index: Number(key) - 1 }).catch(() => {}); return true; }
  if (key === 'Enter' && picked && picked in v.potentials) { const c = picked; picked = null; ctx.act({ type: 'score', cat: c }).catch(() => {}); return true; }
  return false;
}
