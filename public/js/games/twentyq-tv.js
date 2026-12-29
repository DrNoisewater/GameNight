// 20 Questions — TV: question counter, Q&A log, guesses waiting.
import { el, morph } from '../net.js';
import { ensureStyle, CHIP_CSS } from './wordparty-common.js';
import { CSS, ansTag, dots } from './twentyq-common.js';

const css = CSS + CHIP_CSS + `
.tqt { display: flex; gap: 36px; height: 100%; align-items: stretch; }
.tqt-left { width: 430px; flex-shrink: 0; display: flex; flex-direction: column; gap: 18px; }
.tqt-count { background: var(--panel); border-radius: 24px; box-shadow: inset 0 0 0 1px var(--line); padding: 20px 24px 24px; display: flex; flex-direction: column; gap: 16px; }
.tqt-count .big { font-family: var(--serif); font-size: 120px; font-weight: 800; line-height: .95; color: var(--gold); font-variant-numeric: tabular-nums; }
.tqt-count .big small { font-size: 44px; color: var(--mint); font-weight: 700; }
.tqt-count .lbl { font-size: 14px; font-weight: 700; letter-spacing: 1.6px; text-transform: uppercase; color: var(--mint); opacity: .85; }
.tqt-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 16px; }
.tqt-top { display: flex; align-items: center; gap: 16px; height: 44px; flex-shrink: 0; }
.tqt-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); }
.tqt-who { font-family: var(--serif); font-size: 42px; font-weight: 700; line-height: 1.05; height: 2.1em; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.tqt-sub { font-size: 20px; line-height: 26px; color: var(--mint); margin-top: 4px; height: 52px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.tqt-log > * { flex-shrink: 0; }
.tqt-log { flex: 1; min-height: 0; background: var(--panel); border-radius: 22px; box-shadow: inset 0 0 0 1px var(--line); padding: 14px 20px; display: flex; flex-direction: column; justify-content: flex-end; gap: 8px; overflow: hidden; }
.tqt-row { display: flex; align-items: center; gap: 14px; font-size: 24px; line-height: 1.2; }
.tqt-row .n { width: 40px; font-family: var(--serif); font-weight: 800; color: var(--gold); text-align: right; flex-shrink: 0; }
.tqt-row .q { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tqt-row .q small { color: var(--mint); font-size: 16px; margin-left: 8px; }
.tqt-row .tq-ans { font-size: 17px; padding: 4px 14px; }
.tqt-row.pend .q { color: var(--gold); }
.tqt-guess { display: flex; align-items: center; gap: 12px; background: rgba(var(--gold-rgb), .16); border-radius: 14px; padding: 10px 16px; font-size: 24px; font-weight: 700; }
.tqt-reveal { background: var(--cream); color: var(--ink); border-radius: 24px; padding: 22px 30px; display: flex; flex-direction: column; gap: 6px; }
.tqt-reveal .it { font-family: var(--serif); font-size: 64px; font-weight: 800; line-height: 1; }
.tqt-reveal .lb { font-size: 14px; font-weight: 700; letter-spacing: 1.6px; text-transform: uppercase; color: var(--ink-soft); }
.tqt-foot { min-height: 44px; flex-shrink: 0; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.tqt-foot .wpc-chip { font-size: 18px; padding: 7px 16px 7px 11px; }
.tqt-foot .wpc-chip b { font-size: 22px; }
.tqt-count { background: linear-gradient(#232563, #12133a); border: 2px solid rgba(160,170,255,.35); border-radius: 18px; }
.tqt-count .big { color: #ffe39a; text-shadow: 0 0 18px rgba(255,200,74,.5); }
.tqt-log { background: rgba(12,13,46,.75); border: 2px solid rgba(160,170,255,.25); border-radius: 18px; }
.tqt-row .q::before { content: '? '; color: #7ee8de; font-weight: 800; }
.tqt-row.pend .q::before { content: none; }
.tqt-row .n { color: #7ee8de; }
.tqt-guess { background: rgba(194,122,194,.25); border: 2px dashed #c27ac2; }
.tqt-reveal { background: radial-gradient(circle at 50% 0%, #fff6c0, #e8d68a); border-radius: 18px; box-shadow: 0 0 40px rgba(255,220,120,.4); }
.tqt-title { text-shadow: 0 0 14px rgba(110,240,230,.5); }
`;

