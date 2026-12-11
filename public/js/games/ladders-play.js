// Ladders & Slides — phone.
import { el } from '../net.js';
import { ensureCss, phoneLayout, nameOf, turnText, act, spinnerNode, sfx } from './kidsboard-common.js';
import { SEGS } from './ladders-common.js';

let seen = null;
export function render(app, v, ctx) {
  ensureCss('kb-css-ld-play', '');
  const me = ctx.pid, mine = v.current === me && !v.finished, l = v.last;
  const fresh = !!(l && seen !== null && seen !== l.seq);
  if (fresh) sfx.rattle();
  if (l) seen = l.seq;
  let status, sub = '';
  if (v.finished) { status = v.winner === me ? 'You won!' : `${nameOf(ctx, v.winner)} wins`; sub = 'Square 100!'; }
  else { status = turnText(v, ctx); sub = mine ? `You are on ${v.pos[me] || 'the start'}. Tap Spin!` : (v.thinking ? 'Thinking…' : `${nameOf(ctx, v.current)} is spinning`); }
  if (l && !v.finished && l.by === me) sub = l.bounced ? 'Too many for 100: stay put' : l.via === 'ladder' ? 'You climbed a ladder!' : l.via === 'slide' ? 'Whoosh! Down a slide!' : sub;
  const sp = spinnerNode('ld-play', SEGS, l ? l.roll - 1 : null, v.seq, fresh, 190);
  phoneLayout(app, v, ctx, {
    title: 'Ladders & Slides', status, sub, visual: sp.node,
    button: v.finished ? null : { label: mine ? 'Spin!' : 'Wait…', enabled: mine, onTap: () => act(ctx, { type: 'spin' }) },
    mini: v.order.map(id => ({ id, text: v.pos[id] ? `sq ${v.pos[id]}` : 'start' })),
  });
}
