// Euchre — TV: the trick in the middle, team scores, trump indicator.
import { el, morph } from '../net.js';
import { ensureCss, cardNode, fmtCard } from './rummy-common.js';
import { CSS as ECSS, trickTable, suitNode, suitText } from './euchre-common.js';

const CSS = ECSS + `
.et { display: flex; flex-direction: column; gap: 14px; height: 100%; }
.et-top { display: flex; align-items: baseline; gap: 14px; height: 50px; flex-shrink: 0; }
.et-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.et-row { flex: 1; display: flex; gap: 24px; min-height: 0; }
.et-side { width: 380px; display: flex; flex-direction: column; gap: 14px; }
.et-team { background: var(--panel); border: 3px solid transparent; border-radius: 22px; padding: 18px 22px; display: flex; flex-direction: column; gap: 4px; }
.et-team.mk { border-color: var(--gold); }
.et-team .nm { font-size: 24px; line-height: 30px; height: 30px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 700; color: var(--mint); } .et-team .big { font-family: var(--serif); font-size: 96px; font-weight: 800; line-height: 1; }
.et-team .sm { font-size: 20px; line-height: 26px; height: 26px; white-space: nowrap; color: var(--mint); }
.et-pips { display: flex; gap: 8px; margin-top: 6px; } .et-pips i { width: 26px; height: 26px; border-radius: 50%; background: rgba(255,255,255,.12); } .et-pips i.w { background: var(--gold); }
.et-center { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; }
.et-slot { height: 100px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
.et-trump { display: flex; align-items: center; gap: 16px; background: rgba(0,0,0,.3); border-radius: 999px; padding: 8px 28px 8px 20px; font-size: 30px; font-weight: 700; }
.et-trump .eu-suit { font-size: 64px; }
.et-say { background: var(--cream); color: var(--ink); border-radius: 22px; padding: 0 28px; font-size: 30px; font-weight: 600; text-align: center; max-width: 900px; box-sizing: border-box; height: 92px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.et-say .sy { line-height: 1.2; max-height: 2.4em; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.et-say.lbl { height: auto; padding: 10px 24px; }
.et-say b { font-family: var(--serif); } .et-say b.red { color: #c4442a; }
.et .eu-table { width: 780px; }
.et .eu-seat .nm { padding: 4px 16px; }
.et-up { display: flex; align-items: center; gap: 24px; }
.et-title { color: var(--gold); text-shadow: 0 2px 0 rgba(0,0,0,.5); }
.et-team { position: relative; background: repeating-linear-gradient(transparent 0 33px, rgba(70,110,170,.28) 33px 34px), linear-gradient(#f8efd6, #ecdcb4); color: #3a1d0c; border: 3px solid #8a5a22; border-top: 12px solid #b3382a; border-radius: 8px; box-shadow: 0 6px 0 rgba(0,0,0,.35), 0 12px 18px rgba(0,0,0,.35); padding-top: 10px; }
.et-team .nm { color: #7a4a22; font-weight: 800; letter-spacing: .02em; }
.et-team .big { color: #3a1d0c; font-weight: 400; font-size: 90px; }
.et-team .sm { color: #7a4a22; font-weight: 700; }
.et-team.mk { border-color: #b3382a; }
.et-team.mk .nm { padding-right: 112px; }
.et-team.mk::after { content: 'MAKERS'; position: absolute; right: 12px; top: 8px; font-weight: 900; letter-spacing: 3px; font-size: 16px; color: #b3382a; border: 3px solid #b3382a; border-radius: 6px; padding: 0 8px; transform: rotate(6deg); opacity: .9; }
.et-pips i { background: rgba(58,29,12,.12); box-shadow: inset 0 0 0 2px rgba(58,29,12,.3); }
.et-pips i.w { background: radial-gradient(circle at 40% 35%, #f6d77a, #c9922c 70%); border: 3px dashed #7a5a14; box-sizing: border-box; box-shadow: 0 2px 0 rgba(0,0,0,.35); }
.et-trump { background: linear-gradient(#fff4d8, #e8c88a); color: #3a1d0c; border: 4px solid #8a5a22; padding: 6px 30px 6px 8px; box-sizing: border-box; height: 100px; letter-spacing: 3px; text-transform: uppercase; font-weight: 800; box-shadow: 0 6px 0 rgba(0,0,0,.4); }
.et-trump .eu-suit { width: 80px; height: 80px; border-radius: 50%; background: #fffaf0; display: flex; align-items: center; justify-content: center; font-size: 56px; box-shadow: inset 0 0 0 3px #8a5a22; text-shadow: none; }
.et-trump .eu-suit.red { color: #c4442a; } .et-trump .eu-suit.blk { color: #1a120c; }
.et-trump b { font-family: var(--serif); font-weight: 400; letter-spacing: 1px; color: #3a1d0c; }
.et-say { background: #fbf2dc; border: 3px dashed #b3562c; outline: 4px solid #fbf2dc; outline-offset: -1px; }
.et .eu-table { padding: 8px 36px; }
`;
const sum = (v, t) => v.order.reduce((a, id) => a + (v.teams[id] === t ? v.tricks[id] : 0), 0);

