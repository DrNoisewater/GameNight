// Orchard Harvest — TV.
import { el } from '../net.js';
import { ensureCss, svgNode, COLORS, DARK, nameOf, tvLayout, tvButton, tvTag, cancelTimeline, at, spinnerNode, playQueue, banner, narrate } from './kidsboard-common.js';
import { SEGS, fruitSvg, kindText } from './orchard-common.js';

const CSS = `
.oc svg text { font-family: var(--serif); }
.oc .kb-title { align-self: flex-start; font-size: 32px; color: #fff6dc; padding: 6px 26px; border-radius: 12px; border: 4px solid #5a3a14; background: repeating-linear-gradient(0deg, #b9833f 0 11px, #a87332 11px 13px); text-shadow: 0 3px 0 #5a3a14; box-shadow: 0 6px 0 rgba(0,0,0,.3); }
.oc .kb-status { color: #fff; text-shadow: 0 4px 0 rgba(30,70,20,.55); }
.oc .kb-sub { color: #f1fadb; }
.oc .kb-p { background: repeating-linear-gradient(0deg, #e0ad62 0 8px, #cf9547 8px 10px); color: #4a2c0e; border: 3px solid #7a4a1f; border-radius: 16px 16px 34px 34px; box-shadow: 0 5px 0 rgba(0,0,0,.28); }
.oc .kb-p .sb { color: #6b4720; }
.oc .kb-p.on { background: #fff6c8; border-color: #e63946; box-shadow: 0 0 0 4px rgba(255,255,255,.6), 0 5px 0 rgba(0,0,0,.28); } .oc .kb-p.on .sb { color: #7a5a1f; }
.oc .kb-p .big { color: #fff; background: #e63946; border: 3px solid #a3202d; border-radius: 50%; min-width: 54px; height: 54px; line-height: 48px; text-align: center; font-size: 30px; }
.oc .kb-banner { border-color: #fff6c8; }
.oc .kb-act .btn { background: radial-gradient(circle at 30% 22%, #ff8a7a, #e63946 70%); color: #fff; border: 4px solid #fff6c8; border-radius: 999px; text-shadow: 0 2px 0 rgba(0,0,0,.25); box-shadow: 0 6px 0 #8f1d27; }
.oc-in { animation: ocin .45s cubic-bezier(.3,1.6,.5,1) both; transform-box: fill-box; transform-origin: center; } @keyframes ocin { from { opacity: 0; transform: scale(.2); } to { opacity: 1; transform: none; } }
.oc-float { animation: ocfl 1.6s ease-out both; } @keyframes ocfl { 0% { opacity: 0; transform: translateY(20px); } 25% { opacity: 1; } 100% { opacity: 0; transform: translateY(-50px); } }`;
const SPOTS = [[-60, -40], [0, -62], [60, -40], [-84, 6], [-30, -8], [30, -8], [84, 6], [-58, 44], [0, 30], [58, 44], [-20, 62], [24, 66]];
const BSP = [[-40, 0], [-14, -2], [14, 0], [40, -2], [-28, -24], [0, -26], [28, -24], [-14, -46], [14, -46], [-42, -24], [42, -24], [0, -64]];

