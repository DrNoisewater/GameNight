// Odd One Out: phone. Your secret word (or the Odd One's category), clue input, votes, last-chance guess.
import { el, put, sfx } from '../net.js';
import { ensureStyle, withFocus, textInput, phoneResults, CHIP_CSS, scoreChips } from './wordparty-common.js';
import { CSS, pills } from './oddoneout-common.js';

const css = CSS + CHIP_CSS + `
.oop-role { border-radius: 22px; padding: 16px 18px; text-align: center; display: flex; flex-direction: column; gap: 4px; }
.oop-role.crowd { background: var(--cream); color: var(--ink); }
.oop-role.odd { background: linear-gradient(180deg, #ff7a5a, #d2452a); color: #fff; }
.oop-role small { font-size: 12px; font-weight: 700; letter-spacing: 1.6px; text-transform: uppercase; opacity: .75; }
.oop-role b { font-family: var(--serif); font-size: 34px; line-height: 1.05; }
.oop-role.odd b { font-size: 28px; }
.oop-role span { font-size: 15px; }
.oop-h { font-family: var(--serif); font-size: 25px; font-weight: 700; line-height: 1.1; }
.oop-send { display: flex; gap: 8px; } .oop-send input { flex: 1; min-width: 0; }
.oop-send .btn { padding: 0 20px; min-height: 52px; }
.oop-pl { display: flex; flex-direction: column; gap: 6px; background: var(--panel); border-radius: 16px; padding: 10px 14px; box-shadow: inset 0 0 0 1px var(--line); }
.oop-pl .n { display: flex; align-items: center; gap: 8px; font-weight: 700; }
.oop-pl.cur { box-shadow: inset 0 0 0 2px var(--gold); }
.oop-vote { border: none; border-radius: 18px; min-height: 64px; padding: 10px 14px; text-align: left; background: rgba(255,255,255,.08); color: var(--cream); display: flex; flex-direction: column; gap: 6px; }
.oop-vote .n { display: flex; align-items: center; gap: 8px; font-weight: 800; font-size: 18px; }
.oop-vote.me { background: var(--gold); color: var(--on-accent); }
.oop-vote:disabled { opacity: .55; }
.oop-vote .oo-pill { font-size: 14px; padding: 2px 10px; }
.oop-opt { border: none; border-radius: 16px; min-height: 56px; background: var(--cream); color: var(--ink); font-family: var(--serif); font-size: 21px; font-weight: 800; }
.oop-role { border-radius: 3px; box-shadow: 4px 5px 0 rgba(0,0,0,.5); border-left: 12px solid #c8202a; }
.oop-role.crowd { background: #f1e9d2; }
.oop-role b, .oop-h { font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; letter-spacing: 1px; }
.oop-pl { background: linear-gradient(#d9b878, #c8a15a); color: #2a1a0c; border-radius: 3px 12px 3px 3px; box-shadow: 3px 4px 0 rgba(0,0,0,.45); }
.oop-vote { background: linear-gradient(#d9b878, #c8a15a); color: #2a1a0c; border-radius: 3px 12px 3px 3px; box-shadow: 3px 4px 0 rgba(0,0,0,.45); }
.oop-vote.me { background: #c8202a; color: #fff; }
.oop-opt { border-radius: 3px; background: #d9b878; box-shadow: 3px 4px 0 rgba(0,0,0,.45); }
.oop-delta { font-family: var(--serif); font-size: 26px; font-weight: 800; color: var(--gold); text-align: center; }
`;
const S = { text: '', round: -1 };
let seen = null;

export function render(app, v, ctx) { ensureStyle('oo-play-css', css); withFocus(app, () => draw(app, v, ctx)); }

