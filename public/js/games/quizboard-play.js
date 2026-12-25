// Quiz Board — phone. Your buzzer, your answer pad and your wager slider.
import { el, morph, sfx } from '../net.js';

const css = `
.qbp { display: flex; flex-direction: column; gap: 14px; flex: 1; }
.qbp-me { display: flex; align-items: center; justify-content: space-between; background: var(--panel); box-shadow: inset 0 0 0 1px var(--line); border-radius: 16px; padding: 12px 16px; }
.qbp-me .l { font-size: 12px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: var(--mint); }
.qbp-me .s { font-family: var(--serif); font-size: 30px; font-weight: 800; letter-spacing: -.02em; }
.qbp-me .s.neg { color: #ff8a73; }
.qbp-tag { font-size: 12px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: var(--mint); display: flex; justify-content: space-between; }
.qbp-tag b { color: var(--gold); }
.qbp-q { font-family: var(--serif); font-size: 22px; font-weight: 700; line-height: 1.3; letter-spacing: -.01em; }
.qbp-big { font-family: var(--serif); font-size: 28px; font-weight: 800; text-align: center; letter-spacing: -.02em; }
.qbp-sub { font-size: 15px; color: var(--mint); text-align: center; }
.qbp-buzz { align-self: center; width: min(72vw, 280px); aspect-ratio: 1; border-radius: 50%; border: none; font-family: var(--serif); font-size: 44px; font-weight: 800; letter-spacing: -.02em; color: var(--on-accent);
  background: radial-gradient(circle at 50% 35%, #ffd77a, var(--gold) 60%, #d99a1e); box-shadow: inset 0 -10px 0 rgba(0,0,0,.15), 0 0 0 10px rgba(var(--gold-rgb), .18), 0 20px 50px rgba(var(--gold-rgb), .35); animation: qbpp .7s ease-in-out infinite alternate; touch-action: manipulation; }
.qbp-buzz:active { transform: scale(.95); }
.qbp-buzz.wait { background: rgba(255,255,255,.07); color: rgba(241,239,232,.45); box-shadow: inset 0 0 0 2px var(--line); animation: none; font-size: 26px; }
@keyframes qbpp { to { box-shadow: inset 0 -10px 0 rgba(0,0,0,.15), 0 0 0 18px rgba(var(--gold-rgb), .1), 0 20px 50px rgba(var(--gold-rgb), .45); } }
.qbp-ch { display: flex; flex-direction: column; gap: 10px; }
.qbp-ch button { display: flex; align-items: center; gap: 14px; text-align: left; border: none; border-radius: 16px; padding: 15px 16px; min-height: 60px; background: rgba(255,255,255,.08); box-shadow: inset 0 0 0 1px var(--line); color: var(--cream); font-size: 18px; font-weight: 600; }
.qbp-ch button:active { background: rgba(var(--gold-rgb), .2); }
.qbp-ch .k { width: 32px; height: 32px; border-radius: 9px; flex-shrink: 0; background: rgba(var(--gold-rgb), .14); color: var(--gold); font-family: var(--serif); font-weight: 800; display: flex; align-items: center; justify-content: center; }
.qbp-ch button.right { background: #2f9e62; color: #fff; } .qbp-ch button.wrong { background: rgba(224,86,58,.35); box-shadow: inset 0 0 0 2px #e0563a; } .qbp-ch button.dim { opacity: .4; }
.qbp-cats { display: flex; flex-direction: column; gap: 10px; }
.qbp-cat { background: var(--panel); box-shadow: inset 0 0 0 1px var(--line); border-radius: 16px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
.qbp-cat .n { font-family: var(--serif); font-weight: 800; font-size: 15px; text-transform: uppercase; letter-spacing: .02em; }
.qbp-cat .vals { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
.qbp-cat .vals button { border: none; border-radius: 10px; padding: 10px 0; background: rgba(var(--gold-rgb), .14); box-shadow: inset 0 0 0 1px rgba(var(--gold-rgb), .3); color: var(--gold); font-family: var(--serif); font-weight: 800; font-size: 15px; }
.qbp-cat .vals button:disabled { background: transparent; box-shadow: inset 0 0 0 1px rgba(255,255,255,.05); color: transparent; }
.qbp-wager { display: flex; flex-direction: column; gap: 14px; background: var(--panel); box-shadow: inset 0 0 0 1px var(--line); border-radius: 18px; padding: 18px 16px; }
.qbp-wager .amt { font-family: var(--serif); font-size: 52px; font-weight: 800; text-align: center; letter-spacing: -.03em; }
.qbp-wager input[type=range] { width: 100%; accent-color: var(--gold); height: 32px; }
.qbp-wager .row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.qbp-wager .row .btn { padding: 10px 0; font-size: 15px; }
.qbp-timer { font-family: var(--serif); font-weight: 800; color: var(--gold); }
.qbp-list { display: flex; flex-direction: column; gap: 6px; margin-top: auto; }
.qbp-row { display: flex; align-items: center; gap: 10px; font-size: 15px; padding: 6px 4px; border-bottom: 1px solid var(--line); }
.qbp-row .nm { flex: 1; } .qbp-row .sc { font-family: var(--serif); font-weight: 800; } .qbp-row.me .nm { font-weight: 700; }
.qbp-state { font-family: var(--serif); font-size: 34px; font-weight: 800; text-align: center; letter-spacing: -.02em; padding: 14px 10px; border-radius: 18px; }
.qbp-state.wait { background: rgba(255,255,255,.07); color: rgba(241,239,232,.7); }
.qbp-state.go { background: rgba(var(--gold-rgb), .18); color: var(--gold); box-shadow: inset 0 0 0 2px var(--gold); }
.qbp-state.bad { background: rgba(224,86,58,.25); color: #ff8a73; box-shadow: inset 0 0 0 2px #e0563a; }
.qbp-state.out { background: rgba(255,255,255,.05); color: rgba(241,239,232,.5); font-size: 26px; }
.qbp-hint { font-size: 13px; text-align: center; color: rgba(241,239,232,.5); }
.qbp-q.small { font-size: 15px; font-weight: 600; opacity: .6; }
.qbp-me { background: linear-gradient(#2a3fd0, #0b1a9a); box-shadow: inset 0 0 0 2px #050c5e, 0 4px 0 #030848; border-radius: 8px; border-bottom: 4px solid #ffd24a; }
.qbp-me .s, .qbp-big, .qbp-wager .amt { font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; letter-spacing: 1px; }
.qbp-me .s { background: #02073c; border-radius: 4px; padding: 0 10px; }
.qbp-q { font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; text-transform: uppercase; letter-spacing: .02em; }
.qbp-q.small { text-transform: none; font-family: var(--sans); }
.qbp-cat { background: linear-gradient(#1f35c8, #0a1480); box-shadow: inset 0 0 0 2px #050c5e; border-radius: 8px; }
.qbp-cat .n { font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; color: #fff; }
.qbp-cat .vals button { background: #0a1480; box-shadow: inset 0 0 0 2px #050c5e, 0 3px 0 #030848; color: #ffd24a; font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; border-radius: 4px; }
.qbp-ch button { background: linear-gradient(#1f35c8, #0a1480); box-shadow: inset 0 0 0 2px #050c5e; border-radius: 8px; color: #fff; }
.qbp-ch .k { background: #ffd24a; color: #0a1480; border-radius: 50%; }
.qbp-wager { background: linear-gradient(#1f35c8, #0a1480); border-radius: 8px; }
.qbp-ch.locked button { opacity: .35; }
.qbp { flex: 1 1 0; min-height: 0; gap: 8px; }
.qbp > * { flex-shrink: 0; margin: 0; }
.qbp-me { padding: 3px 6px 3px 12px; border-bottom-width: 3px; }
.qbp-me .s { font-size: 24px; line-height: 30px; }
.qbp-big { font-size: 24px; line-height: 1.2; }
.qbp-sub { font-size: 14px; line-height: 18px; }
.qbp-q { font-size: 19px; line-height: 1.3; }
.qbp-q.small { font-size: 13px; line-height: 17px; opacity: .75; }
.qbp-state { font-size: 24px; line-height: 1.2; padding: 8px 10px; border-radius: 12px; }
.qbp-state.out { font-size: 22px; }
.qbp-cats { flex: 1 1 0; min-height: 0; max-height: 640px; gap: 5px; }
.qbp-cat { flex: 1 1 0; min-height: 0; padding: 3px 6px 6px; gap: 2px; }
.qbp-cat .n { font-size: 13px; line-height: 17px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.qbp-cat .vals { flex: 1 1 0; min-height: 0; }
.qbp-cat .vals button { padding: 0; margin: 0; min-height: 0; font-size: 17px; }
.qbp-buzzwrap { flex: 1 1 0; min-height: 0; display: flex; align-items: center; justify-content: center; }
.qbp-buzz { margin: 0; width: 280px; max-width: 100%; max-width: min(100%, calc(var(--vh, 100vh) - 370px)); min-width: 130px; box-shadow: inset 0 -10px 0 rgba(0,0,0,.15), 0 0 0 10px rgba(var(--gold-rgb), .18); animation-name: qbpp2; }
.qbp-buzz.wait { animation: none; }
@keyframes qbpp2 { to { transform: scale(1.04); } }
.qbp-ch { flex: 1 1 0; min-height: 0; gap: 7px; justify-content: center; }
.qbp .qbp-ch button { flex: 1 1 0; min-height: 40px; max-height: 68px; margin: 0; padding: 2px 12px; font-size: 16px; line-height: 1.2; gap: 10px; }
.qbp-ch .k { width: 28px; height: 28px; }
.qbp.scroll, .qbp.scroll .qbp-ch { flex: none; }
.qbp-wager { gap: 8px; padding: 10px 12px; }
.qbp-wager .amt { font-size: 40px; line-height: 1.1; }
.qbp-wager .btn { margin: 0; min-height: 44px; }
`;
function ensureCss() { if (!document.getElementById('qb-play-css')) document.head.append(el('style', { id: 'qb-play-css' }, css)); }

