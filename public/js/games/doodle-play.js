// Doodle Dash: phone. The drawer gets a canvas and tools; everyone else gets a live copy and a guess box.
import { el, put, sfx } from '../net.js';
import { ensureStyle, CHIP_CSS, scoreChips, phoneResults } from './wordparty-common.js';
import { CSS, W, H, COLORS, ERASER, blanks, LivePaper } from './doodle-common.js';

const MAX_POINTS = 3000, MAX_STROKES = 250, BATCH = 400, SEND_MS = 60;
const css = CSS + CHIP_CSS + `
.dp { display: flex; flex-direction: column; gap: 10px; }
.dp-rest { display: flex; flex-direction: column; gap: 10px; }
.dp-box { flex-shrink: 0; align-self: center; margin: 8px 0; }
.dp-box canvas { display: block; width: 100%; height: 100%; aspect-ratio: auto; box-shadow: 0 0 0 7px #f7f2e2, 0 0 0 8px rgba(0,0,0,.25), 0 6px 16px rgba(0,0,0,.35); }
/* Wide screens (iPad or phone on its side) and an open keyboard: the drawing and the guess box fill exactly what can be seen. */
.dp.fill { position: fixed; left: 0; right: 0; box-sizing: border-box; padding: 10px 14px; z-index: 2; }
.dp.wide { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); grid-gap: 10px 22px; padding: 12px 18px 12px max(18px, env(safe-area-inset-left)); }
.dp.wide .dp-box { grid-column: 1; grid-row: 1 / span 2; align-self: center; }
.dp.wide .dp-head { grid-column: 2; grid-row: 1; }
.dp.wide .dp-rest { grid-column: 2; grid-row: 2; min-height: 0; overflow: hidden; }
.dp.kb .dp-extra { display: none; }
.dp.kb .dp-rest { gap: 6px; } .dp.kb:not(.wide) { gap: 6px; }
.dp-head { display: flex; align-items: center; gap: 8px; min-height: 40px; margin-top: -20px; padding-right: 90px; } /* room for the ? and menu buttons */
.dp.fill .dp-head { margin-top: 0; }
.dp-word { flex: 1; min-width: 0; font-family: var(--serif); font-size: 25px; font-weight: 800; color: var(--gold); line-height: 1.05; }
.dp-word small { display: block; font-family: inherit; font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; color: var(--mint); font-weight: 700; }
.dp-time { font-size: 28px; min-width: 62px; text-align: right; }
.dp-canvas { touch-action: none; user-select: none; -webkit-user-select: none; }
.dp-canvas canvas { touch-action: none; cursor: crosshair; }
.dp-tools { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.dp-c { height: 48px; border-radius: 12px; border: 3px solid transparent; box-shadow: inset 0 0 0 2px rgba(255,255,255,.25); }
.dp-c.on { border-color: var(--cream); box-shadow: 0 0 0 2px var(--gold); }
.dp-c.eraser { background: var(--cream); color: var(--ink); font-weight: 800; font-size: 12px; padding: 0; }
.dp-row2 { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 6px; }
.dp-b { height: 48px; border-radius: 12px; border: none; background: rgba(255,255,255,.1); color: var(--cream); font-weight: 700; font-size: 15px; display: flex; align-items: center; justify-content: center; gap: 6px; }
.dp-b.on { background: var(--cream); color: var(--ink); }
.dp-b:disabled { opacity: .4; }
.dp-dot { border-radius: 50%; background: currentColor; display: inline-block; }
.dp-pick { display: flex; flex-direction: column; gap: 10px; }
.dp-choice { min-height: 72px; border-radius: 16px; border: none; background: var(--cream); color: var(--ink); font-family: var(--serif); font-size: 28px; font-weight: 800; display: flex; align-items: center; justify-content: space-between; padding: 0 20px; }
.dp-choice small { font-family: inherit; font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; font-weight: 800; padding: 4px 10px; border-radius: 999px; background: rgba(0,0,0,.1); }
.dp-choice.hard small { background: var(--gold); }
.dp-guess { display: flex; gap: 8px; }
.dp-guess input { flex: 1; min-width: 0; height: 52px; font-size: 19px; }
.dp-guess button { height: 52px; min-width: 88px; }
.dp-fb { min-height: 28px; font-size: 18px; font-weight: 700; text-align: center; }
.dp-fb.close { color: var(--gold); } .dp-fb.ok { color: #7fe0a8; } .dp-fb.no { color: var(--mint); font-weight: 500; }
.dp-feed { display: flex; flex-direction: column; justify-content: flex-end; gap: 3px; font-size: 15px; line-height: 20px; height: 66px; overflow: hidden; }
.dp-feed div { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-shrink: 0; }
@media (max-height: 600px) { .dp-feed { height: 20px; } }
.dp-feed .ok { color: #7fe0a8; font-weight: 700; }
.dp-blanks { --dd-w: 24px; --dd-h: 34px; --dd-fs: 22px; }
.dp-blanks.long { --dd-w: 17px; --dd-h: 30px; --dd-fs: 17px; }
.dp-word, .dp-time { font-family: 'Permanent Marker', var(--serif), cursive; font-weight: 400; }
.dp-b { border-radius: 4px; box-shadow: 2px 3px 0 rgba(0,0,0,.35); }
.dp-choice { border-radius: 3px; border: 2px solid #1d1a00; box-shadow: 3px 4px 0 rgba(0,0,0,.35); font-family: 'Permanent Marker', var(--serif), cursive; font-weight: 400; background: #fff3a0; transform: rotate(-.6deg); }
.dp-choice:nth-child(even) { background: #b8f0c8; transform: rotate(.6deg); }
.dp-c { border-radius: 50%; }
`;

