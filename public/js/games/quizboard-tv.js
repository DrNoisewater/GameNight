// Quiz Board — TV. Shows the board, the clue in play and the scores.
// Players on this screen pick and answer with mouse, keyboard or controller,
// and buzz with Space / Enter (keyboard) or A (controller).
import { el, morph } from '../net.js';

const css = `
.qbt { display: flex; flex-direction: column; height: 100%; gap: 16px; }
.qbt-top { display: flex; align-items: baseline; gap: 16px; }
.qbt-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); }
.qbt-round { font-size: 17px; color: var(--mint); }
.qbt-top .keyhint { margin-left: auto; }
.qbt-stage { position: relative; flex: 1; min-height: 0; }
.qbt-board { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(6, 1fr); grid-template-rows: 78px repeat(5, 1fr); gap: 10px; }
.qbt-cat { display: flex; align-items: center; justify-content: center; text-align: center; padding: 6px 10px; border-radius: 14px; background: rgba(var(--gold-rgb), .1); box-shadow: inset 0 0 0 1px rgba(var(--gold-rgb), .28); font-family: var(--serif); font-weight: 800; font-size: 19px; line-height: 1.15; color: var(--cream); text-transform: uppercase; letter-spacing: .02em; }
.qbt-cell { border: none; border-radius: 14px; background: var(--panel); box-shadow: inset 0 0 0 1px var(--line); color: var(--gold); font-family: var(--serif); font-weight: 800; font-size: 40px; letter-spacing: -.02em; display: flex; align-items: center; justify-content: center; transition: transform .12s, background .12s, box-shadow .12s; cursor: default; }
.qbt-cell.can { cursor: pointer; }
.qbt-cell.can:hover, .qbt-cell.nav-focus { transform: scale(1.04); background: rgba(var(--gold-rgb), .16); box-shadow: inset 0 0 0 2px var(--gold); }
.qbt-cell.used { background: transparent; box-shadow: inset 0 0 0 1px rgba(255,255,255,.04); color: transparent; }
.qbt-cell.hot { background: var(--gold); color: var(--on-accent); }

.qbt-clue { position: absolute; inset: 0; border-radius: 22px; background: radial-gradient(120% 100% at 50% 0%, #1f5240, #0d2a20 70%); box-shadow: inset 0 0 0 1px rgba(255,255,255,.1), 0 30px 60px rgba(0,0,0,.4); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 26px; padding: 36px 60px; text-align: center; }
.qbt-clue.zoom { animation: qbzoom .35s cubic-bezier(.2,.8,.3,1); }
@keyframes qbzoom { from { transform: scale(.86); opacity: 0; } }
.qbt-tag { display: flex; gap: 12px; align-items: center; font-size: 15px; font-weight: 700; letter-spacing: 1.8px; text-transform: uppercase; color: var(--mint); }
.qbt-tag b { color: var(--gold); font-family: var(--serif); font-size: 22px; letter-spacing: 0; }
.qbt-q { font-family: var(--serif); font-weight: 700; font-size: 46px; line-height: 1.18; max-width: 1150px; letter-spacing: -.02em; }
.qbt-dd { font-family: var(--serif); font-weight: 800; font-size: 96px; color: var(--gold); letter-spacing: -.03em; line-height: 1; text-shadow: 0 10px 40px rgba(var(--gold-rgb), .35); animation: qbpulse 1.2s ease-in-out infinite alternate; }
@keyframes qbpulse { to { transform: scale(1.05); } }
.qbt-status { font-size: 22px; font-weight: 600; color: var(--mint); height: 36px; flex-shrink: 0; white-space: nowrap; display: flex; align-items: center; justify-content: center; gap: 12px; }
.qbt-status.open { color: var(--gold); font-family: var(--serif); font-weight: 800; font-size: 30px; animation: qbpulse .6s ease-in-out infinite alternate; }
.qbt-status .sw { width: 16px; height: 16px; border-radius: 50%; }
.qbt-status.good { color: #7fe0a6; font-family: var(--serif); font-weight: 800; font-size: 30px; }
.qbt-status.bad { color: #ff8a73; font-family: var(--serif); font-weight: 800; font-size: 30px; }
.qbt-bar { width: 520px; height: 6px; border-radius: 3px; background: rgba(255,255,255,.1); overflow: hidden; }
.qbt-bar i { display: block; height: 100%; background: var(--gold); border-radius: 3px; transform-origin: left; animation: qbbar linear forwards; }
@keyframes qbbar { from { transform: scaleX(1); } to { transform: scaleX(0); } }
.qbt-choices { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; width: 100%; max-width: 1100px; }
.qbt-ch { display: flex; align-items: center; gap: 16px; text-align: left; border: none; border-radius: 16px; padding: 16px 20px; background: rgba(255,255,255,.07); box-shadow: inset 0 0 0 1px var(--line); color: var(--cream); font-size: 24px; font-weight: 600; transition: transform .12s, background .2s; }
.qbt-ch .k { width: 38px; height: 38px; flex-shrink: 0; border-radius: 10px; background: rgba(var(--gold-rgb), .14); color: var(--gold); font-family: var(--serif); font-weight: 800; display: flex; align-items: center; justify-content: center; font-size: 20px; }
.qbt-ch.can { cursor: pointer; } .qbt-ch.can:hover, .qbt-ch.nav-focus { background: rgba(var(--gold-rgb), .16); box-shadow: inset 0 0 0 2px var(--gold); }
.qbt-ch.right { background: #2f9e62; box-shadow: 0 10px 30px rgba(47,158,98,.4); color: #fff; } .qbt-ch.right .k { background: rgba(255,255,255,.25); color: #fff; }
.qbt-ch.wrong { background: rgba(224,86,58,.35); box-shadow: inset 0 0 0 2px #e0563a; }
.qbt-ch.dim { opacity: .35; }
.qbt-buzzers { min-height: 46px; display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
.qbt-buzzers .btn { padding: 10px 18px; font-size: 16px; }
.qbt-wager { display: flex; flex-direction: column; align-items: center; gap: 14px; }
.qbt-wager .amt { font-family: var(--serif); font-size: 64px; font-weight: 800; letter-spacing: -.03em; }
.qbt-wager .row { display: flex; gap: 10px; }
.qbt-wager .btn { padding: 12px 18px; font-size: 17px; }
.qbt-fl { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
.qbt-fl span { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; background: rgba(255,255,255,.07); box-shadow: inset 0 0 0 1px var(--line); font-weight: 600; font-size: 17px; }
.qbt-fl span.done { background: rgba(47,158,98,.25); box-shadow: inset 0 0 0 1px rgba(127,224,166,.5); }
.qbt-res { display: grid; grid-template-columns: auto 1fr auto auto; gap: 10px 22px; align-items: center; font-size: 22px; min-width: 760px; text-align: left; }
.qbt-res .nm { font-weight: 700; display: flex; align-items: center; gap: 10px; }
.qbt-res .d { font-family: var(--serif); font-weight: 800; } .qbt-res .d.up { color: #7fe0a6; } .qbt-res .d.down { color: #ff8a73; }
.qbt-res .tot { font-family: var(--serif); font-weight: 800; font-size: 28px; }

.qbt-scores { display: flex; gap: 10px; }
.qbt-p { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; background: var(--panel); box-shadow: inset 0 0 0 1px var(--line); border-radius: 16px; padding: 12px 16px; position: relative; transition: background .2s, box-shadow .2s, opacity .2s; }
.qbt-p .sw { width: 14px; height: 14px; border-radius: 50%; flex-shrink: 0; }
.qbt-p .nm { font-weight: 700; font-size: 18px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.qbt-p .sc { font-family: var(--serif); font-weight: 800; font-size: 28px; font-variant-numeric: tabular-nums; }
.qbt-p .sc.neg { color: #ff8a73; }
.qbt-p .tag { position: absolute; top: -9px; left: 14px; font-size: 10.5px; font-weight: 800; letter-spacing: 1.2px; text-transform: uppercase; padding: 2px 8px; border-radius: 999px; background: var(--gold); color: var(--on-accent); }
.qbt-p.pick { box-shadow: inset 0 0 0 2px rgba(var(--gold-rgb), .7); }
.qbt-p.ans { background: var(--ivory); color: var(--ink); box-shadow: 0 0 0 3px var(--gold), 0 10px 30px rgba(var(--gold-rgb), .3); }
.qbt-p.ans .sc.neg { color: #c2412a; }
.qbt-p.out { opacity: .45; }
/* personality: classic TV quiz board, royal blue + gold Anton, podium nameplates */
.qbt-title { font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; letter-spacing: 3px; text-transform: uppercase; color: #ffd24a; text-shadow: 0 3px 0 #06128a; }
.qbt-cat { background: linear-gradient(#2a3fd0, #0b1a9a); box-shadow: inset 0 0 0 2px #0a1478, inset 0 2px 0 rgba(255,255,255,.25); border-radius: 6px; color: #fff; font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; text-transform: uppercase; letter-spacing: 1px; }
.qbt-cell { background: linear-gradient(#1f35c8, #0a1480); box-shadow: inset 0 0 0 3px #050c5e, inset 0 3px 0 rgba(255,255,255,.2), 0 4px 0 #030848; border-radius: 6px; color: #ffd24a; font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; font-size: 52px; letter-spacing: 1px; text-shadow: 0 3px 0 rgba(0,0,30,.6); }
.qbt-cell.can:hover, .qbt-cell.nav-focus { background: linear-gradient(#3a52f0, #1a2ab0); box-shadow: inset 0 0 0 3px #ffd24a, 0 4px 0 #030848; }
.qbt-cell.used { background: #050a50; box-shadow: inset 0 0 0 2px #030848; }
.qbt-cell.hot { background: #ffd24a; color: #0a1480; text-shadow: none; }
.qbt-clue { background: radial-gradient(120% 100% at 50% 0%, #2a40d8, #070f78 75%); border-radius: 10px; box-shadow: inset 0 0 0 6px #050c5e, inset 0 0 0 8px #ffd24a, 0 30px 60px rgba(0,0,0,.5); }
.qbt-q { font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; text-transform: uppercase; letter-spacing: .02em; text-shadow: 0 4px 0 rgba(0,0,40,.6); line-height: 1.25; }
.qbt-dd { font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; }
.qbt-tag b { font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; color: #ffd24a; }
.qbt-ch { background: linear-gradient(#1f35c8, #0a1480); box-shadow: inset 0 0 0 2px #050c5e; border-radius: 8px; color: #fff; }
.qbt-ch .k { background: #ffd24a; color: #0a1480; font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; border-radius: 50%; }
.qbt-p { background: linear-gradient(#2a3fd0, #0b1a9a); box-shadow: inset 0 0 0 2px #050c5e, inset 0 2px 0 rgba(255,255,255,.2), 0 4px 0 #030848; border-radius: 6px 6px 0 0; border-bottom: 4px solid #ffd24a; }
.qbt-p .sc { font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; background: #02073c; color: #fff; border-radius: 4px; padding: 2px 10px; letter-spacing: 1px; }
.qbt-p .sc.neg { color: #ff8a73; }
.qbt-p.ans { background: linear-gradient(#fff3c0, #ffd24a); color: #0a1480; }
.qbt-p.ans .sc { background: #0a1480; color: #ffd24a; }
.qbt-p .tag { background: #ffd24a; color: #0a1480; }
`;
function ensureCss() { if (!document.getElementById('qb-tv-css')) document.head.append(el('style', { id: 'qb-tv-css' }, css)); }

