// Mini Golf — phone: one thumb aims (slide) and putts (pull down, let go).
import { el, put } from '../net.js';
import { RAD, clamp, golfTerm, shotWords } from '../golf/hud.js';

const css = `
#app:has(.mgp-pad) { height: 100vh; height: var(--vh, 100vh); min-height: 0; overflow: hidden; gap: 10px; }
body:has(.mgp-pad) { overflow: hidden; overscroll-behavior: none; }
.mgp-info { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.mgp-info b { font-family: var(--serif); font-size: 20px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mgp-info span { font-size: 14px; color: var(--mint); white-space: nowrap; }
.mgp-pad { position: relative; flex: 1 1 0; min-height: 200px; border-radius: 22px; overflow: hidden; border: 3px solid var(--gold-deep); background: #10241b; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: grab; }
.mgp-pad canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.mgp-tip { position: absolute; left: 8px; right: 8px; bottom: 10px; text-align: center; font-size: 14px; font-weight: 600; pointer-events: none; }
.mgp-tip span { display: inline-block; background: rgba(12,24,18,.82); border-radius: 999px; padding: 6px 14px; }
.mgp-row { display: flex; gap: 10px; align-items: stretch; }
.mgp-row button { touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; min-height: 52px; }
.mgp-nudge { width: 64px; font-size: 28px; line-height: 1; padding: 0; }
.mgp-row .mgp-mid { flex: 1; font-size: 16px; padding: 8px; }
.mgp-status { font-family: var(--serif); font-size: 28px; font-weight: 700; text-align: center; line-height: 1.15; }
.mgp-sub { font-size: 15px; color: var(--mint); text-align: center; margin-top: 4px; }
.mgp-result { text-align: center; font-size: 17px; font-weight: 700; color: var(--gold); }
.mgp-hole { background: rgba(0,0,0,.22); border-radius: 18px; padding: 14px; }
.mgp-hole b { font-family: var(--serif); font-size: 20px; display: block; }
.mgp-hole div { font-size: 14px; color: var(--mint); margin-top: 3px; line-height: 1.4; }
.mgp-scores { width: 100%; border-collapse: collapse; background: var(--paper); color: var(--ink); border-radius: 16px; overflow: hidden; }
.mgp-scores th { font-size: 11px; letter-spacing: 1.2px; text-transform: uppercase; color: var(--ink-soft); padding: 8px 8px 4px; text-align: right; }
.mgp-scores td { padding: 8px; text-align: right; font-weight: 700; border-top: 1px solid #ddcda6; font-variant-numeric: tabular-nums; }
.mgp-scores th:first-child, .mgp-scores td:first-child { text-align: left; }
.mgp-scores td:first-child { max-width: 130px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mgp-scores tr.on td { background: #f0dba4; }
.mgp-scores i { display: inline-block; width: 12px; height: 12px; border-radius: 50%; margin-right: 8px; }
`;
function ensureCss() { if (!document.getElementById('mg-play-css')) document.head.append(el('style', { id: 'mg-play-css' }, css)); }

const MATS = { felt: ['#2f8152', '#8fd0a4'], wood: ['#9c6c40', '#d8ae7c'], stone: ['#8b9096', '#c9ced3'], sand: ['#d8bb7a', '#f1dcaa'], ice: ['#a9d8e8', '#e6f7fc'], mud: ['#6e5134', '#a5825c'] };

// Everything about the current turn lives here, so a state push never disturbs a finger on the pad.
const S = {
  view: null, ctx: null, app: null, key: '', aim: 0, p: 0, top: false, sent: false, seq: -1,
  pad: null, canvas: null, tip: null, info: null, row: null, drag: null, raf: 0, repeat: null,
  turnKey: '', since: 0, skipTimer: null,
};

