// Chinese Checkers star board (TV + phone).
import { el } from '../net.js';

export const CSS = `
.cc-star { position: relative; }
.cc-star > svg.bg { position: absolute; inset: 0; width: 100%; height: 100%; }
.cc-star > svg.trail { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 2; }
.cc-hole { position: absolute; transform: translate(-50%, -50%); border-radius: 50%; border: none; padding: 0; background: radial-gradient(circle at 50% 60%, #2b2118 0%, #3e2a1a 60%, #5a3a22 100%); box-shadow: inset 0 2px 3px rgba(0,0,0,.6); }
button.cc-hole { cursor: pointer; }
.cc-hole.tgt::after { content: ''; position: absolute; inset: 28%; border-radius: 50%; background: rgba(246,238,220,.85); box-shadow: 0 0 0 3px rgba(230,184,92,.6); }
.cc-hole.sel { box-shadow: 0 0 0 4px var(--gold), inset 0 2px 3px rgba(0,0,0,.6); }
.cc-marble { position: absolute; inset: -6%; border-radius: 50%; box-shadow: 0 3px 4px rgba(0,0,0,.45); z-index: 1; }
.cc-marble::after { content: ''; position: absolute; left: 22%; top: 16%; width: 30%; height: 26%; border-radius: 50%; background: rgba(255,255,255,.55); filter: blur(1px); }
.cc-marble.can { animation: ccbob 1.1s ease-in-out infinite alternate; }
@keyframes ccbob { to { transform: translateY(-8%); } }
.cc-marble.landed { animation: ccland .4s cubic-bezier(.2,1.4,.4,1); }
@keyframes ccland { from { transform: scale(1.4); } }
.cc-hole.from { box-shadow: 0 0 0 3px rgba(230,184,92,.7), inset 0 2px 3px rgba(0,0,0,.6); }
`;

export function cornerOf(h) {
  if (h.r < -4) return 0; if (h.q > 4) return 1; if (h.s < -4) return 2;
  if (h.r > 4) return 3; if (h.q < -4) return 4; if (h.s > 4) return 5; return -1;
}
const SQ3 = Math.sqrt(3);
// opts: v (view), H (px height), sel, targets Set, onHole, clickable(i), navPrefix, fresh
export function starNode(o) {
  const { v } = o;
  const u = o.H / 26.4, W = 23 * u;
  const px = (h) => [(SQ3 * (h.q + h.r / 2)) * u + W / 2, 1.5 * h.r * u + o.H / 2];
  const holeD = u * 1.25;
  const cornerTint = {};
  for (const id of v.order) { cornerTint[v.home[id]] = v.colors[id]; cornerTint[v.target[id]] = cornerTint[v.target[id]] || v.colors[id] + '55'; }
  // background star + tinted points
  const pts = (list) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const R = 9.3 * u * 1.5 / 1.5;
  const star = [];
  for (let k = 0; k < 12; k++) { const a = -Math.PI / 2 + k * Math.PI / 6; const rr = k % 2 === 0 ? 13.1 * u : 7.3 * u; star.push([W / 2 + Math.cos(a) * rr, o.H / 2 + Math.sin(a) * rr]); }
  let tints = '';
  for (let c = 0; c < 6; c++) {
    if (!cornerTint[c]) continue;
    const a = -Math.PI / 2 + c * Math.PI / 3;
    const tip = [W / 2 + Math.cos(a) * 13.1 * u, o.H / 2 + Math.sin(a) * 13.1 * u];
    const l = [W / 2 + Math.cos(a - Math.PI / 6) * 7.3 * u, o.H / 2 + Math.sin(a - Math.PI / 6) * 7.3 * u];
    const r = [W / 2 + Math.cos(a + Math.PI / 6) * 7.3 * u, o.H / 2 + Math.sin(a + Math.PI / 6) * 7.3 * u];
    tints += `<polygon points="${pts([tip, l, r])}" fill="${cornerTint[c]}" opacity="${cornerTint[c].length > 7 ? 0.55 : 0.4}"/>`;
  }
  const bg = el('span', { html: `<svg class="bg" viewBox="0 0 ${W.toFixed(1)} ${o.H}" aria-hidden="true"><polygon points="${pts(star)}" fill="#b98a5a" stroke="#6b4528" stroke-width="${u * 0.35}" stroke-linejoin="round"/>${tints}</svg>` });
  const holes = v.holes.map((h, i) => {
    const [x, y] = px(h);
    const p = v.board[i];
    const clickable = o.onHole && (o.clickable ? o.clickable(i) : true);
    const cls = ['cc-hole'];
    if (o.targets?.has(i)) cls.push('tgt');
    if (o.sel === i) cls.push('sel');
    if (v.last && v.last.from === i) cls.push('from');
    const n = el(clickable ? 'button' : 'div', { class: cls.join(' '), style: { left: `${x}px`, top: `${y}px`, width: `${holeD}px`, height: `${holeD}px` },
      'data-hole': String(i), 'data-nav': clickable && o.navPrefix ? `${o.navPrefix}:${i}` : null, onclick: clickable ? () => o.onHole(i) : null, 'aria-label': clickable ? 'Hole' : null });
    if (p) n.append(el('span', { class: `cc-marble${o.can?.has(i) && o.sel == null ? ' can' : ''}${o.fresh && v.last?.to === i ? ' landed' : ''}`, style: { background: `radial-gradient(circle at 35% 30%, #fff8 0%, ${v.colors[p]} 35%, ${v.colors[p]} 70%, #0006 100%)` } }));
    return n;
  });
  let trail = null;
  if (v.last && v.last.path.length > 1) {
    const ptsPath = v.last.path.map(i => px(v.holes[i]));
    trail = el('span', { html: `<svg class="trail" viewBox="0 0 ${W.toFixed(1)} ${o.H}" aria-hidden="true"><polyline points="${pts(ptsPath)}" fill="none" stroke="${v.colors[v.last.by]}" stroke-opacity=".75" stroke-width="${u * 0.32}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${u * 0.1} ${u * 0.55}"/></svg>`, style: { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: 0 } });
  }
  return el('div', { class: 'cc-star', style: { width: `${W}px`, height: `${o.H}px` } }, bg, trail, holes);
}