const S = { papers: {}, key: null, scr: null, nextId: 1, chain: Promise.resolve(), fb: null, fbSeq: -1, guess: '', lastSeq: null, color: 0, size: 0 };

export function render(app, v, ctx) {
  ensureStyle('dd-play-css', css);
  const me = ctx.pid, playing = v.order.includes(me);
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  // sounds and buzz for events
  if (v.last && v.last.seq !== S.lastSeq) {
    if (S.lastSeq !== null) {
      if (v.last.kind === 'got') sfx.chime(true);
      if (v.last.kind === 'hint') sfx.play('sparkle');
      if (v.last.kind === 'guess' && v.last.pid === me) sfx.play('pop');
      if (v.last.kind === 'timeup') sfx.play('buzzer');
      if (v.last.kind === 'start' && v.drawer === me) { try { navigator.vibrate?.(30); } catch (_) {} }
    }
    S.lastSeq = v.last.seq;
  }
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Doodle Dash'),
    el('span', { class: 'muted', style: { fontSize: '13px' } }, v.finished ? 'Done' : `Turn ${Math.min(v.turn + 1, v.turns)} of ${v.turns}`));
  const scores = el('div', { class: 'wpc-row' }, scoreChips(v, ctx));

  if (v.finished) { S.key = null; put(app, header, ...phoneResults(v, ctx, 'doodle')); return; }

  const isDrawer = me === v.drawer;
  if (v.phase === 'draw' && playing) {
    const key = `${v.turn}:draw:${isDrawer ? 'd' : v.word ? 'g' : 'w'}`;
    if (S.key !== key) { flush(ctx); S.key = key; S.scr = isDrawer ? buildDrawer(v, ctx) : buildGuesser(v, ctx, !!v.word); }
    show(app, v, ctx);
    return;
  }
  flush(ctx); S.key = null;

  if (v.phase === 'pick') {
    if (isDrawer && v.choices) {
      put(app, header, el('div', {}, el('h1', {}, 'Pick a word to draw'), el('div', { class: 'sub' }, 'Harder words score more. Others cannot see them.')),
        el('div', { class: 'dp-pick' }, v.choices.map((c, i) => el('button', { class: `dp-choice ${c.level}`, onclick: () => { sfx.flip(); ctx.act({ type: 'pick', index: i }).catch(() => {}); } },
          el('span', {}, c.word), el('small', {}, c.level)))),
        el('div', { class: 'sub', style: { textAlign: 'center' } }, 'No picking? A medium word is chosen for you.'));
    } else put(app, header, scores, el('div', { class: 'panel' }, el('div', { class: 'dp-word', style: { color: 'var(--cream)' } }, `${name(v.drawer)} is picking a word`), el('div', { class: 'sub' }, 'Get ready to guess!')));
    return;
  }
  if (v.phase === 'reveal') {
    const r = v.reveal;
    const mine = r.got.find(g => g.id === me);
    put(app, header, scores,
      el('div', { class: 'panel', style: { textAlign: 'center' } }, el('div', { class: 'sub', style: { marginTop: 0 } }, r.got.length ? 'The word was' : 'Nobody got it. The word was'),
        el('div', { class: 'dp-word', style: { fontSize: '40px', margin: '6px 0' } }, r.word.toUpperCase()),
        mine ? el('div', { class: 'dp-fb ok' }, `You scored +${mine.pts}`) : null,
        me === v.drawer && r.drawerPts ? el('div', { class: 'dp-fb ok' }, `You earned +${r.drawerPts} for drawing`) : null),
      el('div', { class: 'panel' }, r.got.length ? r.got.map(g => el('div', { class: 'prow' }, el('span', { class: 'swatch', style: { background: P.get(g.id)?.color } }), el('span', {}, name(g.id)), el('b', { style: { marginLeft: 'auto' } }, `+${g.pts}`))) : el('div', { class: 'sub', style: { marginTop: 0 } }, 'Better luck next time!')),
      playing ? el('button', { class: 'btn wide', style: { minHeight: '52px' }, onclick: () => ctx.act({ type: 'next' }).catch(() => {}) }, v.turn + 1 >= v.turns ? 'See final scores' : 'Next turn') : null,
      el('div', { class: 'sub', style: { textAlign: 'center' } }, 'It also moves on by itself.'));
    return;
  }
  // watcher during draw
  const key = `${v.turn}:watch`;
  if (S.key !== key) { S.key = key; S.scr = buildGuesser(v, ctx, false, true); }
  show(app, v, ctx);
}
// Put the screen up once and only update it after that: taking the guess box out of the page, even for a moment, closes
// the keyboard. (The shell adds its floating buttons next to it, so don't count children.)
function show(app, v, ctx) {
  const fresh = app.firstChild !== S.scr.root;
  if (fresh) put(app, S.scr.root);
  S.scr.update(v);
  if (fresh) { fit(); requestAnimationFrame(fit); }
  ctx.onLive('doodle', (d) => S.scr && S.scr.paper && S.scr.paper.add(d));
}