// One tree panel drawn in a 400x400 box at (0,0).
function panel(k, i, total, tree, basket, prevT, prevB, active, label) {
  const col = COLORS[i % 4], dk = DARK[i % 4];
  let s = `<rect x="4" y="4" width="392" height="392" rx="34" fill="#e3f4ff"/><circle cx="350" cy="52" r="20" fill="#ffd23f" opacity=".9"/><path d="M4 296Q100 270 200 292T396 288V362a34 34 0 0 1-34 34H38A34 34 0 0 1 4 362Z" fill="#8fd35a"/><path d="M4 330Q100 312 200 328T396 322" fill="none" stroke="#6bb83a" stroke-width="5"/><rect x="4" y="4" width="392" height="392" rx="34" fill="${col}" fill-opacity=".2" stroke="${active ? '#fff' : col}" stroke-width="${active ? 11 : 5}"/>`;
  s += `<text x="200" y="32" text-anchor="middle" font-size="26" font-weight="800" fill="#fff" stroke="${dk}" stroke-width="5" stroke-linejoin="round" paint-order="stroke">${label}</text>`;
  s += `<rect x="186" y="160" width="28" height="110" rx="10" fill="#9a6a3a" stroke="#6b4423" stroke-width="3"/><path d="M194 190v60M205 200v50" stroke="#6b4423" stroke-width="2.500" stroke-linecap="round" opacity=".6"/><g transform="translate(200 134)"><ellipse rx="118" ry="82" fill="#5fd07a" stroke="#2f8f4a" stroke-width="4"/><ellipse cx="-30" cy="-30" rx="40" ry="20" fill="#9bf0ae" opacity=".5"/>`;
  for (let f = 0; f < Math.min(tree, 12); f++) { const [x, y] = SPOTS[f]; s += fruitSvg(i, x, y, 15, prevT != null && f >= prevT ? 'oc-in' : ''); }
  s += '</g>';
  s += `<g transform="translate(200 360)"><path d="M-62-30H62L50 18Q0 30-50 18Z" fill="#c98b4a" stroke="#7a4a1f" stroke-width="4" stroke-linejoin="round"/>`;
  for (let f = 0; f < Math.min(basket, 12); f++) { const [x, y] = BSP[f]; s += fruitSvg(i, x, y - 8, 13, prevB != null && f >= prevB ? 'oc-in' : ''); }
  s += `<path d="M-62-30H62L58-10H-58Z" fill="#b07a3a" stroke="#7a4a1f" stroke-width="4" stroke-linejoin="round"/></g>`;
  s += `<text x="40" y="300" font-size="26" font-weight="800" fill="#fff" stroke="${dk}" stroke-width="5" stroke-linejoin="round" paint-order="stroke">Tree ${tree}</text><text x="360" y="300" text-anchor="end" font-size="26" font-weight="800" fill="#fff" stroke="${dk}" stroke-width="5" stroke-linejoin="round" paint-order="stroke">Basket ${basket}</text>`;
  return s;
}
function lastTextFor(v, ctx) { return v.last ? kindText(v.last, v.coop ? 'The team' : nameOf(ctx, v.last.by)) : 'Spin to pick fruit!'; }

export function render(root, v, ctx) { playQueue('oc-tv', v, ctx, (view, before, animate) => draw(root, view, ctx, animate ? before : null)); }

