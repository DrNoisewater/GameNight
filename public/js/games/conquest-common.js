// Conquest — shared pieces: the SVG world map, dice, log text, styles.
import { el, dieFace } from '../net.js';
import { MAP } from './conquest-map.js';

export { MAP };
export const T = MAP.territories;
export const REGIONS = MAP.regions;
const NS = 'http://www.w3.org/2000/svg';

export function sv(tag, attrs, ...kids) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) n.setAttribute(k, v === true ? '' : String(v));
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) n.append(k.nodeType ? k : document.createTextNode(String(k)));
  return n;
}
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); };
export const textOn = (hex) => lum(hex) > 150 ? '#1a1410' : '#ffffff';
export const REGION_OF = Object.fromEntries(REGIONS.map(r => [r.id, r]));

export const CSS = `
.cq-map { display: block; width: 100%; height: 100%; touch-action: none; user-select: none; -webkit-user-select: none; background: radial-gradient(ellipse at 50% 45%, #cdb98a 0%, #b89f6c 70%, #8a6f3e 100%); border-radius: 10px; box-shadow: 0 0 0 4px #5a3a1a, 0 0 0 7px #b08a3c, inset 0 0 50px rgba(70,40,10,.55); }
.cq-map .cq-t polygon { stroke-width: 4; stroke-linejoin: round; transition: fill .2s; }
.cq-map.phone .cq-t { cursor: pointer; }
.cq-map .cq-t .cq-c { stroke: #2c1a0a; stroke-width: 3; }
.cq-map .cq-tk { fill: #1c1006; opacity: .55; }
.cq-map .cq-rim { fill: none; stroke: rgba(255,235,190,.55); stroke-width: 1.6; }
.cq-map .cq-n { font-family: var(--serif); font-weight: 800; font-size: 21px; text-anchor: middle; pointer-events: none; }
.cq-map .cq-nm { font-family: var(--sans, inherit); font-weight: 700; font-size: 14px; fill: #fff; text-anchor: middle; paint-order: stroke; stroke: rgba(30,15,0,.85); stroke-width: 3.5px; stroke-linejoin: round; pointer-events: none; display: none; }
.cq-map.names .cq-nm { display: block; }
.cq-map .cq-cap { fill: none; stroke: #ffd36b; stroke-width: 3; stroke-dasharray: 5 4; display: none; }
.cq-map .cq-t.cap .cq-cap { display: block; }
.cq-map .cq-t.dim { opacity: .5; }
.cq-map .cq-t.sel polygon { stroke: #fff !important; stroke-width: 7; fill-opacity: 1; }
.cq-map .cq-t.tgt polygon { stroke: #fff !important; stroke-width: 6; stroke-dasharray: 10 7; }
.cq-map.phone .cq-t.tgt polygon { animation: cqmarch .9s linear infinite; }
.cq-map .cq-t.tgt { opacity: 1; }
.cq-map .cq-t.ok polygon { stroke: #fff !important; stroke-width: 5; }
@keyframes cqmarch { to { stroke-dashoffset: -34; } }
.cq-map .cq-wall { fill: none; stroke: #3a2410; stroke-opacity: .7; stroke-width: 3.4; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
.cq-map .cq-gate { fill: #ffd36b; stroke: #1a1410; stroke-width: 2; pointer-events: none; }
.cq-map .cq-sea { fill: none; stroke: #2a5d8a; stroke-width: 4; stroke-dasharray: 3 9; stroke-linecap: round; opacity: .8; pointer-events: none; }
.cq-map .cq-seat { fill: #2a5d8a; font-size: 15px; font-weight: 700; text-anchor: middle; pointer-events: none; opacity: .9; }
.cq-map .cq-in.pop { animation: cqpop .6s ease-out; }
@keyframes cqpop { 0% { transform: scale(1); } 30% { transform: scale(1.55); } 100% { transform: scale(1); } }
.cq-arrow { pointer-events: none; animation: cqarrow 1.5s ease-out both; }
@keyframes cqarrow { 0% { opacity: 0; } 12% { opacity: 1; } 70% { opacity: 1; } 100% { opacity: 0; } }
.cq-float { font-family: var(--serif); font-weight: 800; font-size: 26px; text-anchor: middle; paint-order: stroke; stroke: rgba(0,0,0,.8); stroke-width: 5px; pointer-events: none; animation: cqfloat 1.5s ease-out both; }
.cq-float.loss { fill: #ff7b72; } .cq-float.cap { fill: #ffd36b; font-size: 30px; }
@keyframes cqfloat { 0% { opacity: 0; transform: translateY(8px); } 15% { opacity: 1; } 100% { opacity: 0; transform: translateY(-34px); } }
.cq-die { --d: 64px; width: var(--d); height: var(--d); border-radius: calc(var(--d) * .2); border-width: 3px; flex-shrink: 0; box-shadow: 0 4px 0 #c9b893, 0 8px 14px rgba(0,0,0,.35); }
.cq-die.atk { background: #e5453d; border-color: #e5453d; box-shadow: 0 4px 0 #8f241f, 0 8px 14px rgba(0,0,0,.35); }
.cq-die.atk .pip { background: #fff; }
.cq-die.lose { opacity: .45; }
.cq-dice { display: flex; gap: 10px; align-items: center; }
.cq-sym { display: inline-block; vertical-align: middle; }
`;
let cssDone = false;
export function ensureCss(extra, id) {
  if (!cssDone) { document.head.append(el('style', { id: 'cq-common-css' }, CSS)); cssDone = true; }
  if (!document.getElementById(id)) document.head.append(el('style', { id }, extra));
}

