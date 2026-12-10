// Quiz Board — phone. Your buzzer, your answer pad and your wager slider.
import { el, put, sfx } from '../net.js';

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
.qbp-buzz { align-self: center; width: min(72vw, 280px); aspect-ratio: 1; border-radius: 50%; border: none; font-family: var(--serif); font-size: 44px; font-weight: 800; letter-spacing: -.02em; color: #1d1404;
  background: radial-gradient(circle at 50% 35%, #ffd77a, var(--gold) 60%, #d99a1e); box-shadow: inset 0 -10px 0 rgba(0,0,0,.15), 0 0 0 10px rgba(244,185,66,.18), 0 20px 50px rgba(244,185,66,.35); animation: qbpp .7s ease-in-out infinite alternate; touch-action: manipulation; }
.qbp-buzz:active { transform: scale(.95); }
.qbp-buzz.wait { background: rgba(255,255,255,.07); color: rgba(241,239,232,.45); box-shadow: inset 0 0 0 2px var(--line); animation: none; font-size: 26px; }
@keyframes qbpp { to { box-shadow: inset 0 -10px 0 rgba(0,0,0,.15), 0 0 0 18px rgba(244,185,66,.1), 0 20px 50px rgba(244,185,66,.45); } }
.qbp-ch { display: flex; flex-direction: column; gap: 10px; }
.qbp-ch button { display: flex; align-items: center; gap: 14px; text-align: left; border: none; border-radius: 16px; padding: 15px 16px; min-height: 60px; background: rgba(255,255,255,.08); box-shadow: inset 0 0 0 1px var(--line); color: var(--cream); font-size: 18px; font-weight: 600; }
.qbp-ch button:active { background: rgba(244,185,66,.2); }
.qbp-ch .k { width: 32px; height: 32px; border-radius: 9px; flex-shrink: 0; background: rgba(244,185,66,.14); color: var(--gold); font-family: var(--serif); font-weight: 800; display: flex; align-items: center; justify-content: center; }
.qbp-ch button.right { background: #2f9e62; color: #fff; } .qbp-ch button.wrong { background: rgba(224,86,58,.35); box-shadow: inset 0 0 0 2px #e0563a; } .qbp-ch button.dim { opacity: .4; }
.qbp-cats { display: flex; flex-direction: column; gap: 10px; }
.qbp-cat { background: var(--panel); box-shadow: inset 0 0 0 1px var(--line); border-radius: 16px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
.qbp-cat .n { font-family: var(--serif); font-weight: 800; font-size: 15px; text-transform: uppercase; letter-spacing: .02em; }
.qbp-cat .vals { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
.qbp-cat .vals button { border: none; border-radius: 10px; padding: 10px 0; background: rgba(244,185,66,.14); box-shadow: inset 0 0 0 1px rgba(244,185,66,.3); color: var(--gold); font-family: var(--serif); font-weight: 800; font-size: 15px; }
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
`;
function ensureCss() { if (!document.getElementById('qb-play-css')) document.head.append(el('style', { id: 'qb-play-css' }, css)); }

const LETTERS = ['A', 'B', 'C', 'D'];
const S = { phaseKey: null, wager: null, wagerKey: null };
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
    const amt = el('div', { class: 'amt' }, fmt(S.wager));
    const range = el('input', { type: 'range', min: String(min), max: String(max), step: '5', value: String(S.wager),
      oninput: (e) => { S.wager = Number(e.target.value); amt.textContent = fmt(S.wager); } });
    const set = (w) => { S.wager = Math.max(min, Math.min(max, w)); range.value = String(S.wager); amt.textContent = fmt(S.wager); };
    return el('div', { class: 'qbp-wager' }, el('div', { class: 'qbp-sub' }, label), amt, range,
      el('div', { class: 'row' },
        el('button', { class: 'btn ghost', onclick: () => set(min) }, 'Min'),
        el('button', { class: 'btn ghost', onclick: () => set(Math.round(max / 4 / 5) * 5) }, '¼'),
        el('button', { class: 'btn ghost', onclick: () => set(Math.round(max / 2 / 5) * 5) }, '½'),
        el('button', { class: 'btn ghost', onclick: () => set(max) }, 'All')),
      el('button', { class: 'btn wide', onclick: () => onLock(S.wager) }, 'Lock in wager'));
  };

  let body = [];
  switch (v.phase) {
    case 'pick':
      if (v.chooser === me) {
        body = [el('div', { class: 'qbp-big' }, 'Your pick'),
          el('div', { class: 'qbp-cats' }, v.board.map((cat, ci) => el('div', { class: 'qbp-cat' }, el('div', { class: 'n' }, cat.name),
            el('div', { class: 'vals' }, cat.clues.map((x, r) => el('button', { disabled: x.used, onclick: () => act({ type: 'pick', c: ci, r }) }, x.v))))))];
      } else body = [el('div', { class: 'qbp-big', style: { marginTop: '20px' } }, `${name(v.chooser)} is picking`), el('div', { class: 'qbp-sub' }, 'Watch the TV. Get your thumb ready.')];
      break;
    case 'wager':
      body = [tag(), el('div', { class: 'qbp-big', style: { color: 'var(--gold)' } }, 'Daily double!')];
      if (v.chooser === me) body.push(wagerBox(Math.max(v.scores[me], 500 * v.round), 5, (w) => act({ type: 'wager', amount: w }), 'How much will you risk?'));
      else body.push(el('div', { class: 'qbp-sub' }, `${name(v.chooser)} is wagering. Only they can answer this one.`));
      break;
    case 'read': case 'ddread': case 'buzz': {
      body = [tag(), el('div', { class: 'qbp-q' }, c.q)];
      if (v.phase === 'ddread') body.push(el('div', { class: 'qbp-sub' }, v.chooser === me ? 'Get ready — the answers come up in a moment.' : `${name(v.chooser)} answers this one alone.`));
      else if (!playing) body.push(el('div', { class: 'qbp-sub' }, 'You’re watching this game.'));
      else if (v.locked.includes(me)) body.push(el('div', { class: 'qbp-sub', style: { marginTop: '30px' } }, 'You’ve had your go at this one.'));
      else if (v.phase === 'read') body.push(el('button', { class: 'qbp-buzz wait', disabled: true }, 'Wait…'));
      else body.push(el('button', { class: 'qbp-buzz', onpointerdown: (e) => { e.preventDefault(); buzz(40); act({ type: 'buzz' }); } }, 'BUZZ'));
      break;
    }
    case 'answer':
      body = [tag(), el('div', { class: 'qbp-q' }, c.q)];
      if (v.answerer === me) body.push(el('div', { class: 'qbp-big' }, 'You’re up! ', timer()), choices(c.choices, { onPick: (i) => act({ type: 'answer', choice: i }) }));
      else body.push(el('div', { class: 'qbp-sub' }, `${name(v.answerer)} is answering…`), choices(c.choices));
      break;
    case 'reveal': {
      const o = c.outcome || {};
      const mine = o.id === me;
      body = [tag(), el('div', { class: 'qbp-q' }, c.q),
        el('div', { class: 'qbp-big', style: { color: o.ok ? '#7fe0a6' : o.id ? '#ff8a73' : 'var(--cream)' } },
          o.ok ? (mine ? `Correct! +${fmt(o.delta)}` : `${name(o.id)} got it`) : o.id ? (mine ? `Not quite · ${fmt(o.delta)}` : `${name(o.id)} missed`) : 'Nobody got it'),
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
  put(app,
    el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Quiz Board'),
      el('span', { class: 'muted', style: { fontSize: '13px' } }, v.final ? 'Final round' : v.rounds > 1 ? `Round ${v.round} of ${v.rounds}` : `${v.board.reduce((n, x) => n + x.clues.filter(q => !q.used).length, 0)} clues left`)),
    el('div', { class: 'qbp' },
      playing ? el('div', { class: 'qbp-me' }, el('span', { class: 'l' }, 'Your score'), el('span', { class: `s${v.scores[me] < 0 ? ' neg' : ''}` }, fmt(v.scores[me]))) : null,
      ...body,
      el('div', { class: 'qbp-list' }, ranked.map(id => el('div', { class: `qbp-row${id === me ? ' me' : ''}` },
        el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), el('span', { class: 'nm' }, id === me ? `${name(id)} (you)` : name(id)),
        el('span', { class: 'sc' }, fmt(v.scores[id])))))));
}
