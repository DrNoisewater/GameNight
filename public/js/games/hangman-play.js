// Hangman — phone: keyboard, solve box, and the secret-word entry for the picker.
import { el, morph, sfx } from '../net.js';
import { ensureStyle, withFocus, textInput, phoneResults, fitKeyboard, KB_CSS } from './wordparty-common.js';
import { CSS, LETTERS, balloonSvg, wordNode } from './hangman-common.js';

const CATS = ['Animals', 'Food & Drink', 'Places', 'Movies & TV', 'Around the House', 'Sports', 'Jobs', 'Phrases'];
const css = CSS + KB_CSS + `
.hbp-top { display: flex; gap: 12px; align-items: center; }
.hbp-balloon { width: 96px; height: 112px; flex-shrink: 0; background: linear-gradient(#274a63, #1d3a4c); border-radius: 16px; overflow: hidden; }
.hbp-info { flex: 1; min-width: 0; }
.hbp-status { font-family: var(--serif); font-size: 24px; font-weight: 700; line-height: 1.1; }
.hbp-word { background: var(--panel); border-radius: 18px; padding: 16px 8px; box-shadow: inset 0 0 0 1px var(--line); --hb-w: 30px; --hb-h: 42px; --hb-fs: 24px; }
.hbp-word.long { --hb-w: 22px; --hb-h: 34px; --hb-fs: 18px; }
.hbp-word .hb-word { gap: 10px 16px; } .hbp-word .hb-w { gap: 4px; }
.hbp-kb { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.hbp-k { height: 48px; border: none; border-radius: 10px; font-weight: 800; font-size: 20px; background: var(--cream); color: var(--ink); }
.hbp-k:disabled { background: rgba(255,255,255,.07); color: rgba(241,239,232,.35); }
.hbp-k.hit:disabled { background: #2f7d5a; color: #fff; } .hbp-k.miss:disabled { background: #7d2f2a; color: #f3c2b8; text-decoration: line-through; }
.hbp-cats { display: flex; flex-wrap: wrap; gap: 8px; }
.hbp-catb { border: none; border-radius: 999px; min-height: 44px; padding: 0 16px; font-weight: 600; font-size: 15px; background: rgba(255,255,255,.08); color: var(--cream); }
.hbp-catb.on { background: var(--gold); color: var(--on-accent); }
.hbp-secret { text-align: center; font-family: var(--serif); font-size: 26px; font-weight: 800; letter-spacing: 2px; color: var(--gold); word-break: break-word; }
.hbp-top, .hbp-setup, .hbp-kb, .hbp-foot { flex-shrink: 0; }
.hbp-balloon { width: 74px; height: 86px; border-radius: 10px; }
.hbp-status { font-size: 21px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hbp-info .sub { font-size: 14px; line-height: 18px; margin-top: 2px; }
.hbp-word { flex: 1 1 0; min-height: 0; max-height: 240px; display: flex; flex-direction: column; justify-content: center; overflow: hidden; padding: 6px; border-radius: 12px; --hb-w: 28px; --hb-h: 38px; --hb-fs: 23px; }
.hbp-word.long { --hb-w: 21px; --hb-h: 30px; --hb-fs: 17px; }
.hbp-word .hb-slot { border-radius: 5px; }
.hbp-kb { gap: 5px; }
.hbp-k { height: 42px; min-width: 0; margin: 0; padding: 0; border-radius: 7px; box-shadow: 0 3px 0 rgba(0,0,0,.35); font-family: 'Zilla Slab', var(--serif), serif; }
.hbp-k:disabled { box-shadow: none; }
.hbp-foot { display: flex; flex-direction: column; gap: 6px; }
.hbp-row { display: flex; gap: 8px; }
.hbp-foot .btn, .hbp-setup .btn { margin: 0; min-height: 44px; padding-top: 0; padding-bottom: 0; }
.hbp-foot input, .hbp-setup input { height: 44px; box-sizing: border-box; padding: 0 12px; font-size: 18px; flex-shrink: 0; }
.hbp-note { font-size: 13px; line-height: 17px; color: var(--mint); text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hbp-setup { display: flex; flex-direction: column; gap: 8px; }
.hbp-setup .sub { font-size: 14px; line-height: 18px; margin: 0; }
.hbp-cats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.hbp-catb { min-height: 36px; padding: 0 6px; font-size: 14px; border-radius: 8px; margin: 0; }
.kb .hbp-balloon { display: none; }
.kb .hbp-setup .sub { display: none; }
`;
const S = { word: '', cat: '', solve: '', solving: false, round: -1 };
let seenSeq = null;

export function render(app, v, ctx) {
  ensureStyle('hb-play-css', css);
  withFocus(app, () => draw(app, v, ctx));
  fitKeyboard();
}

