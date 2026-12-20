// Word Hunt — phone controller: swipe across touching letters (or type on a keyboard).
import { el, post, put } from '../net.js';
import { CSS, dieNode, isRace, colStats, lenLabel, inkFor } from './wordhunt-common.js';

const css = CSS + `
.whp-top { display: flex; align-items: center; justify-content: space-between; }
.whp-timer { font-family: var(--serif); font-size: 40px; font-weight: 700; line-height: 1; }
.whp-word { height: 46px; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 30px; letter-spacing: 3px; border-radius: 14px; background: var(--panel); transition: background .2s; }
.whp-word.ok { background: #3d8a5a; }
.whp-word.bad { background: #a24a35; }
.whp-word.meh { background: #8a7330; }
.whp-board { position: relative; background: var(--wood-dark); border-radius: 22px; padding: 14px; touch-action: none; }
.whp-board .wh-grid { --wh-gap: 12px; }
.whp-board .wh-die { box-shadow: 0 4px 0 #c2ad80, 0 6px 10px rgba(0,0,0,.3); }
.whp-board .wh-die.on { background: linear-gradient(#f6d58c, #e6b85c); transform: scale(.94); }
.whp-board svg.trail { position: absolute; inset: 0; pointer-events: none; }
.whp-stats { display: flex; justify-content: space-between; font-size: 15px; color: var(--mint); }
.whp-stats b { color: var(--cream); font-family: var(--serif); font-size: 20px; }
.whp-found { display: flex; flex-wrap: wrap; gap: 6px; }
.whp-found span { background: var(--cream); color: var(--ink); border-radius: 8px; padding: 4px 9px; font-weight: 700; font-size: 14px; text-transform: uppercase; letter-spacing: .5px; }
.whp-found span.new { animation: pop .3s ease; background: var(--gold); }
.whp-ready { text-align: center; padding: 40px 0; }
.whp-ready .n { font-family: var(--serif); font-size: 120px; font-weight: 700; line-height: 1; }
.whp-row { display: flex; gap: 8px; }
.whp-row .whp-word { flex: 1; min-width: 0; }
.whp-key { width: 56px; min-height: 46px; flex-shrink: 0; border: 0; border-radius: 14px; font-size: 24px; font-weight: 800; background: var(--panel); color: var(--cream); }
.whp-key.go { background: #3d8a5a; }
.whp-score { display: flex; gap: 6px; overflow-x: auto; }
.whp-score .p { flex: 1 0 auto; display: flex; align-items: center; gap: 6px; background: var(--panel); border-radius: 12px; padding: 6px 10px; border-bottom: 4px solid var(--pc); font-size: 14px; font-weight: 700; white-space: nowrap; }
.whp-score .p.me { background: #2b4a3b; }
.whp-score .p b { font-family: var(--serif); font-size: 22px; }
.whp-prog { display: flex; gap: 4px; }
.whp-prog div { flex: 1; text-align: center; background: var(--panel); border-radius: 8px; padding: 3px 0; font-size: 11px; color: var(--mint); font-weight: 700; line-height: 1.25; }
.whp-prog div b { display: block; font-size: 14px; color: var(--cream); }
.whp-prog div.full { background: #5a4a1c; }
.whp-found span small { margin-left: 4px; font-weight: 600; color: #7a5a14; }
.whr-mine { display: flex; flex-wrap: wrap; gap: 6px; }
.whr-mine span { background: var(--cream); color: var(--ink); border-radius: 8px; padding: 4px 9px; font-weight: 700; font-size: 14px; text-transform: uppercase; }
.whr-mine span.shared { background: transparent; color: #9fb3a7; text-decoration: line-through; border: 1px dashed #6f8578; }
`;
function ensureCss() { if (!document.getElementById('wh-play-css')) document.head.append(el('style', { id: 'wh-play-css' }, css)); }

const S = { tap: false, path: [], swiping: false, pending: false, fb: null, fbSeq: 0, round: null, typed: '', reveal: null, newest: null };
let last = null;

function letters(v, path) { return path.map(i => v.grid[i]).join(''); }
function adjacent(a, b, n) { return a !== b && Math.abs(Math.floor(a / n) - Math.floor(b / n)) <= 1 && Math.abs((a % n) - (b % n)) <= 1; }

