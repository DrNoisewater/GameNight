// 20 Questions — phone: the answerer picks and answers; everyone else asks and guesses.
import { el, put, sfx } from '../net.js';
import { ensureStyle, withFocus, textInput, phoneResults, CHIP_CSS, scoreChips } from './wordparty-common.js';
import { CSS, ANS_COLOR, ANS_LABEL, STARTERS, ansTag } from './twentyq-common.js';

const css = CSS + CHIP_CSS + `
.tqp-status { font-family: var(--serif); font-size: 25px; font-weight: 700; line-height: 1.1; }
.tqp-count { display: flex; align-items: center; gap: 12px; background: var(--panel); border-radius: 18px; padding: 12px 16px; box-shadow: inset 0 0 0 1px var(--line); }
.tqp-count b { font-family: var(--serif); font-size: 40px; color: var(--gold); line-height: 1; }
.tqp-count span { color: var(--mint); font-size: 15px; }
.tqp-log { display: flex; flex-direction: column; gap: 6px; font-size: 15px; }
.tqp-row { display: flex; align-items: center; gap: 8px; }
.tqp-row .q { flex: 1; min-width: 0; }
.tqp-row .n { width: 22px; color: var(--gold); font-weight: 800; text-align: right; }
.tqp-card { border: none; border-radius: 18px; padding: 16px 18px; min-height: 76px; background: var(--cream); color: var(--ink); text-align: left; display: flex; flex-direction: column; gap: 2px; }
.tqp-card b { font-family: var(--serif); font-size: 26px; line-height: 1.1; }
.tqp-card small { font-size: 12px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: var(--ink-soft); }
.tqp-ansbtns { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.tqp-ab { border: none; border-radius: 12px; min-height: 52px; font-weight: 800; font-size: 14px; color: #fff; padding: 0 2px; }
.tqp-pend { background: rgba(var(--gold-rgb), .12); border-radius: 14px; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
.tqp-pend .t { font-size: 18px; font-weight: 600; }
.tqp-chips { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; -webkit-overflow-scrolling: touch; }
.tqp-chip { flex-shrink: 0; border: none; border-radius: 999px; min-height: 44px; padding: 0 14px; font-size: 14px; font-weight: 600; background: rgba(255,255,255,.09); color: var(--cream); }
.tqp-secret { text-align: center; font-family: var(--serif); font-size: 28px; font-weight: 800; color: var(--gold); }
.tqp-send { display: flex; gap: 8px; } .tqp-send input { flex: 1; min-width: 0; }
.tqp-send .btn { padding: 0 18px; min-height: 52px; }
.tqp-cq { background: var(--cream); color: var(--ink); border-radius: 20px; padding: 18px; display: flex; flex-direction: column; gap: 6px; }
.tqp-cq small { font-size: 12px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: var(--ink-soft); }
.tqp-cq b { font-family: var(--serif); font-size: 28px; line-height: 1.15; }
.tqp-chip.on { background: var(--gold); color: var(--on-accent); }
`;
// Loose form for suggestions: lower case, no 'a/an/the', no plural s.
const simple = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/^\s*(a|an|the)\s+/, '').replace(/\s+/g, ' ').trim().replace(/(\w{3})s$/, '$1');
const S = { q: '', g: '', own: '', round: -1, guessing: false, find: '', grp: '', tell: '' };
let seen = null;

export function render(app, v, ctx) { ensureStyle('tq-play-css', css); withFocus(app, () => draw(app, v, ctx)); }

function answerBtns(onPick) {
  return el('div', { class: 'tqp-ansbtns' }, ['yes', 'no', 'sometimes', 'unknown'].map(a => el('button', { class: 'tqp-ab', style: { background: ANS_COLOR[a] }, onclick: () => onPick(a) }, ANS_LABEL[a])));
}

