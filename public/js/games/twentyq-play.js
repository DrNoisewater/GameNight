// 20 Questions — phone: the answerer picks and answers; everyone else asks and guesses.
import { el, morph, sfx } from '../net.js';
import { ensureStyle, withFocus, textInput, phoneResults, fitKeyboard, KB_CSS } from './wordparty-common.js';
import { CSS, ANS_COLOR, ANS_LABEL, STARTERS, ansTag } from './twentyq-common.js';

const css = CSS + KB_CSS + `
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
.onescreen > *:not(.tqp-log):not(.tqp-list) { flex-shrink: 0; }
.tqp-status { font-size: 21px; line-height: 25px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tqp-hd .sub { font-size: 13px; line-height: 17px; margin: 0; }
.tqp-count { padding: 4px 12px; border-radius: 12px; gap: 8px; min-width: 0; }
.tqp-count b { font-size: 28px; line-height: 34px; }
.tqp-count span { font-size: 13px; white-space: nowrap; }
.tqp-count .s { margin-left: auto; min-width: 0; text-align: right; font-family: var(--serif); font-size: 18px; color: var(--cream); overflow: hidden; text-overflow: ellipsis; }
.tqp-log { flex: 1 1 0; min-height: 0; overflow: hidden; flex-wrap: wrap; align-content: flex-start; gap: 4px 60px; font-size: 14px; }
.tqp-row .q { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tqp-row { line-height: 20px; flex-shrink: 0; width: 100%; }
.tqp-row .tq-ans { font-size: 13px; padding: 0 8px; }
.tqp-send input { height: 44px; box-sizing: border-box; padding: 0 12px; font-size: 16px; }
.tqp-send .btn { min-height: 44px; margin: 0; padding: 0 16px; }
.onescreen .btn { margin: 0; min-height: 44px; padding-top: 0; padding-bottom: 0; }
.tqp-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.tqp-grid .tqp-chip { min-height: 40px; min-width: 0; margin: 0; padding: 2px 8px; border-radius: 8px; font-size: 13px; line-height: 16px; }
.tqp-groups { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; }
.tqp-groups .tqp-chip { min-height: 36px; min-width: 0; margin: 0; padding: 0 2px; border-radius: 8px; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tqp-list { flex: 1 1 0; min-height: 80px; overflow-y: auto; -webkit-overflow-scrolling: touch; display: flex; flex-direction: column; gap: 5px; }
.onescreen .tqp-list .btn { flex-shrink: 0; min-height: 40px; justify-content: flex-start; text-align: left; padding: 2px 12px; font-size: 14px; line-height: 17px; }
.tqp-pend { padding: 8px 10px; gap: 6px; border-radius: 10px; }
.tqp-pend .t { font-size: 17px; line-height: 21px; }
.tqp-ab { min-height: 48px; margin: 0; }
.tqp-secret { font-size: 24px; }
.tqp-card { padding: 6px 14px; min-height: 56px; margin: 0; border-radius: 10px; }
.tqp-card b { font-size: 21px; }
.tqp-cq { padding: 12px 14px; border-radius: 12px; }
.tqp-cq b { font-size: 22px; }
.tqp-note { font-size: 13px; line-height: 17px; color: var(--mint); text-align: center; }
.kb .tqp-groups, .kb .tqp-list, .kb .tqp-grid.quick, .kb .tqp-card { display: none !important; }
`;
// Loose form for suggestions: lower case, no 'a/an/the', no plural s.
const simple = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/^\s*(a|an|the)\s+/, '').replace(/\s+/g, ' ').trim().replace(/(\w{3})s$/, '$1');
const S = { q: '', g: '', own: '', round: -1, guessing: false, find: '', grp: '', tell: '' };
let seen = null;

export function render(app, v, ctx) { ensureStyle('tq-play-css', css); withFocus(app, () => draw(app, v, ctx)); fitKeyboard(); }
const screen = (app, ...kids) => morph(app, el('div', { class: 'onescreen typing' }, ...kids));
const clearField = (app, k) => { const i = app.querySelector(`[data-keep="${k}"]`); if (i) i.value = ''; };