export function render(root, v, ctx) {
  ensureCss('eu-tv-css', CSS);
  const P = ctx.players, name = (id) => P.get(id)?.name || '?';
  const ev = v.lastEvent;
  if (ev && ctx.prev && ctx.prev.seq !== v.seq) {
    if (ev.kind === 'play' || ev.kind === 'deal' || ev.kind === 'pickup') ctx.sfx.flip();
    else if (ev.kind === 'trump' || ev.kind === 'trick') ctx.sfx.chime();
    else if (ev.kind === 'score') ctx.sfx.chime();
    else if (ev.kind === 'pass') ctx.sfx.splash?.();
  }
  const teamNames = [0, 1].map(t => v.order.filter(id => v.teams[id] === t).map(name).join(' & '));
  const mt = v.maker ? v.teams[v.maker] : null;
  const head = el('div', { class: 'et-top' }, el('span', { class: 'et-title' }, 'Euchre'),
    el('span', { class: 'muted', style: { fontSize: '20px', marginLeft: '12px' } }, `Hand ${v.handNo} · first to ${v.target}${v.current ? ` · ${name(v.current)}'s turn` : ''}`),
    el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause'));
  const teams = el('div', { class: 'et-side' }, [0, 1].map(t => el('div', { class: `et-team${mt === t && v.phase !== 'scored' ? ' mk' : ''}` },
    el('div', { class: 'nm' }, teamNames[t]), el('div', { class: 'big' }, String(v.scores[t])),
    el('div', { class: 'sm' }, `Tricks this hand: ${sum(v, t)}`),
    el('div', { class: 'et-pips' }, Array.from({ length: 5 }, (_, i) => el('i', { class: i < sum(v, t) ? 'w' : '' }))))));

  let say;
  const me0 = v.order[0];
  if (v.phase === 'bid1') say = [el('b', {}, name(v.current)), ' — order up the ', fmtCard(v.upcard), ' or pass?'];
  else if (v.phase === 'bid2') say = [el('b', {}, name(v.current)), ` — name trump (not ${{ s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' }[v.turnedDown]}).`];
  else if (v.phase === 'discard') say = [el('b', {}, name(v.dealer)), ' picks up the card and discards one.'];
  else if (v.phase === 'trickEnd') say = [el('b', {}, name(v.lastTrick.winner)), ' takes the trick.'];
  else if (v.phase === 'scored') {
    const r = v.result;
    say = [el('b', {}, r.by === 0 || r.by === 1 ? teamNames[r.by] : ''), r.kind === 'euchre' ? ` euchre them and score ${r.pts}!` : r.kind === 'alone' ? ` won alone: ${r.pts} points!` : ` score ${r.pts}.`,
      v.nextAt ? [' Next hand in ', el('span', { 'data-ends': v.nextAt, 'data-fmt': 's' }, ''), 's'] : null];
  } else if (ev && ev.kind === 'pass') say = [el('b', {}, name(ev.by)), ' passes.'];
  else say = ev && ev.kind === 'trump' ? [el('b', {}, name(ev.by)), ev.alone ? ' goes alone!' : ' calls trump.'] : '';

  const up = v.upcard ? el('div', { class: 'et-up' }, cardNode(v.upcard, { w: 70 })) : null;
  const trump = v.trump ? el('div', { class: 'et-trump' }, suitNode(v.trump), el('span', {}, 'Trump · ', suitText(v.trump).textContent)) : null;
  const center = el('div', { class: 'et-center' },
    el('div', { class: 'et-slot' }, v.phase === 'bid1' && up ? el('div', { class: 'et-up' }, up, el('div', { class: 'et-say lbl', style: { fontSize: '26px' } }, 'Turned-up card')) : trump),
    v.phase === 'scored' ? null : trickTable(v, me0, P, { w: 100, fs: 22, you: false }),
    el('div', { class: 'et-say', style: say && say.length ? null : { visibility: 'hidden' } }, el('div', { class: 'sy' }, say && say.length ? say : ' ')));
  morph(root, el('div', { class: 'et' }, head, el('div', { class: 'et-row' }, teams, center)));
}
export const resultsBehind = true;
