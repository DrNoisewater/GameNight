// The rule book: a game's rules laid out like the printed booklet from its box, an open two-page spread.
// Left: the cover, on the game's own backdrop, with its box art, title lettering, player count and blurb.
// Right: a cream "How to play" page with numbered steps in the game's accent colour and a "How to win" callout.
// The game's theme (game-themes.js) must be applied first: the booklet reads its colours and face from CSS variables.
// Used big on the TV (rulebook(g, {}) inside an overlay) and small on phones (rulebook(g, { compact: true })).
import { el } from './net.js';
import { tileArt, KIND } from './tile-art.js';

const css = `
.rb { display: flex; width: 1320px; height: 780px; position: relative; border-radius: 18px; box-shadow: 0 24px 50px rgba(0,0,0,.5); animation: rb-open .25s cubic-bezier(.2,.8,.3,1); }
@keyframes rb-open { from { opacity: 0; transform: translateY(24px) scale(.97); } }
.rb-page { flex: 1; position: relative; overflow: hidden; display: flex; flex-direction: column; }
.rb-cover { border-radius: 18px 4px 4px 18px; background: var(--felt-bg); background-color: var(--theme-base, #10291f); color: #fff; padding: 46px 50px 40px; gap: 18px; }
.rb-cover::before { content: ''; position: absolute; left: 16px; top: 16px; right: 16px; bottom: 16px; border: 2px solid rgba(var(--gold-rgb), .55); border-radius: 10px; pointer-events: none; }
.rb-cover::after { content: ''; position: absolute; top: 0; right: 0; bottom: 0; width: 60px; background: linear-gradient(90deg, transparent, rgba(0,0,0,.45)); pointer-events: none; }
.rb-kicker { font-size: 15px; font-weight: 800; letter-spacing: 4px; text-transform: uppercase; color: var(--gold); text-align: center; }
.rb-title { font-family: var(--serif); font-size: 74px; line-height: 1; text-align: center; color: #fff; text-shadow: 0 4px 0 rgba(0,0,0,.35), 0 0 40px rgba(var(--gold-rgb), .35); margin: 0; letter-spacing: 0; }
.rb-art { flex: 1; min-height: 0; border-radius: 14px; overflow: hidden; box-shadow: 0 0 0 4px rgba(var(--gold-rgb), .8), 0 0 0 9px rgba(0,0,0,.35), 0 18px 40px rgba(0,0,0,.5); background: rgba(0,0,0,.3); margin: 6px 20px; }
.rb-art svg { width: 100%; height: 100%; display: block; }
.rb-blurb { font-size: 22px; line-height: 1.4; text-align: center; color: rgba(255,255,255,.92); font-style: italic; padding: 0 20px; }
.rb-badges { display: flex; justify-content: center; gap: 12px; }
.rb-badges span { background: rgba(var(--gold-rgb), .95); color: var(--on-accent); font-weight: 800; font-size: 15px; letter-spacing: 1.5px; text-transform: uppercase; padding: 7px 16px; border-radius: 999px; }
.rb-badges span.alt { background: rgba(0,0,0,.35); color: #fff; box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.35); }
.rb-inside { border-radius: 4px 18px 18px 4px; color: #2a2118; padding: 50px 58px 34px 64px;
  background: linear-gradient(90deg, rgba(0,0,0,.2), rgba(0,0,0,0) 46px), radial-gradient(120% 90% at 70% 20%, #fffaf0, #f3e9d4 70%, #e7d9bb); }
.rb-inside::before { content: ''; position: absolute; left: 0; top: 0; right: 0; height: 12px; background: var(--theme-base, #333); opacity: .9; }
.rb-h { font-family: var(--serif); font-size: 44px; line-height: 1; color: var(--theme-base, #333); margin: 0 0 6px; display: flex; align-items: center; gap: 16px; }
.rb-h::after { content: ''; flex: 1; height: 3px; background: linear-gradient(90deg, rgba(var(--gold-rgb), 1), rgba(var(--gold-rgb), 0)); border-radius: 2px; }
.rb-sub { font-size: 15px; font-weight: 700; letter-spacing: 2.5px; text-transform: uppercase; color: #8a7a62; margin-bottom: 18px; }
.rb-steps { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 14px; flex: 1; min-height: 0; }
.rb-steps li { display: flex; gap: 18px; align-items: flex-start; font-size: inherit; line-height: 1.42; }
.rb-steps { font-size: 21px; }
.rb-steps li .tx { display: block; flex: 1; min-width: 0; }
.rb-steps li .n { flex-shrink: 0; width: 44px; height: 44px; border-radius: 50%; background: var(--theme-base, #333); color: rgb(var(--gold-rgb)); font-family: var(--serif); font-size: 24px; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 0 3px rgba(var(--gold-rgb), .9), 0 3px 8px rgba(0,0,0,.25); margin-top: -4px; }
.rb-steps li.first .tx::first-letter { font-family: var(--serif); font-size: 46px; line-height: .9; float: left; margin: 2px 8px 0 0; color: var(--theme-base, #333); }
.rb-win { margin-top: 14px; border-radius: 12px; padding: 14px 18px 14px 20px; background: rgba(var(--gold-rgb), .22); box-shadow: inset 4px 0 0 var(--theme-base, #333); font-size: 20px; line-height: 1.4; }
.rb-win b { display: block; font-family: var(--serif); font-size: 22px; color: var(--theme-base, #333); margin-bottom: 2px; font-weight: 400; }
.rb-foot { display: flex; justify-content: space-between; font-size: 14px; letter-spacing: 2px; text-transform: uppercase; color: #9a8a70; margin-top: 14px; padding-top: 10px; border-top: 1px solid rgba(0,0,0,.12); }
.rb-spine { position: absolute; left: 50%; top: 0; bottom: 0; width: 4px; margin-left: -2px; background: linear-gradient(180deg, rgba(0,0,0,.5), rgba(0,0,0,.25)); }
/* small (phone) */
.rb.compact { width: 100%; height: auto; flex-direction: column; box-shadow: none; animation: none; }
.rb.compact .rb-cover { border-radius: 16px 16px 4px 4px; padding: 22px 22px 20px; gap: 10px; }
.rb.compact .rb-cover::after, .rb.compact .rb-spine { display: none; }
.rb.compact .rb-title { font-size: 38px; }
.rb.compact .rb-art { height: 150px; flex: none; margin: 4px 6px; }
.rb.compact .rb-blurb { font-size: 15px; padding: 0; }
.rb.compact .rb-badges span { font-size: 11px; padding: 5px 11px; }
.rb.compact .rb-inside { border-radius: 4px 4px 16px 16px; padding: 24px 20px 16px; background: radial-gradient(120% 90% at 70% 20%, #fffaf0, #f3e9d4 70%, #e7d9bb); }
.rb.compact .rb-h { font-size: 28px; }
.rb.compact .rb-steps li { font-size: 15.5px; gap: 12px; }
.rb.compact .rb-steps li .n { width: 30px; height: 30px; font-size: 16px; margin-top: -2px; }
.rb.compact .rb-steps li.first .tx::first-letter { font-size: 32px; }
.rb.compact .rb-win { font-size: 15px; } .rb.compact .rb-win b { font-size: 17px; }
`;
function ensureCss() { if (!document.getElementById('rb-css')) document.head.append(el('style', { id: 'rb-css' }, css)); }

