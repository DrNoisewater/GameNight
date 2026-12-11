// Ladders & Slides — TV.
import { el } from '../net.js';
import { ensureCss, svgNode, pawnG, DARK, COLORS, nameOf, tvLayout, tvButton, tvTag, cancelTimeline, at, movePawn, walkPawn, spinnerNode } from './kidsboard-common.js';
import { SEGS } from './ladders-common.js';

const CELL = 78, M = 50;
export const centerOf = (n) => {
  if (n <= 0) return [M + 40, 872];
  const i = n - 1, r = Math.floor(i / 10); let c = i % 10; if (r % 2) c = 9 - c;
  return [M + c * CELL + CELL / 2, M + (9 - r) * CELL + CELL / 2];
};
const TILE = ['#fff3c4', '#d8f1ff', '#ffe0ec', '#dcf7e3'];
const SLIDE_COL = [['#ef476f', '#ff9ebb'], ['#2a9df4', '#9bd4ff'], ['#9b5de5', '#cdb0f5'], ['#ff9f1c', '#ffd08a'], ['#2fbf71', '#9ee6bd'], ['#ef476f', '#ff9ebb'], ['#2a9df4', '#9bd4ff'], ['#9b5de5', '#cdb0f5']];

function ladderMarkup(a, b) {
  const [x1, y1] = centerOf(a), [x2, y2] = centerOf(b);
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) * 180 / Math.PI;
  let rungs = '';
  for (let d = 24; d < L - 12; d += 26) rungs += `<rect x="${d}" y="-12" width="9" height="24" rx="3" fill="#d49a52" stroke="#8a5a2b" stroke-width="2"/>`;
  return `<g transform="translate(${x1} ${y1}) rotate(${ang})"><rect x="-6" y="-17" width="${L + 12}" height="8" rx="4" fill="#b87a3a" stroke="#7a4a1f" stroke-width="2.5"/><rect x="-6" y="9" width="${L + 12}" height="8" rx="4" fill="#b87a3a" stroke="#7a4a1f" stroke-width="2.5"/>${rungs}</g>`;
}
function slideMarkup(a, b, k) {
  const [x1, y1] = centerOf(a), [x2, y2] = centerOf(b);
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
  const bend = (k % 2 ? -1 : 1) * Math.min(90, L * 0.28);
  const cx = mx - dy / L * bend, cy = my + dx / L * bend;
  const d = `M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}`;
  const [c1, c2] = SLIDE_COL[k % SLIDE_COL.length];
  return `<path d="${d}" fill="none" stroke="rgba(0,0,0,.22)" stroke-width="34" stroke-linecap="round" transform="translate(3 5)"/><path d="${d}" fill="none" stroke="${c1}" stroke-width="32" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c2}" stroke-width="18" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-dasharray="2 14" stroke-linecap="round"/><circle cx="${x1}" cy="${y1}" r="15" fill="${c1}" stroke="#fff" stroke-width="4"/><ellipse cx="${x2}" cy="${y2}" rx="21" ry="12" fill="${c2}" stroke="${c1}" stroke-width="4"/>`;
}
function boardMarkup(v) {
  let s = `<svg viewBox="0 0 880 880"><defs><linearGradient id="ldbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6ff"/><stop offset="1" stop-color="#d9f5c8"/></linearGradient></defs>
<rect x="4" y="4" width="872" height="872" rx="46" fill="url(#ldbg)" stroke="#fff" stroke-width="8"/>`;
  for (let n = 1; n <= 100; n++) {
    const [cx, cy] = centerOf(n), i = n - 1, r = Math.floor(i / 10), c = i % 10;
    s += `<rect x="${cx - CELL / 2 + 2}" y="${cy - CELL / 2 + 2}" width="${CELL - 4}" height="${CELL - 4}" rx="12" fill="${TILE[(r + c) % 2 + (r % 2 ? 2 : 0) - (r % 2 ? 0 : 0)] || TILE[0]}" stroke="#fff" stroke-width="2"/><text x="${cx - CELL / 2 + 9}" y="${cy - CELL / 2 + 22}" font-size="17" font-weight="800" fill="#7a8a96">${n}</text>`;
  }
  const [fx, fy] = centerOf(100);
  s += `<rect x="${fx - 37}" y="${fy - 37}" width="74" height="74" rx="14" fill="#ffd23f" stroke="#ff9f1c" stroke-width="5"/><path transform="translate(${fx} ${fy + 4}) scale(1.5)" d="M0-14 4-5 14-4 6 3 9 13 0 8-9 13-6 3-14-4-4-5Z" fill="#fff" stroke="#ff9f1c" stroke-width="2"/><text x="${fx}" y="${fy + 32}" text-anchor="middle" font-size="16" font-weight="800" fill="#8a5a00">100</text>`;
  s += `<text x="${M + 8}" y="870" font-size="18" font-weight="800" fill="#4a7a5a" opacity=".0">START</text>`;
  Object.entries(v.slides).forEach(([a, b], k) => { s += slideMarkup(+a, b, k); });
  Object.entries(v.ladders).forEach(([a, b]) => { s += ladderMarkup(+a, b); });
  return s;
}
const posOf = (v, id, n) => {
  const [x, y] = centerOf(n), c = v.order.length, i = v.order.indexOf(id);
  if (n <= 0) return [x + i * 36 - 18 * (c - 1) + 60, y - 4];
  return [x + (i % 2 ? 14 : -14) * (c > 1 ? 1 : 0) + (i > 1 ? 0 : 0), y + 16 + (i > 1 ? 10 : -4)];
};
function lastText(v, ctx) {
  const l = v.last; if (!l) return 'Everyone starts off the board';
  const nm = nameOf(ctx, l.by);
  if (l.bounced) return `${nm} spun ${l.roll}: too many for square 100, stay put!`;
  let t = `${nm} spun ${l.roll} and reached ${l.landed}`;
  if (l.via === 'ladder') t += ` — up the ladder to ${l.to}!`;
  if (l.via === 'slide') t += ` — whoosh, down the slide to ${l.to}!`;
  if (l.again) t += ' Spin again!';
  return t;
}