function answerBtns(onPick) {
  return el('div', { class: 'tqp-ansbtns' }, ['yes', 'no', 'sometimes', 'unknown'].map(a => el('button', { class: 'tqp-ab', style: { background: ANS_COLOR[a] }, onclick: () => { sfx.flip(); onPick(a); } }, ANS_LABEL[a])));
}

function draw(app, v, ctx) {
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const me = ctx.pid, playing = v.order.includes(me), isAns = me === v.answerer;
  const redraw = () => { draw(app, v, ctx); ctx.shell?.(); };
  if (v.round !== S.round) { S.round = v.round; S.q = ''; S.g = ''; S.own = ''; S.tell = ''; S.guessing = false; }
  if (v.last && v.last.seq !== seen) { if (seen !== null) { if (v.last.kind === 'answer') sfx.chime(true); try { navigator.vibrate?.(20); } catch (_) {} } seen = v.last.seq; }
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, '20 Questions'), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.finished ? 'Done' : `Round ${Math.min(v.round + 1, v.rounds)}/${v.rounds}`));
  if (v.finished) { morph(app, header, ...phoneResults(v, ctx, 'twentyq')); return; }
  const counter = el('div', { class: 'tqp-count' }, el('b', {}, v.used), el('span', {}, `of ${v.max}${v.cat && v.phase === 'ask' ? ` · ${v.cat}` : ' questions'}`), playing && v.scores ? el('span', { class: 's' }, `${v.scores[me]} pt${v.scores[me] === 1 ? '' : 's'}`) : null);
  // newest first: what doesn't fit drops off the bottom (the TV has the whole list)
  const logEl = (n) => el('div', { class: 'tqp-log', 'data-k': 'log' }, v.log.slice(-n).reverse().map(e => el('div', { class: 'tqp-row' }, el('span', { class: 'n' }, e.n ?? '·'), el('span', { class: 'q' }, e.text || 'Asked out loud'), e.guess ? el('span', { class: 'tq-ans', style: { background: '#8a4a8a' } }, 'No') : ansTag(e.ans))));
  const head = (title, sub) => el('div', { class: 'tqp-hd', 'data-k': 'hd' }, el('div', { class: 'tqp-status' }, title), sub ? el('div', { class: 'sub' }, sub) : null);

  if (v.cpuGuess && playing) { drawCpu(app, v, ctx, header, counter, logEl); return; }
  if (v.phase === 'reveal') {
    screen(app, header,
      el('div', { class: 'panel' }, el('div', { class: 'sub', style: { marginTop: 0 } }, 'It was'), el('div', { class: 'tqp-secret', style: { color: 'var(--cream)' } }, v.thing),
        el('div', { class: 'tqp-status', style: { fontSize: '18px', textAlign: 'center', whiteSpace: 'normal' } }, v.outcome === 'guessed' ? `${name(v.winner)} got it!` : `Stumped! ${name(v.answerer)} wins the round`)),
      el('button', { class: 'btn wide', onclick: () => { sfx.tick(); ctx.act({ type: 'next' }).catch(() => {}); } }, v.round + 1 >= v.rounds ? 'See final scores' : 'Next round'),
      el('div', { class: 'tqp-note' }, `It moves on by itself.${playing ? ` You have ${v.scores[me]} points.` : ''}`));
    return;
  }

  if (v.phase === 'pick') {
    if (!isAns) { screen(app, header, el('div', { class: 'panel' }, el('div', { class: 'tqp-status' }, `${name(v.answerer)} is choosing`), el('div', { class: 'sub' }, 'Then ask yes/no questions to find out what it is.'))); return; }
    const go = () => { const c = S.own.trim(); if (c.length >= 2) { sfx.flip(); ctx.act({ type: 'pick', custom: c }).catch(() => {}); } };
    screen(app, header,
      head('You are the answerer', 'Pick a card or type your own. Answer honestly.'),
      (v.offer || []).map((o, i) => el('button', { class: 'tqp-card', onclick: () => { sfx.flip(); ctx.act({ type: 'pick', index: i }).catch(() => {}); } }, el('small', {}, o.cat), el('b', {}, o.thing))),
      el('button', { class: 'btn ghost wide nokb', onclick: () => { sfx.tick(); ctx.act({ type: 'reroll' }).catch(() => {}); } }, 'Show me 3 different cards'),
      el('div', { class: 'tqp-send' }, textInput(S, 'own', { placeholder: 'Or type your own', max: 40, keep: 'own', onEnter: go }), el('button', { class: 'btn', onclick: go }, 'Go')));
    return;
  }

  // phase: ask
  if (isAns) {
    // one thing to answer at a time: guesses first, then questions, then anything asked out loud
    const g = v.guesses[0], q = v.pending[0];
    const waiting = v.guesses.length + v.pending.length - 1;
    const judge = (ok) => () => { sfx.flip(); ctx.act({ type: 'judge', gid: g.id, ok }).catch(() => {}); };
    screen(app, header, counter,
      el('div', { class: 'panel', style: { textAlign: 'center', gap: 0 } }, el('div', { class: 'sub', style: { marginTop: 0 } }, `Your secret${v.secretCat && v.secretCat !== 'Your own' ? ` (${v.secretCat})` : ''}`), el('div', { class: 'tqp-secret' }, v.secret)),
      g ? el('div', { class: 'tqp-pend', 'data-k': `g${g.id}`, style: { background: 'rgba(138,74,138,.35)' } },
        el('div', { class: 't' }, `${name(g.by)} guesses: “${g.text}”`),
        el('div', { class: 'tqp-grid' }, el('button', { class: 'btn', style: { background: '#2f9d68', color: '#fff' }, onclick: judge(true) }, 'Correct!'),
          el('button', { class: 'btn ghost', onclick: judge(false) }, 'Not it')))
        : el('div', { class: 'tqp-pend', 'data-k': q ? `q${q.id}` : 'loud' }, el('div', { class: 't' }, q ? `${name(q.by)}: ${q.text}` : 'Asked out loud? Tap the answer'),
          answerBtns(a => ctx.act(q ? { type: 'answer', ans: a, qid: q.id } : { type: 'answer', ans: a }).catch(() => {}))),
      el('div', { class: 'tqp-note' }, waiting > 0 ? `${waiting} more waiting` : ' '),
      v.final ? el('button', { class: 'btn ghost wide', onclick: () => { if (confirm('End the round and reveal the answer?')) ctx.act({ type: 'giveup' }).catch(() => {}); } }, 'End round (nobody got it)') : null,
      logEl(10));
    return;
  }

  if (v.solo && playing) {
    const asked = new Set(v.asked);
    const doGuess = (t) => { t = String(t || '').trim(); if (t.length < 2) return; S.find = ''; clearField(app, 'find'); sfx.tick(); ctx.act({ type: 'guess', text: t }).catch(() => {}); };
    // Type any guess and send it; names from the computer's list show up as you type.
    const t = S.find.trim(), k = simple(t);
    const hits = k.length >= 2 ? v.names.filter(n => simple(n).split(' ').some(w => w.startsWith(k)) || simple(n).startsWith(k)).slice(0, 3) : [];
    const exact = hits.some(n => simple(n) === k);
    const gold = { background: 'var(--gold)', color: '#1d1404' };
    const sugg = [...(t.length >= 2 && !exact ? [el('button', { class: 'tqp-chip', style: gold, onclick: () => doGuess(t) }, `Guess “${t}”`)] : []),
      ...hits.map(n => el('button', { class: 'tqp-chip', style: simple(n) === k ? gold : null, onclick: () => doGuess(n) }, `Is it ${n}?`))];
    screen(app, header, counter,
      head(v.final ? 'Last guess!' : 'Ask, then guess', v.final ? 'All 20 are used. Name the thing!' : 'A wrong guess costs a question.'),
      logEl(3),
      el('div', { class: 'tqp-send' }, textInput(S, 'find', { placeholder: 'Type your guess…', max: 40, keep: 'find', onEnter: () => doGuess(S.find), attrs: { oninput: (e) => { S.find = e.target.value; redraw(); fitKeyboard(); } } }),
        el('button', { class: 'btn', onclick: () => doGuess(S.find) }, 'Guess')),
      el('div', { class: 'tqp-grid' }, sugg),
      v.final ? null : [groupChips(v, redraw),
        el('div', { class: 'tqp-list', 'data-k': `list-${S.grp}` }, v.traits.filter(t2 => (!S.grp || t2.g === S.grp) && !asked.has(t2.id)).map(t2 => el('button', { class: 'btn ghost', onclick: () => { sfx.flip(); ctx.act({ type: 'ask', trait: t2.id }).catch(() => {}); } }, t2.q)))]);
    return;
  }
  const waiting = v.pending.filter(q => q.by === me);
  const busy = waiting.length >= 2;
  const ask = (text) => { sfx.flip(); ctx.act({ type: 'ask', text }).catch(() => {}); };
  const send = () => { const t = S.q.trim(); if (t.length < 3 || busy) return; S.q = ''; clearField(app, 'q'); ask(t); };
  const guess = () => { const t = S.g.trim(); if (t.length < 2) return; S.g = ''; S.guessing = false; sfx.tick(); ctx.act({ type: 'guess', text: t }).catch(() => {}); };
  const myGuess = v.guesses.find(g => g.by === me);
  const blocks = [header, counter,
    head(v.final ? 'Last guesses!' : `Ask ${name(v.answerer)}`, waiting.length ? `Waiting: “${waiting[0].text}”` : v.final ? 'All 20 are used. One final guess each.' : 'Ask out loud, or type a yes/no question.')];
  if (!playing) { screen(app, ...blocks, el('div', { class: 'spect' }, "You're watching this game."), logEl(10)); return; }
  blocks.push(logEl(8));
  if (myGuess) blocks.push(el('div', { class: 'tqp-pend', 'data-k': 'mine' }, el('div', { class: 't' }, `Your guess: “${myGuess.text}”`), el('div', { class: 'tqp-note' }, 'Waiting for the answerer…')));
  const canGuess = !myGuess && !(v.final && v.finalDone.includes(me));
  const guessing = canGuess && (S.guessing || v.final);
  if (!v.final && !guessing) {
    const asked = new Set([...v.log.map(e => e.text), ...v.pending.map(q => q.text)]);
    blocks.push(el('div', { class: 'tqp-send', 'data-k': 'ask' }, textInput(S, 'q', { placeholder: 'Type a question', max: 120, keep: 'q', onEnter: send }), el('button', { class: 'btn', disabled: busy, onclick: send }, 'Ask')),
      el('div', { class: 'tqp-grid quick', 'data-k': 'quick' }, STARTERS.filter(x => !asked.has(x)).slice(0, 4).map(x => el('button', { class: 'tqp-chip', disabled: busy, onclick: () => ask(x) }, x))));
  }
  if (guessing) {
    blocks.push(el('div', { class: 'tqp-send', 'data-k': 'guess' }, textInput(S, 'g', { placeholder: 'My guess is…', max: 60, keep: 'g', onEnter: guess }), el('button', { class: 'btn', onclick: guess }, 'Guess')),
      el('div', { class: 'tqp-note' }, 'A wrong guess costs a question.'),
      v.final ? null : el('button', { class: 'btn ghost wide nokb', onclick: () => { sfx.tick(); S.guessing = false; redraw(); } }, 'Back to questions'));
  } else if (canGuess) blocks.push(el('button', { class: 'btn ghost wide nokb', 'data-k': 'open', onclick: () => { sfx.tick(); S.guessing = true; redraw(); app.querySelector('[data-keep="g"]')?.focus(); } }, 'I know! Make a guess'));
  else if (v.final && v.finalDone.includes(me)) blocks.push(el('div', { class: 'spect' }, 'You used your last guess.'));
  screen(app, ...blocks);
}

