// Sweet Trail — TV.
import { el } from '../net.js';
import { ensureCss, svgNode, pawnG, DARK, COLORS, nameOf, tvLayout, tvButton, tvTag, cancelTimeline, at, movePawn, walkPawn, playQueue, banner, narrate } from './kidsboard-common.js';
import { HEX, LAST, SHORTCUTS, STICKY, PICS, colorAt, shape, icon, cardSvg, cardText } from './sweettrail-common.js';

const CSS = `
.stt-card { animation: sttflip .8s ease-out; }
@keyframes sttflip { 0% { transform: rotateY(90deg) scale(.7); opacity: 0; } 100% { transform: none; opacity: 1; } }
.stt-cap { font-size: 22px; font-weight: 800; line-height: 1.2; } .stt-cap small { display: block; font-size: 16px; font-weight: 600; color: var(--mint); }
`;
const center = (i) => {
  const r = Math.floor(i / 8); let c = i % 8; if (r % 2) c = 7 - c;
  return [c * 100 + 90, (7 - r) * 100 + 90];
};
function tileMarkup(i) {
  const [cx, cy] = center(i);
  let s;
  if (i === 0) s = `<rect x="${cx - 44}" y="${cy - 44}" width="88" height="88" rx="22" fill="#fff" stroke="#3ddc97" stroke-width="6"/><path d="M-12 22V-22L22-12-12 0" transform="translate(${cx} ${cy})" fill="#ef476f" stroke="#a3203f" stroke-width="3" stroke-linejoin="round"/><text x="${cx}" y="${cy + 38}" text-anchor="middle" font-size="16" font-weight="800" fill="#2a7a52">START</text>`;
  else if (i === LAST) s = `<rect x="${cx - 46}" y="${cy - 46}" width="92" height="92" rx="22" fill="#fff2b0" stroke="#ffb703" stroke-width="6"/><g transform="translate(${cx} ${cy + 6}) scale(1.5)">${icon('cupcake')}</g>`;
  else {
    const c = colorAt(i);
    s = `<rect x="${cx - 44}" y="${cy - 40}" width="88" height="88" rx="22" fill="rgba(0,0,0,.18)"/><rect x="${cx - 44}" y="${cy - 44}" width="88" height="88" rx="22" fill="${HEX[c]}" stroke="#fff" stroke-width="4"/>`;
    const pic = PICS.find(p => p.at === i), st = STICKY.find(p => p.at === i), sc = SHORTCUTS.find(p => p.at === i);
    if (pic) s += `<circle cx="${cx}" cy="${cy}" r="35" fill="#fff"/><g transform="translate(${cx} ${cy + 3}) scale(.95)">${icon(pic.id)}</g>`;
    else if (st) s += `<circle cx="${cx}" cy="${cy}" r="32" fill="#fff" fill-opacity=".85"/><g transform="translate(${cx} ${cy}) scale(.95)">${icon('puddle')}</g>`;
    else if (sc) s += `<circle cx="${cx}" cy="${cy}" r="30" fill="#fff"/><path d="M${cx - 14} ${cy + 10}L${cx + 14} ${cy - 10}M${cx + 14} ${cy - 10}L${cx + 2} ${cy - 11}M${cx + 14} ${cy - 10}L${cx + 11} ${cy + 2}" stroke="#2a7a52" stroke-width="7" stroke-linecap="round" fill="none"/>`;
    else s += `<g transform="translate(${cx} ${cy}) scale(1.05)" opacity=".92">${shape(c, '#fff', 1)}</g>`;
  }
  return s;
}
function ribbons() {
  let s = '';
  SHORTCUTS.forEach((sc, k) => {
    const [x1, y1] = center(sc.at), [x2, y2] = center(sc.to);
    const mx = (x1 + x2) / 2 + (k === 1 ? -60 : 60), my = (y1 + y2) / 2;
    s += `<path d="M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round" opacity=".9"/><path d="M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}" fill="none" stroke="${HEX[(k * 2 + 1) % 6]}" stroke-width="14" stroke-linecap="round" stroke-dasharray="26 12"/>`;
    s += `<circle cx="${x2}" cy="${y2}" r="9" fill="#2a7a52" stroke="#fff" stroke-width="3"/>`;
  });
  return s;
}
function boardMarkup() {
  let s = `<svg viewBox="0 0 880 880"><defs><linearGradient id="stbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd6ea"/><stop offset=".55" stop-color="#d9ecff"/><stop offset="1" stop-color="#c9f5dd"/></linearGradient></defs>
<rect x="4" y="4" width="872" height="872" rx="46" fill="url(#stbg)" stroke="#fff" stroke-width="8"/>
<g fill="#fff" opacity=".8"><ellipse cx="170" cy="30" rx="70" ry="20"/><ellipse cx="640" cy="22" rx="90" ry="20"/><ellipse cx="840" cy="560" rx="30" ry="60"/></g>`;
  let d = '';
  for (let i = 0; i <= LAST; i++) { const [x, y] = center(i); d += `${i ? 'L' : 'M'}${x} ${y}`; }
  s += `<path d="${d}" fill="none" stroke="#fff" stroke-width="64" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>`;
  for (let i = 0; i <= LAST; i++) s += tileMarkup(i);
  return s + ribbons();
}
const pawnPos = (v, id, tile) => {
  const [x, y] = center(tile), n = v.order.length, i = v.order.indexOf(id);
  return [x + (i - (n - 1) / 2) * 20, y + 22 + (i % 2) * 4];
};
function lastText(v, ctx) {
  const l = v.last; if (!l) return 'Draw a card to hop along the trail';
  let t = `${nameOf(ctx, l.by)} drew ${cardText(l.card)}`;
  if (l.special?.kind === 'shortcut') t += ` and whooshed down the ${l.special.name}!`;
  else if (l.special?.kind === 'sticky') t += ` and landed in the ${l.special.name}!`;
  else if (l.to >= LAST) t += ' and reached the Treat Palace!';
  if (l.skipped.length) t += ` ${l.skipped.map(id => nameOf(ctx, id)).join(' & ')} miss${l.skipped.length > 1 ? '' : 'es'} a turn (stuck!).`;
  return t;
}

