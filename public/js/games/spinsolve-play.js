// Spin & Solve — phone: the board, plus spin / buy a vowel / solve on your turn.
import { el, morph, sfx } from '../net.js';
import { fitKeyboard, KB_CSS } from './wordparty-common.js';
import { CSS, boardNode, wheelNode, animateWheel, money, wedgeLabel, message } from './spinsolve-common.js';

const css = CSS + KB_CSS + `
.ssp-board { --ss-gap: 3px; --ss-pad: 7px; --ss-font: clamp(12px, 4.6vw, 22px); }
.ssp-board .ss-board { border-radius: 12px; }
.ssp-board .ss-cell { border-radius: 3px; }
.ssp-cat { font-size: 17px; color: var(--gold); margin-bottom: 6px; }
.ssp-say { background: var(--cream); color: var(--ink); border-radius: 14px; padding: 10px 14px; font-size: 15px; line-height: 1.35; }
.ssp-say.big { background: var(--gold); } .ssp-say.bad { background: rgba(0,0,0,.3); color: var(--cream); }
.ssp-say b { font-family: var(--serif); }
.ssp-acts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.ssp-acts .btn { height: 58px; font-size: 18px; }
.ssp-acts .full { grid-column: 1 / -1; }
.ssp-keys { display: flex; flex-direction: column; gap: 6px; }
.ssp-keys .r { display: flex; gap: 5px; justify-content: center; }
.ssp-key { flex: 1; max-width: 42px; height: 50px; border: none; border-radius: 8px; background: var(--cream); color: var(--ink); font-size: 20px; font-weight: 800; font-family: var(--serif); box-shadow: 0 3px 0 var(--gold-deep); }
.ssp-key:disabled { background: rgba(0,0,0,.2); color: rgba(246,238,220,.3); box-shadow: none; }
.ssp-key.vw { max-width: 58px; height: 58px; font-size: 24px; }
.ssp-solve { width: 100%; box-sizing: border-box; font-size: 20px; padding: 14px; border-radius: 12px; border: 2px solid var(--gold); background: var(--cream); color: var(--ink); text-transform: uppercase; font-weight: 700; }
.ssp-ctl { min-height: 176px; display: flex; flex-direction: column; gap: 10px; justify-content: flex-start; }
.ssp-sayw { min-height: 100px; display: flex; flex-direction: column; gap: 8px; }
.ssp-head h1 { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ssp-head .sub { min-height: 2.6em; }
.ssp-wheel { width: min(46vw, 172px); aspect-ratio: 1; margin: 4px auto; --ss-pw: 12px; }
.ssp-scores { display: flex; flex-direction: column; gap: 6px; }
.ssp-scores .prow { display: flex; align-items: center; gap: 8px; font-size: 15px; }
.ssp-scores .prow.on { font-weight: 800; }
.ssp-scores small { color: var(--mint); margin-left: 6px; }
.ssp-head, .ssp-board, .ssp-sayw { flex-shrink: 0; }
.ssp-head h1 { font-size: 22px; line-height: 26px; }
.ssp-head .sub { min-height: 0; margin: 0; font-size: 13px; line-height: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ssp-cat { font-size: 14px; margin-bottom: 4px; padding: 2px 12px; }
.ssp-ctl { flex: 1 1 0; min-height: 0; gap: 6px; justify-content: center; }
.ssp-keys { gap: 7px; }
.ssp-key { height: 44px; min-width: 0; padding: 0; margin: 0; }
.ssp-key.vw { height: 58px; }
.ssp-acts { gap: 8px; }
.ssp-acts .btn { height: 52px; margin: 0; padding: 0 6px; font-size: 17px; }
.ssp-ctl > .btn { min-height: 44px; margin: 0; }
.ssp-solve { padding: 0 12px; height: 46px; flex-shrink: 0; }
.ssp-sayw { min-height: 0; height: 44px; overflow: hidden; justify-content: flex-end; }
.ssp-say { padding: 4px 10px; font-size: 14px; line-height: 18px; border-radius: 10px; }
.ssp-wheel { width: auto; height: 100%; max-height: 200px; margin: 0 auto; }
.kb .ssp-head, .kb .ssp-sayw { display: none; }
`;
function ensureCss() { if (!document.getElementById('ss-play-css')) document.head.append(el('style', { id: 'ss-play-css' }, css)); }

const S = { mode: null, key: null, seen: null, focus: false };
let last = null, solveInput = null;
const redraw = () => { if (last) { render(last.app, last.v, last.ctx); last.ctx.shell?.(); } };

function keyboard(v, letters, onPick, cls = '') {
  return el('div', { class: 'ssp-keys' }, letters.map(row => el('div', { class: 'r' }, row.split('').map(ch =>
    el('button', { class: `ssp-key ${cls}`, disabled: v.used.includes(ch), onclick: () => { sfx.flip(); onPick(ch); } }, ch)))));
}

