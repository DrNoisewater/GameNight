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
    this.done = [];            // [{id, n}] points already painted per stroke
    this.queue = []; this.raf = 0;
    this.clear();
  }
  clear() { this.ctx.fillStyle = PAPER; this.ctx.fillRect(0, 0, W, H); this.done = []; this.queue = []; }
  seg(s, x0, y0, x1, y1) {
    const c = this.ctx;
    c.strokeStyle = strokeColor(s.c); c.fillStyle = c.strokeStyle; c.lineWidth = strokeWidth(s); c.lineCap = 'round'; c.lineJoin = 'round';
    if (x0 === x1 && y0 === y1) { c.beginPath(); c.arc(x0, y0, c.lineWidth / 2, 0, Math.PI * 2); c.fill(); return; }
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  }
  // strokes: [{id,c,w,p:[x,y,...]}]; animate = spread new segments over ~150 ms
  sync(strokes, animate = true) {
    let same = strokes.length >= this.done.length;
    for (let i = 0; same && i < this.done.length; i++) if (this.done[i].id !== strokes[i].id || this.done[i].n > strokes[i].p.length / 2) same = false;
    if (!same) { cancelAnimationFrame(this.raf); this.raf = 0; this.clear(); animate = false; }
    const segs = [];
    strokes.forEach((s, i) => {
      const d = this.done[i] || (this.done[i] = { id: s.id, n: 0 });
      const total = s.p.length / 2;
      for (let k = d.n; k < total; k++) {
        const x1 = s.p[k * 2], y1 = s.p[k * 2 + 1];
        const x0 = k > 0 ? s.p[k * 2 - 2] : x1, y0 = k > 0 ? s.p[k * 2 - 1] : y1;
        segs.push([s, x0, y0, x1, y1]);
      }
      d.n = total;
    });
    this.done.length = strokes.length;
    if (!segs.length) return;
    if (!animate) { for (const g of segs) this.seg(...g); return; }
    this.queue.push(...segs);
    if (!this.raf) {
      const t0 = performance.now(), count = this.queue.length;
      const step = (t) => {
        const want = Math.min(this.queue.length, Math.max(1, Math.ceil(count * Math.min(1, (t - t0) / 150))));
        for (let i = 0; i < want; i++) this.seg(...this.queue.shift());
        this.raf = this.queue.length ? requestAnimationFrame(step) : 0;
      };
      this.raf = requestAnimationFrame(step);
    }
  }
}

// Keep one canvas + painter alive across re-renders (the DOM is rebuilt, the picture is not).
export function keepCanvas(holder, key, cls = 'dd-paper') {
  if (!holder.c) { const canvas = el('canvas', { class: cls }); holder.c = canvas; holder.p = new Painter(canvas); holder.key = null; holder.ver = -1; }
  if (holder.key !== key) { holder.key = key; holder.p.clear(); holder.ver = -1; }
  return holder;
}
