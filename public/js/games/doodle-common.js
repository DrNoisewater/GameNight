// Doodle Dash: shared pieces (colours, canvas painter, word blanks).
import { el } from '../net.js';

export const W = 1000, H = 750;
export const COLORS = ['#1d1d22', '#e5484d', '#f4a62a', '#3fa66b', '#3a7bd5', '#8e5bd0'];
export const PAPER = '#fffdf6';
export const ERASER = 6;
export const BRUSH = [6, 16];            // brush sizes in canvas units
export const strokeColor = (c) => c === ERASER ? PAPER : COLORS[c] || COLORS[0];
export const strokeWidth = (s) => (BRUSH[s.w] || BRUSH[0]) * (s.c === ERASER ? 2.4 : 1);

export const CSS = `
.dd-paper { display: block; width: 100%; aspect-ratio: 4 / 3; background: ${PAPER}; border-radius: 16px; box-shadow: 0 8px 28px rgba(0,0,0,.35), inset 0 0 0 2px rgba(0,0,0,.08); }
.dd-blanks { display: flex; flex-wrap: wrap; gap: 6px 18px; justify-content: center; }
.dd-w { display: inline-flex; gap: 5px; }
.dd-l { width: var(--dd-w, 34px); height: var(--dd-h, 44px); border-bottom: 4px solid var(--cream); display: flex; align-items: flex-end; justify-content: center; font-family: var(--serif); font-weight: 800; font-size: var(--dd-fs, 32px); color: var(--cream); line-height: 1.15; padding-bottom: 2px; box-sizing: border-box; }
.dd-l.hint { color: var(--gold); border-bottom-color: var(--gold); animation: ddpop .5s ease-out; }
.dd-l.open { color: var(--mint); border-bottom-color: var(--mint); }
@keyframes ddpop { 0% { transform: scale(1.5); } 100% { transform: scale(1); } }
.dd-paper { border-radius: 4px; box-shadow: 0 10px 26px rgba(0,0,0,.4), 0 0 0 10px #f7f2e2, 0 0 0 12px rgba(0,0,0,.25); }
.dd-l { border-bottom-style: dashed; border-bottom-width: 4px; font-family: 'Permanent Marker', var(--serif), cursive; }
.dd-timer { font-family: var(--serif); font-weight: 800; font-variant-numeric: tabular-nums; }
.dd-timer.low { color: #ff7b6b; }
`;

// Word blanks from a mask like ['_','a',' ','_']; mask null shows nothing.
export function blanks(mask, { open = false, fresh = new Set() } = {}) {
  if (!mask) return el('div', { class: 'dd-blanks' });
  const words = []; let cur = [];
  mask.forEach((c, i) => { if (c === ' ') { words.push(cur); cur = []; } else cur.push({ c, i }); });
  words.push(cur);
  return el('div', { class: 'dd-blanks' }, words.map(w => el('span', { class: 'dd-w' }, w.map(({ c, i }) =>
    el('span', { class: `dd-l${c !== '_' ? (open ? ' open' : ' hint') : ''}${fresh.has(i) ? ' hint' : ''}` }, c === '_' ? '' : c.toUpperCase())))));
}

// Draws strokes onto a canvas incrementally; redraws everything when the drawing shrinks or changes.
export class Painter {
  constructor(canvas) {
    this.canvas = canvas; canvas.width = W; canvas.height = H;
    this.ctx = canvas.getContext('2d');
    this.done = [];            // [{id, n}] points already painted (or queued) per stroke
    this.queue = []; this.raf = 0;
    this.step = this.step.bind(this);
    this.clear();
  }
  clear() { cancelAnimationFrame(this.raf); this.raf = 0; this.ctx.fillStyle = PAPER; this.ctx.fillRect(0, 0, W, H); this.done = []; this.queue = []; }
  // One path for points a..b of a stroke (joined to the point before a).
  run(s, a, b) {
    const c = this.ctx, p = s.p;
    c.strokeStyle = strokeColor(s.c); c.lineWidth = strokeWidth(s); c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath();
    if (a === 0) { c.moveTo(p[0], p[1]); c.lineTo(p[0] + 0.1, p[1]); } else c.moveTo(p[a * 2 - 2], p[a * 2 - 1]);
    for (let k = a; k < b; k++) c.lineTo(p[k * 2], p[k * 2 + 1]);
    c.stroke();
  }
  // strokes: [{id,c,w,p:[x,y,...]}]; animate = let the pen catch up over a few frames instead of all at once
  sync(strokes, animate = true) {
    let same = strokes.length >= this.done.length;
    for (let i = 0; same && i < this.done.length; i++) if (this.done[i].id !== strokes[i].id || this.done[i].n > strokes[i].p.length / 2) same = false;
    if (!same) { this.clear(); animate = false; }
    for (let i = Math.max(0, this.done.length - 1); i < strokes.length; i++) {
      const s = strokes[i], d = this.done[i] || (this.done[i] = { id: s.id, n: 0 }), total = s.p.length / 2;
      if (total > d.n) { this.queue.push({ s, a: d.n, b: total }); d.n = total; }
    }
    if (!animate) this.paint(Infinity);
    else if (this.queue.length && !this.raf) this.raf = requestAnimationFrame(this.step);
  }
  paint(count) {
    while (count > 0 && this.queue.length) {
      const q = this.queue[0], b = Math.min(q.b, q.a + count);
      this.run(q.s, q.a, b); count -= b - q.a; q.a = b;
      if (q.a >= q.b) this.queue.shift();
    }
  }
  step() {
    this.paint(Math.max(2, Math.ceil(this.queue.reduce((n, q) => n + q.b - q.a, 0) / 3)));
    this.raf = this.queue.length ? requestAnimationFrame(this.step) : 0;
  }
}

// One canvas that lives as long as its screen. It keeps its own copy of the strokes: full copies come with the game
// state (adopt), new pen points come over the live lane (add) and may arrive just before the state they build on.
export class LivePaper {
  constructor(cls = 'dd-paper') { this.c = el('canvas', { class: cls }); this.p = new Painter(this.c); this.reset(null); }
  reset(key) { this.key = key; this.turn = -1; this.ver = -1; this.strokes = []; this.early = []; this.p.clear(); }
  adopt(v, key) {
    key = `${key}:${v.turn}`;
    if (this.key !== key) { const early = this.early.filter(d => d.turn === v.turn); this.reset(key); this.early = early; this.turn = v.turn; }
    if (v.ver > this.ver) {
      const first = this.ver < 0;
      this.ver = v.ver; this.strokes = v.strokes.map(s => ({ ...s, p: s.p.slice() }));
      this.p.sync(this.strokes, !first);
    }
    const wait = this.early.sort((a, b) => a.ver - b.ver); this.early = [];
    wait.forEach(d => this.add(d));
  }
  add(d) {
    if (!d || !d.segs || (d.turn === this.turn && d.ver <= this.ver)) return;
    if (d.turn !== this.turn || d.base !== this.ver) { this.early.push(d); if (this.early.length > 200) this.early.shift(); return; }
    for (const g of d.segs) {
      const s = this.strokes[g.i];
      if (s) { for (const n of g.p) s.p.push(n); } else this.strokes.push({ id: g.id, c: g.c, w: g.w, p: g.p.slice() });
    }
    this.ver = d.ver;
    this.p.sync(this.strokes, true);
  }
}