export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const me = ctx.pid;
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Spin & Solve'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `Round ${v.round} of ${v.rounds}`));
  const board = el('div', { class: 'ssp-board' }, el('div', { class: 'ss-cat ssp-cat' }, v.category), boardNode(v));
  if (!v.order.includes(me)) { morph(app, header, board, el('div', { class: 'spect' }, "You're watching. Follow along on the TV.")); return; }

  const ev = v.lastEvent;
  if (ev && S.seen !== ev.seq) {
    if (S.seen !== null && ev.by === me) { if (ev.kind === 'bust') sfx.boom(); else if (ev.kind === 'solved' || ev.n) sfx.chime(); }
    S.seen = ev.seq;
  }
  // Forget a half-finished choice once the turn moves on.
  const key = `${v.round}:${v.turnOf}:${v.phase}`;
  if (S.key !== key) { S.key = key; S.mode = null; if (solveInput) solveInput.value = ''; }

  if (v.finished) {
    const r = v.results.find(x => x.id === me);
    morph(app, header,
      el('div', {}, el('h1', {}, r?.win ? 'You won!' : 'Game over'), el('div', { class: 'sub' }, `You banked ${r?.label}.`)),
      el('div', { class: 'panel' }, v.results.map((x, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
        el('span', { class: 'swatch', style: { background: P.get(x.id)?.color } }), el('span', {}, name(x.id)), el('b', { style: { marginLeft: 'auto' } }, x.label)))),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'spinsolve', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const mine = v.current === me;
  const say = message(v, name, me).map(m => el('div', { class: `ssp-say${m.c ? ' ' + m.c : ''}` }, m.t));
  let title, sub, controls = null;

  if (v.phase === 'spinning') {
    title = v.turnOf === me ? 'Spinning…' : `${name(v.turnOf)} is spinning`;
    sub = 'Where will it stop?';
    controls = el('div', { class: 'ss-wheelwrap ssp-wheel' }, el('div', { class: 'ss-pointer' }), wheelNode(v.wedges, 'ss-phone-wheel'));
  } else if (v.phase === 'roundover') {
    title = ev?.by === me ? 'You solved it!' : `${name(ev?.by)} solved it`;
    sub = v.round < v.rounds ? 'Next round starting…' : 'Final scores coming up…';
  } else if (!mine) {
    title = `${name(v.turnOf)}'s turn`;
    sub = v.phase === 'letter' ? `Playing for ${wedgeLabel(v.wedge)} a letter.` : 'Study the board — your turn is coming.';
  } else if (v.phase === 'letter') {
    title = `${money(v.wedge)} a letter`;
    sub = 'Call a consonant.';
    controls = keyboard(v, ['QWRTYP', 'SDFGHJKL', 'ZXCVBNM'], ch => ctx.act({ type: 'letter', letter: ch }).catch(() => {}));
  } else if (S.mode === 'vowel') {
    title = 'Buy a vowel';
    sub = `${money(v.vowelCost)} comes out of this round's cash.`;
    controls = [keyboard(v, ['AEIOU'], ch => ctx.act({ type: 'vowel', letter: ch }).catch(() => {}), 'vw'),
      el('button', { class: 'btn ghost wide', onclick: () => { S.mode = null; redraw(); } }, 'Back')];
  } else if (S.mode === 'solve') {
    title = 'Solve the puzzle';
    sub = 'Type the whole answer. Spelling counts.';
    if (!solveInput) solveInput = el('input', { class: 'ssp-solve', type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'done', placeholder: 'Your answer' });
    const go = () => { const g = solveInput.value.trim(); if (!g) return; sfx.tick(); ctx.act({ type: 'solve', guess: g }).catch(() => {}); };
    solveInput.onkeydown = (e) => { if (e.key === 'Enter') go(); };
    controls = [solveInput, el('div', { class: 'ssp-acts' },
      el('button', { class: 'btn ghost', onclick: () => { S.mode = null; redraw(); } }, 'Back'),
      el('button', { class: 'btn', onclick: go }, 'Solve'))];
    if (S.focus) { S.focus = false; setTimeout(() => { solveInput.focus(); fitKeyboard(); }, 0); }
  } else {
    title = 'Your turn';
    sub = `${money(v.bank[me])} this round · ${money(v.total[me])} banked`;
    const canVowel = v.vowelsLeft && v.bank[me] >= v.vowelCost;
    controls = el('div', { class: 'ssp-acts' },
      el('button', { class: 'btn full', disabled: !v.canSpin, onclick: () => { sfx.rattle(); ctx.act({ type: 'spin' }).catch(() => {}); } }, v.canSpin ? 'Spin the wheel' : 'No consonants left'),
      el('button', { class: 'btn ghost', disabled: !canVowel, onclick: () => { sfx.tick(); S.mode = 'vowel'; redraw(); } }, v.vowelsLeft ? `Vowel · ${money(v.vowelCost)}` : 'No vowels left'),
      el('button', { class: 'btn ghost', onclick: () => { sfx.tick(); S.mode = 'solve'; S.focus = true; redraw(); } }, 'Solve'));
  }

  morph(app, el('div', { class: 'onescreen typing' }, header,
    el('div', { class: 'ssp-head' }, el('h1', {}, title), el('div', { class: 'sub' }, sub)),
    board, el('div', { class: 'ssp-ctl' }, controls), el('div', { class: 'ssp-sayw' }, say.slice(0, 1))));
  fitKeyboard();
  if (v.phase === 'spinning') animateWheel('ss-phone-wheel', v.spin, ctx.now);
}
