// Stack Words — phone: private rack; drag or tap tiles onto empty squares or on top of existing stacks.
import { el, post, put, sfx } from '../net.js';
import { ensureStyle, phoneResults } from './wordparty-common.js';
import { CSS, stackTile, cellNode } from './stackwords-common.js';

const css = CSS + `
.swp-scores { display: flex; gap: 6px; flex-wrap: wrap; }
.swp-score { display: flex; align-items: center; gap: 6px; background: var(--panel); border-radius: 999px; padding: 5px 11px 5px 8px; font-size: 14px; font-weight: 600; }
.swp-score b { font-family: var(--serif); font-size: 17px; } .swp-score.on { background: var(--cream); color: var(--ink); }
.swp-status { min-height: 22px; font-size: 15px; color: var(--mint); } .swp-status b { color: var(--cream); } .swp-status .bad { color: #f2a892; }
.swp-board { width: min(100%, calc(100svh - 460px)); min-width: 230px; align-self: center; --sw-gap: 2px; --sw-r: 4px; --sw-fs: 19px; --sw-bs: 14px; --sw-bfs: 10px; touch-action: manipulation; }
.sw-tile.mine { outline: 3px solid var(--gold); outline-offset: 1px; touch-action: none; }
.sw-tile.mine.bad { outline-color: #ff7a5c; }
.swp-rack { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; background: #1d3a2f; padding: 8px; border-radius: 14px; min-height: 64px; }
.swp-slot { position: relative; aspect-ratio: 1; border-radius: 8px; background: rgba(255,255,255,.07); }
.swp-slot .sw-tile { --sw-fs: 26px; touch-action: none; transition: transform .12s; background: #f4ecd6; }
.swp-slot .sw-tile.sel { transform: translateY(-8px); outline: 3px solid var(--gold); }
.swp-slot .sw-tile.swap { outline: 3px solid #7fb4e8; transform: translateY(-6px); }
.swp-btns { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.swp-btns .btn { padding: 12px 6px; font-size: 15px; min-height: 48px; }
.swp-bar { position: sticky; bottom: 0; z-index: 5; display: flex; flex-direction: column; gap: 8px; padding: 10px 0 calc(8px + env(safe-area-inset-bottom)); background: linear-gradient(rgba(10,26,20,0), #0b1f17 14px); margin-top: -4px; }
.swp-play { height: 56px; font-size: 18px !important; }
.swp-ghost { position: fixed; z-index: 60; width: 54px; height: 54px; pointer-events: none; transform: translate(-50%, -70%) scale(1.1); --sw-fs: 26px; }
.swp-ghost .sw-tile { box-shadow: 0 10px 20px rgba(0,0,0,.45); }
.swp-picker { position: fixed; inset: 0; background: rgba(10,20,15,.7); z-index: 40; display: flex; align-items: center; justify-content: center; padding: 20px; }
.swp-picker .card { background: var(--paper); color: var(--ink); border-radius: 22px; padding: 18px; width: 100%; max-width: 380px; }
.swp-picker .grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; margin-top: 12px; }
.swp-picker button.l { min-height: 44px; border: none; border-radius: 10px; background: #fffaf0; font-weight: 800; font-size: 20px; color: var(--ink); }
.onescreen > * { flex-shrink: 0; }
.swp-scores { flex-wrap: nowrap; }
.swp-score { flex: 1 1 0; min-width: 0; flex-direction: column; gap: 0; padding: 2px 3px; border-radius: 8px; border-bottom: 3px solid var(--pc); font-size: 13px; line-height: 16px; }
.swp-score .n { max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.swp-status { height: 36px; min-height: 0; overflow: hidden; font-size: 14px; line-height: 18px; }
.swp-board { min-width: 0; width: 100%; max-width: min(100%, calc(var(--vh, 100vh) - 334px)); }
.swp-rack { gap: 4px; padding: 6px; min-height: 0; box-shadow: inset 0 3px 0 rgba(0,0,0,.4); }
.swp-bar { position: static; background: none; padding: 0; margin: 0; gap: 6px; }
.swp-bar .btn { margin: 0; min-height: 42px; padding-top: 0; padding-bottom: 0; }
.swp-play { height: 44px; }
.swp-btns { gap: 6px; }
.swp-btns .btn { min-width: 0; padding-left: 2px; padding-right: 2px; font-size: 14px; }
@media (min-width: 700px) { .swp-board { --sw-fs: 30px; --sw-bs: 18px; --sw-bfs: 12px; } }
@media (min-height: 800px) { .swp-board { max-width: min(100%, calc(var(--vh, 100vh) - 356px)); } }
@media (min-width: 700px) { .swp-board { max-width: min(100%, calc(var(--vh, 100vh) - 380px)); } }
`;