function groupChips(v, redraw) {
  const groups = [...new Set(v.traits.map(t => t.g))];
  const left = (g) => v.traits.filter(t => (!g || t.g === g) && !v.asked.includes(t.id)).length;
  return el('div', { class: 'tqp-groups' }, ['', ...groups].map(g => el('button', { class: `tqp-chip${S.grp === g ? ' on' : ''}`, onclick: () => { sfx.tick(); S.grp = g; redraw(); } }, `${g || 'All'} (${left(g)})`)));
}

// Computer guesses: you think of something, the computer asks.
function drawCpu(app, v, ctx, header, counter, logEl) {
  if (v.phase === 'think') {
    screen(app, header,
      el('div', { class: 'panel' }, el('div', { class: 'tqp-status' }, 'Think of something'),
        el('div', { class: 'sub' }, 'An animal, a food, a place, a job, a toy, something in your house… Keep it in your head. The computer will ask up to 20 questions to work it out.')),
      el('button', { class: 'btn wide', style: { minHeight: '60px', fontSize: '20px' }, onclick: () => { sfx.flip(); ctx.act({ type: 'ready' }).catch(() => {}); } }, 'Got one!'));
    return;
  }
  if (v.phase === 'reveal') {
    const got = v.outcome === 'guessed';
    const send = () => { const t = S.tell.trim(); if (t.length >= 2) { sfx.tick(); ctx.act({ type: 'tell', text: t }).catch(() => {}); } };
    screen(app, header,
      el('div', { class: 'panel' },
        el('div', { class: 'tqp-status', style: { textAlign: 'center' } }, got ? 'The computer got it!' : 'You stumped the computer!'),
        v.thing ? [el('div', { class: 'sub', style: { textAlign: 'center' } }, 'It was'), el('div', { class: 'tqp-secret' }, v.thing)] : null),
      !got && !v.thing ? [el('div', { class: 'su-label', style: { color: 'var(--mint)' } }, 'What were you thinking of?'),
        el('div', { class: 'tqp-send' }, textInput(S, 'tell', { placeholder: 'It was…', max: 40, keep: 'tell', onEnter: send }), el('button', { class: 'btn', onclick: send }, 'Tell'))] : null,
      el('button', { class: 'btn wide', style: { minHeight: '52px' }, onclick: () => ctx.act({ type: 'next' }).catch(() => {}) }, v.round + 1 >= v.rounds ? 'See final scores' : 'Next round'));
    return;
  }
  const cq = v.cq || { kind: 'ask', text: '…' };
  const isGuess = cq.kind === 'guess';
  const answer = (a) => ctx.act({ type: 'answer', ans: a }).catch(() => {});
  screen(app, header, counter,
    el('div', { class: 'tqp-cq' }, el('small', {}, isGuess ? (v.final ? 'The computer’s last guess' : 'The computer guesses') : `Question ${v.used + 1}`), el('b', {}, cq.text)),
    isGuess
      ? el('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' } },
        el('button', { class: 'btn', style: { minHeight: '60px', background: '#2f9d68', color: '#fff' }, onclick: () => { sfx.chime(true); answer('yes'); } }, 'Yes, that’s it!'),
        el('button', { class: 'btn', style: { minHeight: '60px', background: '#d2563c', color: '#fff' }, onclick: () => { sfx.flip(); answer('no'); } }, 'No'))
      : answerBtns(answer),
    isGuess ? null : el('div', { class: 'sub' }, '“Not sure” doesn’t use up a question.'),
    logEl(10));
}