// ---- The map ----------------------------------------------------------------
// o: { mode: 'tv' | 'phone', onPick(t) }
export function createMap(o) {
  const phone = o.mode === 'phone';
  const svg = sv('svg', { class: `cq-map ${o.mode}${phone ? '' : ' names'}`, viewBox: `0 0 ${MAP.w} ${MAP.h}`, preserveAspectRatio: 'xMidYMid meet', role: 'img', 'aria-label': 'World map' });
  const gTerr = sv('g'), gLines = sv('g'), gNames = sv('g'), gOver = sv('g');
  const parts = T.map(t => {
    const poly = sv('polygon', { points: t.pts.map(p => p.join(',')).join(' '), fill: REGION_OF[t.region].tint, stroke: '#888' });
    const ring = sv('circle', { class: 'cq-cap', r: 24 });
    const circ = sv('circle', { class: 'cq-c', r: 18 });
    const num = sv('text', { class: 'cq-n', y: 7 }, '0');
    const tk = sv('circle', { class: 'cq-tk', r: 18, cy: 4 }), rim = sv('circle', { class: 'cq-rim', r: 13.5 });
    const inner = sv('g', { class: 'cq-in' }, ring, tk, circ, rim, num);
    const badge = sv('g', { transform: `translate(${t.cx} ${t.cy - 6})` }, inner);
    const nm = sv('text', { class: 'cq-nm', x: t.cx, y: t.cy + 30 }, t.name);
    const g = sv('g', { class: 'cq-t', 'data-t': t.id }, poly, badge);
    gTerr.append(g); gNames.append(nm);
    return { g, poly, circ, num, inner, badge, nm };
  });
  for (const [a, b] of MAP.sea) {
    const A = T[a], B = T[b], left = A.cx < B.cx ? A : B, right = left === A ? B : A;
    gLines.append(sv('path', { class: 'cq-sea', d: `M${left.cx} ${left.cy} L-6 ${left.cy}` }), sv('path', { class: 'cq-sea', d: `M${right.cx} ${right.cy} L${MAP.w + 6} ${right.cy}` }));
  }
  for (const w of MAP.walls) gLines.append(sv('polyline', { class: 'cq-wall', points: w.line.map(p => p.join(',')).join(' ') }));
  for (const g of MAP.gates) gLines.append(sv('circle', { class: 'cq-gate', cx: g.at[0], cy: g.at[1], r: 6.5 }));
  svg.append(gTerr, gLines, gNames, gOver);

  let vb = { x: 0, y: 0, w: MAP.w, h: MAP.h }, last = null, prevArmies = null, k = 1;
  const api = { svg, get vb() { return vb; } };

  function scaleBadges() {
    const rect = svg.getBoundingClientRect();
    if (phone) {
      const upp = vb.w / Math.max(rect.width || 390, 100);
      k = Math.max(0.8, Math.min(1.35, 14 * upp / 18));
      svg.classList.toggle('names', vb.w < 600);
    } else k = 1.1;
    parts.forEach((p, i) => {
      const t = T[i], names = svg.classList.contains('names');
      p.badge.setAttribute('transform', `translate(${t.cx} ${t.cy - (names ? 9 : 2)}) scale(${k})`);
      p.nm.setAttribute('y', t.cy - (names ? 9 : 2) + 18 * k + 14);
    });
  }
  function setBox(b) {
    vb = b; svg.setAttribute('viewBox', `${b.x.toFixed(1)} ${b.y.toFixed(1)} ${b.w.toFixed(1)} ${b.h.toFixed(1)}`);
    if (phone) scaleBadges();
  }
  function aspect() { const r = svg.getBoundingClientRect(); return r.width > 20 && r.height > 20 ? r.width / r.height : 0.9; }
  api.fit = (ids, pad = 30) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const list = ids && ids.length ? ids : T.map(t => t.id);
    for (const i of list) for (const [x, y] of T[i].pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    const a = aspect();
    let w = x1 - x0, h = y1 - y0;
    if (w / h < a) w = h * a; else h = w / a;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  };
  api.view = (ids, pad) => { tween(api.fit(ids, pad)); };
  api.world = () => tween(api.fit(null, 8));
  let raf = 0;
  function tween(to) {
    cancelAnimationFrame(raf);
    const from = { ...vb }, t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / 220), e = 1 - Math.pow(1 - p, 3);
      setBox({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e, h: from.h + (to.h - from.h) * e });
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  api.zoomBy = (f) => {
    const cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2, w = Math.max(200, Math.min(MAP.w * 1.05, vb.w * f)), h = w * vb.h / vb.w;
    tween({ x: cx - w / 2, y: cy - h / 2, w, h });
  };
  api.relayout = () => { if (phone) { setBox(api.fit(null, 8)); } };

  api.update = (v, ui = {}) => {
    const sel = ui.sel, tg = ui.targets, ok = ui.valid, any = sel != null || (tg && tg.size);
    const caps = v.capitals ? new Set(Object.values(v.capitals).filter((c, i) => !v.out.includes(Object.keys(v.capitals)[i]))) : null;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i], col = v.colors[v.owner[i]] || '#888';
      p.poly.setAttribute('stroke', col);
      p.circ.setAttribute('fill', col);
      p.num.setAttribute('fill', textOn(col));
      const n = v.armies[i];
      p.num.textContent = String(n);
      p.num.setAttribute('font-size', n > 99 ? 15 : n > 9 ? 19 : 22);
      let cls = 'cq-t';
      if (i === sel) cls += ' sel'; else if (tg && tg.has(i)) cls += ' tgt'; else if (ok && ok.has(i)) cls += ' ok'; else if (any) cls += ' dim';
      if (caps && caps.has(i)) cls += ' cap';
      p.g.setAttribute('class', cls);
      if (prevArmies && prevArmies[i] !== n && !ui.quiet) { p.inner.classList.remove('pop'); void p.inner.getBoundingClientRect(); p.inner.classList.add('pop'); }
    }
    prevArmies = v.armies.slice(); last = v;
  };
  api.arrow = (a, b, color) => {
    const A = T[a], B = T[b];
    const dx = B.cx - A.cx, dy = B.cy - A.cy, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
    const sx = A.cx + ux * 22, sy = A.cy + uy * 22, ex = B.cx - ux * 24, ey = B.cy - uy * 24;
    const hx = ex - ux * 18, hy = ey - uy * 18;
    const g = sv('g', { class: 'cq-arrow' },
      sv('line', { x1: sx, y1: sy, x2: hx, y2: hy, stroke: '#000', 'stroke-opacity': .5, 'stroke-width': 11, 'stroke-linecap': 'round' }),
      sv('line', { x1: sx, y1: sy, x2: hx, y2: hy, stroke: color, 'stroke-width': 7, 'stroke-linecap': 'round' }),
      sv('polygon', { points: `${ex},${ey} ${hx - uy * 13},${hy + ux * 13} ${hx + uy * 13},${hy - ux * 13}`, fill: color, stroke: '#000', 'stroke-opacity': .5, 'stroke-width': 3 }));
    gOver.append(g); setTimeout(() => g.remove(), 1600);
  };
  api.float = (t, text, cls, dy = -26) => {
    const g = sv('text', { class: `cq-float ${cls}`, x: T[t].cx, y: T[t].cy + dy }, text);
    gOver.append(g); setTimeout(() => g.remove(), 1600);
  };

  if (phone) {
    // Tap to pick, drag to pan, pinch (or wheel) to zoom.
    const pts = new Map(); let st = null;
    const upp = () => { const r = svg.getBoundingClientRect(); return Math.max(vb.w / r.width, vb.h / r.height); };
    const clampBox = (b) => ({ x: Math.max(-80 - 0, Math.min(MAP.w + 80 - b.w, b.x)), y: Math.max(-60, Math.min(MAP.h + 60 - b.h, b.y)), w: b.w, h: b.h });
    svg.addEventListener('pointerdown', (e) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { svg.setPointerCapture(e.pointerId); } catch (_) {}
      cancelAnimationFrame(raf);
      const arr = [...pts.values()];
      st = { vb: { ...vb }, moved: false, a: arr[0], dist: arr.length > 1 ? Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y) : 0, n: arr.length, start: { x: e.clientX, y: e.clientY } };
    });
    svg.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId) || !st) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const arr = [...pts.values()], u = upp();
      if (arr.length >= 2) {
        st.moved = true;
        const d = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
        if (!st.dist) { st.dist = d; st.vb = { ...vb }; st.a = { x: (arr[0].x + arr[1].x) / 2, y: (arr[0].y + arr[1].y) / 2 }; return; }
        const f = st.dist / Math.max(d, 1);
        const w = Math.max(200, Math.min(MAP.w * 1.05, st.vb.w * f)), h = w * st.vb.h / st.vb.w;
        const r = svg.getBoundingClientRect(), cxs = (arr[0].x + arr[1].x) / 2 - r.left, cys = (arr[0].y + arr[1].y) / 2 - r.top;
        const ax = st.a.x - r.left, ay = st.a.y - r.top, u0 = Math.max(st.vb.w / r.width, st.vb.h / r.height), u1 = Math.max(w / r.width, h / r.height);
        // world point under the start centre stays under the current centre
        const wx = st.vb.x + st.vb.w / 2 + (ax - r.width / 2) * u0, wy = st.vb.y + st.vb.h / 2 + (ay - r.height / 2) * u0;
        setBox(clampBox({ x: wx - (cxs - r.width / 2) * u1 - w / 2, y: wy - (cys - r.height / 2) * u1 - h / 2, w, h }));
        return;
      }
      const dx = e.clientX - st.start.x, dy = e.clientY - st.start.y;
      if (!st.moved && Math.hypot(dx, dy) < 9) return;
      st.moved = true;
      setBox(clampBox({ x: st.vb.x - dx * u, y: st.vb.y - dy * u, w: st.vb.w, h: st.vb.h }));
    });
    const up = (e) => {
      const was = pts.has(e.pointerId); pts.delete(e.pointerId);
      if (!st || !was) return;
      if (pts.size === 0) {
        if (!st.moved && e.type === 'pointerup') {
          const hit = document.elementFromPoint(e.clientX, e.clientY);
          const g = hit && hit.closest ? hit.closest('[data-t]') : null;
          if (g && o.onPick) o.onPick(Number(g.getAttribute('data-t')));
        }
        st = null;
      } else { const arr = [...pts.values()]; st = { vb: { ...vb }, moved: true, a: arr[0], dist: 0, n: 1, start: arr[0] }; }
    };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    svg.addEventListener('wheel', (e) => { e.preventDefault(); api.zoomBy(e.deltaY > 0 ? 1.2 : 1 / 1.2); }, { passive: false });
  }
  return api;
}

