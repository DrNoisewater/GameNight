// Orchard Harvest — phone.
import { el } from '../net.js';
import { ensureCss, phoneLayout, nameOf, turnText, act, spinnerNode, sfx } from './kidsboard-common.js';
import { SEGS, FRUIT_COL, kindText } from './orchard-common.js';

let seen = null;
export function render(app, v, ctx) {
  ensureCss('kb-css-oc-play', '.ocp-row { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; margin-top: 8px; } .ocp-row i { width: 22px; height: 22px; border-radius: 50%; display: inline-block; } .ocp-cnt { text-align: center; font-weight: 800; font-size: 18px; margin-top: 4px; }');
  const me = ctx.pid, mine = v.current === me && !v.finished, l = v.last;
  const fresh = !!(l && seen !== null && seen !== l.seq);
  if (fresh) sfx.rattle();
  if (l) seen = l.seq;
  const k = v.coop ? 'team' : me, idx = Math.max(0, v.order.indexOf(me)), col = FRUIT_COL[idx % 4][0];
  let status, sub = '';
  if (v.finished) { status = v.coop ? (v.lost ? 'The sun set first' : 'You did it together!') : v.winner === me ? 'You won!' : `${nameOf(ctx, v.winner)} wins`; }
  else { status = turnText(v, ctx); sub = mine ? 'Tap Spin!' : v.thinking ? 'Thinking…' : 'Wait for your turn'; }
  if (l && !v.finished) sub = kindText(l, l.by === me ? 'You' : nameOf(ctx, l.by)) + (mine ? '. Your go!' : '');
  const sp = spinnerNode('oc-play', SEGS, l ? l.wedge : null, v.seq, fresh, 180);
  const tree = v.tree[k] ?? 0, basket = v.basket[k] ?? 0;
  const dots = (n) => el('div', { class: 'ocp-row' }, Array.from({ length: n }, () => el('i', { style: { background: col } })));
  const visual = el('div', {}, sp.node, el('div', { class: 'ocp-cnt' }, `${v.coop ? 'Team tree' : 'My tree'}: ${tree}`), dots(tree), el('div', { class: 'ocp-cnt' }, `Basket: ${basket}`), dots(basket));
  phoneLayout(app, v, ctx, {
    title: v.coop ? 'Orchard Harvest · Team' : 'Orchard Harvest', status, sub, visual,
    button: v.finished ? null : { label: mine ? 'Spin!' : 'Wait…', enabled: mine, onTap: () => act(ctx, { type: 'spin' }) },
    mini: v.order.map(id => ({ id, text: v.coop ? '' : `tree ${v.tree[id]}` })),
  });
}