// ---------------- sizing ----------------
// The drawing gets all the room that is left after the word, guess box and tools, so nothing needs scrolling. With the
// keyboard open "what can be seen" is only the part above it (visualViewport), and the screen is pinned to that part.
function fit() {
  const scr = S.scr, root = scr && scr.root;
  if (!root || !root.isConnected) return;
  const vv = window.visualViewport, full = window.innerHeight;
  const seen = vv && vv.scale < 1.05 ? vv.height : full, vw = window.innerWidth;
  const kb = full - seen > 120 || (document.activeElement === scr.input && seen < 420);
  const wide = vw > seen * 1.15 && vw >= 560;
  root.classList.toggle('kb', kb); root.classList.toggle('wide', wide); root.classList.toggle('fill', kb || wide);
  root.style.top = kb || wide ? `${vv ? Math.round(vv.offsetTop) : 0}px` : ''; root.style.height = kb || wide ? `${Math.floor(seen)}px` : '';
  const box = scr.box, px = parseFloat;
  let w, h;
  if (wide) { h = seen - 44; w = Math.min(h * W / H, vw * 0.64); }
  else {
    const cs = getComputedStyle(kb ? root : root.parentNode), g = px(getComputedStyle(root).rowGap) || 0;
    const wideAs = kb ? vw - 28 : root.clientWidth;
    h = seen - px(cs.paddingTop) - px(cs.paddingBottom) - scr.head.offsetHeight - scr.rest.offsetHeight - 2 * g - 18;
    w = Math.min(wideAs - 14, h * W / H);
  }
  w = Math.max(150, Math.floor(w)); h = Math.round(w * H / W);
  box.style.width = `${w}px`; box.style.height = `${h}px`;
}
let fitRaf = 0;
const refit = () => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(fit); };
window.addEventListener('resize', refit);
if (window.visualViewport) { window.visualViewport.addEventListener('resize', refit); window.visualViewport.addEventListener('scroll', refit); }