// ---- Dice and bits -------------------------------------------------------------
export function diceRow(vals, kind, fresh, losers) {
  return el('div', { class: 'cq-dice' }, vals.map((d, i) => el('div', { class: `die cq-die ${kind}${fresh ? ' rolling' : ''}${losers && losers[i] ? ' lose' : ''}` }, dieFace(d))));
}
// Which dice lost their pairing (attacker side / defender side).
export function pairing(b) {
  const n = Math.min(b.atk.length, b.dfn.length), la = b.atk.map(() => false), ld = b.dfn.map(() => false);
  for (let i = 0; i < n; i++) { if (b.atk[i] > b.dfn[i]) ld[i] = true; else la[i] = true; }
  for (let i = n; i < b.atk.length; i++) la[i] = true; // unmatched dice sit out
  return { la, ld };
}
const SYM = { i: 'M12 4a4 4 0 100 8 4 4 0 000-8zM5 20c0-4 3-6 7-6s7 2 7 6z', c: 'M4 18l4-10 4 4 4-4 4 10z', a: 'M5 5h14v14H5z', w: 'M12 3l2.6 5.6 6 .7-4.4 4.1 1.2 6L12 16.5 6.6 19.4l1.2-6L3.4 9.3l6-.7z' };
const SYMCOL = { i: '#6fb3ff', c: '#7be0a0', a: '#ffb86b', w: '#ffd36b' };
export const SYMNAME = { i: 'Foot', c: 'Rider', a: 'Cannon', w: 'Wild' };
export function symNode(s, size = 22) {
  return sv('svg', { class: 'cq-sym', viewBox: '0 0 24 24', width: size, height: size }, sv('path', { d: SYM[s], fill: SYMCOL[s], stroke: '#0008', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }));
}