function draw(app, v, ctx) {
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const me = ctx.pid, playing = v.order.includes(me);
  const act = (m) => ctx.act(m).catch(() => {});
  if (v.round !== S.round) { S.round = v.round; S.text = ''; }
  if (v.last && v.last.seq !== seen) { if (seen !== null) { if (v.last.kind === 'tally') sfx.tick(); try { navigator.vibrate?.(v.myTurn ? [40, 40, 40] : 15); } catch (_) { /* no vibration */ } } seen = v.last.seq; }
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Odd One Out'), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.finished ? 'Done' : `Round ${Math.min(v.round + 1, v.rounds)}/${v.rounds}`));
  if (v.finished) { put(app, header, ...phoneResults(v, ctx, 'oddoneout')); return; }
  const scores = el('div', { class: 'wpc-row' }, scoreChips({ ...v, current: v.current }, ctx));
  if (!playing) { put(app, header, scores, el('div', { class: 'spect' }, "You're watching this game."), el('div', { class: 'oop-h' }, v.cat)); return; }

  const role = v.role === 'odd'
    ? el('div', { class: 'oop-role odd' }, el('small', {}, `Category: ${v.cat}`), el('b', {}, 'You are the Odd One!'), el('span', {}, 'You do not know the word. Listen to the clues and blend in.'))
    : el('div', { class: 'oop-role crowd' }, el('small', {}, `Category: ${v.cat}`), el('b', {}, v.word || '…'), el('span', {}, v.nOdd > 1 ? `Hint it to friends, but ${v.nOdd} Odd Ones are listening.` : 'Hint at it, but not too much. The Odd One is listening.'));
  const wall = (cur) => el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, v.order.map(id => el('div', { class: `oop-pl${id === cur ? ' cur' : ''}` },
    el('div', { class: 'n' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), el('span', {}, id === me ? 'You' : name(id))), pills(v, id, 0))));
  const blocks = [header, role];

  if (v.phase === 'clue') {
    const cur = v.current;
    if (cur === me) {
      const go = () => { const t = S.text.trim(); if (t.length < 2) return; S.text = ''; act({ type: 'clue', text: t }); };
      blocks.push(el('div', {}, el('div', { class: 'oop-h' }, 'Your clue'), el('div', { class: 'sub' }, `Clue round ${v.cr + 1} of ${v.crounds}. One word. ${v.role === 'odd' ? 'Fit in!' : 'Not the word itself.'}`)),
        el('div', { class: 'oop-send' }, textInput(S, 'text', { placeholder: 'One word', max: 20, keep: 'clue', onEnter: go }), el('button', { class: 'btn', disabled: S.text.trim().length < 2, onclick: go }, 'Send')),
        el('button', { class: 'btn ghost wide', style: { minHeight: '52px' }, onclick: () => act({ type: 'said' }) }, 'Said it out loud'));
    } else blocks.push(el('div', {}, el('div', { class: 'oop-h' }, `${name(cur)} is thinking…`), el('div', { class: 'sub' }, `Clue round ${v.cr + 1} of ${v.crounds}. Listen carefully.`)));
    blocks.push(wall(cur));
  } else if (v.phase === 'vote') {
    const mine = v.voted.includes(me);
    blocks.push(el('div', {}, el('div', { class: 'oop-h' }, mine ? 'Vote locked in' : 'Who is the Odd One?'), el('div', { class: 'sub' }, mine ? `Waiting for others (${v.voted.length}/${v.order.length}).` : 'Tap the player you think is bluffing.')));
    for (const id of v.order.filter(p => p !== me)) blocks.push(el('button', { class: `oop-vote${v.myVote === id ? ' me' : ''}`, disabled: mine, onclick: () => { sfx.flip(); act({ type: 'vote', target: id }); } },
      el('div', { class: 'n' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), name(id)), pills(v, id, 0)));
  } else if (v.phase === 'tally') {
    blocks.push(el('div', { class: 'oop-h' }, 'The votes are in…'), el('div', { class: 'sub' }, 'Watch the TV!'));
  } else if (v.phase === 'guess') {
    if (v.current === me) {
      blocks.push(el('div', {}, el('div', { class: 'oop-h' }, 'You were caught!'), el('div', { class: 'sub' }, 'One last chance: which word was it? Use the clues.')),
        v.options.map((o, i) => el('button', { class: 'oop-opt', onclick: () => act({ type: 'guess', index: i }) }, o)), wall(null));
    } else blocks.push(el('div', {}, el('div', { class: 'oop-h' }, `${name(v.current)} was caught`), el('div', { class: 'sub' }, 'They get one guess at the word.')), wall(null));
  } else if (v.phase === 'reveal') {
    const odd = v.odds.includes(me), won = odd ? !v.crowdWin : v.crowdWin;
    const oddNames = v.odds.map(name).join(' and ');
    const resultLine = odd ? (won ? 'You got away with it!' : 'You were found out!')
      : v.crowdWin ? `The crowd wins! ${oddNames} ${v.odds.length > 1 ? 'were' : 'was'} the Odd One`
        : `The Odd One got away! It was ${oddNames}`;
    blocks.push(el('div', { class: 'panel', style: { textAlign: 'center' } }, el('div', { class: 'sub', style: { marginTop: 0 } }, 'The word was'), el('div', { class: 'oop-h', style: { fontSize: '32px' } }, v.word),
      el('div', { class: 'oop-h', style: { marginTop: '8px' } }, resultLine),
      v.delta[me] ? el('div', { class: 'oop-delta' }, `+${v.delta[me]}`) : null),
      scores, wall(null),
      el('button', { class: 'btn wide', style: { minHeight: '52px' }, onclick: () => act({ type: 'next' }) }, v.round + 1 >= v.rounds ? 'See final scores' : 'Next round'),
      el('div', { class: 'sub', style: { textAlign: 'center' } }, 'It also moves on by itself.'));
  }
  if (v.phase !== 'reveal') blocks.push(scores);
  put(app, ...blocks);
}