const S = { placed: new Map(), order: [], sel: null, swap: null, passArmed: false, blankAsk: null, drag: null, lastSeq: null, draftTimer: null, lastDraft: '' };
let last = null;

function syncLocal(v) {
  const ids = v.rack.map(t => t.id);
  S.order = S.order.filter(id => ids.includes(id));
  for (const id of ids) if (!S.order.includes(id)) S.order.push(id);
  for (const [k, p] of [...S.placed]) if (!ids.includes(p.id)) S.placed.delete(k);
  if (S.sel && !ids.includes(S.sel)) S.sel = null;
}
const placements = () => [...S.placed].map(([k, p]) => ({ r: Math.floor(k / last.v.n), c: k % last.v.n, id: p.id, as: p.as }));
function sendDraft(force) {
  const { v, ctx } = last;
  if (v.current !== ctx.pid) return;
  const body = JSON.stringify(placements());
  if (!force && body === S.lastDraft) return;
  S.lastDraft = body; clearTimeout(S.draftTimer);
  S.draftTimer = setTimeout(() => { post(`/api/rooms/${ctx.room.code}/action`, { pid: ctx.pid, action: { type: 'draft', placements: placements() } }).catch(() => {}); }, 120);
}
const changed = () => { sendDraft(); redraw(); };
const redraw = () => { if (last) render(last.app, last.v, last.ctx); };

function placeAt(k, id) {
  const t = last.v.rack.find(x => x.id === id); if (!t) return;
  for (const [kk, p] of S.placed) if (p.id === id) S.placed.delete(kk);
  if (t.l === '?') { S.blankAsk = { k, id }; S.sel = null; redraw(); return; }
  S.placed.set(k, { id }); S.sel = null;
  sfx.flip();
  try { navigator.vibrate?.(8); } catch (_) {}
  changed();
}

function startDrag(e, id, fromKey) {
  if (S.swap) return;
  const t = last.v.rack.find(x => x.id === id);
  S.drag = { id, fromKey, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, t, letter: fromKey != null ? (S.placed.get(fromKey)?.as || t.l) : t.l };
}
addEventListener('pointermove', (e) => {
  const d = S.drag; if (!d) return;
  if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 8) return;
  if (!d.moved) { d.moved = true; d.ghost = el('div', { class: 'swp-ghost' }, stackTile(d.letter === '?' ? '' : d.letter || ' ', { badge: false })); document.body.append(d.ghost); }
  d.ghost.style.left = e.clientX + 'px'; d.ghost.style.top = e.clientY + 'px';
}, { passive: true });
addEventListener('pointerup', (e) => endDrag(e));
addEventListener('pointercancel', (e) => endDrag(e, true));
function endDrag(e, cancel) {
  const d = S.drag; if (!d) return;
  S.drag = null; d.ghost?.remove();
  if (!d.moved || cancel) {
    if (!cancel) { sfx.tick(); if (d.fromKey != null) { S.placed.delete(d.fromKey); changed(); } else { S.sel = S.sel === d.id ? null : d.id; redraw(); } } else redraw();
    return;
  }
  const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-k],[data-slot]');
  if (target?.dataset.k != null) {
    const k = Number(target.dataset.k);
    if (!S.placed.has(k) || k === d.fromKey) {
      if (d.fromKey != null) { const p = S.placed.get(d.fromKey); S.placed.delete(d.fromKey); S.placed.set(k, p); sfx.flip(); changed(); return; }
      placeAt(k, d.id); return;
    }
  } else if (target?.dataset.slot != null) {
    if (d.fromKey != null) S.placed.delete(d.fromKey);
    S.order = S.order.filter(x => x !== d.id); S.order.splice(Math.min(Number(target.dataset.slot), S.order.length), 0, d.id);
    changed(); return;
  }
  redraw();
}