export function render(root, v, ctx) { playQueue('st-tv', v, ctx, (view, before, animate) => draw(root, view, ctx, animate)); }

function draw(root, v, ctx, animate) {
  ensureCss('kb-css-st-tv', CSS);
  cancelTimeline();
  const l = v.last, fresh = !!(animate && l);
  let s = boardMarkup();
  v.order.forEach((id, i) => {
    let tile = v.pos[id];
    if (fresh && l.by === id) tile = l.from;
    const [x, y] = pawnPos(v, id, tile);
    s += pawnG(id, COLORS[i], DARK[i], x, y, { scale: 0.8 });
  });
  s += '</svg>';
  const board = svgNode(s);
  let total = 0;
  if (fresh) {
    ctx.sfx.flip();
    const id = l.by, nm = nameOf(ctx, id), pts = [];
    if (l.landed > l.from) {
      const stride = Math.max(1, Math.ceil((l.landed - l.from) / 7));
      for (let t = l.from + stride; t < l.landed; t += stride) pts.push(pawnPos(v, id, t));
      pts.push(pawnPos(v, id, l.landed));
    } else if (l.landed < l.from) pts.push(pawnPos(v, id, l.landed));
    narrate(root, [[0, `${nm} draws a card...`, 'Flip!'], [800, `${nm} drew ${cardText(l.card)}`, l.card.t === 'pic' ? 'Zip straight to the picture!' : l.card.t === 'two' ? 'Hop to the 2nd square of this colour' : 'Hop to the next square of this colour']]);
    let t = 1300;
    if (l.landed < l.from) { at(t, () => movePawn(board, id, pts[0][0], pts[0][1], { cls: 'slow' })); banner(root, `Back to ${PICS.find(p => p.id === l.card.pic)?.name || 'the picture'}!`, 'gold', t, 900); t += 1000; }
    else t = walkPawn(board, id, pts, t, 380);
    if (l.special?.kind === 'shortcut') {
      banner(root, `${l.special.name}! Zoom ahead`, 'good', t + 100, 1400);
      at(t + 300, () => { const p = pawnPos(v, id, l.to); movePawn(board, id, p[0], p[1], { cls: 'zip' }); ctx.sfx.chime(true); });
      t += 1700;
    } else if (l.special?.kind === 'sticky') {
      at(t + 50, () => ctx.sfx.splash());
      banner(root, `Stuck in the ${l.special.name}!`, 'bad', t + 100, 1300);
      t += 1500;
    } else if (l.to >= LAST) { at(t + 200, () => ctx.sfx.chime(true)); banner(root, 'The Treat Palace!', 'good', t + 100, 1500); }
    total = Math.max(l.anim || 0, t + 1500);
  }
  const card = el('div', { class: fresh ? 'stt-card' : '' }, cardSvg(l?.card, 140));
  const visual = [card, el('div', { class: 'stt-cap' }, l ? cardText(l.card) : 'Colour cards', el('small', {}, l ? (l.card.t === 'pic' ? 'Zip straight to the picture!' : l.card.t === 'two' ? 'Hop to the 2nd square of this colour' : 'Hop to the next square of this colour') : 'Hop to the next square of that colour'))];
  const local = v.current && ctx.isLocal(v.current);
  const action = !fresh && !v.finished && local ? tvButton('Draw a card', 'draw', () => ctx.act({ type: 'draw' }))
    : !v.finished ? el('span', { class: 'kb-hint' }, fresh ? '' : v.thinking ? 'Thinking…' : 'Waiting for their phone') : null;
  const sq = (id) => (fresh && l.by === id ? l.from : v.pos[id]);
  tvLayout(root, fresh ? { ...v, current: l.by } : v, ctx, {
    title: 'Sweet Trail', status: v.finished && !fresh ? `${nameOf(ctx, v.winner)} wins!` : fresh ? `${nameOf(ctx, l.by)} draws a card...` : `${nameOf(ctx, v.current)}, draw a card!`,
    sub: fresh ? 'Flip!' : lastText(v, ctx), action, board, visual, noHelp: true,
    cards: v.order.map(id => ({ id, sub: `${v.skip[id] && !fresh ? 'Stuck! misses a turn' : sq(id) === 0 ? 'At the start' : 'Square ' + sq(id)}${tvTag(ctx, id)}`, big: sq(id) >= LAST ? 'Palace' : `${sq(id)}/63` })),
  });
  return total;
}
export const resultsBehind = true;