const WIN = /\b(win|wins|won|winner|lowest|highest|first (to|team|player|out)|loses?|richest)\b/i;
function players(g) { return g.minPlayers === g.maxPlayers ? `${g.minPlayers} players` : `${g.minPlayers}–${g.maxPlayers} players`; }

export function rulebook(g, { compact = false } = {}) {
  ensureCss();
  const help = (g.help || []).slice();
  // The last step becomes the "How to win" callout when it is about winning.
  const win = help.length > 2 && WIN.test(help[help.length - 1]) ? help.pop() : null;
  const art = tileArt(g.id);
  // Longer rules get smaller type so the page never overflows (the TV spread has a fixed size).
  const chars = (g.help || []).join(' ').length + help.length * 40;
  const fs = compact ? null : chars <= 460 ? 21 : chars <= 620 ? 19 : chars <= 800 ? 17.5 : 16;
  const cover = el('div', { class: 'rb-page rb-cover' },
    el('div', { class: 'rb-kicker' }, KIND[g.id] || 'Rules of play'),
    el('h1', { class: 'rb-title' }, g.name),
    art ? el('div', { class: 'rb-art', html: art }) : null,
    el('div', { class: 'rb-blurb' }, g.blurb || ''),
    el('div', { class: 'rb-badges' }, el('span', {}, players(g)), g.setup?.cpu ? el('span', { class: 'alt' }, 'Computer players') : null));
  const inside = el('div', { class: 'rb-page rb-inside' },
    el('h2', { class: 'rb-h' }, 'How to play'),
    el('div', { class: 'rb-sub' }, 'Rules of play'),
    el('ol', { class: 'rb-steps', style: fs ? { fontSize: `${fs}px`, gap: `${Math.round(fs * 0.6)}px` } : null }, help.map((t, i) => el('li', { class: i === 0 ? 'first' : '' }, el('span', { class: 'n' }, i + 1), el('span', { class: 'tx' }, t)))),
    win ? el('div', { class: 'rb-win' }, el('b', {}, 'How to win'), win) : null,
    compact ? null : el('div', { class: 'rb-foot' }, el('span', {}, g.name), el('span', {}, 'Game Night · Page 2')));
  return el('div', { class: `rb${compact ? ' compact' : ''}` }, cover, inside, compact ? null : el('div', { class: 'rb-spine' }));
}