// ---------------- drawer ----------------
function flush(ctx) { if (S.scr && S.scr.flush) S.scr.flush(ctx); }

function buildDrawer(v0, ctx) {
  const h = S.papers.draw = S.papers.draw || new LivePaper();
  h.reset('draw'); // this phone is the one drawing, so it keeps its own strokes and only sends them
  const painter = h.p;
  let strokes = v0.strokes.map(s => ({ ...s, p: [...s.p] }));    // reload: adopt what the server already has
  let sent = strokes.map(s => s.p.length / 2);                   // points the server has per stroke
  painter.sync(strokes, false);
  S.nextId = Math.max(S.nextId, ...strokes.map(s => s.id + 1));
  let cur = null, timer = 0, undoSure = 0, sending = 0;
  const total = () => strokes.reduce((n, s) => n + s.p.length / 2, 0);
  const enqueue = (action) => { sending++; S.chain = S.chain.then(() => ctx.act(action)).catch(() => {}).then(() => { sending--; }); };
  // While one batch is on its way the next points wait and go together, so a slow network never builds up a queue.
  function push(force = true) {
    if (!force && sending) return;
    const segs = []; let n = 0;
    for (let i = 0; i < strokes.length && n < BATCH; i++) {
      const s = strokes[i], have = sent[i] || 0, tot = s.p.length / 2;
      if (tot <= have) continue;
      const take = Math.min(tot - have, BATCH - n);
      segs.push({ id: s.id, c: s.c, w: s.w, p: s.p.slice(have * 2, (have + take) * 2) });
      sent[i] = have + take; n += take;
    }
    if (segs.length) { enqueue({ type: 'draw', segs }); if (n >= BATCH) push(); }
  }
  const toPt = (e) => {
    const r = canvas.getBoundingClientRect();
    return [Math.round(Math.min(W, Math.max(0, (e.clientX - r.left) / r.width * W))), Math.round(Math.min(H, Math.max(0, (e.clientY - r.top) / r.height * H)))];
  };
  const canvas = h.c;
  if (S.off) S.off();
  function down(e) {
    if (cur || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (strokes.length >= MAX_STROKES || total() >= MAX_POINTS) { outOfInk(); return; }
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    const [x, y] = toPt(e);
    cur = { id: S.nextId++, c: S.color, w: S.size, p: [x, y] };
    strokes.push(cur); sent.push(0);
    painter.sync(strokes, false);
    if (!timer) timer = setInterval(() => push(false), SEND_MS);
  }
  function move(e) {
    if (!cur) return;
    e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of (evs.length ? evs : [e])) {
      const [x, y] = toPt(ev), n = cur.p.length;
      if (Math.abs(x - cur.p[n - 2]) + Math.abs(y - cur.p[n - 1]) < 5) continue;
      if (total() >= MAX_POINTS) { outOfInk(); up(); return; }
      cur.p.push(x, y);
    }
    painter.sync(strokes, false);
  }
  function up() {
    if (!cur) return;
    cur = null; clearInterval(timer); timer = 0; push(); refreshTools();
  }
  let warned = 0;
  function outOfInk() { if (Date.now() - warned > 3000) { warned = Date.now(); ctx.toast && ctx.toast('Out of ink! Undo or clear to keep drawing.'); } }
  const noMenu = (e) => e.preventDefault(), on = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, contextmenu: noMenu, touchmove: noMenu };
  for (const k of Object.keys(on)) canvas.addEventListener(k, on[k], { passive: false });
  S.off = () => { for (const k of Object.keys(on)) canvas.removeEventListener(k, on[k]); };

  const colorBtns = COLORS.map((c, i) => el('button', { class: 'dp-c', style: { background: c }, 'aria-label': `Colour ${i + 1}`, onclick: () => { S.color = i; refreshTools(); } }));
  const eraser = el('button', { class: 'dp-c eraser', onclick: () => { S.color = ERASER; refreshTools(); } }, 'Eraser');
  const thin = el('button', { class: 'dp-b', onclick: () => { S.size = 0; refreshTools(); } }, el('span', { class: 'dp-dot', style: { width: '8px', height: '8px' } }), 'Thin');
  const thick = el('button', { class: 'dp-b', onclick: () => { S.size = 1; refreshTools(); } }, el('span', { class: 'dp-dot', style: { width: '18px', height: '18px' } }), 'Thick');
  const undo = el('button', { class: 'dp-b', onclick: () => { if (cur || !strokes.length) return; push(); strokes.pop(); sent.pop(); painter.sync(strokes, false); enqueue({ type: 'undo' }); refreshTools(); } }, 'Undo');
  const clear = el('button', { class: 'dp-b', onclick: () => {
    if (cur || !strokes.length) return;
    if (!undoSure) { undoSure = setTimeout(() => { undoSure = 0; refreshTools(); }, 2200); refreshTools(); return; }
    clearTimeout(undoSure); undoSure = 0;
    strokes = []; sent = []; painter.sync(strokes, false); enqueue({ type: 'clear' }); refreshTools();
  } }, 'Clear');
  function refreshTools() {
    colorBtns.forEach((b, i) => b.classList.toggle('on', S.color === i));
    eraser.classList.toggle('on', S.color === ERASER);
    thin.classList.toggle('on', S.size === 0); thick.classList.toggle('on', S.size === 1);
    undo.disabled = !strokes.length; clear.disabled = !strokes.length;
    clear.textContent = undoSure ? 'Sure?' : 'Clear';
  }
  refreshTools();

  const wordEl = el('div', { class: 'dp-word' });
  const timeEl = el('div', { class: 'dd-timer dp-time' });
  const head = el('div', { class: 'dp-head' }, wordEl, timeEl), box = el('div', { class: 'dp-box dp-canvas' }, canvas);
  const rest = el('div', { class: 'dp-rest' },
    el('div', { class: 'dp-tools' }, colorBtns, eraser),
    el('div', { class: 'dp-row2' }, thin, thick, undo, clear),
    el('div', { class: 'sub', style: { textAlign: 'center', margin: 0 } }, 'Draw it! No letters or numbers.'));
  const root = el('div', { class: 'dp' }, head, box, rest);
  return {
    root, head, box, rest,
    flush() { clearInterval(timer); timer = 0; cur = null; push(); },
    update(v) {
      const shown = v.word || '';
      const t = `${shown.toUpperCase()}|${v.level}`;
      if (wordEl.dataset.t !== t) { wordEl.dataset.t = t; put(wordEl, el('small', {}, `Draw this${v.level ? ' · ' + v.level : ''}`), shown.toUpperCase()); }
      timeEl.dataset.ends = v.endsAt || 0;
    },
  };
}