function draw(app, v, ctx) {
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const me = ctx.pid, playing = v.order.includes(me), isAns = me === v.answerer;
  const redraw = () => draw(app, v, ctx);
  if (v.round !== S.round) { S.round = v.round; S.q = ''; S.g = ''; S.own = ''; S.tell = ''; S.guessing = false; }
  if (v.last && v.last.seq !== seen) { if (seen !== null) { if (v.last.kind === 'answer') sfx.tick(); try { navigator.vibrate?.(20); } catch (_) {} } seen = v.last.seq; }
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, '20 Questions'), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.finished ? 'Done' : `Round ${Math.min(v.round + 1, v.rounds)}/${v.rounds}`));
  if (v.finished) { put(app, header, ...phoneResults(v, ctx, 'twentyq')); return; }
  const scores = el('div', { class: 'wpc-row' }, scoreChips({ ...v, current: v.answerer }, ctx));
  const counter = el('div', { class: 'tqp-count' }, el('b', {}, v.used), el('span', {}, `of ${v.max} questions used${v.cat && v.phase === 'ask' ? ` · clue: ${v.cat}` : ''}`));
  const logEl = (n) => el('div', { class: 'tqp-log' }, v.log.slice(-n).map(e => el('div', { class: 'tqp-row' }, el('span', { class: 'n' }, e.n ?? '·'), el('span', { class: 'q' }, e.text || 'Asked out loud'), e.guess ? el('span', { class: 'tq-ans', style: { background: '#8a4a8a' } }, 'No') : ansTag(e.ans))));

  if (v.cpuGuess && playing) { drawCpu(app, v, ctx, header, counter, logEl); return; }
  if (v.phase === 'reveal') {
    put(app, header, scores,
      el('div', { class: 'panel' }, el('div', { class: 'sub', style: { marginTop: 0 } }, 'It was'), el('div', { class: 'tqp-secret', style: { color: 'var(--cream)' } }, v.thing),
        el('div', { class: 'tqp-status', style: { fontSize: '20px', textAlign: 'center' } }, v.outcome === 'guessed' ? `${name(v.winner)} got it!` : `Stumped! ${name(v.answerer)} wins the round`)),
      el('button', { class: 'btn wide', style: { minHeight: '52px' }, onclick: () => ctx.act({ type: 'next' }).catch(() => {}) }, v.round + 1 >= v.rounds ? 'See final scores' : 'Next round'),
      el('div', { class: 'sub', style: { textAlign: 'center' } }, 'It also moves on by itself.'));
    return;
  }

  if (v.phase === 'pick') {
    if (!isAns) { put(app, header, scores, el('div', { class: 'panel' }, el('div', { class: 'tqp-status' }, `${name(v.answerer)} is choosing something`), el('div', { class: 'sub' }, 'Then ask yes/no questions to find out what it is.'))); return; }
    const go = () => { const c = S.own.trim(); if (c.length >= 2) ctx.act({ type: 'pick', custom: c }).catch(() => {}); };
    put(app, header, scores,
      el('div', {}, el('div', { class: 'tqp-status' }, 'You are the answerer'), el('div', { class: 'sub' }, 'Pick a card. Only you can see them. Then answer everyone’s questions honestly.')),
      (v.offer || []).map((o, i) => el('button', { class: 'tqp-card', onclick: () => { sfx.flip(); ctx.act({ type: 'pick', index: i }).catch(() => {}); } }, el('small', {}, o.cat), el('b', {}, o.thing))),
      el('button', { class: 'btn ghost wide', style: { minHeight: '48px' }, onclick: () => ctx.act({ type: 'reroll' }).catch(() => {}) }, 'Show me 3 different cards'),
      el('div', { class: 'su-label', style: { color: 'var(--mint)' } }, 'Or think of your own'),
      el('div', { class: 'tqp-send' }, textInput(S, 'own', { placeholder: 'Type something', max: 40, keep: 'own', onEnter: go }), el('button', { class: 'btn', disabled: S.own.trim().length < 2, onclick: go }, 'Go')));
    return;
  }

  // phase: ask
  if (isAns) {
    const blocks = [header, scores, counter,
      el('div', { class: 'panel' }, el('div', { class: 'sub', style: { marginTop: 0 } }, `Your secret${v.secretCat && v.secretCat !== 'Your own' ? ` (${v.secretCat})` : ''}`), el('div', { class: 'tqp-secret' }, v.secret))];
    for (const g of v.guesses) blocks.push(el('div', { class: 'tqp-pend', style: { background: 'rgba(138,74,138,.3)' } },
      el('div', { class: 't' }, `${name(g.by)} guesses: “${g.text}”`),
      el('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' } },
        el('button', { class: 'btn', style: { minHeight: '52px', background: '#2f9d68', color: '#fff' }, onclick: () => ctx.act({ type: 'judge', gid: g.id, ok: true }).catch(() => {}) }, 'Correct!'),
        el('button', { class: 'btn ghost', style: { minHeight: '52px' }, onclick: () => ctx.act({ type: 'judge', gid: g.id, ok: false }).catch(() => {}) }, 'Not it'))));
    for (const q of v.pending) blocks.push(el('div', { class: 'tqp-pend' }, el('div', { class: 't' }, `${name(q.by)}: ${q.text}`), answerBtns(a => ctx.act({ type: 'answer', ans: a, qid: q.id }).catch(() => {}))));
    blocks.push(el('div', { class: 'tqp-pend', style: { background: 'rgba(255,255,255,.05)' } }, el('div', { class: 't', style: { fontSize: '15px', color: 'var(--mint)' } }, v.pending.length ? 'Or answer a question asked out loud' : 'Someone asked out loud? Tap the answer'),
      answerBtns(a => ctx.act({ type: 'answer', ans: a }).catch(() => {}))));
    if (v.final) blocks.push(el('button', { class: 'btn ghost wide', style: { minHeight: '48px' }, onclick: () => { if (confirm('End the round and reveal the answer?')) ctx.act({ type: 'giveup' }).catch(() => {}); } }, 'End round (nobody got it)'));
    if (v.log.length) blocks.push(logEl(6));
    put(app, ...blocks);
    return;
  }

  if (v.solo && playing) {
    const asked = new Set(v.asked);
    const doGuess = (t) => { t = String(t || '').trim(); if (t.length < 2) return; S.find = ''; ctx.act({ type: 'guess', text: t }).catch(() => {}); };
    const sb = [header, el('div', { class: 'wpc-row' }, scoreChips({ ...v, current: null }, ctx)), counter,
      el('div', {}, el('div', { class: 'tqp-status' }, v.final ? 'Last guess!' : 'Think of questions'), el('div', { class: 'sub' }, v.final ? 'All 20 are used. Name the thing!' : 'The computer is thinking of something. Pick questions, then guess.'))];
    if (v.log.length) sb.push(logEl(5));
    // Type any guess and send it; names from the computer's list show up as you type (updated in place, no redraw).
    const box = el('div', { class: 'tqp-chips', style: { flexWrap: 'wrap', minHeight: '44px' } });
    const input = textInput(S, 'find', { placeholder: 'Type your guess…', max: 40, keep: 'find', onEnter: () => doGuess(S.find) });
    const fill = () => {
      const t = S.find.trim(), k = simple(t);
      const hits = k.length >= 2 ? v.names.filter(n => simple(n).split(' ').some(w => w.startsWith(k)) || simple(n).startsWith(k)).slice(0, 6) : [];
      const exact = hits.some(n => simple(n) === k);
      box.replaceChildren(...(t.length >= 2 && !exact ? [el('button', { class: 'tqp-chip', style: { background: 'var(--gold)', color: '#1d1404' }, onclick: () => doGuess(t) }, `Guess “${t}”`)] : []),
        ...hits.map(n => el('button', { class: 'tqp-chip', style: exact && simple(n) === k ? { background: 'var(--gold)', color: '#1d1404' } : null, onclick: () => doGuess(n) }, `Is it ${n}?`)),
        ...(t.length < 2 ? [el('div', { class: 'sub' }, 'A wrong guess costs a question.')] : []));
    };
    input.addEventListener('input', fill); fill();
    sb.push(el('div', { class: 'su-label', style: { color: 'var(--mint)' } }, 'Guess it'), input, box);
    if (!v.final) {
      sb.push(el('div', { class: 'su-label', style: { color: 'var(--mint)' } }, 'Ask a question'),
        groupChips(v, redraw),
        el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, v.traits.filter(t => !S.grp || t.g === S.grp).map(t => el('button', { class: 'btn ghost', style: { minHeight: '48px', justifyContent: 'flex-start', textAlign: 'left', padding: '0 14px' }, disabled: asked.has(t.id), onclick: () => ctx.act({ type: 'ask', trait: t.id }).catch(() => {}) }, t.q))));
    }
    put(app, ...sb);
    return;
  }
  const waiting = v.pending.filter(q => q.by === me);
  const send = () => { const t = S.q.trim(); if (t.length < 3) return; S.q = ''; ctx.act({ type: 'ask', text: t }).catch(() => {}); };
  const guess = () => { const t = S.g.trim(); if (t.length < 2) return; S.g = ''; S.guessing = false; ctx.act({ type: 'guess', text: t }).catch(() => {}); };
  const myGuess = v.guesses.find(g => g.by === me);
  const blocks = [header, scores, counter,
    el('div', {}, el('div', { class: 'tqp-status' }, v.final ? 'Last guesses!' : `Ask ${name(v.answerer)}`), el('div', { class: 'sub' }, v.final ? 'All 20 are used. One final guess each.' : 'Ask out loud, or type a yes/no question.'))];
  if (!playing) { blocks.push(el('div', { class: 'spect' }, "You're watching this game."), logEl(8)); put(app, ...blocks); return; }
  if (v.log.length) blocks.push(logEl(5));
  if (myGuess) blocks.push(el('div', { class: 'tqp-pend' }, el('div', { class: 't' }, `Your guess: “${myGuess.text}”`), el('div', { class: 'sub' }, 'Waiting for the answerer…')));
  if (!v.final) {
    blocks.push(el('div', { class: 'tqp-send' }, textInput(S, 'q', { placeholder: 'Type a question', max: 120, keep: 'q', onEnter: send }), el('button', { class: 'btn', disabled: S.q.trim().length < 3 || waiting.length >= 2, onclick: send }, 'Ask')));
    if (waiting.length) blocks.push(el('div', { class: 'sub' }, `Waiting for an answer: “${waiting[0].text}”`));
    blocks.push(el('div', { class: 'tqp-chips' }, STARTERS.map(s => el('button', { class: 'tqp-chip', disabled: waiting.length >= 2, onclick: () => { ctx.act({ type: 'ask', text: s }).catch(() => {}); } }, s))));
  }
  const canGuess = !myGuess && !(v.final && v.finalDone.includes(me));
  if (canGuess) {
    blocks.push(S.guessing || v.final
      ? el('div', { class: 'tqp-send' }, textInput(S, 'g', { placeholder: 'My guess is…', max: 60, keep: 'g', onEnter: guess }), el('button', { class: 'btn', disabled: S.g.trim().length < 2, onclick: guess }, 'Guess'))
      : el('button', { class: 'btn ghost wide', style: { minHeight: '52px' }, onclick: () => { S.guessing = true; redraw(); setTimeout(() => app.querySelector('[data-keep="g"]')?.focus(), 30); } }, 'I know! Make a guess (a wrong one costs a question)'));
  } else if (v.final && v.finalDone.includes(me)) blocks.push(el('div', { class: 'spect' }, 'You used your last guess.'));
  put(app, ...blocks);
}