export function phaseLabel(v) {
  if (v.finished) return 'Game over';
  switch (v.phase) {
    case 'reinforce': return v.reserve ? `Reinforce · ${v.reserve} to place` : 'Reinforce';
    case 'attack': return v.reserve ? `Place ${v.reserve} more armies` : v.forced ? 'Trade cards in' : 'Attack';
    case 'occupy': return 'Move armies in';
    case 'fortify': return 'Fortify';
    default: return '';
  }
}
export function logText(e, name) {
  const tn = (i) => T[i].name;
  switch (e.k) {
    case 'turn': return `${name(e.by)} takes their turn`;
    case 'atk': return `${name(e.by)}: ${tn(e.from)} → ${tn(e.to)}${e.blitz ? ' (blitz)' : ''}. Lost ${e.al}, took ${e.dl}${e.cap ? ' · captured!' : ''}`;
    case 'trade': return `${name(e.by)} traded cards for ${e.n} armies`;
    case 'card': return `${name(e.by)} earned a card`;
    case 'fort': return `${name(e.by)} moved ${e.n} to ${tn(e.to)}`;
    case 'out': return `${name(e.by)} wiped out ${name(e.who)}`;
    case 'win': return `${name(e.by)} wins!`;
    default: return '';
  }
}
export const gateNote = 'Gold dots are border gates. Dotted blue lines are sea routes.';
