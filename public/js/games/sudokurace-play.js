// Sudoku Race — phone: 9x9 grid, number pad, pencil notes, highlights and conflict marks.
import { el, morph, sfx, fmtTime } from '../net.js';
import { CSS, PEERS, cellClass } from './sudokurace-common.js';

const css = CSS + `
.srp { display: flex; flex-direction: column; gap: 10px; }
.srp-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.srp-timer { flex: 0 0 96px; min-width: 96px; white-space: nowrap; font-family: var(--serif); font-size: 30px; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }
.srp-timer.low { color: #ff8a70; }
.srp-prog { flex: 1; min-width: 0; white-space: nowrap; display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: var(--mint); }
.srp-prog .bar { min-height: 0; height: 8px; border-radius: 4px; background: rgba(0,0,0,.35); overflow: hidden; }
.srp-prog .bar i { display: block; height: 100%; background: var(--gold); border-radius: 4px; transition: width .3s; }
.srp .sr-board { width: 100%; aspect-ratio: 1; touch-action: manipulation; }
.srp .sr-c { background: rgba(255,255,255,.04); font-family: var(--sans); font-size: 6.6vw; line-height: 1; font-weight: 600; color: var(--gold); -webkit-text-size-adjust: none; text-rendering: optimizeLegibility; cursor: pointer; }
@media (min-width: 450px) { .srp .sr-c { font-size: 29px; } }
.srp .sr-c.given { background: rgba(255,255,255,.12); color: var(--cream); font-weight: 800; }
.srp .sr-c.peer { background: rgba(var(--gold-rgb), .16); }
.srp .sr-c.given.peer { background: rgba(var(--gold-rgb), .24); }
.srp .sr-c.same { background: rgba(var(--gold-rgb), .38); }
.srp .sr-c.sel { background: var(--gold); color: var(--ink); }
.srp .sr-c.clash { color: #ff7b66; }
.srp .sr-c.sel.clash { color: #b3200c; }
.srp .sr-c.wrong, .srp .sr-c.lock { background: rgba(214,69,46,.5); color: #fff; }
.srp .sr-c.lock .secs { position: absolute; right: 2px; bottom: 1px; font-size: 10px; font-weight: 700; }
.srp .sr-notes { position: absolute; inset: 1px; display: grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(3, 1fr); font-size: 2.6vw; font-weight: 600; color: var(--mint); text-align: center; line-height: 1; }
@media (min-width: 450px) { .srp .sr-notes { font-size: 11px; } }
.srp .sr-notes b { display: flex; align-items: center; justify-content: center; font-weight: 600; }
.srp .sr-c.sel .sr-notes { color: var(--ink); }
.srp-pad { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
.srp-key { position: relative; height: 54px; border-radius: 12px; border: 0; background: var(--cream); color: var(--ink); font-family: var(--sans); font-size: 28px; font-weight: 700; line-height: 1; padding: 0; cursor: pointer; box-shadow: 0 3px 0 rgba(0,0,0,.35); -webkit-tap-highlight-color: transparent; }
.srp-key:active { transform: translateY(2px); box-shadow: 0 1px 0 rgba(0,0,0,.35); }
.srp-key small { position: absolute; right: 6px; top: 4px; font-size: 12px; font-weight: 700; color: var(--ink-soft); }
.srp-key.zero { opacity: .35; }
.srp-key.fn { font-size: 15px; font-weight: 700; background: var(--panel); color: var(--cream); box-shadow: none; border: 1px solid var(--line); }
.srp-key.fn.on { background: var(--gold); color: var(--ink); }
.srp-key.wide { grid-column: span 2; }
.srp-key.full { grid-column: span 5; }
.srp-key:disabled { opacity: .35; }
.srp-msg { text-align: center; font-weight: 700; font-size: 15px; height: 40px; line-height: 20px; overflow: hidden; }
.srp-msg.bad { color: #ff9a86; } .srp-msg.good { color: #8fe0ae; }
.srp-ready { text-align: center; padding: 40px 0; }
.srp-ready .n { font-family: var(--serif); font-size: 120px; font-weight: 700; line-height: 1; }
.srp-done { background: var(--gold); color: var(--ink); border-radius: 14px; padding: 12px 14px; font-weight: 800; text-align: center; font-size: 18px; }
@media (min-width: 0px) { .srp .sr-c { background: transparent; color: #2c4a86; font-family: 'Zilla Slab', var(--serif), serif; font-weight: 500; } .srp .sr-c.given { background: rgba(26,26,26,.09); color: #111; font-weight: 700; } .srp .sr-c.peer { background: rgba(var(--gold-rgb), .28); } .srp .sr-c.given.peer { background: rgba(var(--gold-rgb), .38); } .srp .sr-c.same { background: rgba(var(--gold-rgb), .6); } .srp .sr-c.sel { background: var(--gold); color: var(--ink); } .srp .sr-c.clash { color: #c4301c; } .srp .sr-c.wrong, .srp .sr-c.lock { background: rgba(214,69,46,.7); color: #fff; } .srp .sr-notes { color: #5a6580; } .srp .sr-c.sel .sr-notes { color: var(--ink); } }

.srp { flex: 1 1 0; min-height: 0; gap: 6px; }
.srp > * { flex-shrink: 0; }
.srp-timer { flex-basis: 76px; min-width: 76px; font-size: 26px; }
.srp-msg { height: 18px; line-height: 18px; font-size: 13px; white-space: nowrap; text-overflow: ellipsis; }
.srp-done { padding: 6px 10px; font-size: 16px; }
.srp .sr-board { align-self: center; box-sizing: border-box; width: 100%; max-width: min(100%, calc(var(--vh, 100vh) - 244px)); }
.srp .srp-pad { grid-template-columns: repeat(9, minmax(0, 1fr)); gap: 4px; margin-top: 2px; }
.srp-key { height: 46px; min-height: 0; margin: 0; min-width: 0; border-radius: 6px; font-size: 24px; font-family: 'Zilla Slab', var(--serif), serif; }
.srp-key small { position: static; display: block; font-size: 13px; line-height: 13px; }
.srp-key.fn { grid-column: span 3; height: 40px; font-family: var(--sans); font-size: 14px; }
.srp-key.fn.half { grid-column: span 3; }
@media (min-height: 800px) { .srp-key { height: 58px; font-size: 28px; } .srp-key.fn { height: 46px; } .srp .sr-board { max-width: min(100%, calc(var(--vh, 100vh) - 260px)); } }
.srp.over { flex: none; }
`;
function ensureCss() { if (!document.getElementById('sr-play-css')) document.head.append(el('style', { id: 'sr-play-css' }, css)); }

