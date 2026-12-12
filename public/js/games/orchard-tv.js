// Orchard Harvest — TV.
import { el } from '../net.js';
import { ensureCss, svgNode, COLORS, DARK, nameOf, tvLayout, tvButton, tvTag, cancelTimeline, at, spinnerNode } from './kidsboard-common.js';
import { SEGS, fruitSvg, kindText } from './orchard-common.js';

const CSS = `.oc-in { animation: ocin .45s cubic-bezier(.3,1.6,.5,1) both; animation-delay: 1.8s; transform-box: fill-box; transform-origin: center; } @keyframes ocin { from { opacity: 0; transform: scale(.2); } to { opacity: 1; transform: none; } }
.oc-float { animation: ocfl 1.6s ease-out 1.8s both; } @keyframes ocfl { 0% { opacity: 0; transform: translateY(20px); } 25% { opacity: 1; } 100% { opacity: 0; transform: translateY(-50px); } }`;
const SPOTS = [[-60, -40], [0, -62], [60, -40], [-84, 6], [-30, -8], [30, -8], [84, 6], [-58, 44], [0, 30], [58, 44], [-20, 62], [24, 66]];
const BSP = [[-40, 0], [-14, -2], [14, 0], [40, -2], [-28, -24], [0, -26], [28, -24], [-14, -46], [14, -46], [-42, -24], [42, -24], [0, -64]];

// One tree panel drawn in a 400x400 box at (0,0).
function panel(k, i, total, tree, basket, prevT, prevB, active, label) {
  const col = COLORS[i % 4], dk = DARK[i % 4];
  let s = `<rect x="4" y="4" width="392" height="392" rx="34" fill="${col}" fill-opacity=".22" stroke="${active ? '#fff' : col}" stroke-width="${active ? 9 : 4}"/>`;
  s += `<text x="200" y="32" text-anchor="middle" font-size="26" font-weight="800" fill="#fff" stroke="${dk}" stroke-width=".8" paint-order="stroke">${label}</text>`;
  s += `<rect x="186" y="160" width="28" height="110" rx="10" fill="#9a6a3a" stroke="#6b4423" stroke-width="3"/><g transform="translate(200 134)"><ellipse rx="118" ry="82" fill="#5fd07a" stroke="#2f8f4a" stroke-width="4"/><ellipse cx="-30" cy="-30" rx="40" ry="20" fill="#9bf0ae" opacity=".5"/>`;
  for (let f = 0; f < Math.min(tree, 12); f++) { const [x, y] = SPOTS[f]; s += fruitSvg(i, x, y, 15, prevT != null && f >= prevT ? 'oc-in' : ''); }
  s += '</g>';
  s += `<g transform="translate(200 360)"><path d="M-62-30H62L50 18Q0 30-50 18Z" fill="#c98b4a" stroke="#7a4a1f" stroke-width="4" stroke-linejoin="round"/>`;
  for (let f = 0; f < Math.min(basket, 12); f++) { const [x, y] = BSP[f]; s += fruitSvg(i, x, y - 8, 13, prevB != null && f >= prevB ? 'oc-in' : ''); }
  s += `<path d="M-62-30H62L58-10H-58Z" fill="#b07a3a" stroke="#7a4a1f" stroke-width="4" stroke-linejoin="round"/></g>`;
  s += `<text x="40" y="300" font-size="26" font-weight="800" fill="#fff" stroke="${dk}" stroke-width=".8" paint-order="stroke">Tree ${tree}</text><text x="360" y="300" text-anchor="end" font-size="26" font-weight="800" fill="#fff" stroke="${dk}" stroke-width=".8" paint-order="stroke">Basket ${basket}</text>`;
  return s;
}
function lastTextFor(v, ctx) { return v.last ? kindText(v.last, v.coop ? 'The team' : nameOf(ctx, v.last.by)) : 'Spin to pick fruit!'; }

export function render(root, v, ctx) {
  ensureCss('kb-css-oc-tv', CSS);
  cancelTimeline();
  const l = v.last, prev = ctx.prev;
  const fresh = !!(prev && l && prev.last?.seq !== l.seq);
  let s = `<svg viewBox="0 0 880 880"><defs><linearGradient id="ocbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6ff"/><stop offset="1" stop-color="#cdeeb3"/></linearGradient></defs><rect x="4" y="4" width="872" height="872" rx="46" fill="url(#ocbg)" stroke="#fff" stroke-width="8"/>`;
  if (v.coop) {
    const k = 'team', pt = fresh ? prev.tree[k] : null, pb = fresh ? prev.basket[k] : null;
    s += `<g transform="translate(40 40) scale(2.0)">${panel(k, 0, v.fruit, v.tree[k], v.basket[k], pt, pb, true, 'Team orchard')}</g>`;
  } else {
    v.order.forEach((id, n) => {
      const x = 20 + (n % 2) * 435, y = 20 + Math.floor(n / 2) * 435;
      const pt = fresh ? prev.tree[id] : null, pb = fresh ? prev.basket[id] : null;
      s += `<g transform="translate(${x} ${y}) scale(1.03)">${panel(id, n, v.fruit, v.tree[id], v.basket[id], pt, pb, v.current === id, nameOf(ctx, id))}</g>`;
    });
  }
  if (fresh && l.delta) {
    const n = Math.max(0, v.order.indexOf(l.by));
    const bx = v.coop ? 440 : 20 + (n % 2) * 435 + 200, by = v.coop ? 700 : 20 + Math.floor(n / 2) * 435 + 300;
    s += `<text class="oc-float" x="${bx}" y="${by}" text-anchor="middle" font-size="64" font-weight="800" fill="${l.delta > 0 ? '#2fbf71' : '#ef476f'}" stroke="#fff" stroke-width="5" paint-order="stroke">${l.delta > 0 ? '+' : ''}${l.delta}</text>`;
  }
  s += '</svg>';
  const board = svgNode(s);
  const sp = spinnerNode('oc-tv', SEGS, l ? l.wedge : null, v.seq, fresh, 190);
  if (fresh) {
    ctx.sfx.rattle();
    at(1800, () => (l.kind === 'pick' ? ctx.sfx.chime(true) : ctx.sfx.boom()));
    if (v.finished && !v.lost) at(2400, () => ctx.sfx.chime(true));
  }
  const local = v.current && ctx.isLocal(v.current);
  const action = !v.finished && local ? tvButton('Spin!', 'spin', () => ctx.act({ type: 'spin' }))
    : !v.finished ? el('span', { class: 'kb-hint' }, v.thinking ? 'Thinking…' : 'Waiting for their phone') : null;
  tvLayout(root, v, ctx, {
    title: v.coop ? 'Orchard Harvest · Team' : 'Orchard Harvest',
    status: v.finished ? (v.coop ? (v.lost ? 'The sun set first!' : 'Harvest complete!') : `${nameOf(ctx, v.winner)} wins!`) : `${nameOf(ctx, v.current)}, spin!`,
    sub: v.coop && !v.finished ? `${lastTextFor(v, ctx)} · ${v.maxSpins - v.spins} spins before sunset` : lastTextFor(v, ctx),
    action, board, visual: sp.node, noHelp: true,
    cards: v.order.map(id => ({ id, sub: (v.coop ? '' : `Basket ${v.basket[id]}`) + tvTag(ctx, id), big: v.coop ? null : v.tree[id] })),
  });
}
export const resultsBehind = true;
