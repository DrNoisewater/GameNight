// Chinese Checkers — TV. Local seats can play with mouse, keyboard or controller.
import { el, morph, helpBox, statRow } from '../net.js';
import { CSS, starNode } from './chinesecheckers-common.js';

const css = CSS + `
.cct { display: flex; gap: 46px; height: 100%; align-items: center; }
.cct-side { flex: 1; display: flex; flex-direction: column; gap: 12px; height: 100%; min-width: 0; }
.cct-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); letter-spacing: .2px; }
.cct-status { font-family: var(--serif); font-size: 44px; font-weight: 700; line-height: 1.05; }
.cct-sub { font-size: 18px; color: var(--mint); margin-top: 6px; min-height: 24px; }
.cct-p { display: flex; align-items: center; gap: 14px; background: var(--panel); border: 2px solid transparent; border-radius: 16px; padding: 10px 16px; }
.cct-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.cct-p .m { width: 30px; height: 30px; border-radius: 50%; box-shadow: inset -3px -4px 0 rgba(0,0,0,.25), inset 3px 3px 0 rgba(255,255,255,.3); flex-shrink: 0; }
.cct-p .nm { font-weight: 700; font-size: 19px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cct-p .g { font-size: 15px; color: var(--mint); } .cct-p.on .g { color: var(--ink-soft); }
.cct-title { font-size: 36px; letter-spacing: 4px; text-transform: uppercase; color: #e6c46a; }
.cct-p { background: linear-gradient(180deg, #14245a, #0b1535); border: 2px solid #b8913d; color: #e9eeff; border-radius: 14px; box-shadow: 0 4px 0 rgba(0,0,0,.4); }
.cct-p.on { background: linear-gradient(180deg, #fff6d6, #e6c46a); color: #0b1535; border-color: #fff; }
.cct-p .g { color: #b9c6f0; } .cct-p.on .g { color: #3b3a22; }
.cct-p .m { width: 34px; height: 34px; box-shadow: inset -3px -4px 6px rgba(0,0,0,.35), inset 2px 2px 4px rgba(255,255,255,.4), 0 2px 3px rgba(0,0,0,.5); }
.cct-bar { width: 90px; height: 8px; border-radius: 4px; background: rgba(0,0,0,.25); overflow: hidden; } .cct-bar i { display: block; height: 100%; background: var(--gold); }
`;
function ensureCss() { if (!document.getElementById('cc-tv-css')) document.head.append(el('style', { id: 'cc-tv-css' }, css)); }
const S = { sel: null, key: null, slide: null };

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  // Human players' marbles use their lobby colour; computer players keep the board's colours.
  v = { ...v, colors: Object.fromEntries(Object.entries(v.colors).map(([id, c]) => [id, P.get(id)?.kind !== 'cpu' && P.get(id)?.color || c])) };
  const name = id => P.get(id)?.name || '?';
  const fresh = v.last && ctx.prev && ctx.prev.last?.seq !== v.last.seq;
  if (S.key !== v.order.join()) { S.key = v.order.join(); S.sel = null; S.slide = null; }
  if (fresh) { S.sel = null; S.slide = v.last.seq; if (v.last.jumps) ctx.sfx.rattle(); else ctx.sfx.flip(); if (v.last.jumps > 2) ctx.toast(`${name(v.last.by)} chained ${v.last.jumps} jumps!`); }
  const local = v.current && ctx.isLocal(v.current);
  let targets = new Set(), can = new Set();
  // The TV doesn't get the private move list, so it works out moves itself for local seats.
  if (local) {
    for (let i = 0; i < v.board.length; i++) if (v.board[i] === v.current) { const d = dests(v, i); if (d.length) can.add(i); if (S.sel === i) targets = new Set(d); }
  }
  const board = starNode({ v, H: 800, sel: S.sel, targets, can, slide: S.slide, navPrefix: 'h',
    onHole: local ? (i) => {
      if (S.sel != null && targets.has(i)) { ctx.act({ type: 'move', from: S.sel, to: i }); S.sel = null; return; }
      S.sel = can.has(i) && S.sel !== i ? i : null; window.gnTv?.rerender();
    } : null,
    clickable: (i) => can.has(i) || targets.has(i) });
  let status, sub = '';
  if (v.finished) { status = v.winner ? `${name(v.winner)} wins!` : 'Out of moves'; sub = v.winner ? 'Every marble home' : 'Most marbles home wins'; }
  else { status = `${name(v.current)}'s turn`; sub = v.thinking ? 'Thinking…' : local ? (ctx.seats[v.current]?.input === 'gamepad' ? 'D-pad to a marble · A to pick it up and drop it' : 'Click a marble, then a glowing hole') : 'Moving from their phone'; }
  morph(root, el('div', { class: 'cct' }, el('div', { style: { flexShrink: 0 } }, board),
    el('div', { class: 'cct-side' },
      el('div', { style: { display: 'flex', alignItems: 'baseline', gap: '14px' } }, el('span', { class: 'cct-title' }, 'Chinese Checkers')),
      el('div', {}, el('div', { class: 'cct-status' }, status), el('div', { class: 'cct-sub' }, sub)),
      v.order.map(id => el('div', { class: `cct-p${id === v.current ? ' on' : ''}` },
        el('span', { class: 'm', style: { background: v.colors[id] } }), el('span', { class: 'nm' }, name(id)),
        el('span', { class: 'cct-bar' }, el('i', { style: { width: `${v.inGoal[id] * 10}%` } })), el('span', { class: 'g' }, `${v.inGoal[id]}/10`))),
      (() => { const lead = [...v.order].sort((a, b) => v.inGoal[b] - v.inGoal[a])[0];
        return statRow([[v.inGoal[lead] ? name(lead) : '—', 'In the lead'], [`${v.order.reduce((n, id) => n + v.inGoal[id], 0)}/${v.order.length * 10}`, 'Marbles home']]); })(),
      v.order.length <= 4 ? helpBox(ctx.help) : null,
      el('div', { style: { marginTop: 'auto' } }, el('span', { class: 'chip keyhint' }, 'Esc / Start to pause')))));
}

// Client-side move finder (mirrors the server) for local TV seats.
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
let keyMap = null;
function dests(v, from) {
  if (!keyMap) keyMap = new Map(v.holes.map((h, i) => [`${h.q},${h.r}`, i]));
  const at = (q, r) => keyMap.get(`${q},${r}`);
  const h0 = v.holes[from], out = new Set();
  for (const [dq, dr] of DIRS) { const n = at(h0.q + dq, h0.r + dr); if (n !== undefined && !v.board[n]) out.add(n); }
  const seen = new Set([from]), q = [from];
  while (q.length) {
    const c = q.shift(), h = v.holes[c];
    for (const [dq, dr] of DIRS) {
      const mid = at(h.q + dq, h.r + dr), land = at(h.q + 2 * dq, h.r + 2 * dr);
      if (mid === undefined || land === undefined || !v.board[mid] || v.board[land] || seen.has(land)) continue;
      seen.add(land); out.add(land); q.push(land);
    }
  }
  return [...out];
}
export function hotkey(k) { if (k === 'back' && S.sel != null) { S.sel = null; window.gnTv?.rerender(); } }
export const resultsBehind = true;