// ---------------- guesser / watcher ----------------
function buildGuesser(v0, ctx, knows, watching = false) {
  const h = S.papers.guess = S.papers.guess || new LivePaper();
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const me = ctx.pid;
  const blanksEl = el('div', { class: 'dp-blanks' });
  const timeEl = el('div', { class: 'dd-timer dp-time' });
  const drawerEl = el('div', { class: 'dp-word', style: { fontSize: '20px', color: 'var(--cream)' } });
  const fbEl = el('div', { class: 'dp-fb' });
  const feedEl = el('div', { class: 'dp-feed' });
  const scoresEl = el('div', { class: 'wpc-row' });
  S.guess = ''; S.fb = null; S.fbSeq = -1;
  const input = el('input', { type: 'text', placeholder: 'Type your guess', maxlength: '40', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'send' });
  let pending = false;
  const go = () => {
    const text = input.value.trim();
    if (!text || pending) return;
    pending = true; input.value = '';
    ctx.act({ type: 'guess', text }).then(() => { S.fb = { kind: 'no', text: `Not "${text}". Keep trying!` }; }).catch(() => {}).finally(() => { pending = false; if (document.activeElement !== input) input.focus(); });
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  const btn = el('button', { class: 'btn', onclick: go }, 'Guess');
  const form = el('div', { class: 'dp-guess' }, input, btn);
  feedEl.classList.add('dp-extra'); scoresEl.classList.add('dp-extra');
  const head = el('div', { class: 'dp-head' }, drawerEl, timeEl), box = el('div', { class: 'dp-box' }, h.c);
  const rest = el('div', { class: 'dp-rest' }, blanksEl,
    watching ? el('div', { class: 'spect' }, "You're watching this game.") : form, fbEl, feedEl, scoresEl);
  const root = el('div', { class: 'dp' }, head, box, rest);
  input.addEventListener('focus', refit); input.addEventListener('blur', refit);
  let prevMask = null, key = {};
  const part = (n, k, fn) => { k = JSON.stringify(k); if (key[n] !== k) { key[n] = k; fn(); } };
  return {
    root, head, box, rest, input, paper: h,
    update(v) {
      h.adopt(v, ctx.gameKey);
      drawerEl.textContent = `${name(v.drawer)} is drawing`;
      timeEl.dataset.ends = v.endsAt || 0;
      part('blanks', [v.word, v.mask], () => {
        const fr = new Set();
        if (prevMask && v.mask) v.mask.forEach((c, i) => { if (c !== '_' && prevMask[i] === '_') fr.add(i); });
        prevMask = v.mask;
        const mask = v.word ? [...v.word] : v.mask;
        blanksEl.className = `dp-blanks${mask && mask.length > 11 ? ' long' : ''}`;
        put(blanksEl, blanks(mask, { open: !!v.word, fresh: fr }));
      });
      const got = v.got.includes(me);
      if (!watching) {
        form.style.display = got ? 'none' : '';
      }
      // private feedback
      let fb = null;
      if (got) fb = { kind: 'ok', text: `You got it! +${v.myPts || 0}. Shh, the others are still guessing.` };
      else if (v.close && v.close.n !== S.fbSeq) { S.fbSeq = v.close.n; S.fb = { kind: 'close', text: `So close! "${v.close.text}" is almost it.`, n: v.close.n }; sfx.chime(true); }
      if (!fb && S.fb) fb = S.fb;
      if (S.fb && S.fb.kind === 'close' && v.close && v.close.n < (v.feed[v.feed.length - 1]?.n || 0) && S.fb.n !== v.close.n) S.fb = null;
      fbEl.className = `dp-fb ${fb ? fb.kind : ''}`; fbEl.textContent = fb ? fb.text : '';
      part('feed', v.feed.length ? v.feed[v.feed.length - 1].n : 0, () => put(feedEl, v.feed.slice(-3).map(f => f.ok ? el('div', { class: 'ok' }, `✓ ${name(f.pid)} got it`) : el('div', {}, el('b', {}, name(f.pid)), `: ${f.text}`))));
      part('scores', [v.scores, v.current], () => put(scoresEl, scoreChips(v, ctx)));
    },
  };
}
