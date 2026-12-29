// Fib Finder — phone. Type your fib, pick the answer you think is true, then see how many points you won.
import { el, morph, sfx } from '../net.js';
import { phoneResults, fitKeyboard, KB_CSS } from './wordparty-common.js';

const css = `
.ffp { display: flex; flex-direction: column; gap: 14px; flex: 1; }
.ffp-me { display: flex; align-items: center; justify-content: space-between; background: var(--panel); box-shadow: inset 0 0 0 1px var(--line); border-radius: 16px; padding: 10px 16px; }
.ffp-me .l { font-size: 12px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: var(--mint); }
.ffp-me .s { font-family: var(--serif); font-size: 28px; font-weight: 800; letter-spacing: -.02em; }
.ffp-tag { font-size: 12px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; color: var(--mint); display: flex; justify-content: space-between; align-items: center; }
.ffp-tag b { color: var(--gold); font-family: var(--serif); font-size: 18px; letter-spacing: 0; }
.ffp-x2 { background: var(--gold); color: var(--on-accent); border-radius: 999px; padding: 2px 10px; }
.ffp-q { font-family: var(--serif); font-size: 24px; font-weight: 700; line-height: 1.28; letter-spacing: -.01em; background: var(--panel); box-shadow: inset 0 0 0 1px var(--line); border-radius: 18px; padding: 16px 16px; }
.ffp-blank { display: inline-block; min-width: 70px; border-bottom: 3px solid var(--gold); color: var(--gold); text-align: center; line-height: 1.05; margin: 0 3px; }
.ffp-blank.filled { color: #7fe0a6; border-bottom-color: #7fe0a6; }
.ffp-box { display: flex; flex-direction: column; gap: 10px; }
.ffp-box input { width: 100%; box-sizing: border-box; min-height: 58px; border-radius: 16px; border: none; padding: 0 16px; font-size: 20px; font-weight: 600; color: var(--cream); background: rgba(255,255,255,.1); box-shadow: inset 0 0 0 2px var(--line); outline: none; font-family: inherit; }
.ffp-box input:focus { box-shadow: inset 0 0 0 2px var(--gold); }
.ffp-box .btn { min-height: 56px; font-size: 19px; }
.ffp-count { font-size: 13px; text-align: right; color: rgba(241,239,232,.5); }
.ffp-big { font-family: var(--serif); font-size: 28px; font-weight: 800; text-align: center; letter-spacing: -.02em; }
.ffp-sub { font-size: 15px; color: var(--mint); text-align: center; line-height: 1.35; }
.ffp-timer { font-family: var(--serif); font-weight: 800; color: var(--gold); }
.ffp-locked { text-align: center; background: rgba(47,158,98,.22); box-shadow: inset 0 0 0 1px rgba(127,224,166,.5); border-radius: 18px; padding: 16px; }
.ffp-locked .mine { font-family: var(--serif); font-size: 26px; font-weight: 800; margin-top: 6px; overflow-wrap: anywhere; }
.ffp-ch { display: flex; flex-direction: column; gap: 10px; }
.ffp-ch button { display: flex; align-items: center; gap: 14px; text-align: left; border: none; border-radius: 16px; padding: 12px 16px; min-height: 60px; background: rgba(255,255,255,.08); box-shadow: inset 0 0 0 1px var(--line); color: var(--cream); font-size: 20px; font-weight: 600; font-family: inherit; overflow-wrap: anywhere; }
.ffp-ch button:active:not(:disabled) { background: rgba(var(--gold-rgb), .22); }
.ffp-ch .k { width: 34px; height: 34px; border-radius: 9px; flex-shrink: 0; background: rgba(var(--gold-rgb), .14); color: var(--gold); font-family: var(--serif); font-weight: 800; display: flex; align-items: center; justify-content: center; }
.ffp-ch .own { margin-left: auto; font-size: 12px; font-weight: 800; letter-spacing: 1.2px; text-transform: uppercase; color: var(--mint); white-space: nowrap; }
.ffp-ch button:disabled { opacity: .55; }
.ffp-ch button.mine { opacity: .4; }
.ffp-ch button.picked { opacity: 1; background: rgba(var(--gold-rgb), .22); box-shadow: inset 0 0 0 2px var(--gold); }
.ffp-ch button.truth { opacity: 1; background: #2f9e62; color: #fff; box-shadow: none; } .ffp-ch button.truth .k { background: rgba(255,255,255,.25); color: #fff; }
.ffp-ch button.wrongpick { opacity: 1; background: rgba(224,86,58,.35); box-shadow: inset 0 0 0 2px #e0563a; }
.ffp-gain { text-align: center; border-radius: 20px; padding: 18px 12px; background: rgba(255,255,255,.06); box-shadow: inset 0 0 0 1px var(--line); }
.ffp-gain .n { font-family: var(--serif); font-size: 56px; font-weight: 800; letter-spacing: -.03em; color: #7fe0a6; line-height: 1.05; }
.ffp-gain .n.zero { color: rgba(241,239,232,.55); }
.ffp-lines { display: flex; flex-direction: column; gap: 6px; font-size: 16px; text-align: left; margin-top: 10px; }
.ffp-lines div { padding: 6px 10px; border-radius: 10px; background: rgba(255,255,255,.05); }
.ffp-list { display: flex; flex-direction: column; gap: 6px; margin-top: auto; }
.ffp-row { display: flex; align-items: center; gap: 10px; font-size: 15px; padding: 6px 4px; border-bottom: 1px solid var(--line); }
.ffp-row .nm { flex: 1; } .ffp-row .sc { font-family: var(--serif); font-weight: 800; } .ffp-row.me .nm { font-weight: 700; color: var(--gold); }
.ffp-row .sw { width: 12px; height: 12px; border-radius: 50%; }
.ffp-me { background: #f1ede0; color: #141414; border-radius: 2px; box-shadow: 3px 4px 0 rgba(0,0,0,.55); border-top: 6px solid var(--gold); }
.ffp-me .l { color: #4a4638; }
.ffp-me .s, .ffp-big { font-family: 'Abril Fatface', var(--serif), serif; font-weight: 400; }
.ffp-q { background: #fff; color: #141414; border-radius: 0; border: 4px solid #141414; font-family: 'Abril Fatface', var(--serif), serif; font-weight: 400; box-shadow: 5px 5px 0 var(--gold); }
.ffp-blank { color: #c4001a; border-bottom-color: #c4001a; }
.ffp-blank.filled { color: #0a7a3a; border-bottom-color: #0a7a3a; }
.ffp-box input { border-radius: 2px; }
.ffp { gap: 8px; flex: 1 1 0; min-height: 0; }
.ffp > * { flex-shrink: 0; margin: 0; }
.ffp-q { font-size: 20px; padding: 9px 12px; line-height: 1.28; box-shadow: 4px 4px 0 var(--gold); margin-right: 4px; }
.ffp-q.long { font-size: 16px; }
.ffp-box { gap: 6px; }
.ffp-box input { min-height: 46px; font-size: 18px; padding: 0 12px; }
.ffp .ffp-box .btn { min-height: 46px; margin: 0; padding-top: 0; padding-bottom: 0; font-size: 18px; }
.ffp-count { line-height: 16px; }
.ffp-sub { font-size: 14px; line-height: 18px; }
.ffp-locked { padding: 10px; border-radius: 10px; }
.ffp-locked .mine { font-size: 22px; }
.ffp-ch { flex: 1 1 0; min-height: 0; max-height: 520px; display: grid; grid-template-columns: minmax(0, 1fr); grid-auto-rows: minmax(0, 1fr); gap: 5px; }
.ffp-ch.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.ffp .ffp-ch button { min-height: 40px; min-width: 0; margin: 0; padding: 2px 10px; font-size: 16px; line-height: 1.15; gap: 8px; border-radius: 10px; overflow: hidden; }
.ffp .ffp-ch.two button { font-size: 14px; padding: 2px 7px; gap: 6px; }
.ffp-ch .k { width: 24px; height: 24px; border-radius: 6px; }
.ffp-ch .t { flex: 1; min-width: 0; word-wrap: break-word; }
.ffp-ch .own { font-size: 13px; letter-spacing: 0; }
.ffp-ch.two .own { display: none; }
.ffp-ch.two button.mine { border: 2px dashed var(--gold); }
.ffp-gain { padding: 8px 10px; border-radius: 10px; }
.ffp-gain .n { font-size: 40px; }
.ffp-lines { gap: 4px; font-size: 14px; line-height: 18px; margin-top: 4px; }
.ffp-lines div { padding: 4px 8px; }
.kb .ffp-count { display: none; }
`;
function ensureCss() { if (!document.getElementById('ff-play-css')) document.head.append(el('style', { id: 'ff-play-css' }, css)); }

