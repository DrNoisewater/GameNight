// Shared client helpers for the rummy-family games (Gin Rummy, Ten Steps, Euchre): style injection,
// drag-to-reorder card rows, and meld/hand reveal rows.
import { el } from '../net.js';
import { CSS as CARD_CSS, cardNode, fitHand, handW, isWide } from './cards-common.js';

export { cardNode, fitHand, handW, isWide };
export const SYM = { s: '♠', h: '♥', d: '♦', c: '♣' };
export const fmtCard = (c) => `${c.r}${SYM[c.s]}`;
export const isRedSuit = (s) => s === 'h' || s === 'd';

const BASE = CARD_CSS + `
.rc-row { display: flex; flex-wrap: wrap; gap: 12px 6px; padding: 8px 2px 10px; justify-content: center; }
.rc-it { position: relative; touch-action: none; user-select: none; -webkit-user-select: none; transition: transform .12s; cursor: grab; }
.rc-it.sel { transform: translateY(-12px); }
.rc-it.sel .pc-card { box-shadow: 0 0 0 3px var(--gold), 0 8px 14px rgba(0,0,0,.4); }
.rc-it.drag { z-index: 20; transition: none; opacity: .92; }
.rc-it.brk { margin-right: 10px; }
.rc-it.dim .pc-card { opacity: .45; }
.rc-it.hot .pc-card { box-shadow: 0 0 0 3px var(--mint), 0 6px 12px rgba(0,0,0,.35); }
.rc-it.new .pc-card { box-shadow: 0 0 0 2px rgba(var(--gold-rgb), .9), 0 4px 10px rgba(0,0,0,.35); }
.rc-it .mk { position: absolute; left: 3px; right: 3px; bottom: -6px; height: 4px; border-radius: 3px; background: transparent; }
.rc-it .mk.m { background: var(--mint); }
.rc-it .mk.x { background: var(--gold); }
.rc-it .tag { position: absolute; top: -9px; left: 50%; transform: translateX(-50%); background: var(--gold); color: var(--ink); font-size: 10px; font-weight: 800; border-radius: 999px; padding: 1px 6px; white-space: nowrap; z-index: 2; }
.rc-melds { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: flex-end; }
.rc-grp { display: flex; padding: 5px; border-radius: 10px; background: rgba(var(--mint-rgb), .14); box-shadow: inset 0 0 0 1.5px rgba(var(--mint-rgb), .4); }
.rc-grp .pc-card + .pc-card { margin-left: calc(var(--ov, 20px) * -1); }
.rc-grp.dead { background: rgba(0,0,0,.2); box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.14); }
.rc-grp.laid-grp { }
.rc-grp .lay .pc-card, .rc-grp .pc-card.lay { box-shadow: 0 0 0 3px var(--gold), 0 3px 8px rgba(0,0,0,.35); }
.rc-chip { display: inline-flex; align-items: center; gap: 6px; border-radius: 999px; padding: 4px 11px; font-weight: 700; font-size: 13px; background: rgba(255,255,255,.1); color: var(--cream); }
.rc-chip.good { background: var(--gold); color: var(--ink); }
.rc-chip.mint { background: rgba(var(--mint-rgb), .22); color: var(--mint); }
`;
export function ensureCss(id, css) {
  if (!document.getElementById(id)) document.head.append(el('style', { id }, BASE + (css || '')));
}

// Keep a locally chosen order for the ids that are still in the hand; new ids go on the end.
export function mergeOrder(saved, ids) {
  if (!saved) return ids;
  const set = new Set(ids), kept = saved.filter(i => set.has(i)), have = new Set(kept);
  return [...kept, ...ids.filter(i => !have.has(i))];
}

// A wrapping row of cards. Tap = onTap(id). Drag a card onto another to reorder = onOrder(newIds).
// fit = { w, one, max } lays the cards out as a phone hand that always fits (see fitHand).
export function sortableRow(ids, build, { onOrder, onTap, cls = '', itemCls, fit } = {}) {
  const items = ids.map(id => {
    const c = itemCls ? itemCls(id) : '';
    const it = el('div', { class: `rc-it ${c}`, 'data-id': String(id) }, build(id));
    wire(it, id);
    return it;
  });
  const row = fit ? fitHand(items, { ...fit, cls }) : el('div', { class: `rc-row ${cls}` }, items);
  function wire(it, id) {
    let sx = 0, sy = 0, pid = null, drag = false, rects = [];
    const reset = () => { pid = null; drag = false; it.classList.remove('drag'); it.style.transform = ''; };
    it.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      pid = e.pointerId; sx = e.clientX; sy = e.clientY; drag = false;
      rects = items.map(x => { const r = x.getBoundingClientRect(); return { id: x.dataset.id, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; });
      try { it.setPointerCapture(pid); } catch (_) {}
    });
    it.addEventListener('pointermove', (e) => {
      if (pid !== e.pointerId) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!drag && Math.hypot(dx, dy) > 10 && onOrder) { drag = true; it.classList.add('drag'); }
      if (drag) it.style.transform = `translate(${dx}px, ${dy}px) scale(1.08)`;
    });
    it.addEventListener('pointerup', (e) => {
      if (pid !== e.pointerId) return;
      const was = drag; const x = e.clientX, y = e.clientY;
      reset();
      if (!was) { if (onTap) onTap(id); return; }
      const others = rects.filter(r => r.id !== String(id));
      if (!others.length) return;
      const near = others.reduce((b, r) => (Math.hypot(r.cx - x, r.cy - y) < Math.hypot(b.cx - x, b.cy - y) ? r : b));
      const list = ids.filter(i => String(i) !== String(id));
      let at = list.findIndex(i => String(i) === near.id);
      if (x > near.cx) at += 1;
      list.splice(at, 0, id);
      onOrder(list);
    });
    it.addEventListener('pointercancel', reset);
  }
  return row;
}

// Static melds + deadwood. h = { melds:[{type,cards}], dead:[cards] }
export function meldRow(h, { w = 44, ov, laid = [], deadLabel } = {}) {
  const overlap = ov ?? Math.round(w * 0.5);
  const grp = (cards, cls) => el('div', { class: `rc-grp ${cls || ''}`, style: { '--ov': `${overlap}px` } },
    cards.map(c => cardNode(c, { w, small: true, cls: laid.includes(c.id) ? 'lay' : '' })));
  return el('div', { class: 'rc-melds' }, h.melds.map(m => grp(m.cards)), h.dead.length ? grp(h.dead, 'dead') : null, deadLabel || null);
}