export function render(app, v, ctx) {
  ensureStyle('sw-play-css', css);
  last = { app, v, ctx };
  if (S.drag?.moved) return;
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const playing = v.order.includes(ctx.pid), mine = v.current === ctx.pid, n = v.n;
  if (playing && v.rack) syncLocal(v);
  if (v.lastMove?.seq !== S.lastSeq) { S.lastSeq = v.lastMove?.seq; S.passArmed = false; S.lastDraft = ''; S.placed.clear(); if (mine) sendDraft(true); }
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Stack Words'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `${v.bag} in bag`));
  const scores = el('div', { class: 'swp-scores' }, v.order.map(id => el('span', { class: `swp-score${id === v.current ? ' on' : ''}`, style: { '--pc': P.get(id)?.color || '#888' } },
    el('span', { class: 'n' }, name(id)), el('b', {}, v.scores[id]))));
  if (v.finished) { put(app, header, ...phoneResults(v, ctx, 'stackwords')); return; }

  const myPlaced = playing ? S.placed : new Map();
  const bad = mine && v.myPreview && !v.myPreview.ok && myPlaced.size;
  const lastCells = new Set((v.lastMove?.cells || []).map(([r, c]) => r * n + c));
  const cells = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const k = r * n + c, b = v.board[r][c];
    const cell = cellNode(v, r, c, 'div', { 'data-k': String(k) });
    if (myPlaced.has(k)) {
      const p = myPlaced.get(k), t = v.rack.find(x => x.id === p.id);
      const letter = t.l === '?' ? p.as : t.l;
      const tn = stackTile((b ? b.s : '') + letter, { cls: `mine${bad ? ' bad' : ''}` });
      tn.addEventListener('pointerdown', (e) => { e.preventDefault(); startDrag(e, p.id, k); });
      cell.append(tn);
    } else if (!mine && v.draft?.some(d => d.r === r && d.c === c)) {
      const d = v.draft.find(x => x.r === r && x.c === c); cell.append(stackTile((b ? b.s : '') + d.l, { cls: 'draft' }));
    } else if (b) cell.append(stackTile(b.s, { cls: lastCells.has(k) ? 'last' : '' }));
    if (playing) cell.addEventListener('click', () => { if (S.sel != null && !myPlaced.has(k)) placeAt(k, S.sel); });
    cells.push(cell);
  }
  const boardBox = el('div', { class: 'sw-board swp-board', style: { '--n': n } }, cells);
  if (!playing) { put(app, el('div', { class: 'onescreen' }, header, scores, el('div', { class: 'swp-status' }, v.current ? `${name(v.current)} is playing` : ''), boardBox, el('div', { class: 'spect' }, "You're watching this game."))); return; }

  const pv = v.myPreview;
  let status;
  if (mine) {
    if (S.swap) status = el('span', {}, 'Tap the tiles you want to swap.');
    else if (myPlaced.size && pv) status = pv.ok ? el('span', {}, el('b', {}, pv.words.map(w => `${w.word} ${w.points}`).join(', ')), ` · ${pv.score} points`) : el('span', { class: 'bad' }, pv.error);
    else status = el('span', {}, el('b', {}, 'Your turn. '), !v.board.some(r => r.some(Boolean)) ? 'Start on the star.' : 'Drag tiles onto squares, or on top of letters to stack.');
  } else status = el('span', {}, `${name(v.current)} is playing. Plan your next word.`);

  const rackTiles = S.order.map(id => v.rack.find(t => t.id === id)).filter(t => t && ![...S.placed.values()].some(p => p.id === t.id));
  const slots = Array.from({ length: 7 }, (_, i) => {
    const t = rackTiles[i], slot = el('div', { class: 'swp-slot', 'data-slot': String(i) });
    if (t) {
      const tn = stackTile(t.l === '?' ? '?' : t.l, { badge: false, cls: `${S.sel === t.id ? 'sel' : ''} ${S.swap?.has(t.id) ? 'swap' : ''}` });
      tn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (S.swap) { sfx.tick(); S.swap.has(t.id) ? S.swap.delete(t.id) : S.swap.add(t.id); redraw(); return; }
        startDrag(e, t.id, null);
      });
      slot.append(tn);
    }
    return slot;
  });
  const canPlay = mine && S.placed.size && pv && pv.ok;
  const buttons = S.swap
    ? [el('button', { class: 'btn wide swp-play', disabled: !S.swap.size || v.bag < 7, onclick: () => { sfx.flip(); const ids = [...S.swap]; S.swap = null; S.placed.clear(); ctx.act({ type: 'swap', ids }).catch(() => {}); } }, v.bag < 7 ? 'Not enough tiles in the bag' : `Swap ${S.swap.size || ''} tile${S.swap.size === 1 ? '' : 's'}`),
       el('button', { class: 'btn ghost wide', onclick: () => { sfx.tick(); S.swap = null; redraw(); } }, 'Cancel')]
    : [el('button', { class: 'btn wide swp-play', disabled: !canPlay, onclick: () => { sfx.chime(true); ctx.act({ type: 'play', placements: placements() }).then(() => { S.placed.clear(); S.lastDraft = ''; redraw(); }).catch(() => {}); } },
        !mine ? 'Wait for your turn' : canPlay ? `Play for ${pv.score}` : S.placed.size ? 'Not playable yet' : 'Place tiles to play'),
       el('div', { class: 'swp-btns' },
        el('button', { class: 'btn ghost', disabled: !S.placed.size, onclick: () => { sfx.flip(); S.placed.clear(); changed(); } }, 'Recall'),
        el('button', { class: 'btn ghost', onclick: () => { sfx.rattle(); S.order = shuffled(S.order); redraw(); } }, 'Shuffle'),
        el('button', { class: 'btn ghost', disabled: !mine, onclick: () => { sfx.tick(); S.placed.clear(); S.swap = new Set(); changed(); } }, 'Swap'),
        el('button', { class: 'btn ghost', disabled: !mine, onclick: () => {
          sfx.tick();
          if (!S.passArmed) { S.passArmed = true; redraw(); setTimeout(() => { S.passArmed = false; redraw(); }, 3000); return; }
          S.passArmed = false; S.placed.clear(); ctx.act({ type: 'pass' }).catch(() => {});
        } }, S.passArmed ? 'Sure?' : 'Pass'))];
  const children = [header, scores, el('div', { class: 'swp-status' }, status), boardBox, el('div', { class: 'swp-rack' }, slots), el('div', { class: 'swp-bar' }, ...buttons)];
  if (S.blankAsk) children.push(el('div', { class: 'swp-picker' }, el('div', { class: 'card' },
    el('div', { style: { fontFamily: 'var(--serif)', fontSize: '24px', fontWeight: 700 } }, 'Blank tile'),
    el('div', { style: { color: 'var(--ink-soft)', fontSize: '15px' } }, 'Which letter should it be?'),
    el('div', { class: 'grid' }, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(L => el('button', { class: 'l', onclick: () => { const { k, id } = S.blankAsk; S.blankAsk = null; S.placed.set(k, { id, as: L }); changed(); } }, L))),
    el('button', { class: 'link', style: { color: 'var(--ink-soft)', width: '100%' }, onclick: () => { S.blankAsk = null; redraw(); } }, 'Cancel'))));
  put(app, el('div', { class: 'onescreen' }, ...children));
  ctx.shell?.();
}
function shuffled(a) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
export function hotkey(key, v, ctx) {
  if (v.current !== ctx.pid) return false;
  if (key === 'Enter' && S.placed.size && v.myPreview?.ok) { ctx.act({ type: 'play', placements: placements() }).then(() => { S.placed.clear(); redraw(); }).catch(() => {}); return true; }
  if (key === 'Escape' && S.placed.size) { S.placed.clear(); changed(); return true; }
  return false;
}
