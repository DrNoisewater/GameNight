// Hangman — TV: the rescue balloon, the word, letters used.
import { el, morph } from '../net.js';
import { ensureStyle, CHIP_CSS } from './wordparty-common.js';
import { CSS, LETTERS, balloonSvg, wordNode } from './hangman-common.js';

const css = CSS + CHIP_CSS + `
.hbt { display: flex; gap: 40px; height: 100%; align-items: stretch; }
.hbt-sky { width: 560px; flex-shrink: 0; background: linear-gradient(#274a63, #1d3a4c 60%, #1a3a31); border-radius: 26px; box-shadow: inset 0 0 0 1px var(--line); overflow: hidden; padding: 18px 20px 0; position: relative; }
.hbt-ropes { position: absolute; left: 0; right: 0; bottom: 14px; text-align: center; font-weight: 800; letter-spacing: 1.5px; color: var(--cream); font-size: 20px; text-shadow: 0 2px 6px rgba(0,0,0,.5); }
.hbt-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 18px; }
.hbt-top { display: flex; align-items: center; gap: 16px; height: 44px; flex-shrink: 0; }
.hbt-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); }
.hbt-who { font-family: var(--serif); font-size: 44px; font-weight: 700; line-height: 1.05; height: 2.1em; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.hbt-sub { font-size: 20px; line-height: 26px; color: var(--mint); height: 52px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; margin-top: 4px; }
.hbt-slot { height: 46px; flex-shrink: 0; }
.hbt-slot2 { height: 24px; flex-shrink: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.hbt-board { flex: 1; display: flex; align-items: center; justify-content: center; background: var(--panel); border-radius: 22px; box-shadow: inset 0 0 0 1px var(--line); padding: 20px; --hb-w: 56px; --hb-h: 74px; --hb-fs: 44px; }
.hbt-board.long { --hb-w: 42px; --hb-h: 58px; --hb-fs: 34px; }
.hbt-letters { display: grid; grid-template-columns: repeat(13, 1fr); gap: 8px; }
.hbt-l { height: 54px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 26px; background: rgba(255,255,255,.07); color: var(--cream); }
.hbt-l.hit { background: #2f7d5a; }
.hbt-l.miss { background: #7d2f2a; color: #f3c2b8; text-decoration: line-through; opacity: .85; }
.hbt-foot { min-height: 40px; flex-shrink: 0; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.hbt-foot .wpc-chip { line-height: 1.2; box-sizing: border-box; height: 38px; font-size: 18px; padding: 7px 16px 7px 11px; }
.hbt-foot .wpc-chip b { font-size: 22px; }
.hbt-reveal { font-size: 22px; font-weight: 700; padding: 10px 18px; border-radius: 14px; background: var(--cream); color: var(--ink); align-self: flex-start; }
.hbt-sky { background: radial-gradient(circle at 20% 12%, rgba(255,255,255,.9) 0 1.5px, transparent 2px) 0 0/90px 70px, radial-gradient(circle at 70% 40%, rgba(255,255,255,.7) 0 1px, transparent 2px) 0 0/60px 90px, linear-gradient(#1d1946 0%, #5a2d6e 45%, #c4586a 80%, #f0a060 100%); box-shadow: inset 0 0 0 3px #3a2410, 0 10px 26px rgba(0,0,0,.4); border-radius: 22px; }
.hbt-board { background: rgba(30,14,40,.55); border-radius: 18px; }
.hbt-l { background: linear-gradient(145deg, #e7c48a, #cf9f58); color: #3a2410; box-shadow: inset 0 2px 0 rgba(255,255,255,.4), 0 3px 0 #7d5428; font-family: 'Zilla Slab', var(--serif), serif; }
.hbt-l.hit { background: linear-gradient(145deg, #8fd6a8, #3f9a68); color: #0d3a22; }
.hbt-l.miss { background: rgba(30,14,40,.5); box-shadow: inset 0 2px 4px rgba(0,0,0,.5); color: #c88a80; }
.hbt-reveal { background: linear-gradient(145deg, #e7c48a, #cf9f58); box-shadow: 0 4px 0 #7d5428; }
`;