function submit(payload) {
  const { ctx } = last;
  post(`/api/rooms/${ctx.room.code}/action`, { pid: ctx.pid, action: { type: 'word', ...payload } }).catch(e => ctx.toast(e.message));
}

export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  if (S.swiping) { S.pending = true; return; }
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const now = ctx.now();
  if (S.round !== v.endsAt) {
    S.round = v.endsAt; S.tap = false; S.path = []; S.fb = null; S.fbSeq = v.feedback?.seq || 0; S.typed = '';
  }
  clearTimeout(S.reveal);
  if (v.startsAt > now) S.reveal = setTimeout(() => ctx.rerender(), Math.max(60, v.startsAt - now + 30));
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Word Hunt'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `${v.minLen}+ letters`));

  if (v.finished) {
    const mine = v.breakdown[ctx.pid] || [];
    const r = v.results.find(x => x.id === ctx.pid);
    put(app, header,
      el('div', {}, el('h1', {}, r?.win ? 'You won!' : 'Time!'), el('div', { class: 'sub' }, r ? `You scored ${r.score} from ${mine.length} words.` : 'Round over.')),
      el('div', { class: 'panel' }, v.results.map((x, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
        el('span', { class: 'swatch', style: { background: P.get(x.id)?.color } }), el('span', {}, name(x.id)),
        el('b', { style: { marginLeft: 'auto', fontFamily: 'var(--serif)', fontSize: '20px' } }, x.score)))),
      mine.length ? el('div', { class: 'panel' }, el('label', {}, 'Your words'), el('div', { class: 'whr-mine' }, mine.map(w => el('span', { class: w.shared ? 'shared' : '' }, `${w.w}${w.shared ? '' : ' +' + w.pts}`)))) : null,
      v.missed.length ? el('div', { class: 'panel' }, el('label', {}, 'Nobody found'), el('div', { class: 'whr-mine' }, v.missed.map(w => el('span', {}, w)))) : null,
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'wordhunt', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const playing = v.order.includes(ctx.pid);
  if (now < v.startsAt) {
    put(app, header, el('div', { class: 'whp-ready' }, el('div', { class: 'n', 'data-ends': String(v.startsAt), 'data-fmt': 's' }, ''),
      el('div', { class: 'sub', style: { fontSize: '18px' } }, playing ? 'Shaking the letters… swipe across touching letters to make words.' : 'Round starting — you are watching.')));
    return;
  }

  // Feedback from the server for our last word
  const f = v.feedback;
  if (f && f.seq !== S.fbSeq) {
    S.fbSeq = f.seq;
    const msg = { ok: `+${f.points}  ${f.word.toUpperCase()}`, bad: 'Not a word', dupe: 'Already found', taken: `Already taken by ${name(f.by)}`, short: `${v.minLen}+ letters`, nopath: 'Not on the board' }[f.result];
    S.fb = { text: msg, kind: f.result === 'ok' ? 'ok' : (f.result === 'dupe' || f.result === 'taken') ? 'meh' : 'bad', until: Date.now() + (f.result === 'taken' ? 1800 : 1100) };
    if (f.result === 'ok') { S.newest = f.word; try { navigator.vibrate?.(15); } catch {} }
    else { try { navigator.vibrate?.([30, 40, 30]); } catch {} }
    setTimeout(() => ctx.rerender(), (f.result === 'taken' ? 1800 : 1100) + 50);
  }
  const showFb = S.fb && Date.now() < S.fb.until && !S.path.length;
  const wordBox = el('div', { class: `whp-word${showFb ? ' ' + S.fb.kind : ''}` },
    S.path.length ? letters(v, S.path) : S.typed ? S.typed.toUpperCase() : showFb ? S.fb.text : ' ');
  const wordRow = el('div', { class: 'whp-row' }, wordBox,
    S.tap && S.path.length ? el('button', { class: 'whp-key', 'aria-label': 'Clear', onclick: () => { S.path = []; S.tap = false; ctx.rerender(); } }, '✕') : null,
    S.tap && S.path.length >= v.minLen ? el('button', { class: 'whp-key go', 'aria-label': 'Send word', onclick: () => sendPath(v) }, '✓') : null);

  const grid = el('div', { class: 'wh-grid', style: { gridTemplateColumns: `repeat(${v.n}, minmax(0, 1fr))`, '--wh-fs': v.n === 4 ? '40px' : '30px', '--wh-gap': v.n === 4 ? '12px' : '9px' } },
    v.grid.map((l, i) => dieNode(l, { 'data-i': String(i) })));
  const board = el('div', { class: 'whp-board' }, grid);
  if (playing) wireSwipe(board, v);

  if (isRace(v)) { raceBody(app, v, ctx, header, wordRow, board, playing, name); return; }

  const mine = v.mine || [];
  const pts = mine.reduce((a, w) => a + (w.length <= 4 ? 1 : w.length === 5 ? 2 : w.length === 6 ? 3 : w.length === 7 ? 5 : 11), 0);
  put(app, header,
    el('div', { class: 'whp-top' }, el('div', { class: 'whp-timer', 'data-ends': String(v.endsAt) }, ''),
      playing ? el('button', { class: `btn ${v.myDone ? '' : 'ghost'}`, style: { padding: '10px 16px', fontSize: '15px' }, onclick: () => ctx.act({ type: 'done' }).catch(() => {}) }, v.myDone ? 'Waiting for others…' : "I'm done") : null),
    wordRow, board,
    playing ? el('div', { class: 'whp-stats' }, el('span', {}, el('b', {}, mine.length), ` word${mine.length === 1 ? '' : 's'}`), el('span', {}, 'up to ', el('b', {}, pts), ' points')) : el('div', { class: 'spect' }, "You're watching this round."),
    el('div', { class: 'whp-found' }, [...mine].reverse().map(w => el('span', { class: w === S.newest ? 'new' : '' }, w))));
  S.newest = null;
  drawTrail(board, v);
}

function raceBody(app, v, ctx, header, wordRow, board, playing, name) {
  const P = ctx.players, live = v.live || {};
  const ranked = [...v.order].sort((a, b) => (live[b] || 0) - (live[a] || 0));
  const score = el('div', { class: 'whp-score' }, ranked.map(id => el('div', { class: `p${id === ctx.pid ? ' me' : ''}`, style: { '--pc': P.get(id)?.color || '#888' } },
    el('span', {}, id === ctx.pid ? 'You' : name(id)), el('b', {}, live[id] || 0))));
  const prog = el('div', { class: 'whp-prog' }, colStats(v).map(s => el('div', { class: s.of && s.got >= s.of ? 'full' : '' }, lenLabel(s.l), el('b', {}, `${s.got}/${s.of}`))));
  const mine = (v.claims || []).filter(c => c.by === ctx.pid).reverse();
  const myPts = mine.reduce((a, c) => a + c.pts, 0);
  put(app, header,
    el('div', { class: 'whp-top' }, el('div', { class: 'whp-timer', 'data-ends': String(v.endsAt) }, ''),
      playing ? el('div', { class: 'whp-stats', style: { flexDirection: 'column', alignItems: 'flex-end' } }, el('span', {}, el('b', {}, myPts), ' pts · ', el('b', {}, mine.length), ' words')) : null),
    score, wordRow, board, prog,
    playing ? el('div', { class: 'sub', style: { fontSize: '13px' } }, 'First to enter a word scores it. Swipe across letters, or tap them one by one then ✓.') : el('div', { class: 'spect' }, "You're watching this round."),
    el('div', { class: 'whp-found' }, mine.map(c => el('span', { class: c.w === S.newest ? 'new' : '' }, c.w, el('small', {}, `+${c.pts}`)))));
  S.newest = null;
  drawTrail(board, v);
}

function sendPath(v) {
  const path = S.path; S.path = []; S.tap = false;
  if (letters(v, path).length >= v.minLen) submit({ path });
  else { S.fb = { text: `${v.minLen}+ letters`, kind: 'bad', until: Date.now() + 900 }; setTimeout(() => last?.ctx.rerender(), 950); }
  render(last.app, last.v, last.ctx);
}

function drawTrail(board, v) {
  board.querySelectorAll('.wh-die').forEach(d => d.classList.toggle('on', S.path.includes(Number(d.dataset.i))));
  board.querySelector('svg.trail')?.remove();
  if (S.path.length < 2) return;
  const br = board.getBoundingClientRect();
  const pts = S.path.map(i => { const r = board.querySelector(`[data-i="${i}"]`).getBoundingClientRect(); return [r.left - br.left + r.width / 2, r.top - br.top + r.height / 2]; });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'trail'); svg.setAttribute('width', br.width); svg.setAttribute('height', br.height);
  const pl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  pl.setAttribute('points', pts.map(p => p.join(',')).join(' '));
  pl.setAttribute('fill', 'none'); pl.setAttribute('stroke', 'rgba(156,116,38,.75)'); pl.setAttribute('stroke-width', '14'); pl.setAttribute('stroke-linecap', 'round'); pl.setAttribute('stroke-linejoin', 'round');
  svg.append(pl); board.append(svg);
}