const LETTERS = ['A', 'B', 'C', 'D'];
const S = { seq: null, focusFor: null, wager: null, wagerKey: null, clueKey: null };
const fmt = (n) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString();

// Which local seat (if any) may act on the TV right now.
function localActor(v, seats) {
  const isLocal = (id) => !!seats[id];
  if (v.phase === 'pick' || v.phase === 'wager') return isLocal(v.chooser) ? v.chooser : null;
  if (v.phase === 'answer') return isLocal(v.answerer) ? v.answerer : null;
  if (v.phase === 'fwager') return v.final.finalists.find(id => isLocal(id) && !v.final.wagered.includes(id)) || null;
  if (v.phase === 'fanswer') return v.final.finalists.find(id => isLocal(id) && !v.final.answered.includes(id)) || null;
  return null;
}
const matches = (seat, source) => seat && (source === 'kb' ? seat.input === 'keyboard' : seat.pad === source);

export function canSteer(v, seats, source) {
  const id = localActor(v, seats);
  return !!id && matches(seats[id], source);
}
// Buzzing: any local seat's controller (A) or the keyboard (Space / Enter).
export function onIntent(source, k, v, ctx) {
  if (k !== 'ok' || !['buzz', 'read'].includes(v.phase)) return false;
  const id = v.order.find(pid => matches(ctx.seats[pid], source) && !v.locked.includes(pid));
  if (!id) return false;
  ctx.actAs(id, { type: 'buzz' }).catch(() => {});
  return true;
}
export function onKey(e, v, ctx) {
  if ((e.key === ' ' || e.key === 'Enter') && ['buzz', 'read'].includes(v.phase)) return onIntent('kb', 'ok', v, ctx);
  const n = '1234'.indexOf(e.key);
  if (n >= 0) {
    const id = localActor(v, ctx.seats);
    if (id && ctx.seats[id].input === 'keyboard') {
      if (v.phase === 'answer') { ctx.actAs(id, { type: 'answer', choice: n }).catch(() => {}); return true; }
      if (v.phase === 'fanswer') { ctx.actAs(id, { type: 'final', choice: n }).catch(() => {}); return true; }
    }
  }
  return false;
}
export const resultsBehind = true;