export function render(root, v, ctx) {
  ensureStyle('tq-tv-css', css);
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const L = v.last;
  if (L && ctx.prev && ctx.prev.last?.seq !== L.seq) {
    if (L.kind === 'answer') L.ans === 'yes' ? ctx.sfx.chime(true) : L.ans === 'no' ? ctx.sfx.chime(false) : ctx.sfx.tick();
    else if (L.kind === 'win') ctx.sfx.chime(true);
    else if (L.kind === 'miss') { ctx.sfx.chime(false); ctx.toast(`${name(L.pid)} guessed wrong`); }
    else if (L.kind === 'start') ctx.sfx.flip();
  }
  if (ctx.prev && ctx.prev.phase !== 'reveal' && v.phase === 'reveal' && v.outcome === 'stumped') ctx.sfx.boom();

  let who, sub = '';
  if (v.cpuGuess) {
    if (v.finished) who = 'That was three rounds!';
    else if (v.phase === 'think') { who = 'Think of something…'; sub = 'Anything at all. Then tap “Got one!” on your phone.'; }
    else if (v.phase === 'reveal') who = v.outcome === 'guessed' ? 'The computer got it!' : 'You stumped the computer!';
    else { who = v.cq?.text || '…'; sub = v.cq?.kind === 'guess' ? 'The computer is guessing. Is it right?' : v.final ? 'Last chance for the computer' : 'The computer asks. Answer on your phone.'; }
  } else if (v.finished) who = 'That was everyone!';
  else if (v.phase === 'pick') { who = `${name(v.answerer)} is choosing something…`; sub = 'Get your questions ready'; }
  else if (v.phase === 'reveal') who = v.outcome === 'guessed' ? `${name(v.winner)} got it!` : `Stumped! ${name(v.answerer)} wins this round`;
  else { who = v.solo ? 'Work out what the computer picked' : `Ask ${name(v.answerer)} a yes/no question`; sub = v.solo ? (v.final ? 'All 20 used. One last guess!' : 'Choose questions and guess on your phone.') : v.final ? 'All 20 used. Everyone gets one last guess!' : 'Out loud, or typed on your phone. Guess any time.'; }

  const room = Math.max(1, (v.phase === 'reveal' ? 4 : v.players > 5 || v.order.length > 5 ? 7 : 8) - Math.min(3, v.pending.length) - v.guesses.length);
  const rows = v.log.slice(-room).map(e => el('div', { class: 'tqt-row' },
    el('span', { class: 'n' }, e.n != null ? e.n : '·'),
    el('span', { class: 'q' }, e.text || 'Asked out loud', e.by ? el('small', {}, name(e.by)) : null),
    e.guess ? el('span', { class: 'tq-ans', style: { background: '#8a4a8a' } }, 'Wrong guess') : ansTag(e.ans)));
  const pend = v.pending.slice(0, 3).map(q => el('div', { class: 'tqt-row pend' }, el('span', { class: 'n' }, '?'), el('span', { class: 'q' }, q.text, el('small', {}, name(q.by))), el('span', { class: 'chip' }, 'waiting')));
  const guesses = v.guesses.map(g => el('div', { class: 'tqt-guess' }, el('span', {}, `${name(g.by)} guesses: “${g.text}”`), el('span', { class: 'muted', style: { marginLeft: 'auto', fontSize: '18px' } }, 'waiting for the answerer')));

  const reveal = v.phase === 'reveal' ? el('div', { class: 'tqt-reveal' }, el('div', { class: 'lb' }, 'It was'), el('div', { class: 'it' }, v.thing || '?'),
    el('div', { style: { fontSize: '20px', color: 'var(--ink-soft)' } }, v.outcome === 'guessed' ? `Found with ${v.history[v.history.length - 1]?.used ?? v.used} questions` : v.cpuGuess ? (v.thing ? 'The computer never got there' : 'Tell the computer on your phone') : 'Nobody worked it out')) : null;

  morph(root, el('div', { class: 'tqt' },
    el('div', { class: 'tqt-left' },
      el('div', { class: 'tqt-count' }, el('div', { class: 'lbl' }, 'Questions used'), el('div', { class: 'big' }, v.used, el('small', {}, ` / ${v.max}`)), dots(v))),
    el('div', { class: 'tqt-main' },
      el('div', { class: 'tqt-top' }, el('span', { class: 'tqt-title' }, '20 Questions'),
        v.cat && v.phase === 'ask' ? el('span', { class: 'hb-cat', style: { background: 'rgba(var(--gold-rgb), .16)', color: 'var(--gold)', borderRadius: '999px', padding: '6px 18px', fontWeight: 700 } }, `Clue: ${v.cat}`) : null,
        el('span', { class: 'muted', style: { marginLeft: 'auto', fontSize: '20px' } }, v.finished ? '' : `Round ${Math.min(v.round + 1, v.rounds)} of ${v.rounds}`)),
      el('div', {}, el('div', { class: 'tqt-who' }, who), el('div', { class: 'tqt-sub' }, sub)),
      reveal,
      el('div', { class: 'tqt-log' }, rows.length || pend.length || guesses.length ? [rows, pend, guesses] : el('div', { style: { fontSize: '26px', color: 'var(--mint)', textAlign: 'center', alignSelf: 'center', marginBottom: '60px' } }, v.phase === 'pick' ? '…' : v.cpuGuess ? (v.phase === 'think' ? 'Waiting for you to think of something' : 'The computer’s questions will show up here') : 'No questions yet. Ask away!')),
      el('div', { class: 'tqt-foot' }, el('div', { class: 'wpc-row' }, v.order.map(id => el('span', { class: `wpc-chip${(v.cpuGuess ? id !== v.answerer : id === v.answerer) && !v.finished ? ' on' : ''}` },
        el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '16px', height: '16px' } }), el('span', {}, name(id)), el('b', {}, v.scores[id]),
        !v.finished && (v.cpuGuess || id === v.answerer) ? el('small', { style: { opacity: .7 } }, v.cpuGuess ? (id === v.answerer ? 'thinking of it' : 'guessing') : 'answerer') : null))),
        el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause')))));
}
export const resultsBehind = true;