const myBall = () => S.view.balls[S.ctx.pid];
const canPlay = (v, pid) => !v.finished && v.current === pid && (v.phase === 'aim' || v.phase === 'intro');
const active = () => !!(S.pad && S.pad.isConnected && S.view && canPlay(S.view, S.ctx.pid) && !S.sent);

function send() { S.ctx?.live?.({ a: S.aim, p: S.p, top: S.top }); }
function buzz(ms) { try { navigator.vibrate?.(ms); } catch {} }

function setAim(a) { S.aim = Math.atan2(Math.sin(a), Math.cos(a)); send(); draw(); }
function setPower(p, feel = true) {
  p = clamp(p, 0, 1);
  if (p === S.p) return;
  if (feel && Math.floor(p * 4) > Math.floor(S.p * 4)) buzz(p >= 1 ? 25 : 10);
  S.p = p; send(); draw();
}
function setTop(on) { if (S.top !== on) { S.top = on; send(); } }

function putt() {
  if (!active() || S.p <= 0.04) return;
  const { aim: a, p } = S;
  S.sent = true; buzz(35); tip('Nice swing!'); draw();
  S.ctx.act({ type: 'putt', a, p }).catch(() => { S.sent = false; S.p = 0; send(); tip(); draw(); });
}

function cancelDrag() {
  const had = !!S.drag;
  S.drag = null;
  if (S.repeat) { clearTimeout(S.repeat); S.repeat = null; }
  if (had && S.p && !S.sent) { S.p = 0; send(); tip(); draw(); }
}

// ---- The pad --------------------------------------------------------------
function tip(text) {
  if (!S.tip) return;
  const t = text || (S.drag?.power ? 'Let go to putt · slide back up to cancel' : 'Slide ◂ ▸ to aim · pull down for power');
  if (S.tip.textContent !== t) S.tip.textContent = t;
}

function makePad() {
  const canvas = el('canvas');
  const tipText = el('span');
  const pad = el('div', { class: 'mgp-pad', 'aria-label': 'Putting pad' }, canvas, el('div', { class: 'mgp-tip' }, tipText));
  S.canvas = canvas; S.pad = pad; S.tip = tipText;
  pad.addEventListener('pointerdown', (e) => {
    if (!active() || S.drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    try { pad.setPointerCapture(e.pointerId); } catch {}
    const h = pad.clientHeight;
    S.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, anchor: e.clientY, power: false, h };
    S.p = 0; tip();
  });
  pad.addEventListener('pointermove', (e) => {
    const d = S.drag;
    if (!d || e.pointerId !== d.id || !active()) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y, dt = Math.max(1, e.timeStamp - d.t);
    d.x = e.clientX; d.y = e.clientY; d.t = e.timeStamp;
    if (!d.power) {
      // Sideways sliding drags the start line along with it, so a wobbly thumb doesn't start a swing.
      if (Math.abs(dx) > Math.abs(dy)) d.anchor += dy;
      d.anchor = Math.min(d.anchor, e.clientY);
      if (e.clientY - d.anchor > 24) {
        d.power = true;
        d.range = Math.max(110, Math.min(d.h * 0.55, innerHeight - d.anchor - 30) - 24);
        tip();
      } else if (dx) setAim(S.aim + dx * 0.0035 * clamp(0.3 + (Math.abs(dx) / dt) * 1.6, 0.3, 1));
    }
    if (d.power) {
      const pull = e.clientY - d.anchor;
      if (pull < 4) { d.power = false; setPower(0); tip(); draw(); } else setPower((pull - 24) / d.range);
    }
  });
  const end = (fire) => (e) => {
    const d = S.drag;
    if (!d || e.pointerId !== d.id) return;
    if (fire && d.power && S.p > 0.04) { S.drag = null; putt(); }
    else { cancelDrag(); tip(); }
  };
  pad.addEventListener('pointerup', end(true));
  pad.addEventListener('pointercancel', end(false));
  pad.addEventListener('lostpointercapture', end(false));
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  // iOS still tries to scroll or select on some versions.
  pad.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  new ResizeObserver(() => draw()).observe(pad);
  return pad;
}

