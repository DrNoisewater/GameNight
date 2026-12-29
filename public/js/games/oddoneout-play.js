// Odd One Out: phone. Your secret word (or the Odd One's category), clue input, votes, last-chance guess.
import { el, morph, sfx } from '../net.js';
import { ensureStyle, withFocus, textInput, phoneResults, CHIP_CSS, scoreChips, fitKeyboard, KB_CSS } from './wordparty-common.js';
import { CSS, pills } from './oddoneout-common.js';

const css = CSS + CHIP_CSS + KB_CSS + `
.oop-role { flex-shrink: 0; padding: 7px 12px 8px; text-align: center; display: flex; flex-direction: column; border-radius: 3px; box-shadow: 4px 5px 0 rgba(0,0,0,.5); border-left: 10px solid #c8202a; }
.oop-role.crowd { background: #f1e9d2; color: var(--ink); }
.oop-role.odd { background: linear-gradient(180deg, #ff7a5a, #d2452a); color: #fff; border-left-color: #2a0a06; }
.oop-role small { font-size: 13px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; opacity: .75; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.oop-role b, .oop-h { font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; letter-spacing: 1px; }
.oop-role b { font-size: 28px; line-height: 1.15; }
.oop-role.odd b { font-size: 24px; }
.oop-role span { font-size: 13px; line-height: 17px; }
.oop-h { font-size: 22px; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.oop-hd { flex-shrink: 0; min-width: 0; }
.oop-hd .sub { font-size: 13px; line-height: 17px; margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.oop-form { flex-shrink: 0; display: flex; flex-direction: column; gap: 6px; }
.oop-send { display: flex; gap: 8px; } .oop-send input { flex: 1; min-width: 0; height: 46px; box-sizing: border-box; padding: 0 12px; }
.oop-send .btn { padding: 0 20px; min-height: 46px; margin: 0; }
.oop-form > .btn { min-height: 42px; padding-top: 0; padding-bottom: 0; margin: 0; }
.oop-wall { margin-top: auto; flex-shrink: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 8px; }
.oop-pl, .oop-vote { min-width: 0; display: flex; flex-direction: column; justify-content: center; gap: 3px; background: linear-gradient(#d9b878, #c8a15a); color: #2a1a0c; border-radius: 3px 12px 3px 3px; box-shadow: 2px 3px 0 rgba(0,0,0,.45); padding: 4px 8px; }
.oop-pl.cur { box-shadow: 0 0 0 2px #fff, 2px 3px 0 rgba(0,0,0,.45); }
.oop-pl .n, .oop-vote .n { display: flex; align-items: center; gap: 6px; font-weight: 800; font-size: 14px; line-height: 17px; min-width: 0; }
.oop-pl .n span:last-child, .oop-vote .n span:last-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.oop-wall .oo-pills { flex-wrap: nowrap; gap: 4px; overflow: hidden; height: 19px; }
.oop-wall .oo-pill, .oop-votes .oo-pill { font-size: 13px; line-height: 17px; padding: 1px 5px; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.oop-votes { flex: 1 1 0; min-height: 0; max-height: 440px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: minmax(0, 1fr); gap: 7px 8px; }
.oop-votes .oop-vote { border: none; margin: 0; min-height: 0; text-align: left; overflow: hidden; }
.oop-votes .oop-vote .n { font-size: 16px; }
.oop-votes .oo-pills { flex-wrap: wrap; gap: 4px; overflow: hidden; min-height: 0; }
.oop-vote.me { background: #c8202a; color: #fff; }
.oop-vote:disabled { opacity: .55; } .oop-vote.me:disabled { opacity: 1; }
.oop-opts { flex: 1 1 0; min-height: 0; max-height: 220px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: minmax(0, 1fr); gap: 7px; }
.oop-opt { border: none; margin: 0; min-height: 40px; min-width: 0; border-radius: 3px; background: #f1e9d2; color: var(--ink); font-family: var(--serif); font-size: 17px; line-height: 1.15; font-weight: 800; box-shadow: 3px 4px 0 rgba(0,0,0,.45); }
.oop-res { flex-shrink: 0; text-align: center; background: var(--panel); border-radius: 8px; padding: 8px 10px; }
.oop-res .sub { margin: 0; }
.oop-res .oop-h { white-space: normal; }
.oop-delta { font-family: var(--serif); font-size: 22px; font-weight: 800; color: var(--gold); }
.oop-next { flex-shrink: 0; min-height: 46px; margin: 0; }
.kb .oop-role { padding: 3px 12px; } .kb .oop-role span { display: none; }
`;
const S = { text: '', round: -1 };
let seen = null;

export function render(app, v, ctx) { ensureStyle('oo-play-css', css); withFocus(app, () => draw(app, v, ctx)); fitKeyboard(); }

