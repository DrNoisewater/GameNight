// Word Tiles — phone controller: private rack, drag or tap tiles onto the board.
import { el, post, put, sfx } from '../net.js';
import { CSS, tileNode, cellBase } from './wordtiles-common.js';

const css = CSS + `
.wp-scores { display: flex; gap: 6px; flex-wrap: wrap; }
.wp-score { display: flex; align-items: center; gap: 6px; background: var(--panel); border-radius: 999px; padding: 5px 11px 5px 8px; font-size: 14px; font-weight: 600; }
.wp-score b { font-family: var(--serif); font-size: 17px; }
.wp-score.on { background: var(--cream); color: var(--ink); }
.wp-status { min-height: 22px; font-size: 15px; color: var(--mint); }
.wp-status b { color: var(--cream); }
.wp-status .bad { color: #f2a892; }
.wp-boardbox { width: min(100%, calc(100svh - 460px)); min-width: 230px; align-self: center; aspect-ratio: 1; overflow: auto; border-radius: 12px; background: var(--wood-dark); -webkit-overflow-scrolling: touch; position: relative; }
.wp-boardbox .wt-board { width: 100%; --wt-gap: 2px; --wt-r: 3px; --wt-fs: 14px; --wt-vfs: 6px; --wt-pfs: 7px; border-radius: 0; }
.wp-boardbox.zoom .wt-board { width: 210%; --wt-gap: 3px; --wt-r: 5px; --wt-fs: 26px; --wt-vfs: 9px; --wt-pfs: 11px; }
.wp-boardbox .wt-cell { cursor: pointer; }
.wt-tile.mine { box-shadow: 0 0 0 2px var(--gold), 0 2px 4px rgba(0,0,0,.3); touch-action: none; cursor: grab; }
.wt-tile.mine.bad { box-shadow: 0 0 0 2px #d2563c; }
.wp-rack { background: linear-gradient(#8a6234, #5a3a1c) !important; box-shadow: inset 0 3px 0 rgba(0,0,0,.45), inset 0 -2px 0 rgba(255,255,255,.18), 0 3px 8px rgba(0,0,0,.4); border-radius: 8px !important; }
.wp-slot { background: rgba(0,0,0,.28) !important; box-shadow: inset 0 2px 3px rgba(0,0,0,.5); }
.wp-rack { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; background: #4a3019; padding: 8px; border-radius: 14px; min-height: 64px; }
.wp-slot { position: relative; aspect-ratio: 1; border-radius: 8px; background: var(--panel); }
.wp-slot .wt-tile { --wt-fs: 24px; --wt-vfs: 10px; border-radius: 8px; touch-action: none; cursor: grab; transition: transform .12s; }
.wp-slot .wt-tile.sel { transform: translateY(-8px); box-shadow: 0 0 0 3px var(--gold), 0 6px 10px rgba(0,0,0,.35); }
.wp-slot .wt-tile.swap { box-shadow: 0 0 0 3px #7fb4e8; transform: translateY(-6px); }
.wp-btns { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.wp-btns .btn { padding: 12px 6px; font-size: 15px; min-height: 48px; }
.wp-bar { position: sticky; bottom: 0; z-index: 5; display: flex; flex-direction: column; gap: 8px; padding: 10px 0 calc(8px + env(safe-area-inset-bottom)); background: linear-gradient(rgba(10,26,20,0), #0b1f17 14px); margin-top: -4px; }
.wp-play { height: 56px; font-size: 18px !important; }
.wp-ghost { position: fixed; z-index: 60; width: 54px; height: 54px; pointer-events: none; transform: translate(-50%, -70%) scale(1.1); --wt-fs: 26px; --wt-vfs: 10px; }
.wp-ghost .wt-tile { border-radius: 8px; box-shadow: 0 10px 20px rgba(0,0,0,.45); }
.wp-picker { position: fixed; inset: 0; background: rgba(10,20,15,.7); z-index: 40; display: flex; align-items: center; justify-content: center; padding: 20px; }
.wp-picker .card { background: var(--paper); color: var(--ink); border-radius: 22px; padding: 18px; width: 100%; max-width: 380px; }
.wp-picker .grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; margin-top: 12px; }
.wp-picker button.l { aspect-ratio: 1; border: none; border-radius: 10px; background: #fffaf0; font-weight: 800; font-size: 20px; color: var(--ink); }
.wp-bar { background: linear-gradient(rgba(58,36,20,0), #3d2616 14px); }
.onescreen > * { flex-shrink: 0; }
.wp-scores { flex-wrap: nowrap; }
.wp-score { flex: 1 1 0; min-width: 0; flex-direction: column; gap: 0; padding: 2px 3px; border-radius: 8px; border-bottom: 3px solid var(--pc); font-size: 13px; line-height: 16px; }
.wp-score .n { max-width: 100%; }
.wp-score .n { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wp-status { height: 36px; min-height: 0; overflow: hidden; font-size: 14px; line-height: 18px; }
.wp-boardbox { width: 100%; min-width: 0; max-width: min(100%, calc(var(--vh, 100vh) - 334px)); }
.wp-rack { gap: 4px; padding: 6px; min-height: 0; }
.wp-slot .wt-tile { --wt-fs: 22px; }
.wp-bar { position: static; background: none; padding: 0; margin: 0; gap: 6px; }
.wp-row { display: flex; gap: 6px; }
.wp-bar .btn { margin: 0; min-height: 42px; padding-top: 0; padding-bottom: 0; }
.wp-play { flex: 1; height: 44px; }
.wp-zoom { width: 96px; flex-shrink: 0; font-size: 14px; padding-left: 0; padding-right: 0; }
.wp-btns .btn { min-width: 0; padding-left: 2px; padding-right: 2px; font-size: 14px; }
@media (min-width: 700px) { .wp-boardbox .wt-board { --wt-fs: 24px; --wt-vfs: 10px; --wt-pfs: 12px; } }
@media (min-height: 800px) { .wp-boardbox { max-width: min(100%, calc(var(--vh, 100vh) - 356px)); } }
@media (min-width: 700px) { .wp-boardbox { max-width: min(100%, calc(var(--vh, 100vh) - 380px)); } }
`;
function ensureCss() { if (!document.getElementById('wt-play-css')) document.head.append(el('style', { id: 'wt-play-css' }, css)); }

