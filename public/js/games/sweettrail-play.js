// Sweet Trail — phone.
import { el } from '../net.js';
import { ensureCss, phoneLayout, nameOf, turnText, act, sfx } from './kidsboard-common.js';
import { cardSvg, cardText, LAST } from './sweettrail-common.js';

const CSS = `.stp-card { animation: stpflip .5s ease-out; } @keyframes stpflip { 0% { transform: rotateY(90deg) scale(.6); opacity: 0; } 100% { transform: none; opacity: 1; } }`;
let seen = null;

export function render(app, v, ctx) {
  ensureCss('kb-css-st-play', CSS);
  const me = ctx.pid, mine = v.current === me && !v.finished, l = v.last;
  const fresh = l && seen !== l.seq;
  if (l) { if (fresh && seen !== null) sfx.flip(); seen = l.seq; }
  let status, sub = '';
  if (v.finished) { status = v.winner === me ? 'You won!' : `${nameOf(ctx, v.winner)} wins`; sub = v.winner === me ? 'Welcome to the Treat Palace!' : 'Great hopping!'; }
  else { status = turnText(v, ctx); sub = mine ? (v.skip[me] ? '' : 'Tap to draw a card') : (v.thinking ? 'Thinking…' : 'Wait for your turn'); }
  if (l && !v.finished) {
    const who = l.by === me ? 'You' : nameOf(ctx, l.by);
    if (l.special?.kind === 'sticky') sub = `${who} stuck in the ${l.special.name}!`;
    else if (l.special?.kind === 'shortcut') sub = `${who} zoomed down the ${l.special.name}!`;
    else if (mine) sub = 'Tap to draw a card';
  }
  const visual = el('div', { class: fresh ? 'stp-card' : '' }, cardSvg(l?.card, 120), el('div', { style: { textAlign: 'center', fontWeight: '800', marginTop: '6px' } }, l ? cardText(l.card) : ''));
  phoneLayout(app, v, ctx, {
    title: 'Sweet Trail', status, sub, visual,
    button: v.finished ? null : { label: mine ? 'Draw a card!' : 'Wait…', enabled: mine, onTap: () => act(ctx, { type: 'draw' }) },
    mini: v.order.map(id => ({ id, text: v.pos[id] >= LAST ? 'Palace!' : v.skip[id] ? 'stuck' : `sq ${v.pos[id]}` })),
  });
}
