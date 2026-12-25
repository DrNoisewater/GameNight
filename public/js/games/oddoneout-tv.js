// Odd One Out: TV. Category, whose turn, a clue wall per player, a dramatic vote reveal, then the roles.
import { el, morph } from '../net.js';
import { ensureStyle, CHIP_CSS } from './wordparty-common.js';
import { CSS, pills } from './oddoneout-common.js';

const css = CSS + CHIP_CSS + `
.oot { display: flex; flex-direction: column; gap: 18px; height: 100%; }
.oot-top { display: flex; align-items: center; gap: 16px; height: 44px; flex-shrink: 0; }
.oot-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); }
.oot-cat { background: rgba(var(--gold-rgb), .16); color: var(--gold); border-radius: 999px; padding: 6px 20px; font-weight: 700; font-size: 22px; }
.oot-who { font-family: var(--serif); font-size: 46px; font-weight: 800; line-height: 1.05; height: 2.1em; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.oot-sub { font-size: 22px; line-height: 28px; color: var(--mint); margin-top: 4px; height: 56px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.oot-time { min-width: 150px; text-align: right; white-space: nowrap; font-family: var(--serif); font-size: 34px; font-weight: 800; color: var(--gold); font-variant-numeric: tabular-nums; margin-left: auto; }
.oot-time.low { color: #ff8a6a; }
.oot-wall { flex: 1; min-height: 0; display: grid; gap: 16px; align-content: start; }
.oot-card { position: relative; background: var(--panel); border-radius: 22px; box-shadow: inset 0 0 0 1px var(--line); padding: 16px 20px; display: flex; flex-direction: column; gap: 12px; min-height: 130px; transition: transform .3s, box-shadow .3s; }
.oot-card.turn { box-shadow: inset 0 0 0 3px var(--gold), 0 0 40px rgba(var(--gold-rgb), .25); }
.oot-card.acc { box-shadow: inset 0 0 0 4px #ff6a4a, 0 0 50px rgba(255,106,74,.35); animation: oo-in .5s both; }
.oot-card.odd { background: linear-gradient(180deg, rgba(255,106,74,.28), rgba(255,106,74,.10)); box-shadow: inset 0 0 0 3px #ff6a4a; }
.oot-card.win { box-shadow: inset 0 0 0 3px var(--mint); }
.oot-name { height: 34px; min-width: 0; display: flex; align-items: center; gap: 10px; font-size: 26px; font-weight: 700; }
.oot-name > span:nth-child(2) { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.oot-name b { white-space: nowrap; flex-shrink: 0; margin-left: auto; font-family: var(--serif); font-size: 28px; color: var(--gold); }
.oot-name .d { font-size: 20px; color: var(--mint); margin-left: 8px; }
.oot-pills .oo-pill { font-size: 26px; }
.oot-tag { position: absolute; top: -12px; right: 16px; background: #ff6a4a; color: #fff; font-weight: 800; font-size: 16px; letter-spacing: 1.4px; text-transform: uppercase; border-radius: 999px; padding: 4px 14px; }
.oot-tag.ok { background: var(--mint); color: var(--ink); }
.oot-voted { color: var(--mint); font-size: 20px; font-weight: 700; }
.oot-vs { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-height: 34px; }
.oot-vs .sw { width: 30px; height: 30px; border-radius: 50%; box-shadow: 0 0 0 2px rgba(0,0,0,.25); animation: oo-pop .4s both; }
.oot-vs b { font-family: var(--serif); font-size: 30px; margin-left: auto; color: var(--cream); animation: oo-pop .4s both; }
.oot-opts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
.oot-opt { background: var(--cream); color: var(--ink); border-radius: 18px; padding: 18px; text-align: center; font-family: var(--serif); font-size: 32px; font-weight: 800; animation: oo-in .4s both; }
.oot-opt.pick { background: #ff6a4a; color: #fff; }
.oot-opt.right { background: var(--mint); color: var(--ink); box-shadow: 0 0 0 4px var(--gold); }
.oot-word { background: var(--cream); color: var(--ink); border-radius: 24px; padding: 18px 32px; display: flex; align-items: baseline; gap: 20px; animation: oo-in .5s both; }
.oot-word .lb { font-size: 14px; font-weight: 700; letter-spacing: 1.6px; text-transform: uppercase; color: var(--ink-soft); }
.oot-word .it { font-family: var(--serif); font-size: 62px; font-weight: 800; line-height: 1; }
.oot-word .res { margin-left: auto; font-size: 24px; font-weight: 700; color: var(--ink-soft); text-align: right; }
.oot-foot { display: flex; justify-content: flex-end; }
.oot { background: radial-gradient(ellipse 60% 55% at 50% 0%, rgba(255,240,200,.12), transparent 70%); }
.oot-title { font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; letter-spacing: 4px; text-transform: uppercase; }
.oot-cat { border-radius: 2px; background: none; border: 3px solid var(--gold); transform: rotate(-2deg); letter-spacing: 3px; text-transform: uppercase; }
.oot-who, .oot-time { font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; letter-spacing: 1px; }
.oot-card { background: linear-gradient(#d9b878, #c8a15a); color: #2a1a0c; border-radius: 3px 14px 3px 3px; box-shadow: 4px 5px 0 rgba(0,0,0,.5); margin-top: 14px; }
.oot-card::before { content: ''; position: absolute; top: -14px; left: 0; width: 38%; height: 14px; background: #c8a15a; border-radius: 6px 6px 0 0; }
.oot-card.turn { box-shadow: 0 0 0 4px var(--gold), 4px 5px 0 rgba(0,0,0,.5); }
.oot-card.acc { box-shadow: 0 0 0 5px #e02a2a, 4px 5px 0 rgba(0,0,0,.5); }
.oot-card.odd { background: linear-gradient(#e8a090, #d4705a); box-shadow: 0 0 0 4px #b8202a, 4px 5px 0 rgba(0,0,0,.5); }
.oot-card.win { box-shadow: 0 0 0 4px #3a9a5a, 4px 5px 0 rgba(0,0,0,.5); }
.oot-name b { color: #8a1c1c; font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; }
.oot-name .d, .oot-voted { color: #5a3a20; }
.oot-tag { border-radius: 2px; transform: rotate(4deg); border: 3px double #fff; background: #c8202a; font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; }
.oot-tag.ok { background: #2a8a4a; color: #fff; }
.oot-vs b { color: #2a1a0c; }
.oot-opt { background: #d9b878; color: #2a1a0c; border-radius: 3px; box-shadow: 4px 5px 0 rgba(0,0,0,.5); font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; letter-spacing: 1px; }
.oot-opt.pick { background: #c8202a; color: #fff; }
.oot-word { background: #f1e9d2; border-radius: 3px; border-left: 12px solid #c8202a; box-shadow: 4px 5px 0 rgba(0,0,0,.5); }
.oot-word .it { font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; letter-spacing: 1px; }
`;