// ---- Local UI state (survives re-renders) ----------------------------------
const S = {
  placed: new Map(),   // cellKey -> { id, as }
  order: [],           // rack order (ids)
  sel: null,           // selected rack tile id
  swap: null,          // Set of ids when choosing tiles to swap
  zoom: false,
  passArmed: false,
  blankAsk: null,      // { k, id }
  drag: null,
  pending: null,       // deferred render args while dragging
  scroll: [0, 0],
  lastSeq: null,
  draftTimer: null,
  lastDraft: '',
};
let last = null; // { app, v, ctx }
let passTimer = null, gameKey;
function resetS() {
  clearTimeout(S.draftTimer); clearTimeout(passTimer);
  Object.assign(S, { placed: new Map(), order: [], sel: null, swap: null, zoom: false, passArmed: false, blankAsk: null, drag: null,
    pending: null, scroll: [0, 0], lastSeq: null, draftTimer: null, lastDraft: '', recenter: false });
}

function syncLocal(v) {
  const rackIds = v.rack.map(t => t.id);
  S.order = S.order.filter(id => rackIds.includes(id));
  for (const id of rackIds) if (!S.order.includes(id)) S.order.push(id);
  for (const [k, p] of [...S.placed]) {
    const r = Math.floor(k / 15), c = k % 15;
    if (!rackIds.includes(p.id) || v.board[r][c]) S.placed.delete(k);
  }
  if (S.sel && !rackIds.includes(S.sel)) S.sel = null;
}

function placements() { return [...S.placed].map(([k, p]) => ({ r: Math.floor(k / 15), c: k % 15, id: p.id, as: p.as })); }

function sendDraft(force) {
  const { v, ctx } = last;
  if (v.current !== ctx.pid) return;
  const body = JSON.stringify(placements());
  if (!force && body === S.lastDraft) return;
  S.lastDraft = body;
  clearTimeout(S.draftTimer);
  S.draftTimer = setTimeout(() => {
    post(`/api/rooms/${ctx.room.code}/action`, { pid: ctx.pid, action: { type: 'draft', placements: placements() } }).catch(() => {});
  }, 120);
}

function changed() { sendDraft(); redraw(); }
function redraw() { last?.ctx.rerender(); }

