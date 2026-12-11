// Pop Race — TV.
import { el } from '../net.js';
import { ensureCss, svgNode, pawnG, DARK, COLORS, nameOf, tvLayout, tvButton, tvTag, cancelTimeline, at, movePawn, walkPawn } from './kidsboard-common.js';

const CSS = `
.pr-dome.pop { animation: prpop .9s ease-out; }
@keyframes prpop { 0% { transform: translate(440px,440px) scale(1); } 15% { transform: translate(440px,440px) scale(1.18,.8); } 30% { transform: translate(440px,425px) scale(.9,1.15); } 45% { transform: translate(440px,440px) scale(1.12,.9); } 70% { transform: translate(440px,440px) scale(.98,1.04); } 100% { transform: translate(440px,440px) scale(1); } }
.pr-die.roll { animation: prtumble .85s ease-in-out; }
@keyframes prtumble { 0% { transform: rotate(0); } 20% { transform: rotate(-35deg) translateY(-10px); } 40% { transform: rotate(30deg) translateY(4px); } 60% { transform: rotate(-20deg) translateY(-8px); } 80% { transform: rotate(14deg); } 100% { transform: rotate(0); } }
.pr-glint { animation: prglint 2.4s ease-in-out infinite alternate; } @keyframes prglint { to { opacity: .5; } }
`;
const GX = 80;
const px = (gx, gy) => [gx * GX + 40, gy * GX + 40];
const RING = [];
for (let x = 5; x <= 10; x++) RING.push([x, 0]);
for (let y = 1; y <= 10; y++) RING.push([10, y]);
for (let x = 9; x >= 0; x--) RING.push([x, 10]);
for (let y = 9; y >= 0; y--) RING.push([0, y]);
for (let x = 1; x <= 4; x++) RING.push([x, 0]);
const LANES = [[[4, 1], [4, 2], [4, 3], [4, 4]], [[9, 4], [8, 4], [7, 4], [6, 4]], [[6, 9], [6, 8], [6, 7], [6, 6]], [[1, 6], [2, 6], [3, 6], [4, 6]]];
const HOMES = [[200, 200], [680, 200], [680, 680], [200, 680]];
const HOFF = [[-52, -52], [52, -52], [-52, 52], [52, 52]];
const PIPS = { 1: [[0, 0]], 2: [[-20, -20], [20, 20]], 3: [[-20, -20], [0, 0], [20, 20]], 4: [[-20, -20], [20, -20], [-20, 20], [20, 20]], 5: [[-20, -20], [20, -20], [0, 0], [-20, 20], [20, 20]], 6: [[-20, -22], [20, -22], [-20, 0], [20, 0], [-20, 22], [20, 22]] };

function pos(slot, pawn, p) {
  let x, y;
  if (p === -1) return [HOMES[slot][0] + HOFF[pawn][0], HOMES[slot][1] + HOFF[pawn][1] + 14];
  if (p <= 39) [x, y] = px(...RING[(slot * 10 + p) % 40]);
  else [x, y] = px(...LANES[slot][p - 40]);
  return [x, y + 16];
}
function boardMarkup(v) {
  let s = `<svg viewBox="0 0 880 880"><defs><radialGradient id="prbg" cx="50%" cy="50%" r="75%"><stop offset="0" stop-color="#fff6d8"/><stop offset="1" stop-color="#ffe3a8"/></radialGradient></defs>
<rect x="4" y="4" width="872" height="872" rx="46" fill="url(#prbg)" stroke="#fff" stroke-width="8"/>
<g opacity=".6" fill="#fff"><circle cx="150" cy="450" r="9"/><circle cx="730" cy="450" r="9"/><circle cx="450" cy="150" r="9"/><circle cx="450" cy="730" r="9"/></g>`;
  const used = {}; v.order.forEach((id, i) => { used[v.slots[id]] = i; });
  for (let sl = 0; sl < 4; sl++) {
    const i = used[sl], col = i == null ? '#c9c4b5' : COLORS[i];
    const [cx, cy] = HOMES[sl];
    s += `<rect x="${cx - 120}" y="${cy - 120}" width="240" height="240" rx="44" fill="${col}" fill-opacity=".28" stroke="${col}" stroke-width="5"/>`;
    for (let k = 0; k < 4; k++) s += `<circle cx="${cx + HOFF[k][0]}" cy="${cy + HOFF[k][1]}" r="32" fill="#fff" fill-opacity=".8" stroke="${col}" stroke-width="4"/>`;
  }
  RING.forEach(([gx, gy], idx) => {
    const [cx, cy] = px(gx, gy);
    const sl = idx % 10 === 0 ? idx / 10 : null;
    const i = sl != null ? used[sl] : null;
    s += `<rect x="${cx - 35}" y="${cy - 35}" width="70" height="70" rx="20" fill="${i != null ? COLORS[i] : '#fff'}" stroke="${i != null ? DARK[i] : '#e2d3a8'}" stroke-width="4"/>`;
    if (i != null) s += `<text x="${cx}" y="${cy + 9}" text-anchor="middle" font-size="24" font-weight="800" fill="#fff" stroke="${DARK[i]}" stroke-width=".8">GO</text>`;
    else s += `<circle cx="${cx}" cy="${cy}" r="8" fill="#f1e4bf"/>`;
  });
  LANES.forEach((lane, sl) => {
    const i = used[sl], col = i == null ? '#d8d3c4' : COLORS[i];
    lane.forEach(([gx, gy], k) => {
      const [cx, cy] = px(gx, gy);
      s += `<rect x="${cx - 33}" y="${cy - 33}" width="66" height="66" rx="18" fill="${col}" fill-opacity=".45" stroke="${col}" stroke-width="4"/><path transform="translate(${cx} ${cy}) scale(.8)" d="M0-17 5-6 17-5 8 4 10 16 0 10-10 16-8 4-17-5-5-6Z" fill="#fff" fill-opacity="${k === 3 ? 1 : .7}"/>`;
    });
  });
  return s;
}
function dieMarkup(val, rolling) {
  const pips = val ? PIPS[val].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7.5" fill="#2b1b12"/>`).join('') : '<text x="0" y="14" text-anchor="middle" font-size="44" font-weight="800" fill="#2b1b12">?</text>';
  return `<g class="pr-die${rolling ? ' roll' : ''}"><rect x="-40" y="-40" width="80" height="80" rx="18" fill="#fff" stroke="#d6c9a3" stroke-width="4"/>${pips}</g>`;
}
function lastText(v, ctx) {
  const l = v.last; if (!l) return '';
  const nm = nameOf(ctx, l.by);
  if (l.none) return `${nm} rolled a ${l.roll} — no move`;
  if (l.choosing) return `${nm} rolled a ${l.roll}`;
  let t = `${nm} rolled a ${l.roll}`;
  if (l.home) t += ' and brought a pawn out';
  else if (l.finish) t += ' and zoomed into the finish lane';
  if (l.bump) t += ` — bumped ${nameOf(ctx, l.bump.pid)} home!`;
  return t;
}