const LETTERS = ['A', 'B', 'C', 'D'];
const S = { phaseKey: null, wager: null, wagerKey: null, buzzKey: null, ansKey: null, shownAt: 0, shownEpoch: 0, down: null, timer: null };
const fmt = (n) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString();
const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch {} };

export function render(app, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = (id) => P.get(id)?.name || '?';
  const me = ctx.pid;
  const playing = v.order.includes(me);
  const act = (a) => ctx.act(a).catch(() => {});
  const c = v.clue;
  // Re-render at the next moment the screen should change (penalty over, answers unlock).
  clearTimeout(S.timer);
  const schedule = (ms) => { S.timer = setTimeout(() => ctx.rerender?.(), Math.max(30, ms)); };

  // A little buzz when buzzers open or it becomes your move.
  const key = `${v.phase}:${v.seq}`;
  if (S.phaseKey !== key) {
    if (S.phaseKey !== null && playing && (v.phase === 'buzz' && !v.locked.includes(me) || v.current === me)) buzz(v.phase === 'buzz' ? 60 : 30);
    S.phaseKey = key;
  }
  const timer = () => v.ends ? el('span', { class: 'qbp-timer', 'data-ends': String(v.ends), 'data-fmt': 's' }, '') : null;
  const tag = () => c ? el('div', { class: 'qbp-tag' }, el('span', {}, c.cat), el('b', {}, c.dd && v.wager != null ? `Wager ${fmt(v.wager)}` : fmt(c.v))) : null;
  const choices = (list, { answer = null, picked = null, onPick = null } = {}) => el('div', { class: 'qbp-ch' }, list.map((t, i) =>
    el('button', { class: answer == null ? '' : i === answer ? 'right' : i === picked ? 'wrong' : 'dim', disabled: !onPick, onclick: onPick ? () => { sfx.tick(); onPick(i); } : null },
      el('span', { class: 'k' }, LETTERS[i]), t)));
  const wagerBox = (max, min, onLock, label) => {
    const k = `${v.phase}:${v.round}:${max}`;
    if (S.wagerKey !== k) { S.wagerKey = k; S.wager = Math.max(min, Math.round(max / 2 / 5) * 5); }
    // morph keeps the old elements, so look them up from the tapped one.
    const show = (from) => { const box = from.closest('.qbp-wager'); box.querySelector('.amt').textContent = fmt(S.wager); box.querySelector('input').value = String(S.wager); };
    const set = (w) => { S.wager = Math.max(min, Math.min(max, w)); sfx.tick(); const box = document.querySelector('.qbp-wager'); if (box) show(box.firstChild); };
    return el('div', { class: 'qbp-wager' }, el('div', { class: 'qbp-sub' }, label), el('div', { class: 'amt' }, fmt(S.wager)),
      el('input', { type: 'range', min: String(min), max: String(max), step: '5', value: String(S.wager),
        oninput: (e) => { S.wager = Number(e.target.value); show(e.target); } }),
      el('div', { class: 'row' },
        el('button', { class: 'btn ghost', onclick: () => set(min) }, 'Min'),
        el('button', { class: 'btn ghost', onclick: () => set(Math.round(max / 4 / 5) * 5) }, '¼'),
        el('button', { class: 'btn ghost', onclick: () => set(Math.round(max / 2 / 5) * 5) }, '½'),
        el('button', { class: 'btn ghost', onclick: () => set(max) }, 'All')),
      el('button', { class: 'btn wide', onclick: () => { sfx.chime(true); onLock(S.wager); } }, 'Lock in wager'));
  };

  let body = [];
  switch (v.phase) {
    case 'pick':
      if (v.chooser === me) {
        body = [el('div', { class: 'qbp-big' }, 'Your pick'),
          el('div', { class: 'qbp-cats' }, v.board.map((cat, ci) => el('div', { class: 'qbp-cat' }, el('div', { class: 'n' }, cat.name),
            el('div', { class: 'vals' }, cat.clues.map((x, r) => el('button', { disabled: x.used, onclick: () => { sfx.flip(); act({ type: 'pick', c: ci, r }); } }, x.v))))))];
      } else body = [el('div', { class: 'qbp-big', style: { marginTop: '20px' } }, `${name(v.chooser)} is picking`), el('div', { class: 'qbp-sub' }, 'Watch the TV. Get your thumb ready.')];
      break;
    case 'wager':
      body = [tag(), el('div', { class: 'qbp-big', style: { color: 'var(--gold)' } }, 'Daily double!')];
      if (v.chooser === me) body.push(wagerBox(Math.max(v.scores[me], 500 * v.round), 5, (w) => act({ type: 'wager', amount: w }), 'How much will you risk?'));
      else body.push(el('div', { class: 'qbp-sub' }, `${name(v.chooser)} is wagering. Only they can answer this one.`));
      break;
    case 'read': case 'ddread': case 'buzz': {
      body = [tag(), el('div', { class: 'qbp-q' }, c.q)];
      const t = ctx.now();
      const penalty = (v.early && v.early[me]) || 0;
      const penLeft = penalty - t;
      if (v.phase === 'ddread') { body.push(el('div', { class: 'qbp-state wait' }, v.chooser === me ? 'Get ready…' : `${name(v.chooser)}'s daily double`), el('div', { class: 'qbp-sub' }, v.chooser === me ? 'The answers come up in a moment. This one is yours alone.' : 'Only they can answer this one.')); break; }
      if (!playing) { body.push(el('div', { class: 'qbp-sub' }, 'You’re watching this game.')); break; }
      if (v.locked.includes(me)) {
        body.push(el('div', { class: 'qbp-state out' }, 'Locked out this clue'), el('div', { class: 'qbp-sub' }, 'You already missed this one. The others can still buzz.'));
        break;
      }
      const sent = S.buzzKey === key;
      let state, sub, cls = 'qbp-buzz', label;
      if (penLeft > 0) {
        state = el('div', { class: 'qbp-state bad' }, 'Too early!'); sub = 'You buzzed before it lit up, so you’re locked out for half a second.';
        cls += ' wait'; label = 'Locked'; schedule(penLeft + 30);
      } else if (v.phase === 'read') {
        state = el('div', { class: 'qbp-state wait' }, v.reopen && v.lastWrong ? `${name(v.lastWrong.id)} missed` : 'Read the clue…');
        sub = el('span', {}, v.reopen ? 'Buzzers reopen in ' : 'Buzzers open in ', el('b', { class: 'qbp-timer', 'data-ends': String(v.ends), 'data-fmt': 's' }, ''), 's. Tapping too early locks you out for half a second.');
        cls += ' wait'; label = 'Wait…';
      } else {
        state = el('div', { class: 'qbp-state go' }, 'BUZZ!'); sub = 'Tap the button. First in gets to answer.'; label = sent ? '…' : 'BUZZ';
      }
      const open = v.phase === 'buzz' && penLeft <= 0;
      body.push(state, el('div', { class: 'qbp-buzzwrap' },
        el('button', { class: cls, onpointerdown: (e) => {
          e.preventDefault();
          if (S.buzzKey === key && v.phase === 'buzz') return; // one tap per buzz window
          if (v.phase === 'buzz' && ctx.now() >= penalty) S.buzzKey = key;
          buzz(open ? 40 : 15); if (open) sfx.tick(); else sfx.rattle(); act({ type: 'buzz' }); if (v.phase === 'read') ctx.rerender?.();
        } }, label)),
        el('div', { class: 'qbp-sub' }, sub),
);
      break;
    }
    case 'answer': {
      const mine = v.answerer === me;
      const t = ctx.now();
      const wait = Math.max(0, (v.openAt || 0) - t);
      const ak = `answer:${v.seq}`;
      if (S.ansKey !== ak) { S.ansKey = ak; S.shownAt = performance.now(); S.shownEpoch = Date.now(); S.down = null; }
      if (wait > 0) schedule(wait + 30);
      const ready = mine && wait <= 0;
      if (mine) body = [tag(), el('div', { class: `qbp-state ${ready ? 'go' : 'wait'}` }, ready ? 'You’re in! Pick your answer' : 'You’re in!'),
        el('div', { class: 'qbp-sub' }, ready ? ['Time left: ', timer()] : 'Answers unlock in a moment…')];
      else body = [tag(), el('div', { class: 'qbp-state wait' }, `${name(v.answerer)} buzzed in — wait`), el('div', { class: 'qbp-sub' }, playing ? 'You can’t answer this one. Watch the TV.' : 'You’re watching this game.')];
      const pick = (i) => {
        // Ignore taps that started before the choices appeared or while they are still locked.
        const d = S.down;
        if (!d || d.i !== i || d.t < S.shownAt) return;
        if (ctx.now() < (v.openAt || 0)) return;
        sfx.tick(); act({ type: 'answer', choice: i });
      };
      const list = el('div', { class: `qbp-ch${ready ? '' : ' locked'}` }, c.choices.map((t2, i) =>
        el('button', { disabled: !ready, onpointerdown: (e) => { const ts = e.timeStamp < 1e11 ? e.timeStamp : performance.now(); S.down = ready && ts >= S.shownAt ? { i, t: ts } : null; },
          onclick: ready ? () => pick(i) : null }, el('span', { class: 'k' }, LETTERS[i]), t2)));
      body.push(list, el('div', { class: 'qbp-q small' }, c.q));
      break;
    }
    case 'reveal': {
      const o = c.outcome || {};
      const mine = o.id === me;
      body = [tag(), el('div', { class: 'qbp-q' }, c.q),
        el('div', { class: 'qbp-big', style: { color: o.ok ? '#7fe0a6' : o.id ? '#ff8a73' : 'var(--cream)' } },
          o.ok ? (mine ? `Correct! +${fmt(o.delta)}` : `${name(o.id)} got it`) : o.id ? (mine ? `Not quite · ${fmt(o.delta)}` : `${name(o.id)} missed`) : 'Nobody got it'),
        el('div', { class: 'qbp-sub' }, `Answer: ${LETTERS[c.answer]} · ${c.choices[c.answer]}`),
        choices(c.choices, { answer: c.answer, picked: mine && !o.ok ? o.choice : null })];
      break;
    }
    case 'fwager': {
      const f = v.final;
      body = [el('div', { class: 'qbp-tag' }, el('span', {}, 'Final round'), el('b', {}, f.cat)), el('div', { class: 'qbp-big' }, f.cat)];
      if (!f.finalists.includes(me)) body.push(el('div', { class: 'qbp-sub' }, playing ? 'You need points to play the final. Enjoy the show!' : 'You’re watching this game.'));
      else if (v.myWager != null) body.push(el('div', { class: 'qbp-sub' }, `Wager locked in: ${fmt(v.myWager)}. Waiting for the others…`));
      else body.push(wagerBox(v.scores[me], 0, (w) => act({ type: 'wager', amount: w }), 'Wager in secret, up to everything you have.'), el('div', { class: 'qbp-sub' }, 'Time left: ', timer()));
      break;
    }
    case 'fanswer': {
      const f = v.final;
      body = [el('div', { class: 'qbp-tag' }, el('span', {}, 'Final round'), el('b', {}, f.cat)), el('div', { class: 'qbp-q' }, f.q)];
      if (!f.finalists.includes(me)) body.push(choices(f.choices));
      else if (v.myAnswer != null) body.push(el('div', { class: 'qbp-sub' }, `Locked in: ${LETTERS[v.myAnswer]}. Waiting for the others…`));
      else body.push(el('div', { class: 'qbp-big' }, 'Pick one · ', timer()), choices(f.choices, { onPick: (i) => act({ type: 'final', choice: i }) }));
      break;
    }
    case 'freveal': case 'done': {
      const f = v.final;
      if (f && f.results) {
        const r = f.results.find(x => x.id === me);
        body = [el('div', { class: 'qbp-tag' }, el('span', {}, 'Final round'), el('b', {}, f.cat)), el('div', { class: 'qbp-q' }, f.q),
          r ? el('div', { class: 'qbp-big', style: { color: r.ok ? '#7fe0a6' : '#ff8a73' } }, r.ok ? `Right! +${fmt(r.wager)}` : `Wrong · −${fmt(r.wager)}`) : null,
          choices(f.choices, { answer: f.answer, picked: r && !r.ok ? r.choice : null })];
      }
      if (v.finished) {
        const best = Math.max(...v.order.map(id => v.scores[id]));
        body.unshift(el('div', { class: 'qbp-big', style: { fontSize: '34px' } }, v.scores[me] === best && best > 0 ? 'You won!' : 'Game over'));
        body.push(el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'quizboard', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
          el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
      }
      break;
    }
  }

  const ranked = [...v.order].sort((a, b) => v.scores[b] - v.scores[a]);
  // During play everything fits one screen (the TV shows the score table); the end screen may scroll.
  const over = v.finished;
  const inner = el('div', { class: `qbp${over ? ' scroll' : ''}`, 'data-k': `${v.phase}:${v.round}` },
    playing ? el('div', { class: 'qbp-me' }, el('span', { class: 'l' }, 'Your score'), el('span', { class: `s${v.scores[me] < 0 ? ' neg' : ''}` }, fmt(v.scores[me]))) : null,
    ...body,
    over ? el('div', { class: 'qbp-list' }, ranked.map(id => el('div', { class: `qbp-row${id === me ? ' me' : ''}` },
      el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), el('span', { class: 'nm' }, id === me ? `${name(id)} (you)` : name(id)),
      el('span', { class: 'sc' }, fmt(v.scores[id]))))) : null);
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Quiz Board'),
    el('span', { class: 'muted', style: { fontSize: '13px' } }, v.final ? 'Final round' : v.rounds > 1 ? `Round ${v.round} of ${v.rounds}` : `${v.board.reduce((n, x) => n + x.clues.filter(q => !q.used).length, 0)} clues left`));
  if (over) morph(app, bar, inner); else morph(app, el('div', { class: 'onescreen' }, bar, inner));
}