function placeAt(k, id) {
  const t = last.v.rack.find(x => x.id === id);
  if (!t) return;
  for (const [kk, p] of S.placed) if (p.id === id) S.placed.delete(kk);
  if (t.l === '?') { S.blankAsk = { k, id }; S.sel = null; redraw(); return; }
  S.placed.set(k, { id });
  S.sel = null;
  sfx.flip();
  try { navigator.vibrate?.(8); } catch {}
  changed();
}

// ---- Dragging ---------------------------------------------------------------
function startDrag(e, id, fromKey) {
  if (S.swap) return;
  const t = last.v.rack.find(x => x.id === id);
  S.drag = { id, fromKey, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, letter: fromKey != null ? (S.placed.get(fromKey)?.as || t.l) : t.l, t };
  e.target.setPointerCapture?.(e.pointerId);
}
addEventListener('pointermove', (e) => {
  const d = S.drag; if (!d) return;
  if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 8) return;
  if (!d.moved) {
    d.moved = true;
    d.ghost = el('div', { class: 'wp-ghost' }, tileNode(d.letter === '?' ? '' : d.letter, { blank: d.t.l === '?', value: last.v.values[d.t.l] }));
    document.body.append(d.ghost);
  }
  d.ghost.style.left = e.clientX + 'px'; d.ghost.style.top = e.clientY + 'px';
}, { passive: true });
addEventListener('pointerup', (e) => endDrag(e));
addEventListener('pointercancel', (e) => endDrag(e, true));
function endDrag(e, cancel) {
  const d = S.drag; if (!d) return;
  S.drag = null;
  d.ghost?.remove();
  if (!d.moved || cancel) {
    // a tap
    if (!cancel) {
      sfx.tick();
      if (d.fromKey != null) { S.placed.delete(d.fromKey); changed(); }
      else { S.sel = S.sel === d.id ? null : d.id; redraw(); }
    } else redraw();
    return;
  }
  const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-k],[data-slot]');
  if (target?.dataset.k != null) {
    const k = Number(target.dataset.k);
    const r = Math.floor(k / 15), c = k % 15;
    if (!last.v.board[r][c] && (!S.placed.has(k) || k === d.fromKey)) {
      if (d.fromKey != null) { const p = S.placed.get(d.fromKey); S.placed.delete(d.fromKey); S.placed.set(k, p); sfx.flip(); changed(); return; }
      placeAt(k, d.id); return;
    }
  } else if (target?.dataset.slot != null) {
    if (d.fromKey != null) S.placed.delete(d.fromKey);
    const to = Number(target.dataset.slot);
    S.order = S.order.filter(x => x !== d.id); S.order.splice(Math.min(to, S.order.length), 0, d.id);
    changed(); return;
  }
  redraw();
}

