// Orchard Harvest — phone: spin, see what you picked, watch your tree and basket change; the button waits for the TV.
import { el } from '../net.js';
import { ensureCss, phoneLayout, nameOf, turnText, act, spinnerNode, sfx, playQueue, cancelTimeline, narrate, banner, at } from './kidsboard-common.js';
import { SEGS, FRUIT_COL, kindText } from './orchard-common.js';

export function render(app, v, ctx) { playQueue('oc-play', v, ctx, (view, before, animate) => draw(app, view, ctx, animate ? before : null)); }

function draw(app, v, ctx, before) {
  ensureCss('kb-css-oc-play', '[data-kbg=oc] .kb-pstatus { color: #fff; text-shadow: 0 3px 0 rgba(30,70,20,.55); } [data-kbg=oc] .kb-bigbtn { background: radial-gradient(circle at 30% 22%, #ff8a7a, #e63946 70%); border: 4px solid #fff6c8; border-radius: 999px; box-shadow: 0 8px 0 #8f1d27; } [data-kbg=oc] .kb-bigbtn:disabled { background: rgba(255,255,255,.2); border-color: rgba(255,255,255,.4); box-shadow: 0 8px 0 rgba(0,0,0,.2); color: rgba(255,255,255,.7); } [data-kbg=oc] .kb-mini span { background: #e0ad62; color: #4a2c0e; border-color: #7a4a1f; border-radius: 12px 12px 22px 22px; } [data-kbg=oc] .kb-mini span.on { background: #fff6c8; border-color: #e63946; } [data-kbg=oc] .kb-mini em { color: #6b4720; } [data-kbg=oc] .kb-pban { border-radius: 14px; } .ocp-row { display: flex; gap: 6px; flex-wrap: nowrap; justify-content: center; margin-top: 8px; min-height: 22px; } .ocp-row i { flex: 0 1 22px; min-width: 6px; } .ocp-row i { width: 22px; height: 22px; border-radius: 50%; display: inline-block; box-shadow: inset -3px -3px 0 rgba(0,0,0,.18), inset 3px 3px 0 rgba(255,255,255,.35); } .ocp-cnt { height: 20px; line-height: 20px; white-space: nowrap; overflow: hidden; text-align: center; font-weight: 800; font-size: 16px; margin-top: 8px; }');
  cancelTimeline();
  const me = ctx.pid, l = v.last, fresh = !!(before && l);
  const mine = v.current === me && !v.finished && !fresh;
  const k = v.coop ? 'team' : me, idx = Math.max(0, v.order.indexOf(me)), col = FRUIT_COL[idx % 4][0];
  const who = (id) => (id === me ? 'You' : nameOf(ctx, id));
  let status, sub = '', total = 0;
  if (fresh) { status = `${v.coop ? 'The team' : who(l.by)} ${l.by === me && !v.coop ? 'spin' : 'spins'}...`; sub = 'Round and round...'; }
  else if (v.finished) status = v.coop ? (v.lost ? 'The sun set first' : 'You did it together!') : v.winner === me ? 'You won!' : `${nameOf(ctx, v.winner)} wins`;
  else { status = turnText(v, ctx); sub = mine ? 'Tap Spin!' : v.thinking ? 'Thinking…' : 'Wait for your turn'; }
  if (!fresh && l && !v.finished) sub = kindText(l, l.by === me ? 'You' : nameOf(ctx, l.by)) + (mine ? '. Your go!' : '');
  const sp = spinnerNode('oc-play', SEGS, l ? l.wedge : null, v.seq, fresh, 200);
  const sgn = l && l.delta > 0 ? 1 : -1;
  const cnt = (n) => (fresh && l.key === k ? { t: before.tree[k] - sgn * n, b: before.basket[k] + sgn * n } : { t: v.tree[k] ?? 0, b: v.basket[k] ?? 0 });
  const dots = (n) => el('div', { class: 'ocp-row' }, Array.from({ length: n }, () => el('i', { style: { background: col } })));
  const treeTxt = el('div', { class: 'ocp-cnt' }), treeDots = el('div', {}), basketTxt = el('div', { class: 'ocp-cnt' }), basketDots = el('div', {});
  const paint = (n) => {
    const c = cnt(n);
    treeTxt.textContent = `${v.coop ? 'Team tree' : 'My tree'}: ${c.t}`; basketTxt.textContent = `Basket: ${c.b}`;
    treeDots.replaceChildren(dots(c.t)); basketDots.replaceChildren(dots(c.b));
  };
  paint(0);
  if (fresh) {
    sfx.rattle();
    const nm = v.coop ? 'The team' : who(l.by);
    narrate(app, [[1900, kindText(l, nm), '']]);
    const tone = l.kind === 'pick' ? (l.delta ? 'good' : 'gold') : 'bad';
    banner(app, l.kind === 'pick' ? (l.delta ? `Pick ${l.delta}!` : 'Nothing to pick') : l.kind === 'spill' ? 'Spill!' : l.kind === 'bird' ? 'The raven!' : 'The dog!', tone, 1900, 1500);
    const per = Math.min(450, 3000 / Math.max(1, Math.abs(l.delta)));
    for (let i = 1; i <= Math.abs(l.delta); i++) at(2500 + (i - 1) * per, () => { paint(i); sfx.tick(); });
    total = l.anim || 4500;
  }
  const visual = el('div', { style: { width: '100%' } }, sp.node, treeTxt, treeDots, basketTxt, basketDots);
  phoneLayout(app, fresh ? { ...v, finished: false, current: l.by } : v, ctx, {
    cls: 'oc', title: v.coop ? 'Orchard Harvest · Team' : 'Orchard Harvest', status, sub, visual,
    button: v.finished && !fresh ? null : { label: mine ? 'Spin!' : 'Wait…', enabled: mine, onTap: () => act(ctx, { type: 'spin' }) },
    mini: v.order.map(id => ({ id, text: v.coop ? '' : `tree ${fresh && id === l.by ? before.tree[id] : v.tree[id]}` })),
  });
  return total;
}