export function render(root, v, ctx) {
  ensureStyle('hb-tv-css', css);
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const L = v.last;
  const fresh = L && ctx.prev && ctx.prev.last?.seq !== L.seq;
  const prevHits = new Set(ctx.prev ? ctx.prev.slots.map((s, i) => s.c && !s.missed ? i : -1) : []);
  const pop = new Set(v.slots.map((s, i) => (s.c && !s.missed && !s.sep && !prevHits.has(i) && ctx.prev && ctx.prev.round === v.round) ? i : -1).filter(i => i >= 0));
  if (fresh) {
    if (L.kind === 'letter' || L.kind === 'solve') { L.hit ? ctx.sfx.chime(true) : ctx.sfx.chime(false); }
    if (L.kind === 'letter') ctx.toast(L.hit ? `${name(L.pid)} found ${L.count} × ${L.letter}` : `${name(L.pid)}: no ${L.letter}. A rope snaps!`);
    else if (L.kind === 'solve') ctx.toast(L.hit ? `${name(L.pid)} solved it!` : `${name(L.pid)} guessed "${L.word}". Wrong, a rope snaps!`);
  }
  if (ctx.prev && ctx.prev.phase !== 'reveal' && v.phase === 'reveal') v.outcome === 'lost' ? ctx.sfx.boom() : ctx.sfx.chime(true);

  let who, sub = '';
  if (v.finished) { who = 'All rounds done'; }
  else if (v.phase === 'setup') { who = `${name(v.setter)} is choosing…`; sub = 'Picking a secret word on their phone'; }
  else if (v.phase === 'reveal') {
    who = v.outcome === 'won' ? `${name(v.solver)} saved the balloon!` : 'The balloon floated away';
    sub = 'Next round starts in a moment';
  } else if (v.mode === 'turns') { who = `${name(v.current)}'s turn`; sub = 'Pick a letter on your phone, or try to solve it'; }
  else { who = 'Free-for-all'; sub = 'Anyone can guess any time. First to a letter scores it!'; }

  const longest = Math.max(...(v.slots.length ? [v.slots.length] : [0]));
  const board = v.phase === 'setup'
    ? el('div', { class: 'hbt-board' }, el('div', { style: { fontSize: '34px', color: 'var(--mint)', textAlign: 'center' } }, 'A secret word is on its way…'))
    : el('div', { class: `hbt-board${longest > 14 ? ' long' : ''}` }, wordNode(v.slots, { pop }));

  const letters = el('div', { class: 'hbt-letters' }, LETTERS.map(l => el('div', { class: `hbt-l${v.hits.includes(l) ? ' hit' : v.wrong.includes(l) ? ' miss' : ''}` }, l)));
  const wrongWords = v.wrongWords.length ? el('div', { class: 'muted', style: { fontSize: '18px', lineHeight: '24px' } }, `Wrong guesses: ${v.wrongWords.join(', ')}`) : null;

  morph(root, el('div', { class: 'hbt' },
    el('div', { class: 'hbt-sky' }, el('div', { html: balloonSvg(v.lives, v.maxLives), style: { height: '100%' } }),
      el('div', { class: 'hbt-ropes' }, v.phase === 'setup' ? '' : `${Math.max(0, v.lives)} ROPES LEFT`)),
    el('div', { class: 'hbt-main' },
      el('div', { class: 'hbt-top' }, el('span', { class: 'hbt-title' }, 'Hangman'),
        v.category && !v.finished ? el('span', { class: 'hb-cat' }, v.category) : null,
        el('span', { class: 'muted', style: { marginLeft: 'auto', fontSize: '20px' } }, v.finished ? '' : `Round ${Math.min(v.round + 1, v.rounds)} of ${v.rounds}`)),
      el('div', {}, el('div', { class: 'hbt-who' }, who), el('div', { class: 'hbt-sub' }, sub)),
      board,
      el('div', { class: 'hbt-slot' }, v.revealWord && !v.finished ? el('div', { class: 'hbt-reveal' }, `The answer: ${v.revealWord}`) : null),
      letters, el('div', { class: 'hbt-slot2' }, wrongWords),
      el('div', { class: 'hbt-foot' }, el('div', { class: 'wpc-row' }, v.order.map(id => el('span', { class: `wpc-chip${id === v.current || id === v.setter && v.phase === 'setup' ? ' on' : ''}` },
        el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '16px', height: '16px' } }), el('span', {}, name(id)), el('b', {}, v.scores[id]),
        v.setter ? el('small', { style: { opacity: .7, visibility: id === v.setter && v.phase !== 'reveal' ? 'visible' : 'hidden' } }, 'picker') : null))),
        el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause')))));
}
export const resultsBehind = true;