// ---- Render ---------------------------------------------------------------
export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  if (gameKey !== ctx.gameKey) { gameKey = ctx.gameKey; S.drag?.ghost?.remove(); resetS(); }
  if (S.drag?.moved) return; // finish the drag first; we'll redraw on drop
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const playing = v.order.includes(ctx.pid);
  const mine = v.current === ctx.pid;

  if (playing && v.rack) syncLocal(v);
  if (v.lastMove?.seq !== S.lastSeq) { S.lastSeq = v.lastMove?.seq; S.passArmed = false; S.lastDraft = ''; if (mine) sendDraft(true); }

  const box = app.querySelector('.wp-boardbox');
  if (box && !S.recenter) S.scroll = [box.scrollLeft, box.scrollTop];

  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Word Tiles'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `${v.bag} in bag`));
  const scores = el('div', { class: 'wp-scores' }, v.order.map(id => el('span', { class: `wp-score${id === v.current ? ' on' : ''}`, style: { '--pc': P.get(id)?.color || '#888' } },
    el('span', { class: 'n' }, name(id)), el('b', {}, v.scores[id]))));

  if (v.finished) {
    const win = v.results.find(r => r.id === ctx.pid)?.win;
    put(app, header,
      el('div', {}, el('h1', {}, win ? 'You won!' : 'Game over'), el('div', { class: 'sub' }, v.resultNote || '')),
      el('div', { class: 'panel' }, v.results.map((r, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
        el('span', { class: 'swatch', style: { background: P.get(r.id)?.color } }), el('span', {}, name(r.id)),
        el('b', { style: { marginLeft: 'auto', fontFamily: 'var(--serif)', fontSize: '20px' } }, r.score)))),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'wordtiles', seats: ctx.room.game.seats }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  // Board
  const myPlaced = playing ? S.placed : new Map();
  const bad = mine && v.myPreview && !v.myPreview.ok && myPlaced.size;
  const cells = [];
  for (let r = 0; r < 15; r++) for (let c = 0; c < 15; c++) {
    const k = r * 15 + c;
    const b = v.board[r][c];
    const cell = cellBase(v.premium, r, c, 'div', { 'data-k': String(k) });
    if (b) cell.append(tileNode(b.l, { blank: b.b, value: v.values[b.l], cls: v.lastMove?.cells?.some(([a, d]) => a === r && d === c) ? 'last' : '' }));
    else if (myPlaced.has(k)) {
      const p = myPlaced.get(k); const t = v.rack.find(x => x.id === p.id);
      const letter = t.l === '?' ? p.as : t.l;
      const tn = tileNode(letter, { blank: t.l === '?', value: v.values[t.l], cls: `mine${bad ? ' bad' : ''}` });
      tn.addEventListener('pointerdown', (e) => { e.preventDefault(); startDrag(e, p.id, k); });
      cell.append(tn);
    } else if (!mine && v.draft) {
      const d = v.draft.find(x => x.r === r && x.c === c);
      if (d) cell.append(tileNode(d.l, { blank: d.blank, value: v.values[d.l], cls: 'draft' }));
    }
    if (!b && playing) cell.addEventListener('click', () => { if (S.sel != null && !myPlaced.has(k)) placeAt(k, S.sel); });
    cells.push(cell);
  }
  const boardBox = el('div', { class: `wp-boardbox${S.zoom ? ' zoom' : ''}` }, el('div', { class: 'wt-board' }, cells));

  if (!playing) {
    put(app, el('div', { class: 'onescreen' }, header, scores,
      el('div', { class: 'wp-status' }, v.current ? `${name(v.current)} is playing` : ''),
      boardBox,
      el('div', { class: 'spect' }, "You're watching this game. Join the next one from the lobby.")));
    return;
  }

  // Status
  let status;
  if (mine) {
    const pv = v.myPreview;
    if (S.swap) status = el('span', {}, 'Tap the tiles you want to swap.');
    else if (myPlaced.size && pv) status = pv.ok
      ? el('span', {}, el('b', {}, pv.words.map(w => w.word).join(', ')), ` · ${pv.score} points${pv.bingo ? ' · BINGO!' : ''}`)
      : el('span', { class: 'bad' }, pv.error);
    else status = el('span', {}, el('b', {}, 'Your turn. '), !v.board.some(r => r.some(Boolean)) ? 'Start on the star.' : 'Drag tiles onto the board, or tap a tile then a square.');
  } else status = el('span', {}, `${name(v.current)} is playing. You can plan your next word.`);

  // Rack
  const rackTiles = S.order.map(id => v.rack.find(t => t.id === id)).filter(t => t && ![...S.placed.values()].some(p => p.id === t.id));
  const slots = Array.from({ length: 7 }, (_, i) => {
    const t = rackTiles[i];
    const slot = el('div', { class: 'wp-slot', 'data-slot': String(i) });
    if (t) {
      const cls = `${S.sel === t.id ? 'sel' : ''} ${S.swap?.has(t.id) ? 'swap' : ''}`;
      const tn = tileNode(t.l, { blank: t.l === '?', value: v.values[t.l], cls });
      tn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (S.swap) { sfx.tick(); S.swap.has(t.id) ? S.swap.delete(t.id) : S.swap.add(t.id); redraw(); return; }
        startDrag(e, t.id, null);
      });
      slot.append(tn);
    }
    return slot;
  });

  const pv = v.myPreview;
  const canPlay = mine && S.placed.size && pv && pv.ok;
  const buttons = S.swap
    ? [el('button', { class: 'btn wide wp-play', disabled: !S.swap.size || v.bag < 7, onclick: () => { sfx.flip(); const ids = [...S.swap]; S.swap = null; S.placed.clear(); ctx.act({ type: 'swap', ids }).catch(() => {}); } },
        v.bag < 7 ? 'Not enough tiles in the bag' : `Swap ${S.swap.size || ''} tile${S.swap.size === 1 ? '' : 's'}`),
       el('button', { class: 'btn ghost wide', onclick: () => { sfx.tick(); S.swap = null; redraw(); } }, 'Cancel')]
    : [el('div', { class: 'wp-row' }, el('button', { class: 'btn wp-play', disabled: !canPlay, onclick: () => {
          sfx.chime(true);
          const pl = placements();
          ctx.act({ type: 'play', placements: pl }).then(() => { S.placed.clear(); S.lastDraft = ''; redraw(); }).catch(() => {});
        } }, !mine ? 'Wait for your turn' : canPlay ? `Play for ${pv.score}` : S.placed.size ? 'Not playable yet' : 'Place tiles to play'),
        el('button', { class: 'btn ghost wp-zoom', onclick: () => { sfx.tick(); S.zoom = !S.zoom; S.recenter = true; redraw(); } }, S.zoom ? 'Zoom out' : 'Zoom in')),
       el('div', { class: 'wp-btns' },
        el('button', { class: 'btn ghost', disabled: !S.placed.size, onclick: () => { sfx.flip(); S.placed.clear(); changed(); } }, 'Recall'),
        el('button', { class: 'btn ghost', onclick: () => { sfx.rattle(); S.order = shuffled(S.order); redraw(); } }, 'Shuffle'),
        el('button', { class: 'btn ghost', disabled: !mine, onclick: () => { sfx.tick(); S.placed.clear(); S.swap = new Set(); changed(); } }, 'Swap'),
        el('button', { class: 'btn ghost', disabled: !mine, onclick: () => {
          sfx.tick();
          if (!S.passArmed) { S.passArmed = true; redraw(); clearTimeout(passTimer); passTimer = setTimeout(() => { S.passArmed = false; redraw(); }, 3000); return; }
          clearTimeout(passTimer); S.passArmed = false; S.placed.clear(); ctx.act({ type: 'pass' }).catch(() => {});
        } }, S.passArmed ? 'Sure?' : 'Pass'))];

  const children = [header, scores, el('div', { class: 'wp-status' }, status), boardBox, el('div', { class: 'wp-rack' }, slots), el('div', { class: 'wp-bar' }, ...buttons)];
  if (S.blankAsk) {
    children.push(el('div', { class: 'wp-picker' }, el('div', { class: 'card' },
      el('div', { style: { fontFamily: 'var(--serif)', fontSize: '24px', fontWeight: 700 } }, 'Blank tile'),
      el('div', { style: { color: 'var(--ink-soft)', fontSize: '15px' } }, 'Which letter should it be? It scores 0.'),
      el('div', { class: 'grid' }, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(L => el('button', { class: 'l', onclick: () => {
        const { k, id } = S.blankAsk; S.blankAsk = null; S.placed.set(k, { id, as: L }); changed();
      } }, L))),
      el('button', { class: 'link', style: { color: 'var(--ink-soft)', width: '100%' }, onclick: () => { S.blankAsk = null; redraw(); } }, 'Cancel'))));
  }
  // the blank-letter picker is fixed over everything, so it can sit inside the screen too
  put(app, el('div', { class: 'onescreen' }, ...children));
  ctx.shell?.();

  // Restore / centre the zoomed board
  const nb = app.querySelector('.wp-boardbox');
  if (S.zoom) {
    if (S.recenter) {
      // Centre on the tiles you're placing, else the last move, else the star.
      const pts = S.placed.size ? [...S.placed.keys()].map(k => [Math.floor(k / 15), k % 15]) : (v.lastMove?.cells || [[7, 7]]);
      const r = pts.reduce((a, p) => a + p[0], 0) / pts.length, c = pts.reduce((a, p) => a + p[1], 0) / pts.length;
      const cell = nb.scrollWidth / 15;
      nb.scrollLeft = (c + 0.5) * cell - nb.clientWidth / 2; nb.scrollTop = (r + 0.5) * cell - nb.clientHeight / 2;
      S.recenter = false;
    } else { nb.scrollLeft = S.scroll[0]; nb.scrollTop = S.scroll[1]; }
  }
}

function shuffled(a) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

export function hotkey(key, v, ctx) {
  if (v.current !== ctx.pid) return false;
  if (key === 'Enter' && S.placed.size && v.myPreview?.ok) {
    ctx.act({ type: 'play', placements: placements() }).then(() => { S.placed.clear(); redraw(); }).catch(() => {});
    return true;
  }
  if (key === 'Escape' && S.placed.size) { S.placed.clear(); changed(); return true; }
  return false;
}
