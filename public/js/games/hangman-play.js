// Hangman — phone: keyboard, solve box, and the secret-word entry for the picker.
import { el, put, sfx } from '../net.js';
import { ensureStyle, withFocus, textInput, phoneResults, CHIP_CSS, scoreChips } from './wordparty-common.js';
import { CSS, LETTERS, balloonSvg, wordNode } from './hangman-common.js';

const CATS = ['Animals', 'Food & Drink', 'Places', 'Movies & TV', 'Around the House', 'Sports', 'Jobs', 'Phrases'];
const css = CSS + CHIP_CSS + `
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
`;
const S = { word: '', cat: '', solve: '', solving: false, round: -1 };
let seenSeq = null;

export function render(app, v, ctx) {
  ensureStyle('hb-play-css', css);
  withFocus(app, () => draw(app, v, ctx));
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
  if (v.finished) { put(app, header, ...phoneResults(v, ctx, 'hangman')); return; }
  const scores = el('div', { class: 'wpc-row' }, scoreChips(v, ctx));
  const isSetter = me === v.setter;

  // The picker types the secret.
  if (v.phase === 'setup') {
    if (!isSetter) { put(app, header, scores, el('div', { class: 'panel' }, el('div', { class: 'hbp-status' }, `${name(v.setter)} is choosing a secret`), el('div', { class: 'sub' }, 'Get ready to guess!'))); return; }
    const ok = (S.word.match(/[a-z]/gi) || []).length >= 3;
    const send = () => { if (ok) ctx.act({ type: 'secret', word: S.word, category: S.cat || 'Mystery' }).catch(() => {}); };
    put(app, header, scores,
      el('div', {}, el('div', { class: 'hbp-status' }, 'Your turn to pick'), el('div', { class: 'sub' }, 'Type a word or phrase for everyone else to guess. Keep it secret!')),
      textInput(S, 'word', { placeholder: 'Secret word or phrase', max: 28, keep: 'word', upper: true, onEnter: send }),
      el('div', { class: 'su-label', style: { color: 'var(--mint)' } }, 'Category clue'),
      el('div', { class: 'hbp-cats' }, CATS.map(c => el('button', { class: `hbp-catb${S.cat === c ? ' on' : ''}`, onclick: () => { S.cat = c; draw(app, v, ctx); } }, c))),
      textInput(S, 'cat', { placeholder: 'or type your own clue', max: 22, keep: 'cat' }),
      el('button', { class: 'btn wide', style: { minHeight: '56px' }, disabled: !ok, onclick: send }, ok ? 'Lock it in' : 'Need at least 3 letters'));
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
  const blocks = [header, scores, top, word];

  if (v.phase === 'reveal') {
    blocks.push(el('button', { class: 'btn wide', style: { minHeight: '52px' }, onclick: () => ctx.act({ type: 'next' }).catch(() => {}) }, v.round + 1 >= v.rounds ? 'See final scores' : 'Next round'),
      el('div', { class: 'sub', style: { textAlign: 'center' } }, 'It also moves on by itself.'));
  } else if (isSetter) {
    blocks.push(el('div', { class: 'panel' }, el('div', { class: 'sub', style: { marginTop: 0 } }, 'Your secret'), el('div', { class: 'hbp-secret' }, v.secret || '')),
      el('div', { class: 'spect' }, 'You picked this one, so just watch them squirm. You score if the balloon floats away.'));
  } else if (!playing) {
    blocks.push(el('div', { class: 'spect' }, "You're watching this game."));
  } else {
    const can = v.mode === 'race' || v.current === me;
    const tryLetter = (l) => { sfx.flip(); ctx.act({ type: 'letter', letter: l }).catch(() => {}); };
    blocks.push(el('div', { class: 'hbp-kb' }, LETTERS.map(l => el('button', {
      class: `hbp-k${v.hits.includes(l) ? ' hit' : v.wrong.includes(l) ? ' miss' : ''}`, disabled: !can || v.hits.includes(l) || v.wrong.includes(l), onclick: () => tryLetter(l),
    }, l))));
    if (S.solving) {
      const go = () => { const w = S.solve; S.solve = ''; S.solving = false; ctx.act({ type: 'solve', word: w }).catch(() => {}); };
      blocks.push(textInput(S, 'solve', { placeholder: 'Type the whole answer', max: 28, keep: 'solve', upper: true, onEnter: go }),
        el('div', { style: { display: 'flex', gap: '8px' } },
          el('button', { class: 'btn', style: { flex: 1, minHeight: '52px' }, disabled: !can || !S.solve.trim(), onclick: go }, 'Solve it (a wrong guess costs a rope)'),
          el('button', { class: 'btn ghost', style: { minHeight: '52px' }, onclick: () => { S.solving = false; draw(app, v, ctx); } }, 'Back')));
    } else blocks.push(el('button', { class: 'btn ghost wide', style: { minHeight: '52px' }, disabled: !can, onclick: () => { S.solving = true; draw(app, v, ctx); setTimeout(() => app.querySelector('[data-keep="solve"]')?.focus(), 30); } }, 'I know it! Solve'));
    if (v.wrongWords.length) blocks.push(el('div', { class: 'sub' }, `Wrong answers: ${v.wrongWords.join(', ')}`));
  }
  put(app, ...blocks);
}