// before = the view shown before this event (only when the event is being played), so the fruit can move one piece at a time.
function draw(root, v, ctx, before) {
  ensureCss('kb-css-oc-tv', CSS);
  cancelTimeline();
  const l = v.last, fresh = !!(before && l);
  const mk = (n, popT, popB, floatTxt) => {   // n = how many fruit have moved so far (0..|delta|)
    const sgn = l && l.delta > 0 ? 1 : -1, k0 = l ? l.key : null;
    const cnt = (k) => (fresh && k === k0 ? { t: before.tree[k] - sgn * n, b: before.basket[k] + sgn * n } : { t: v.tree[k], b: v.basket[k] });
    let s = `<svg viewBox="0 0 880 880"><defs><linearGradient id="ocbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6ff"/><stop offset="1" stop-color="#cdeeb3"/></linearGradient></defs><rect x="4" y="4" width="872" height="872" rx="46" fill="url(#ocbg)" stroke="#fff" stroke-width="8"/>`;
    if (v.coop) {
      const c = cnt('team');
      s += `<g transform="translate(40 40) scale(2.0)">${panel('team', 0, v.fruit, c.t, c.b, popT, popB, true, 'Team orchard')}</g>`;
    } else {
      v.order.forEach((id, n2) => {
        const x = 20 + (n2 % 2) * 435, y = 20 + Math.floor(n2 / 2) * 435, c = cnt(id), mover = fresh && id === k0;
        s += `<g transform="translate(${x} ${y}) scale(1.03)">${panel(id, n2, v.fruit, c.t, c.b, mover ? popT : null, mover ? popB : null, (fresh ? l.by : v.current) === id, nameOf(ctx, id))}</g>`;
      });
    }
    if (floatTxt) {
      const idx = Math.max(0, v.order.indexOf(l.by));
      const bx = v.coop ? 440 : 20 + (idx % 2) * 435 + 200, by = v.coop ? 700 : 20 + Math.floor(idx / 2) * 435 + 300;
      s += `<text class="oc-float" x="${bx}" y="${by}" text-anchor="middle" font-size="64" font-weight="800" fill="${l.delta > 0 ? '#2fbf71' : '#ef476f'}" stroke="#fff" stroke-width="5" paint-order="stroke">${floatTxt}</text>`;
    }
    return s + '</svg>';
  };
  let cur = svgNode(mk(0, null, null));
  const sp = spinnerNode('oc-tv', SEGS, l ? l.wedge : null, v.seq, fresh, 210);
  let total = 0;
  if (fresh) {
    ctx.sfx.rattle();
    const nm = v.coop ? 'The team' : nameOf(ctx, l.by), sgn = l.delta > 0 ? 1 : -1;
    narrate(root, [[1900, kindText(l, nm), l.delta ? '' : 'Nothing to move']]);
    at(1900, () => (l.kind === 'pick' ? ctx.sfx.chime(true) : ctx.sfx.play({ bird: 'caw', dog: 'bite', spill: 'crash' }[l.kind])));
    const tone = l.kind === 'pick' ? (l.delta ? 'good' : 'gold') : 'bad';
    banner(root, l.kind === 'pick' ? (l.delta ? `Pick ${l.delta}!` : 'Nothing to pick') : l.kind === 'spill' ? 'Spill!' : l.kind === 'bird' ? 'The raven!' : 'The dog!', tone, 1900, 1500);
    for (let i = 1; i <= Math.abs(l.delta); i++) {
      const T = 2500 + (i - 1) * Math.min(450, 3000 / Math.abs(l.delta));
      at(T, () => {
        const n = svgNode(mk(i, sgn > 0 ? null : (cnt0(before, l) + i) - 1, sgn > 0 ? (before.basket[l.key] + i) - 1 : null, i === Math.abs(l.delta) ? `${l.delta > 0 ? '+' : ''}${l.delta}` : null));
        cur.replaceWith(n); cur = n; ctx.sfx.tick();
      });
    }
    total = l.anim || 4500;
  }
  const board = cur;
  const local = v.current && ctx.isLocal(v.current);
  const action = !fresh && !v.finished && local ? tvButton('Spin!', 'spin', () => ctx.act({ type: 'spin' }))
    : !v.finished ? el('span', { class: 'kb-hint' }, fresh ? '' : v.thinking ? 'Thinking…' : 'Waiting for their phone') : null;
  const showWho = fresh ? l.by : v.current;
  tvLayout(root, { ...v, current: showWho }, ctx, {
    cls: 'oc', title: v.coop ? 'Orchard Harvest · Team' : 'Orchard Harvest',
    status: v.finished && !fresh ? (v.coop ? (v.lost ? 'The sun set first!' : 'Harvest complete!') : `${nameOf(ctx, v.winner)} wins!`) : fresh ? `${v.coop ? 'The team' : nameOf(ctx, l.by)} spins...` : `${nameOf(ctx, v.current)}, spin!`,
    sub: fresh ? 'Round and round...' : v.coop && !v.finished ? `${lastTextFor(v, ctx)} · ${v.maxSpins - v.spins} spins before sunset` : lastTextFor(v, ctx),
    action, board, visual: sp.node, noHelp: true,
    cards: v.order.map(id => ({ id, sub: (v.coop ? '' : `Basket ${fresh && id === l.by ? before.basket[id] : v.basket[id]}`) + tvTag(ctx, id), big: v.coop ? null : (fresh && id === l.by ? before.tree[id] : v.tree[id]) })),
  });
  return total;
}
const cnt0 = (before, l) => before.tree[l.key];
export const resultsBehind = true;