const LETTERS = 'ABCDEFGHI';
const S = { text: '', round: null };
const fmt = (n) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString();

export function render(app, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = (id) => P.get(id)?.name || '?';
  const color = (id) => P.get(id)?.color || '#888';
  const me = ctx.pid;
  const playing = v.order.includes(me);
  const act = (a) => ctx.act(a).catch(() => {});

  if (S.round !== v.round) { S.round = v.round; S.text = ''; }

  const parts = (v.q || '').split('___');
  const filled = v.answer != null;
  const question = el('div', { class: `ffp-q${(v.q || '').length > 100 ? ' long' : ''}` }, parts[0], el('span', { class: `ffp-blank${filled ? ' filled' : ''}` }, filled ? v.answer : ' '), parts[1] || '');
  const timer = (label) => v.ends ? el('span', {}, label, ' ', el('b', { class: 'ffp-timer', 'data-ends': String(v.ends), 'data-fmt': 's' }, ''), 's') : null;
  const tag = (label) => el('div', { class: 'ffp-tag' }, el('span', {}, `Round ${v.round} of ${v.rounds}`),
    v.mult > 1 ? el('span', { class: 'ffp-x2' }, 'Double points') : null, label);

  let body = [];
  let focusInput = false;
  if (v.phase === 'write') {
    const done = v.wrote.includes(me);
    body = [tag(timer('Time')), question];
    if (!playing) body.push(el('div', { class: 'ffp-sub' }, 'You’re watching this game.'));
    else if (done) {
      body.push(el('div', { class: 'ffp-locked', 'data-k': 'locked' }, el('div', { class: 'ffp-sub' }, 'Your fib is locked in'), el('div', { class: 'mine' }, v.myFib || '')),
        el('div', { class: 'ffp-sub' }, `Waiting for the others (${v.wrote.length} of ${v.order.length} ready)…`));
    } else {
      const send = () => {
        const text = S.text.trim();
        if (!text) { ctx.toast('Type a fib first.'); return; }
        sfx.tick(); act({ type: 'fib', text });
      };
      body.push(el('div', { class: 'ffp-box', 'data-k': 'box' },
        el('input', { id: 'ff-input', type: 'text', maxlength: '40', autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'send', placeholder: 'Type a believable fake answer',
          value: S.text, oninput: (e) => { S.text = e.target.value; e.target.parentNode.querySelector('.ffp-count').textContent = `${e.target.value.length} / 40`; },
          onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } } }),
        el('div', { class: 'ffp-count' }, `${S.text.length} / 40`), el('button', { class: 'btn wide', onclick: send }, 'Lock in my fib')),
        el('div', { class: 'ffp-sub nokb' }, 'Make it sound real! Every player you fool earns you 500.'));
    }
  } else if (v.phase === 'vote' || v.phase === 'reveal' || v.phase === 'done') {
    const voting = v.phase === 'vote';
    const mine = v.mine || [];
    const myVote = v.myVote;
    const has = myVote != null;
    const choose = (i) => { sfx.flip(); act({ type: 'vote', choice: i }); };
    const buttons = el('div', { class: `ffp-ch${(v.options || []).length > 6 ? ' two' : ''}`, 'data-k': 'ch' }, (v.options || []).map((o, i) => {
      let cls = '';
      if (voting) cls = i === myVote ? 'picked' : mine.includes(i) ? 'mine' : '';
      else if (o.shown) cls = o.kind === 'truth' ? 'truth' : i === myVote ? 'wrongpick' : mine.includes(i) ? 'picked' : '';
      else cls = i === myVote ? 'picked' : '';
      const can = voting && playing && !has && !mine.includes(i);
      return el('button', { class: cls, disabled: !can, onclick: can ? () => choose(i) : null },
        el('span', { class: 'k' }, LETTERS[i]), el('span', { class: 't' }, o.text), mine.includes(i) ? el('span', { class: 'own' }, 'Your fib') : null);
    }));
    if (voting) {
      body = [tag(timer('Time')), question,
        el('div', { class: 'ffp-sub' }, !playing ? 'You’re watching this game.' : has ? `Locked in. Waiting for the others (${v.voted.length} of ${v.order.length})…` : 'Which one is true? You can’t pick your own fib.'), buttons];
    } else {
      const gain = (v.roundGain && v.roundGain[me]) || 0;
      const complete = v.revealIdx >= v.total;
      const lines = [];
      if (playing && complete && v.options) {
        const pick = has ? v.options[myVote] : null;
        if (!has) lines.push('You didn’t pick an answer in time.');
        else if (pick.kind === 'truth') lines.push(`You found the truth! +${fmt(1000 * v.mult)}`);
        else lines.push(`You fell for “${pick.text}”${pick.authors && pick.authors.length ? ` (a fib by ${pick.authors.map(name).join(' and ')})` : ' (a house fib)'}.`);
        mine.forEach(i => { const o = v.options[i]; lines.push(o.voters.length ? `Your fib fooled ${o.voters.map(name).join(', ')}: +${fmt(500 * v.mult * o.voters.length)}` : 'Your fib fooled nobody this time.'); });
      }
      body = [tag(null), question, playing ? el('div', { class: 'ffp-gain' },
        el('div', { class: 'ffp-sub' }, complete ? 'Your points this round' : 'Watch the TV…'),
        el('div', { class: `n${gain ? '' : ' zero'}` }, gain ? `+${fmt(gain)}` : '0'),
        lines.length ? el('div', { class: 'ffp-lines' }, lines.map(l => el('div', {}, l))) : null) : buttons];
    }
  }

  // The TV has the score table; the phone shows your own score in the header so it all fits.
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Fib Finder'),
    el('span', { class: 'muted', style: { fontSize: '13px' } }, v.finished ? 'Done' : playing ? `Score ${fmt(v.scores[me] || 0)}` : ''));
  if (v.finished && v.results) { morph(app, bar, ...phoneResults(v, ctx, 'fibfinder')); return; }
  morph(app, el('div', { class: 'onescreen typing ffp' }, bar, body));
  fitKeyboard();
}