function draw(app, v, ctx) {
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const me = ctx.pid, playing = v.order.includes(me);
  const act = (m) => ctx.act(m).catch(() => {});
  if (v.round !== S.round) { S.round = v.round; S.text = ''; }
  if (v.last && v.last.seq !== seen) { if (seen !== null) { if (v.last.kind === 'tally') sfx.tick(); try { navigator.vibrate?.(v.myTurn ? [40, 40, 40] : 15); } catch (_) { /* no vibration */ } } seen = v.last.seq; }
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Odd One Out'), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.finished ? 'Done' : `Round ${Math.min(v.round + 1, v.rounds)}/${v.rounds}`));
  if (v.finished) { morph(app, header, ...phoneResults(v, ctx, 'oddoneout')); return; }
  if (!playing) { morph(app, header, el('div', { class: 'wpc-row' }, scoreChips(v, ctx)), el('div', { class: 'spect' }, "You're watching this game."), el('div', { class: 'oop-h' }, v.cat)); return; }

  const role = v.role === 'odd'
    ? el('div', { class: 'oop-role odd' }, el('small', {}, `Category: ${v.cat}`), el('b', {}, 'You are the Odd One!'), el('span', {}, 'You don’t know the word. Blend in.'))
    : el('div', { class: 'oop-role crowd' }, el('small', {}, `Category: ${v.cat}`), el('b', {}, v.word || '…'), el('span', {}, v.nOdd > 1 ? `Hint at it. ${v.nOdd} Odd Ones are listening.` : 'Hint at it, but not too much.'));
  const who = (id) => el('div', { class: 'n' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), el('span', {}, id === me ? 'You' : name(id)));
  const wall = (cur) => el('div', { class: 'oop-wall nokb', 'data-k': 'wall' }, v.order.map(id => el('div', { class: `oop-pl${id === cur ? ' cur' : ''}` }, who(id), pills(v, id, 0, true))));
  const head = (title, sub) => el('div', { class: 'oop-hd', 'data-k': 'hd' }, el('div', { class: 'oop-h' }, title), el('div', { class: 'sub' }, sub));
  const blocks = [header, role];

  if (v.phase === 'clue') {
    const cur = v.current;
    if (cur === me) {
      const go = () => { const t = S.text.trim(); if (t.length < 2) return; S.text = ''; const i = app.querySelector('[data-keep="clue"]'); if (i) i.value = ''; sfx.tick(); act({ type: 'clue', text: t }); };
      blocks.push(head('Your clue', `Round ${v.cr + 1} of ${v.crounds}. One word${v.role === 'odd' ? ', fit in!' : ', not the secret.'}`),
        el('div', { class: 'oop-form', 'data-k': 'form' }, el('div', { class: 'oop-send' }, textInput(S, 'text', { placeholder: 'One word', max: 20, keep: 'clue', onEnter: go }), el('button', { class: 'btn', onclick: go }, 'Send')),
          el('button', { class: 'btn ghost wide nokb', onclick: () => { sfx.tick(); act({ type: 'said' }); } }, 'Said it out loud')));
    } else blocks.push(head(`${name(cur)} is thinking…`, `Clue round ${v.cr + 1} of ${v.crounds}. Listen carefully.`), el('div', { 'data-k': 'none' }));
    blocks.push(wall(cur));
  } else if (v.phase === 'vote') {
    const mine = v.voted.includes(me);
    blocks.push(head(mine ? 'Vote locked in' : 'Who is the Odd One?', mine ? `Waiting for others (${v.voted.length}/${v.order.length}).` : 'Tap the player you think is bluffing.'),
      el('div', { class: 'oop-votes', 'data-k': 'votes' }, v.order.filter(p => p !== me).map(id => el('button', { class: `oop-vote${v.myVote === id ? ' me' : ''}`, disabled: mine, onclick: () => { sfx.flip(); act({ type: 'vote', target: id }); } },
        who(id), pills(v, id, 0, true)))));
  } else if (v.phase === 'tally') {
    blocks.push(head('The votes are in…', 'Watch the TV!'), wall(null));
  } else if (v.phase === 'guess') {
    if (v.current === me) blocks.push(head('You were caught!', 'One last chance: which word was it?'),
      el('div', { class: 'oop-opts', 'data-k': 'opts' }, v.options.map((o, i) => el('button', { class: 'oop-opt', onclick: () => { sfx.flip(); act({ type: 'guess', index: i }); } }, o))), wall(null));
    else blocks.push(head(`${name(v.current)} was caught`, 'They get one guess at the word.'), wall(null));
  } else if (v.phase === 'reveal') {
    const odd = v.odds.includes(me), won = odd ? !v.crowdWin : v.crowdWin;
    const oddNames = v.odds.map(name).join(' and ');
    const resultLine = odd ? (won ? 'You got away with it!' : 'You were found out!')
      : v.crowdWin ? `The crowd wins! ${oddNames} ${v.odds.length > 1 ? 'were' : 'was'} the Odd One`
        : `The Odd One got away! It was ${oddNames}`;
    // the word is on the result card, so the role card makes way
    blocks.length = 1;
    blocks.push(el('div', { class: 'oop-res' }, el('div', { class: 'sub' }, 'The word was'), el('div', { class: 'oop-h', style: { fontSize: '28px' } }, v.word),
      el('div', { class: 'oop-h', style: { fontSize: '18px' } }, resultLine),
      v.delta[me] ? el('div', { class: 'oop-delta' }, `+${v.delta[me]} · you have ${v.scores[me]}`) : el('div', { class: 'sub' }, `You have ${v.scores[me]}`)),
      wall(null),
      el('button', { class: 'btn wide oop-next', onclick: () => { sfx.tick(); act({ type: 'next' }); } }, v.round + 1 >= v.rounds ? 'See final scores' : 'Next round'),
      el('div', { class: 'sub', style: { textAlign: 'center', margin: 0, flexShrink: 0 } }, 'It also moves on by itself.'));
  }
  morph(app, el('div', { class: 'onescreen typing' }, blocks));
}