function draw(app, v, ctx) {
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const me = ctx.pid, playing = v.order.includes(me);
  if (v.round !== S.round) { S.round = v.round; S.word = ''; S.cat = ''; S.solve = ''; S.solving = false; }
  if (v.last && v.last.seq !== seenSeq) {
    if (seenSeq !== null) { if (v.last.kind !== 'secret') { v.last.hit ? sfx.chime(true) : sfx.chime(false); } try { navigator.vibrate?.(v.last.hit === false ? 40 : 15); } catch (_) {} }
    seenSeq = v.last.seq;
  }
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Hangman'), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.finished ? 'Done' : `Round ${Math.min(v.round + 1, v.rounds)}/${v.rounds}`));
  if (v.finished) { morph(app, header, ...phoneResults(v, ctx, 'hangman')); return; }
  const redraw = () => { draw(app, v, ctx); ctx.shell?.(); };
  const screen = (...kids) => morph(app, el('div', { class: 'onescreen typing' }, header, ...kids));
  const isSetter = me === v.setter;

  // The picker types the secret.
  if (v.phase === 'setup') {
    if (!isSetter) { screen(el('div', { class: 'panel', 'data-k': 'wait' }, el('div', { class: 'hbp-status' }, `${name(v.setter)} is choosing`), el('div', { class: 'sub' }, 'Get ready to guess!'))); return; }
    const ok = () => (S.word.match(/[a-z]/gi) || []).length >= 3;
    const send = () => {
      if (!ok()) { ctx.toast('Need at least 3 letters'); return; }
      sfx.tick(); ctx.act({ type: 'secret', word: S.word, category: S.cat || 'Mystery' }).catch(() => {});
    };
    screen(el('div', { class: 'hbp-setup', 'data-k': 'setup' },
      el('div', {}, el('div', { class: 'hbp-status' }, 'Your turn to pick'), el('div', { class: 'sub' }, 'A word or phrase for the others to guess. Keep it secret!')),
      textInput(S, 'word', { placeholder: 'Secret word or phrase', max: 28, keep: 'word', upper: true, onEnter: send }),
      el('div', { class: 'hbp-cats nokb' }, CATS.map(c => el('button', { class: `hbp-catb${S.cat === c ? ' on' : ''}`, onclick: () => { sfx.tick(); S.cat = c; const i = app.querySelector('[data-keep="cat"]'); if (i) i.value = c; redraw(); } }, c))),
      textInput(S, 'cat', { placeholder: 'Clue: pick above or type', max: 22, keep: 'cat' }),
      el('button', { class: 'btn wide', onclick: send }, 'Lock it in')));
    return;
  }

  const hasLong = v.slots.length > 14;
  const status = v.phase === 'reveal'
    ? (v.outcome === 'won' ? `${name(v.solver)} saved it!` : 'The balloon floated away')
    : isSetter ? 'You picked this one' : v.mode === 'turns' ? (v.current === me ? 'Your turn!' : `${name(v.current)}'s turn`) : 'Free-for-all: guess!';
  const sub = v.phase === 'reveal' ? `The answer: ${v.revealWord}` : `${Math.max(0, v.lives)} ropes left · ${v.category || ''}`;
  const top = el('div', { class: 'hbp-top' },
    el('div', { class: 'hbp-balloon', html: balloonSvg(v.lives, v.maxLives) }),
    el('div', { class: 'hbp-info' }, el('div', { class: 'hbp-status' }, status), el('div', { class: 'sub' }, sub)));
  const word = el('div', { class: `hbp-word${hasLong ? ' long' : ''}` }, wordNode(v.slots));
  const blocks = [top, word];

  if (v.phase === 'reveal') {
    blocks.push(el('div', { class: 'hbp-foot', 'data-k': 'next' }, el('button', { class: 'btn wide', onclick: () => { sfx.tick(); ctx.act({ type: 'next' }).catch(() => {}); } }, v.round + 1 >= v.rounds ? 'See final scores' : 'Next round'),
      el('div', { class: 'hbp-note' }, `It moves on by itself. You have ${v.scores[me] ?? 0} points.`)));
  } else if (isSetter) {
    blocks.push(el('div', { class: 'panel', 'data-k': 'mine' }, el('div', { class: 'sub', style: { marginTop: 0 } }, 'Your secret'), el('div', { class: 'hbp-secret' }, v.secret || '')),
      el('div', { class: 'hbp-note' }, 'Watch them squirm!'));
  } else if (!playing) {
    blocks.push(el('div', { class: 'spect' }, "You're watching this game."));
  } else {
    const can = v.mode === 'race' || v.current === me;
    const tryLetter = (l) => { sfx.flip(); ctx.act({ type: 'letter', letter: l }).catch(() => {}); };
    const keys = el('div', { class: 'hbp-kb nokb', 'data-k': 'kb', style: { display: S.solving ? 'none' : null } }, LETTERS.map(l => el('button', {
      class: `hbp-k${v.hits.includes(l) ? ' hit' : v.wrong.includes(l) ? ' miss' : ''}`, disabled: !can || v.hits.includes(l) || v.wrong.includes(l), onclick: () => tryLetter(l),
    }, l)));
    let foot;
    if (S.solving) {
      const go = () => { const w = S.solve.trim(); if (!w || !can) return; S.solve = ''; S.solving = false; sfx.tick(); ctx.act({ type: 'solve', word: w }).catch(() => {}); };
      foot = el('div', { class: 'hbp-foot', 'data-k': 'solve' }, textInput(S, 'solve', { placeholder: 'Type the whole answer', max: 28, keep: 'solve', upper: true, onEnter: go }),
        el('div', { class: 'hbp-row' }, el('button', { class: 'btn', style: { flex: 1 }, disabled: !can, onclick: go }, 'Solve it'),
          el('button', { class: 'btn ghost', onclick: () => { sfx.tick(); S.solving = false; redraw(); } }, 'Back')),
        el('div', { class: 'hbp-note' }, 'A wrong guess costs a rope.'));
    } else foot = el('div', { class: 'hbp-foot', 'data-k': 'open' }, el('button', { class: 'btn ghost wide', disabled: !can, onclick: () => { sfx.tick(); S.solving = true; redraw(); app.querySelector('[data-keep="solve"]')?.focus(); } }, 'I know it! Solve'),
      el('div', { class: 'hbp-note' }, v.wrongWords.length ? `Wrong answers: ${v.wrongWords.join(', ')}` : `You have ${v.scores[me] ?? 0} points`));
    blocks.push(keys, foot);
  }
  screen(...blocks);
}