function groupChips(v, redraw) {
  const groups = [...new Set(v.traits.map(t => t.g))];
  const left = (g) => v.traits.filter(t => (!g || t.g === g) && !v.asked.includes(t.id)).length;
  return el('div', { class: 'tqp-chips', style: { flexWrap: 'wrap' } }, ['', ...groups].map(g => el('button', { class: `tqp-chip${S.grp === g ? ' on' : ''}`, onclick: () => { S.grp = g; redraw(); } }, `${g || 'All'} (${left(g)})`)));
}

// Computer guesses: you think of something, the computer asks.
function drawCpu(app, v, ctx, header, counter, logEl) {
  if (v.phase === 'think') {
    put(app, header,
      el('div', { class: 'panel' }, el('div', { class: 'tqp-status' }, 'Think of something'),
        el('div', { class: 'sub' }, 'An animal, a food, a place, a job, a toy, something in your house… Keep it in your head. The computer will ask up to 20 questions to work it out.')),
      el('button', { class: 'btn wide', style: { minHeight: '60px', fontSize: '20px' }, onclick: () => { sfx.flip(); ctx.act({ type: 'ready' }).catch(() => {}); } }, 'Got one!'));
    return;
  }
  if (v.phase === 'reveal') {
    const got = v.outcome === 'guessed';
    const send = () => { const t = S.tell.trim(); if (t.length >= 2) ctx.act({ type: 'tell', text: t }).catch(() => {}); };
    put(app, header,
      el('div', { class: 'panel' },
        el('div', { class: 'tqp-status', style: { textAlign: 'center' } }, got ? 'The computer got it!' : 'You stumped the computer!'),
        v.thing ? [el('div', { class: 'sub', style: { textAlign: 'center' } }, 'It was'), el('div', { class: 'tqp-secret' }, v.thing)] : null),
      !got && !v.thing ? [el('div', { class: 'su-label', style: { color: 'var(--mint)' } }, 'What were you thinking of?'),
        el('div', { class: 'tqp-send' }, textInput(S, 'tell', { placeholder: 'It was…', max: 40, keep: 'tell', onEnter: send }), el('button', { class: 'btn', disabled: S.tell.trim().length < 2, onclick: send }, 'Tell'))] : null,
      el('button', { class: 'btn wide', style: { minHeight: '52px' }, onclick: () => ctx.act({ type: 'next' }).catch(() => {}) }, v.round + 1 >= v.rounds ? 'See final scores' : 'Next round'));
    return;
  }
  const cq = v.cq || { kind: 'ask', text: '…' };
  const isGuess = cq.kind === 'guess';
  const answer = (a) => ctx.act({ type: 'answer', ans: a }).catch(() => {});
  put(app, header, counter,
    el('div', { class: 'tqp-cq' }, el('small', {}, isGuess ? (v.final ? 'The computer’s last guess' : 'The computer guesses') : `Question ${v.used + 1}`), el('b', {}, cq.text)),
    isGuess
      ? el('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' } },
        el('button', { class: 'btn', style: { minHeight: '60px', background: '#2f9d68', color: '#fff' }, onclick: () => answer('yes') }, 'Yes, that’s it!'),
        el('button', { class: 'btn', style: { minHeight: '60px', background: '#d2563c', color: '#fff' }, onclick: () => answer('no') }, 'No'))
      : answerBtns(answer),
    isGuess ? null : el('div', { class: 'sub' }, '“Not sure” doesn’t use up a question.'),
    v.log.length ? logEl(6) : null);
}