export function render(root, v, ctx) {
  ensureCss('kb-css-ld-tv', '');
  cancelTimeline();
  const l = v.last, prev = ctx.prev;
  const fresh = !!(prev && l && prev.last?.seq !== l.seq);
  let s = boardMarkup(v);
  const pw = [];
  v.order.forEach((id, i) => {
    const n = fresh && l.by === id ? l.from : v.pos[id];
    const [x, y] = posOf(v, id, n);
    pw.push({ y, m: pawnG(id, COLORS[i], DARK[i], x, y, { scale: 0.62 }) });
  });
  pw.sort((a, b) => a.y - b.y);
  s += pw.map(p => p.m).join('') + '</svg>';
  const board = svgNode(s);
  const sp = spinnerNode('ld-tv', SEGS, l ? l.roll - 1 : null, v.seq, fresh, 190);
  if (fresh) {
    ctx.sfx.rattle();
    const id = l.by, steps = [];
    for (let n = l.from + 1; n <= l.landed && !l.bounced; n++) steps.push(posOf(v, id, n));
    let t = 1900;
    if (l.bounced) at(t, () => ctx.sfx.chime(false));
    else t = walkPawn(board, id, steps, t, 200);
    if (l.via) {
      const p = posOf(v, id, l.to);
      at(t + 100, () => { movePawn(board, id, p[0], p[1], { cls: l.via === 'ladder' ? 'zip' : 'slow', hop: false }); l.via === 'ladder' ? ctx.sfx.chime(true) : ctx.sfx.splash(); });
    }
    if (v.finished) at(t + 700, () => ctx.sfx.chime(true));
  }
  const local = v.current && ctx.isLocal(v.current);
  const action = !v.finished && local ? tvButton('Spin!', 'spin', () => ctx.act({ type: 'spin' }))
    : !v.finished ? el('span', { class: 'kb-hint' }, v.thinking ? 'Thinking…' : 'Waiting for their phone') : null;
  tvLayout(root, v, ctx, {
    title: 'Ladders & Slides', status: v.finished ? `${nameOf(ctx, v.winner)} wins!` : `${nameOf(ctx, v.current)}, spin!`,
    sub: lastText(v, ctx), action, board, visual: sp.node, noHelp: true,
    cards: v.order.map(id => ({ id, sub: `${v.pos[id] === 0 ? 'Waiting to start' : 'Square ' + v.pos[id]}${tvTag(ctx, id)}`, big: v.pos[id] || '-' })),
  });
}
export const resultsBehind = true;