function bar(v, ctx) {
  const ms = Math.max(0, (v.ends || 0) - ctx.now());
  return el('div', { class: 'qbt-bar' }, el('i', { 'data-k': String(ms), style: { animationDuration: `${ms}ms` } }));
}

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = (id) => P.get(id)?.name || '?';
  const color = (id) => P.get(id)?.color || '#888';
  const actor = localActor(v, ctx.seats);

  // Sounds for new events.
  if (v.event && S.seq !== v.event.seq) {
    if (S.seq !== null) ({ buzz: () => ctx.sfx.tick(), right: () => ctx.sfx.chime(), wrong: () => ctx.sfx.chime(false), dd: () => ctx.sfx.rattle(), round: () => ctx.sfx.chime(), timeout: () => ctx.sfx.chime(false) }[v.event.kind] || (() => {}))();
    S.seq = v.event.seq;
  }
  // Hand focus to a local player when it becomes their move.
  const focusKey = actor ? `${v.phase}:${v.seq}:${actor}` : null;
  if (focusKey && S.focusFor !== focusKey) {
    S.focusFor = focusKey;
    const first = v.phase === 'pick' ? (() => { for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) if (!v.board[c].clues[r].used) return `q:${c}:${r}`; })()
      : v.phase === 'answer' || v.phase === 'fanswer' ? 'ch:0' : 'wg:lock';
    if (ctx.seats[actor]?.input !== 'keyboard' || v.phase !== 'pick') setTimeout(() => window.gnTv?.focus(first), 0);
  }

  // ---- Board
  const picking = v.phase === 'pick' && actor;
  const cells = [];
  v.board.forEach((c, ci) => cells.push(el('div', { class: 'qbt-cat', style: { gridColumn: ci + 1, gridRow: 1 } }, c.name)));
  v.board.forEach((c, ci) => c.clues.forEach((x, r) => {
    const hot = v.clue && v.clue.c === ci && v.clue.r === r && v.phase !== 'pick';
    const can = picking && !x.used;
    cells.push(el('button', {
      class: `qbt-cell${x.used && !hot ? ' used' : ''}${can ? ' can' : ''}${hot ? ' hot' : ''}`,
      style: { gridColumn: ci + 1, gridRow: r + 2 }, disabled: !can, 'data-nav': can ? `q:${ci}:${r}` : null,
      onclick: can ? () => ctx.actAs(actor, { type: 'pick', c: ci, r }).catch(() => {}) : null,
    }, x.v));
  }));
  const board = el('div', { class: 'qbt-board' }, cells);

  // ---- Clue card
  let card = null;
  const c = v.clue;
  const choiceButtons = (choices, { answer = null, picked = null, act = null } = {}) => el('div', { class: 'qbt-choices' },
    choices.map((t, i) => {
      const cls = answer == null ? (act ? ' can' : '') : i === answer ? ' right' : i === picked ? ' wrong' : ' dim';
      return el('button', { class: `qbt-ch${cls}`, disabled: !act, 'data-nav': act ? `ch:${i}` : null, onclick: act ? () => act(i) : null },
        el('span', { class: 'k' }, LETTERS[i]), t);
    }));
  const earlyNote = () => {
    const t = ctx.now();
    const ids = Object.keys(v.early || {}).filter(id => v.early[id] > t);
    if (ids.length) setTimeout(() => window.gnTv?.rerender(), Math.max(...ids.map(id => v.early[id])) - t + 40);
    return ids.length ? el('div', { class: 'qbt-status bad' }, `${ids.map(name).join(', ')}: too early, locked out for a moment`) : el('div', { class: 'qbt-status', style: { visibility: 'hidden' } }, ' ');
  };
  const localBuzzers = () => {
    const locals = v.order.filter(id => ctx.seats[id] && !v.locked.includes(id));
    if (!v.order.some(id => ctx.seats[id])) return null;   // nobody plays on this screen: no buzzer row at all
    return el('div', { class: 'qbt-buzzers' }, locals.map(id => el('button', { class: 'btn ghost', onclick: () => ctx.actAs(id, { type: 'buzz' }).catch(() => {}) },
      `${name(id)}: ${ctx.seats[id].input === 'gamepad' ? 'press A' : 'Space'} to buzz`)));
  };

  if (c && ['read', 'buzz', 'answer', 'reveal', 'wager', 'ddread'].includes(v.phase)) {
    const tag = el('div', { class: 'qbt-tag' }, c.cat, el('b', {}, c.dd && v.wager != null ? `Wager ${fmt(v.wager)}` : fmt(c.v)));
    let body = [];
    if (v.phase === 'wager') {
      const max = Math.max(v.scores[v.chooser], 500 * v.round);
      const key = `${v.seq}`;
      if (S.wagerKey !== key) { S.wagerKey = key; S.wager = Math.min(max, Math.max(5, Math.round(max / 2 / 100) * 100)); }
      body = [el('div', { class: 'qbt-dd' }, 'Daily double!'),
        el('div', { class: 'qbt-status' }, el('span', { class: 'sw', style: { background: color(v.chooser) } }), `${name(v.chooser)} is placing a wager · up to ${fmt(max)}`),
        actor ? wagerControls(max, 5, (w) => ctx.actAs(actor, { type: 'wager', amount: w }).catch(() => {})) : bar(v, ctx)];
    } else {
      body.push(el('div', { class: 'qbt-q' }, c.q));
      if (v.phase === 'read' || v.phase === 'ddread') {
        const msg = v.phase === 'ddread' ? `${name(v.chooser)} answers this one alone`
          : v.reopen && v.lastWrong ? `${name(v.lastWrong.id)} missed. Buzzers reopen in`
          : 'Read the clue… buzzers open in';
        body.push(el('div', { class: 'qbt-status' }, msg, v.phase === 'ddread' ? null : el('b', { 'data-ends': String(v.ends), 'data-fmt': 's', style: { color: 'var(--gold)', fontSize: '1.3em' } }, '')), bar(v, ctx), earlyNote());
        if (v.phase === 'read') body.push(localBuzzers());
      } else if (v.phase === 'buzz') {
        body.push(el('div', { class: 'qbt-status open' }, v.lastWrong ? `BUZZ! ${name(v.lastWrong.id)} missed. Anyone else?` : 'BUZZ! First in answers'), bar(v, ctx), earlyNote(), localBuzzers());
      } else if (v.phase === 'answer') {
        if (ctx.now() < (v.openAt || 0)) setTimeout(() => window.gnTv?.rerender(), (v.openAt - ctx.now()) + 40);
        body.push(el('div', { class: 'qbt-status' }, el('span', { class: 'sw', style: { background: color(v.answerer) } }),
          `${name(v.answerer)} buzzed in!`, el('span', { 'data-ends': String(v.ends), 'data-fmt': 's', style: { color: 'var(--gold)', fontWeight: 800 } }, '')),
          choiceButtons(c.choices, { act: actor ? (i) => ctx.actAs(actor, { type: 'answer', choice: i }).catch(() => {}) : null }));
      } else if (v.phase === 'reveal') {
        const o = c.outcome || {};
        const status = o.ok ? el('div', { class: 'qbt-status good' }, `${name(o.id)} is right! +${fmt(o.delta)}`)
          : o.id ? el('div', { class: 'qbt-status bad' }, `${name(o.id)} missed it · ${fmt(o.delta)}`)
          : el('div', { class: 'qbt-status' }, 'Nobody got it.');
        body.push(status, el('div', { class: 'qbt-status' }, `Correct answer: ${LETTERS[c.answer]} · ${c.choices[c.answer]}`), choiceButtons(c.choices, { answer: c.answer, picked: o.id && !o.ok ? o.choice : (v.lastWrong?.choice ?? null) }));
      }
    }
    const ck = `c:${v.round}:${c.c}:${c.r}`;
    card = el('div', { class: `qbt-clue${S.clueKey !== ck ? ' zoom' : ''}` }, tag, ...body);
    S.clueKey = ck;
  }

  // ---- Final round
  if (v.final && ['fwager', 'fanswer', 'freveal', 'done'].includes(v.phase)) {
    const f = v.final;
    const chips = (doneList) => el('div', { class: 'qbt-fl' }, f.finalists.map(id => el('span', { class: doneList.includes(id) ? 'done' : '' },
      el('span', { class: 'swatch', style: { background: color(id), width: '12px', height: '12px' } }), name(id), doneList.includes(id) ? ' ✓' : '')));
    const tag = el('div', { class: 'qbt-tag' }, 'Final round', el('b', {}, f.cat));
    let body;
    if (v.phase === 'fwager') {
      const key = `f:${actor}`;
      if (actor && S.wagerKey !== key) { S.wagerKey = key; S.wager = Math.round(v.scores[actor] / 2); }
      body = [el('div', { class: 'qbt-dd', style: { fontSize: '76px' } }, f.cat),
        el('div', { class: 'qbt-status' }, 'Everyone with points wagers in secret. Wager on your phone.'),
        actor ? [el('div', { class: 'qbt-status' }, `${name(actor)}, set your wager (others look away)`), wagerControls(v.scores[actor], 0, (w) => ctx.actAs(actor, { type: 'wager', amount: w }).catch(() => {}))] : bar(v, ctx),
        chips(f.wagered)];
    } else if (v.phase === 'fanswer') {
      body = [el('div', { class: 'qbt-q' }, f.q),
        actor ? el('div', { class: 'qbt-status open' }, `${name(actor)}: pick your answer`) : el('div', { class: 'qbt-status' }, 'Lock in your answer on your phone', el('span', { 'data-ends': String(v.ends), 'data-fmt': 's', style: { color: 'var(--gold)', fontWeight: 800 } }, '')),
        choiceButtons(f.choices, { act: actor ? (i) => ctx.actAs(actor, { type: 'final', choice: i }).catch(() => {}) : null }),
        chips(f.answered)];
    } else {
      body = [el('div', { class: 'qbt-q', style: { fontSize: '36px' } }, f.q),
        el('div', { class: 'qbt-status good' }, `The answer: ${f.choices[f.answer]}`),
        el('div', { class: 'qbt-res' }, (f.results || []).flatMap(r => [
          el('span', { class: 'nm' }, el('span', { class: 'swatch', style: { background: color(r.id) } }), name(r.id)),
          el('span', { style: { color: 'var(--mint)' } }, r.choice == null ? 'No answer' : `${LETTERS[r.choice]} · ${f.choices[r.choice]}`),
          el('span', { class: `d ${r.ok ? 'up' : 'down'}` }, `${r.ok ? '+' : '−'}${fmt(r.wager)}`),
          el('span', { class: 'tot' }, fmt(v.scores[r.id]))]))];
    }
    card = el('div', { class: `qbt-clue${S.clueKey !== 'final' ? ' zoom' : ''}` }, tag, ...body.flat(Infinity));
    S.clueKey = 'final';
  }

  // ---- Scores
  const scores = el('div', { class: 'qbt-scores' }, v.order.map(id => {
    const ans = v.answerer === id && v.phase === 'answer';
    const pick = v.chooser === id && (v.phase === 'pick' || v.phase === 'wager');
    const out = ['read', 'buzz', 'answer'].includes(v.phase) && v.locked.includes(id);
    return el('div', { class: `qbt-p${ans ? ' ans' : ''}${pick ? ' pick' : ''}${out ? ' out' : ''}` },
      pick ? el('span', { class: 'tag' }, v.phase === 'wager' ? 'Wagering' : 'Picking') : ans ? el('span', { class: 'tag' }, 'Answering') : null,
      el('span', { class: 'sw', style: { background: color(id) } }), el('span', { class: 'nm' }, name(id)),
      el('span', { class: `sc${v.scores[id] < 0 ? ' neg' : ''}` }, fmt(v.scores[id])));
  }));

  const roundLabel = v.final ? 'Final round' : v.rounds > 1 ? `Round ${v.round} of ${v.rounds}` : '';
  const hint = v.phase === 'pick' ? (picking ? `${name(v.chooser)}, pick a clue` : `${name(v.chooser)} is picking`) : '';
  if (!card) S.clueKey = null;
  morph(root, el('div', { class: 'qbt' },
    el('div', { class: 'qbt-top' }, el('span', { class: 'qbt-title' }, 'Quiz Board'), el('span', { class: 'qbt-round' }, [roundLabel, hint].filter(Boolean).join(' · ')),
      el('span', { class: 'chip keyhint' }, 'Esc / Start to pause')),
    el('div', { class: 'qbt-stage' }, board, card),
    scores));

  function wagerControls(max, min, lock) {
    S.wager = Math.max(min, Math.min(max, S.wager ?? min));
    const set = (w) => { S.wager = Math.max(min, Math.min(max, w)); window.gnTv?.rerender(); };
    return el('div', { class: 'qbt-wager' },
      el('div', { class: 'amt' }, fmt(S.wager)),
      el('div', { class: 'row' },
        el('button', { class: 'btn ghost', 'data-nav': 'wg:-', onclick: () => set(S.wager - 100) }, '− 100'),
        el('button', { class: 'btn ghost', 'data-nav': 'wg:+', onclick: () => set(S.wager + 100) }, '+ 100'),
        el('button', { class: 'btn ghost', 'data-nav': 'wg:half', onclick: () => set(Math.round(max / 2)) }, 'Half'),
        el('button', { class: 'btn ghost', 'data-nav': 'wg:max', onclick: () => set(max) }, 'All in'),
        el('button', { class: 'btn', 'data-nav': 'wg:lock', onclick: () => lock(S.wager) }, 'Lock in')));
  }
}