function wireSwipe(board, v) {
  const hit = (x, y) => {
    const d = document.elementFromPoint(x, y)?.closest('.wh-die');
    if (!d || !board.contains(d)) return null;
    const r = d.getBoundingClientRect();
    const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
    return Math.hypot(dx, dy) < r.width * 0.44 ? Number(d.dataset.i) : null; // forgiving centre zone eases diagonals
  };
  board.addEventListener('pointerdown', (e) => {
    const i = hit(e.clientX, e.clientY);
    if (i == null) return;
    e.preventDefault();
    if (S.tap && S.path.length) { // tap mode: tap letters one by one
      const p = S.path;
      if (i === p[p.length - 1]) { if (p.length >= v.minLen) { sendPath(v); return; } }
      else if (i === p[p.length - 2]) p.pop();
      else if (!p.includes(i) && adjacent(p[p.length - 1], i, v.n)) p.push(i);
      else S.path = [i];
      try { navigator.vibrate?.(5); } catch {}
      render(last.app, last.v, last.ctx);
      return;
    }
    board.setPointerCapture(e.pointerId);
    S.swiping = true; S.path = [i]; S.typed = '';
    try { navigator.vibrate?.(5); } catch {}
    update();
  });
  board.addEventListener('pointermove', (e) => {
    if (!S.swiping) return;
    const i = hit(e.clientX, e.clientY);
    if (i == null) return;
    const p = S.path;
    if (i === p[p.length - 2]) { p.pop(); update(); return; }
    if (!p.includes(i) && adjacent(p[p.length - 1], i, v.n)) { p.push(i); try { navigator.vibrate?.(4); } catch {} update(); }
  });
  const end = () => {
    if (!S.swiping) return;
    S.swiping = false;
    if (S.path.length === 1) { S.tap = true; S.swiping = false; render(last.app, last.v, last.ctx); return; } // a plain tap starts tap mode
    const path = S.path; S.path = [];
    if (letters(v, path).length >= v.minLen) submit({ path });
    else if (path.length > 1) { S.fb = { text: `${v.minLen}+ letters`, kind: 'bad', until: Date.now() + 900 }; setTimeout(() => last?.ctx.rerender(), 950); }
    if (S.pending) { S.pending = false; }
    render(last.app, last.v, last.ctx);
  };
  board.addEventListener('pointerup', end);
  board.addEventListener('pointercancel', end);
  function update() {
    const wb = last.app.querySelector('.whp-word');
    if (wb) { wb.className = 'whp-word'; wb.textContent = letters(v, S.path) || ' '; }
    drawTrail(board, v);
  }
}

export function hotkey(key, v, ctx) {
  if (!v.order.includes(ctx.pid) || v.finished || ctx.event?.target?.tagName === 'INPUT') return false;
  if (/^[a-zA-Z]$/.test(key)) { S.typed = (S.typed + key.toLowerCase()).slice(0, 16); ctx.rerender(); return true; }
  if (key === 'Backspace') { S.typed = S.typed.slice(0, -1); ctx.rerender(); return true; }
  if (key === 'Enter' && S.typed) { const w = S.typed; S.typed = ''; submit({ word: w }); ctx.rerender(); return true; }
  return false;
}