export function render(root, v, ctx) {
  ensureStyle('oo-tv-css', css);
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const L = v.last;
  if (L && ctx.prev && ctx.prev.last?.seq !== L.seq) {
    const k = L.kind;
    if (k === 'clue' || k === 'said') ctx.sfx.flip();
    else if (k === 'round') ctx.sfx.flip();
    else if (k === 'voted') ctx.sfx.tick();
    else if (k === 'tally') ctx.sfx.tick();
    else if (k === 'caught' || k === 'guess-wrong') ctx.sfx.boom();
    else if (k === 'guess-right') ctx.sfx.chime(true);
    else if (k === 'reveal') ctx.sfx.chime(v.crowdWin);
  }
  const n = v.order.length, cols = n <= 4 ? 2 : n <= 6 ? 3 : 4;
  const clueRound = Math.min(v.cr + 1, v.crounds);
  let who = '', sub = '';
  const ph = v.phase;
  if (v.finished) { who = 'That was Odd One Out!'; }
  else if (ph === 'clue') { who = `${name(v.current)}, your clue`; sub = `Clue round ${clueRound} of ${v.crounds}. One word, typed on the phone or said out loud.`; }
  else if (ph === 'vote') { who = 'Who is the Odd One?'; sub = `Vote on your phone. ${v.voted.length} of ${n} voted.${v.nOdd > 1 ? ` There are ${v.nOdd} Odd Ones: the top ${v.nOdd} are accused.` : ''}`; }
  else if (ph === 'tally') { who = 'The votes are in…'; sub = ''; }
  else if (ph === 'guess') { who = `${name(v.current)} was caught!`; sub = 'One last chance: guess the secret word to steal the win.'; }
  else if (ph === 'reveal') {
    const odds = v.odds.map(name).join(' and ');
    who = v.crowdWin ? `The crowd wins! ${odds} ${v.odds.length > 1 ? 'were' : 'was'} the Odd One.` : `${odds} got away with it!`;
  }

  const timer = v.deadline ? el('span', { class: 'oot-time', 'data-ends': String(v.deadline) }, '') : null;

  let body;
  if (ph === 'guess' || (ph === 'reveal' && v.options && v.options.length)) {
    const gs = v.guesses || {};
    const picks = Object.values(gs).map(g => g.pick);
    body = el('div', { class: 'oot-opts' }, v.options.map((o, i) => el('div', { class: `oot-opt${ph === 'reveal' && o === v.word ? ' right' : picks.includes(o) ? ' pick' : ''}`, style: { animationDelay: `${i * 0.08}s` } }, o)));
  }

  const cards = v.order.map((id, idx) => {
    const isCur = id === v.current && (ph === 'clue');
    const voters = v.votes ? v.order.filter(p => v.votes[p] === id) : [];
    const accused = v.accused && v.accused.includes(id);
    const isOdd = ph === 'reveal' && v.odds.includes(id);
    const cls = ['oot-card', isCur ? 'turn' : '', ph === 'tally' && accused ? 'acc' : '', isOdd ? 'odd' : '', ph === 'reveal' && !isOdd && v.crowdWin ? 'win' : ''].join(' ');
    const dly = voters.length ? (v.order.indexOf(voters[0]) * 0 + 0) : 0;
    return el('div', { class: cls, style: ph === 'tally' && accused ? { animationDelay: `${v.order.length * 0.7 + 0.6}s` } : null },
      isOdd ? el('span', { class: 'oot-tag' }, 'Odd One') : ph === 'guess' && v.caught && v.caught.includes(id) ? el('span', { class: 'oot-tag' }, 'Caught') : null,
      el('div', { class: 'oot-name' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '22px', height: '22px' } }), el('span', {}, name(id)),
        el('b', {}, v.scores[id], ph === 'reveal' && v.delta[id] ? el('span', { class: 'd' }, `+${v.delta[id]}`) : null)),
      ph === 'tally' ? tallyRow(v, id, voters, P)
        : ph === 'vote' ? el('div', {}, pills(v, id, 0), el('div', { class: 'oot-voted' }, v.voted.includes(id) ? 'Vote in ✓' : 'Thinking…'))
        : pills(v, id, ph === 'clue' ? v.crounds : 0));
  });

  morph(root, el('div', { class: 'oot' },
    el('div', { class: 'oot-top' }, el('span', { class: 'oot-title' }, 'Odd One Out'), el('span', { class: 'oot-cat' }, v.cat),
      v.nOdd > 1 ? el('span', { class: 'chip' }, `${v.nOdd} Odd Ones`) : null,
      timer || el('span', { class: 'muted oot-time', style: { fontSize: '20px', color: 'var(--mint)' } }, v.finished ? '' : `Round ${Math.min(v.round + 1, v.rounds)} of ${v.rounds}`)),
    el('div', {}, el('div', { class: 'oot-who' }, who), el('div', { class: 'oot-sub' }, sub)),
    ph === 'reveal' ? el('div', { class: 'oot-word' }, el('span', { class: 'lb' }, 'The word was'), el('span', { class: 'it' }, v.word),
      el('span', { class: 'res' }, v.crowdWin ? 'Crowd +2 each' : 'Odd One scores')) : null,
    body || null,
    el('div', { class: 'oot-wall', style: { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` } }, cards),
    el('div', { class: 'oot-foot' }, el('span', { class: 'chip keyhint' }, 'Esc / Start to pause'))));
}

function tallyRow(v, id, voters, P) {
  return el('div', { class: 'oot-vs' }, voters.map(p => el('span', { class: 'sw', style: { background: P.get(p)?.color, animationDelay: `${v.order.indexOf(p) * 0.7 + 0.3}s` }, title: P.get(p)?.name })),
    voters.length ? el('b', { style: { animationDelay: `${v.order.length * 0.7}s` } }, voters.length) : null);
}
export const resultsBehind = true;