const S = { round: null, sel: -1, pencil: false, notes: {}, fbSeq: 0, msg: null, timer: null, finSeen: false };
let last = null;
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

function send(action) {
  const { ctx } = last;
  return ctx.act(action).catch(e => ctx.toast(e.message));
}

function clashes(grid) {
  const bad = new Set();
  for (let i = 0; i < 81; i++) {
    if (!grid[i]) continue;
    for (const j of PEERS[i]) if (grid[j] === grid[i]) { bad.add(i); break; }
  }
  return bad;
}

function press(d) {
  sfx.tick();
  const { v, ctx } = last;
  const i = S.sel;
  if (i < 0) { ctx.toast('Tap a square first'); return; }
  if (v.puzzle[i]) return;
  if (S.pencil) {
    if (v.grid[i]) return;
    const m = S.notes[i] || 0, b = 1 << d;
    S.notes[i] = m & b ? m & ~b : m | b;
    ctx.rerender();
    return;
  }
  if (v.grid[i] === d) return;
  send({ type: 'set', cell: i, digit: d });
  delete S.notes[i];
  for (const j of PEERS[i]) if (S.notes[j]) S.notes[j] &= ~(1 << d);
}

export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  const now = ctx.now();
  const playing = v.order.includes(ctx.pid) && !!v.grid;
  if (S.round !== v.endsAt) { S.round = v.endsAt; S.sel = -1; S.pencil = false; S.notes = {}; S.fbSeq = 0; S.msg = null; S.finSeen = false; }
  clearTimeout(S.timer);
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Sudoku Race'), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.difficulty));
  const P = ctx.players, name = id => P.get(id)?.name || '?';

  if (now < v.startsAt) {
    S.timer = setTimeout(() => ctx.rerender(), v.startsAt - now + 30);
    morph(app, header, el('div', { class: 'srp-ready' }, el('div', { class: 'n', 'data-ends': String(v.startsAt), 'data-fmt': 's' }, ''),
      el('div', { class: 'sub', style: { fontSize: '18px' } }, playing ? 'Same puzzle for everyone. First to fill it correctly wins!' : 'Race starting — you are watching.')));
    return;
  }
  if (!playing) {
    morph(app, header, el('div', { class: 'spect' }, v.finished ? 'Race over.' : "You're watching this race. Look at the TV!"), ...(v.finished ? endButtons(ctx, v) : []));
    return;
  }

  // Feedback for our last move.
  const f = v.feedback;
  if (f && f.seq !== S.fbSeq) {
    S.fbSeq = f.seq;
    const m = {
      wrong: ['Not that one — square locked for 5s', 'bad'], locked: ['Still locked — wait a moment', 'bad'], ok: [null],
      wrongs: [`${f.count} wrong square${f.count === 1 ? '' : 's'} marked in red`, 'bad'], allgood: ['Everything so far is right!', 'good'],
    }[f.result];
    if (f.result === 'wrong') { try { navigator.vibrate?.(70); } catch {} sfx.chime(false); }
    else if (f.result === 'allgood') sfx.chime(true);
    S.msg = m && m[0] ? { text: m[0], kind: m[1], until: Date.now() + 2200 } : null;
    if (S.msg) S.timer = setTimeout(() => ctx.rerender(), 2300);
  }
  const mine = v.myFinish != null;
  if (mine && !S.finSeen) { S.finSeen = true; sfx.chime(true); try { navigator.vibrate?.([30, 40, 30]); } catch {} }

  const grid = v.grid, sel = S.sel;
  const bad = clashes(grid);
  const wrong = new Set(v.wrong || []);
  const nowS = ctx.now();
  const locks = v.locks || {};
  const selDigit = sel >= 0 ? grid[sel] : 0;
  const peerSet = sel >= 0 ? new Set(PEERS[sel]) : new Set();
  let nextUnlock = 0;

  const cells = grid.map((d, i) => {
    const given = !!v.puzzle[i];
    const until = locks[i] || 0;
    const locked = !d && until > nowS;
    if (locked) nextUnlock = nextUnlock ? Math.min(nextUnlock, until) : until;
    const cls = [cellClass(i), given ? 'given' : '', i === sel ? 'sel' : '', i !== sel && peerSet.has(i) ? 'peer' : '',
      i !== sel && selDigit && d === selDigit ? 'same' : '', bad.has(i) && !given ? 'clash' : '', bad.has(i) && given ? 'clash' : '',
      wrong.has(i) ? 'wrong' : '', locked ? 'lock' : ''].filter(Boolean).join(' ');
    let inner = null;
    if (d) inner = String(d);
    else if (S.notes[i]) inner = el('span', { class: 'sr-notes' }, [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => el('b', {}, S.notes[i] & (1 << n) ? String(n) : '')));
    return el('div', { class: cls, 'data-i': String(i), onclick: () => { sfx.tick(); S.sel = i === S.sel ? -1 : i; ctx.rerender(); } },
      inner, locked ? el('span', { class: 'secs' }, String(Math.ceil((until - nowS) / 1000))) : null);
  });
  if (nextUnlock) S.timer = setTimeout(() => ctx.rerender(), Math.min(1000, nextUnlock - nowS + 30));

  const counts = new Array(10).fill(0);
  grid.forEach(d => { if (d) counts[d]++; });
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => el('button', { class: `srp-key${counts[d] >= 9 ? ' zero' : ''}`, 'aria-label': String(d), onclick: () => press(d) }, String(d), el('small', {}, String(Math.max(0, 9 - counts[d])))));
  const erase = el('button', { class: 'srp-key fn', onclick: () => {
    sfx.flip();
    if (sel < 0 || v.puzzle[sel]) return;
    if (S.pencil || !grid[sel]) { delete S.notes[sel]; ctx.rerender(); } else send({ type: 'erase', cell: sel });
  } }, 'Erase');
  const pencil = el('button', { class: `srp-key fn${S.pencil ? ' on' : ''}`, onclick: () => { sfx.tick(); S.pencil = !S.pencil; ctx.rerender(); } }, S.pencil ? 'Notes: ON' : 'Notes: off');
  const check = v.mode === 'check' ? el('button', { class: 'srp-key fn', onclick: () => { sfx.tick(); send({ type: 'check' }); } }, 'Check grid') : null;

  const pr = grid.reduce((a, d, i) => a + (!v.puzzle[i] && d ? 1 : 0), 0);
  const msg = S.msg && Date.now() < S.msg.until ? S.msg : null;

  const play = el('div', { class: `srp${v.finished ? ' over' : ''}` },
    el('div', { class: 'srp-top' },
      el('div', { class: 'srp-timer', 'data-ends': String(v.endsAt) }, ''),
      el('div', { class: 'srp-prog' }, el('span', {}, `${pr} / ${v.goal} squares`), el('div', { class: 'bar' }, el('i', { style: { width: `${Math.round(pr / v.goal * 100)}%` } })))),
    mine ? el('div', { class: 'srp-done' }, `You finished ${ORD[v.finishOrder.indexOf(ctx.pid)] || ''} in ${fmtTime(v.myFinish - v.startsAt)}!`) : el('div', { class: `srp-msg ${msg ? msg.kind : ''}` }, msg ? msg.text : v.mode === 'now' ? 'Wrong digits lock a square for 5 seconds' : 'Mistakes show only when you check'),
    el('div', { class: 'sr-board' }, cells),
    !mine && !v.finished ? el('div', { class: 'srp-pad' }, keys, erase, pencil, check || el('span', {})) : null);
  if (!v.finished) { morph(app, el('div', { class: 'onescreen' }, header, play)); return; }
  morph(app, header, play, el('div', { class: 'panel' }, v.results.map((x, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
    el('span', { class: 'swatch', style: { background: P.get(x.id)?.color } }), el('span', {}, name(x.id)),
    el('b', { style: { marginLeft: 'auto' } }, x.label)))), ...endButtons(ctx, v));
}

function endButtons(ctx, v) {
  return [
    el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'sudokurace', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
    el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'),
  ];
}