// Redraw once per frame at most, and only when something changed.
function draw() { if (!S.raf) S.raf = requestAnimationFrame(paint); }

function paint() {
  S.raf = 0;
  const c = S.canvas, v = S.view;
  if (!c || !c.isConnected || !v?.map) return;
  const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
  if (!w || !h) return;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const b = myBall(), cup = v.map.cup, ball = b || { x: v.map.tee[0], z: v.map.tee[1] };
  const cx = w / 2, cy = h * 0.66;
  const dist = Math.hypot(cup[0] - ball.x, cup[1] - ball.z);
  const s = clamp((h * 0.56) / (dist + 0.5), h / 15, h / 7);
  const cos = Math.cos(-S.aim), sin = Math.sin(-S.aim);
  const at = (x, z) => { const dx = x - ball.x, dz = z - ball.z; return [cx + (dx * cos - dz * sin) * s, cy + (dx * sin + dz * cos) * s]; };

  g.lineJoin = 'round';
  for (const a of v.map.areas) {
    const [fill, edge] = MATS[a.mat] || MATS.felt;
    g.beginPath();
    a.poly.forEach((p, i) => { const [x, y] = at(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    g.closePath();
    g.fillStyle = fill; g.fill();
    g.lineWidth = 1.5; g.strokeStyle = edge; g.stroke();
  }

  for (const [x, z, r] of v.map.shortcuts || []) { // tunnel and cannon mouths
    const [px, py] = at(x, z); g.beginPath(); g.arc(px, py, r * s * 0.85, 0, 7); g.fillStyle = 'rgba(8,18,13,.75)'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#e6b85c'; g.stroke();
  }

  // Cup and flag (or an arrow at the edge when it is out of sight).
  const [fx, fy] = at(cup[0], cup[1]);
  if (fx > 14 && fx < w - 14 && fy > 40 && fy < h - 8) {
    const r = Math.max(6, 0.2 * s);
    g.fillStyle = '#0c140f'; g.beginPath(); g.arc(fx, fy, r, 0, 7); g.fill();
    g.strokeStyle = '#f6eedc'; g.lineWidth = 2; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx, fy - 34); g.stroke();
    g.fillStyle = '#d9573b'; g.beginPath(); g.moveTo(fx, fy - 34); g.lineTo(fx + 20, fy - 28); g.lineTo(fx, fy - 21); g.fill();
  } else {
    const ang = Math.atan2(fy - cy, fx - cx), k = Math.min((w / 2 - 22) / Math.abs(Math.cos(ang) || 1e-6), (Math.sin(ang) < 0 ? cy - 26 : h - cy - 50) / Math.abs(Math.sin(ang) || 1e-6));
    const low = h < 260, ox = low ? w - 62 : cx + Math.cos(ang) * (k - 15), oy = low ? 50 : cy + Math.sin(ang) * (k - 15); // phone held sideways: keep it in the corner, clear of the lane
    g.save(); g.translate(ox + Math.cos(ang) * 15, oy + Math.sin(ang) * 15); g.rotate(ang);
    g.fillStyle = '#e6b85c'; g.beginPath(); g.moveTo(16, 0); g.lineTo(-10, -10); g.lineTo(-3, 0); g.lineTo(-10, 10); g.fill(); g.restore();
    const qx = ox - Math.cos(ang) * 15, qy = oy - Math.sin(ang) * 15; // a little flag, so it is clear what the arrow points at
    g.strokeStyle = '#f6eedc'; g.lineWidth = 2; g.beginPath(); g.moveTo(qx - 5, qy + 11); g.lineTo(qx - 5, qy - 11); g.stroke();
    g.fillStyle = '#d9573b'; g.beginPath(); g.moveTo(qx - 5, qy - 11); g.lineTo(qx + 10, qy - 6); g.lineTo(qx - 5, qy - 1); g.fill();
  }

  const br = Math.max(8, 0.13 * s);
  const hue = S.p < 0.5 ? mix([76, 196, 118], [230, 184, 92], S.p * 2) : mix([230, 184, 92], [224, 72, 52], S.p * 2 - 1);
  // Aim line, straight up the pad.
  g.setLineDash([2, 10]); g.lineCap = 'round'; g.lineWidth = 4; g.strokeStyle = '#fff8e8';
  g.beginPath(); g.moveTo(cx, cy - br - 6); g.lineTo(cx, Math.max(16, cy - h * 0.4)); g.stroke(); g.setLineDash([]);
  g.beginPath(); g.moveTo(cx - 7, Math.max(16, cy - h * 0.4) + 6); g.lineTo(cx, Math.max(16, cy - h * 0.4) - 3); g.lineTo(cx + 7, Math.max(16, cy - h * 0.4) + 6); g.stroke();
  if (S.p > 0) { // the putter drawn back behind the ball
    const back = br + 6 + S.p * h * 0.2;
    g.strokeStyle = hue; g.lineWidth = 6; g.beginPath(); g.moveTo(cx, cy + br + 4); g.lineTo(cx, cy + back); g.stroke();
    g.lineWidth = 9; g.beginPath(); g.moveTo(cx - 18, cy + back); g.lineTo(cx + 18, cy + back); g.stroke();
  }
  g.fillStyle = S.ctx.players.get(S.ctx.pid)?.color || '#fff';
  g.beginPath(); g.arc(cx, cy, br, 0, 7); g.fill();
  g.lineWidth = 2.5; g.strokeStyle = '#fff8e8'; g.stroke();

  // Power bar.
  if (S.p > 0 || S.drag?.power) {
    const bx = w - 30, top = 18, bh = h - 76;
    g.fillStyle = 'rgba(8,18,13,.8)'; round(g, bx - 3, top - 3, 20, bh + 6, 9);
    if (S.p > 0) { g.fillStyle = hue; round(g, bx, top + bh * (1 - S.p), 14, bh * S.p, 6); }
    g.fillStyle = '#fff8e8'; g.font = '800 26px system-ui, sans-serif'; g.textAlign = 'right';
    g.fillText(`${Math.round(S.p * 100)}%`, bx - 10, top + 24);
  }
}
const mix = (a, b, k) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k)).join(',')})`;
function round(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, Math.min(r, h / 2)); else g.rect(x, y, w, h); g.fill(); }

// Buttons that repeat while held.
function nudge(dir, label) {
  const stop = () => { clearTimeout(S.repeat); S.repeat = null; };
  return el('button', {
    class: 'btn ghost mgp-nudge', type: 'button', 'aria-label': dir < 0 ? 'Aim a little left' : 'Aim a little right',
    onpointerdown: (e) => {
      e.preventDefault(); stop();
      try { e.target.setPointerCapture(e.pointerId); } catch {}
      const step = (wait) => { if (!active()) return stop(); setAim(S.aim + dir * 0.5 * RAD); S.repeat = setTimeout(() => step(60), wait); };
      step(350);
    },
    onpointerup: stop, onpointercancel: stop, onlostpointercapture: stop,
    onclick: (e) => { if (e.detail === 0 && active()) setAim(S.aim + dir * 0.5 * RAD); }, // keyboard activation
  }, label);
}
function makeRow() {
  const off = () => setTop(false);
  const over = el('button', {
    class: 'btn ghost mgp-mid', type: 'button',
    onpointerdown: (e) => { e.preventDefault(); try { e.target.setPointerCapture(e.pointerId); } catch {} setTop(true); },
    onpointerup: off, onpointercancel: off, onlostpointercapture: off, oncontextmenu: (e) => e.preventDefault(),
  }, 'Overhead view');
  const skip = el('button', { class: 'btn mgp-mid mgp-skip', type: 'button', onclick: () => S.ctx.act({ type: 'next' }).catch(() => {}) }, 'Skip fly-over');
  return el('div', { class: 'mgp-row' }, nudge(-1, '‹'), over, skip, nudge(1, '›'));
}

// ---- Screens ----------------------------------------------------------------
const barNode = (v) => el('div', { class: 'bar' },
  el('span', { class: 'eyebrow' }, 'Game Night · Mini Golf'),
  el('span', { class: 'muted', style: { fontSize: '13px' } }, `Hole ${v.hole.at + 1} of ${v.hole.of}`));

function sync(v, ctx) {
  const ball = v.balls[ctx.pid];
  const key = canPlay(v, ctx.pid) ? `${v.epoch}:${ball.strokes}:${ball.x}:${ball.z}` : '';
  if (key !== S.key) { cancelDrag(); S.key = key; S.aim = v.aim; S.p = 0; S.top = false; S.sent = false; }
  else if (v.shot && v.shot.seq !== S.seq) S.sent = false;
  S.seq = v.shot?.seq ?? -1;
}

function lastShot(v, ctx) {
  if (v.phase === 'roll' || !v.shot?.result) return '';
  const { by, result } = v.shot, strokes = v.balls[by]?.strokes;
  const words = shotWords(result, strokes, v.hole.par, v.maxStrokes);
  if (!words) return '';
  const who = by === ctx.pid ? '' : `${ctx.players.get(by)?.name || '?'}: `;
  return who + (result === 'cup' ? `In the hole! ${words}` : words);
}

function scoreTable(v, ctx) {
  return el('table', { class: 'mgp-scores' },
    el('tr', {}, el('th', {}, 'Player'), el('th', {}, 'Hole'), el('th', {}, 'Total'), el('th', {}, '±Par')),
    v.order.map(id => el('tr', { class: id === v.current ? 'on' : '' },
      el('td', {}, el('i', { style: { background: ctx.players.get(id)?.color } }), ctx.players.get(id)?.name || '?'),
      el('td', {}, v.phase === 'card' || v.finished ? v.scores[id][v.hole.at] ?? '–' : v.balls[id]?.strokes ?? 0),
      el('td', {}, v.totals[id].strokes), el('td', {}, v.totals[id].vsPar))));
}

function skipOffer(v, ctx) {
  clearTimeout(S.skipTimer);
  const turn = `${v.epoch}:${v.current}:${v.shot?.seq ?? 0}`;
  if (turn !== S.turnKey) { S.turnKey = turn; S.since = Date.now(); }
  if (v.phase !== 'aim' || !v.current || v.current === ctx.pid || !v.order.includes(ctx.pid)) return null;
  const waited = Date.now() - S.since;
  const gone = ctx.players.get(v.current)?.connected === false;
  if (!gone && waited < 20500) { S.skipTimer = setTimeout(() => { if (S.app?.querySelector('.mgp-status')) ctx.rerender?.(); }, 20600 - waited); return null; }
  return el('button', { class: 'link', onclick: () => ctx.act({ type: 'skip' }).catch(() => {}) }, 'Skip their turn');
}

function waiting(app, v, ctx) {
  const name = (id) => ctx.players.get(id)?.name || '?';
  const playing = v.order.includes(ctx.pid);
  let status, sub = '';
  if (v.finished) {
    const wins = v.results.filter(r => r.win);
    status = wins.some(r => r.id === ctx.pid) ? (wins.length > 1 ? 'You tied for first!' : 'You won!') : wins.length > 1 ? 'It’s a tie!' : `${name(wins[0].id)} wins!`;
    sub = v.resultNote;
  } else if (v.phase === 'card') {
    status = 'Hole complete';
    const mine = v.scores[ctx.pid]?.[v.hole.at];
    sub = mine ? `You: ${mine} stroke${mine === 1 ? '' : 's'} · ${golfTerm(mine, v.hole.par)}` : 'Scorecard is on the TV';
  } else if (v.phase === 'roll') {
    status = 'Rolling…'; sub = v.current === ctx.pid ? 'Watch the TV' : `${name(v.current)}’s shot`;
  } else {
    status = `${name(v.current)}’s turn`;
    sub = !playing ? 'You are watching this round' : myBall()?.done ? 'You’re finished on this hole' : 'Watch the TV — your turn is coming';
  }
  const result = lastShot(v, ctx);
  const act = (a) => () => ctx.act(a).catch(() => {});
  put(app,
    barNode(v),
    el('div', {}, el('div', { class: 'mgp-status' }, status), el('div', { class: 'mgp-sub' }, sub)),
    result ? el('div', { class: 'mgp-result' }, result) : null,
    !v.finished && playing && (v.phase === 'intro' || v.phase === 'card')
      ? el('button', { class: 'btn wide', onclick: act({ type: 'next' }) }, v.phase === 'intro' ? 'Skip fly-over' : v.hole.at + 1 < v.hole.of ? 'Next hole' : 'Final results') : null,
    v.finished ? null : el('div', { class: 'mgp-hole' },
      el('b', {}, `${v.hole.n}. ${v.hole.name}`),
      el('div', {}, `Par ${v.hole.par} · ${v.course.area || v.course.name}${playing ? ` · your strokes: ${myBall()?.strokes ?? 0}` : ''}`),
      v.hole.hint ? el('div', {}, v.hole.hint) : null),
    scoreTable(v, ctx),
    skipOffer(v, ctx),
    v.finished ? el('button', { class: 'btn wide', onclick: act({ type: 'start', game: 'minigolf', seats: ctx.room.game.seats, options: ctx.room.game.options }) }, 'Play again') : null,
    v.finished ? el('button', { class: 'btn ghost wide', onclick: act({ type: 'lobby' }) }, 'Back to games') : null);
}

export function render(app, v, ctx) {
  ensureCss();
  S.view = v; S.ctx = ctx; S.app = app;
  sync(v, ctx);
  if (!canPlay(v, ctx.pid)) { cancelDrag(); S.pad = null; return waiting(app, v, ctx); }
  clearTimeout(S.skipTimer);
  const info = el('div', { class: 'mgp-info' },
    el('b', {}, `${v.hole.n}. ${v.hole.name}`),
    el('span', {}, `Par ${v.hole.par} · ${myBall().strokes} stroke${myBall().strokes === 1 ? '' : 's'}`));
  if (S.pad && S.pad.parentNode === app) {
    // Swap the header lines only; the pad and buttons stay put under the finger.
    app.querySelector(':scope > .bar').replaceWith(barNode(v));
    S.info.replaceWith(info);
  } else {
    cancelDrag();
    S.row = makeRow();
    put(app, barNode(v), info, makePad(), S.row);
    tip();
  }
  S.info = info;
  S.row.querySelector('.mgp-skip').hidden = v.phase !== 'intro';
  if (!S.sent) tip();
  draw();
}

export function hotkey(key, v, ctx) {
  if (!canPlay(v, ctx.pid)) return false;
  if (S.ctx) S.ctx = { ...S.ctx, ...ctx, players: S.ctx.players };
  if (!active()) return false;
  const fine = ctx.event?.shiftKey ? 0.2 : ctx.event?.repeat ? 1.5 : 0.5;
  if (key === 'ArrowLeft') setAim(S.aim - fine * RAD);
  else if (key === 'ArrowRight') setAim(S.aim + fine * RAD);
  else if (key === 'ArrowUp') setPower(Math.round(S.p * 100 + 4) / 100, false);
  else if (key === 'ArrowDown') setPower(Math.round(S.p * 100 - 4) / 100, false);
  else if (key === 'Enter' || key === ' ') { if (!ctx.event?.repeat) { if (S.p > 0.04) putt(); else tip('Press ↑ to add power first'); } }
  else return false;
  return true;
}