export function render(root, v, ctx) {
  ensureCss('kb-css-pr-tv', CSS);
  cancelTimeline();
  const prev = ctx.prev;
  const l = v.last;
  const fresh = !!(prev && l && prev.last?.seq !== l.seq);
  const pop = fresh && !prev.last?.choosing && !!l.roll;
  const mover = fresh && l.move ? l : null;

  let s = boardMarkup(v);
  const draw = [];
  for (const id of v.order) {
    const i = v.order.indexOf(id), slot = v.slots[id];
    v.pawns[id].forEach((p, k) => {
      let pp = p;
      if (mover && mover.by === id && mover.move.pawn === k) pp = mover.move.from;
      if (mover && mover.bump && mover.bump.pid === id && mover.bump.pawn === k) pp = mover.bump.from;
      const [x, y] = pos(slot, k, pp);
      const sel = v.phase === 'move' && v.current === id && v.legal.some(m => m.pawn === k);
      draw.push({ y, markup: pawnG(`${id}:${k}`, COLORS[i], DARK[i], x, y, { num: k + 1, cls: sel ? 'me' : '' }) });
    });
  }
  draw.sort((a, b) => a.y - b.y);
  s += draw.map(d => d.markup).join('');
  const shown = v.roll ?? (l && l.roll) ?? null;
  s += `<g class="pr-dome${pop ? ' pop' : ''}" style="transform:translate(440px,440px)"><circle r="90" fill="#d8f1ff" stroke="#fff" stroke-width="8"/><circle r="83" fill="#a6defa" fill-opacity=".55"/>${dieMarkup(pop ? null : shown, pop)}<path class="pr-glint" d="M-58-40A72 72 0 0 1-26-66" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".9"/></g></svg>`;
  const board = svgNode(s);

  if (pop) {
    ctx.sfx.rattle();
    at(850, () => {
      const d = board.querySelector('.pr-die');
      if (d) d.innerHTML = `<rect x="-40" y="-40" width="80" height="80" rx="18" fill="#fff" stroke="#d6c9a3" stroke-width="4"/>` + PIPS[l.roll].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7.5" fill="#2b1b12"/>`).join('');
      ctx.sfx.chime(l.roll === 6);
    });
  }
  if (mover) {
    const slot = v.slots[mover.by], m = mover.move, key = `${mover.by}:${m.pawn}`;
    const steps = []; for (let p = m.from + 1; p <= m.to; p++) steps.push(pos(slot, m.pawn, p));
    const t0 = pop ? 1300 : 250;
    let end;
    if (m.from === -1) { at(t0, () => { movePawn(board, key, steps[0][0], steps[0][1], { cls: 'zip' }); ctx.sfx.flip(); }); end = t0 + 550; }
    else end = walkPawn(board, key, steps, t0, 200);
    if (mover.bump) {
      const b = mover.bump;
      at(end, () => { const h = pos(v.slots[b.pid], b.pawn, -1); movePawn(board, `${b.pid}:${b.pawn}`, h[0], h[1], { cls: 'fly' }); ctx.sfx.boom(); });
    }
    if (mover.finish) at(end, () => ctx.sfx.chime(true));
  }

  const local = v.current && ctx.isLocal(v.current);
  let action = null;
  if (!v.finished && local) {
    if (v.phase === 'roll') action = tvButton('POP the dome!', 'pop', () => ctx.act({ type: 'roll' }));
    else action = v.legal.map(m => tvButton(`Pawn ${m.pawn + 1}${m.bump ? ' - bump!' : ''}`, `pawn:${m.pawn}`, () => ctx.act({ type: 'move', pawn: m.pawn })));
  } else if (!v.finished && v.current) action = el('span', { class: 'kb-hint' }, v.thinking ? 'Thinking…' : 'Waiting for their phone');
  const status = v.finished ? `${nameOf(ctx, v.winner)} wins!` : v.phase === 'move' ? `${nameOf(ctx, v.current)}: choose a pawn` : `${nameOf(ctx, v.current)}, pop the dome!`;
  tvLayout(root, v, ctx, {
    title: 'Pop Race', status, sub: lastText(v, ctx), action, board,
    cards: v.order.map(id => ({ id, sub: `${v.pawns[id].filter(p => p === -1).length} at home${tvTag(ctx, id)}`, big: `${v.pawns[id].filter(p => p >= 40).length}/4` })),
  });
}
export const resultsBehind = true;
