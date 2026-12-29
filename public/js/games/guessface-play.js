// Who's That? — phone: your secret face, your board of faces to flip, questions and guesses.
import { el, morph, sfx } from '../net.js';
import { ensureStyle, withFocus, textInput, phoneResults, fitKeyboard, KB_CSS } from './wordparty-common.js';
import { CSS, faceNode } from './guessface-common.js';

const css = CSS + KB_CSS + `
.gfp-top { flex-shrink: 0; display: flex; align-items: center; gap: 10px; background: var(--panel); border-radius: 12px; padding: 5px 10px 5px 5px; box-shadow: inset 0 0 0 1px var(--line); }
.gfp-top .fw { width: 40px; flex-shrink: 0; }
.gfp-top .tx { flex: 1; min-width: 0; }
.gfp-status { font-family: var(--serif); font-size: 20px; line-height: 24px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gfp-sub { font-size: 13px; line-height: 17px; color: var(--mint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gfp-sub b { color: var(--cream); }
.gfp-main { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; }
.gfp-board { flex: 1 1 0; min-height: 0; max-height: 640px; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); grid-template-rows: repeat(4, minmax(0, 1fr)); gap: 6px 4px; }
.gfp-board .gf-card { min-width: 0; min-height: 0; margin: 0; gap: 2px; -webkit-tap-highlight-color: transparent; }
.gfp-board .gf-card .fc { flex: 1 1 0; min-height: 0; padding: 2px; border-top-width: 4px; }
.gfp-board .gf-card .fc::before { display: none; }
.gfp-board .gf-face { position: absolute; left: 2px; top: 2px; width: calc(100% - 4px); height: calc(100% - 4px); }
.gfp-board .gf-card .nm { font-size: 13px; line-height: 14px; letter-spacing: 0; }
.gfp-quick { flex: 1 1 0; min-height: 0; max-height: 480px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: repeat(9, minmax(0, 1fr)); gap: 4px 6px; }
.gfp-chip { min-height: 0; margin: 0; border: none; border-radius: 8px; padding: 0 8px; font-size: 13px; line-height: 15px; font-weight: 700; background: #fff3d8; color: #3a1c05; }
.gfp-ctl { flex-shrink: 0; height: 96px; display: flex; flex-direction: column; justify-content: flex-end; gap: 6px; }
.gfp-ctl .r { display: flex; gap: 8px; }
.gfp-ctl .r input { flex: 1; min-width: 0; font-size: 16px; padding: 0 12px; height: 44px; box-sizing: border-box; }
.gfp-ctl .r .btn { margin: 0; min-height: 44px; padding: 0 14px; font-size: 16px; }
.gfp-ctl .r .grow { flex: 1; min-width: 0; }
.gfp-ctl .qt { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 16px; font-weight: 700; line-height: 20px; overflow: hidden; }
.kb .gfp-main { display: none; }
.kb .gfp-ctl { justify-content: flex-start; }
`;
const S = { q: '', down: null, lastSeq: -1, guessing: false, quick: false, pick: null, seen: null };

export function render(app, v, ctx) { ensureStyle('gf-play-css', css); withFocus(app, () => draw(app, v, ctx)); fitKeyboard(); }

function draw(app, v, ctx) {
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const me = ctx.pid, playing = v.order.includes(me);
  const redraw = () => { draw(app, v, ctx); ctx.shell?.(); };
  const opp = v.order.find(x => x !== me);
  if (playing && (S.down == null || v.seq < S.lastSeq)) { S.down = v.down.slice(); S.guessing = false; S.quick = false; S.pick = null; S.q = ''; }
  S.lastSeq = v.seq;
  if (v.last && v.last.seq !== S.seen) { if (S.seen !== null) { if (v.last.kind === 'answer') sfx.chime(v.last.ans === 'yes'); try { navigator.vibrate?.(20); } catch (_) {} } S.seen = v.last.seq; }
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, "Who's That?"), el('span', { class: 'muted', style: { fontSize: '13px' } }, playing ? `${v.remaining[me]} faces left` : 'Watching'));

  if (v.finished) {
    const right = v.last.kind === 'win';
    const title = !playing ? 'Game over' : v.winner === me ? 'You win!' : 'You lose';
    const note = `${name(v.last.pid)} guessed ${v.faces[v.guessed].name}, ${right ? 'and it was right!' : `but ${name(opp === v.last.pid ? me : opp)}’s face was ${v.faces[v.secrets[v.last.pid === me ? opp : me]].name}.`}`;
    morph(app, header,
      el('div', { style: { display: 'flex', gap: '12px', justifyContent: 'center' } }, v.order.map(id => el('div', { style: { width: '120px', textAlign: 'center' } }, faceNode(v.faces[v.secrets[id]]), el('div', { class: 'sub' }, `${name(id)}: ${v.faces[v.secrets[id]].name}`)))),
      ...phoneResults({ ...v, resultNote: note }, ctx, 'guessface', title));
    return;
  }
  if (!playing) { morph(app, header, el('div', { class: 'spect' }, "You're watching this game. Watch the TV!")); return; }

  const mineTurn = v.turnPid === me;
  const answering = v.phase === 'answer' && v.pending.by !== me;
  const canGuess = mineTurn && v.phase === 'ask';
  if (!canGuess) { S.guessing = false; S.quick = false; S.pick = null; }
  const myFace = v.faces[v.secret];
  const lastQ = v.log[v.log.length - 1];
  const status = S.guessing ? 'Who is it? Tap a face' : answering ? `${name(v.pending.by)} asks…` : v.phase === 'answer' ? 'Waiting for the answer' : mineTurn ? 'Your turn' : `${name(v.turnPid)}${v.solo ? ' is thinking…' : "'s turn"}`;
  const top = el('div', { class: 'gfp-top' }, el('div', { class: 'fw' }, faceNode(myFace)), el('div', { class: 'tx' },
    el('div', { class: 'gfp-status' }, status),
    el('div', { class: 'gfp-sub' }, 'Your face: ', el('b', {}, myFace.name), lastQ ? ` · ${lastQ.text} ${lastQ.ans.toUpperCase()}` : ' · keep it secret')));

  const main = el('div', { class: 'gfp-main' }, S.quick
    ? el('div', { class: 'gfp-quick', 'data-k': 'quick' }, v.traits.map(t => el('button', { class: 'gfp-chip', onclick: () => { S.quick = false; sfx.flip(); ctx.act({ type: 'quick', trait: t.id }).catch(() => {}); } }, t.label + '?')))
    : el('div', { class: 'gfp-board', 'data-k': 'board' }, v.faces.map((f, i) => {
      const down = S.down[i];
      return el('button', {
        class: `gf-card${down ? ' down' : ''}${S.pick === i ? ' pick' : ''}`, 'aria-label': `${f.name}${down ? ' (flipped down)' : ''}`,
        onclick: () => {
          if (S.guessing) { S.pick = i; sfx.tick(); redraw(); return; }
          S.down = S.down.slice(); S.down[i] = !S.down[i]; sfx.flip(); try { navigator.vibrate?.(8); } catch (_) {}
          ctx.act({ type: 'flip', down: S.down }).catch(() => {}); redraw();
        },
      }, faceNode(f), el('span', { class: 'nm' }, f.name));
    })));

  const send = () => {
    const t = S.q.trim(); if (t.length < 3) return;
    S.q = ''; const i = app.querySelector('[data-keep="q"]'); if (i) i.value = '';
    sfx.tick(); ctx.act({ type: 'ask', text: t }).catch(() => {});
  };
  const yn = (ans, label, bg) => el('button', { class: 'btn grow', style: { background: bg, color: '#fff' }, onclick: () => { sfx.chime(ans === 'yes'); ctx.act({ type: 'answer', ans }).catch(() => {}); } }, label);
  let ctl;
  if (answering) ctl = [el('div', { class: 'qt', 'data-k': 'qt' }, `“${v.pending.text}”`), el('div', { class: 'r', 'data-k': 'yn' }, yn('yes', 'Yes', '#2f9d68'), yn('no', 'No', '#d2563c'))];
  else if (S.guessing && S.pick != null) {
    const f = v.faces[S.pick];
    ctl = [el('div', { class: 'qt', 'data-k': 'qt' }, `Is it ${f.name}? A wrong guess loses!`), el('div', { class: 'r', 'data-k': 'sure' },
      el('button', { class: 'btn ghost grow', onclick: () => { S.guessing = false; S.pick = null; redraw(); } }, 'Cancel'),
      el('button', { class: 'btn grow', onclick: () => { const face = S.pick; S.guessing = false; S.pick = null; sfx.splash(); ctx.act({ type: 'guess', face }).catch(() => {}); } }, `Guess ${f.name}`))];
  } else if (mineTurn && v.phase === 'ask') {
    ctl = [
      v.solo || S.guessing ? el('div', { class: 'qt', 'data-k': 'qt' }, S.guessing ? 'Wrong and you lose.' : 'Ask, then flip faces down.')
        : el('div', { class: 'r', 'data-k': 'type' }, textInput(S, 'q', { placeholder: 'Type a yes/no question', max: 100, keep: 'q', onEnter: send }), el('button', { class: 'btn', onclick: send }, 'Ask')),
      el('div', { class: 'r nokb', 'data-k': 'go' },
        el('button', { class: 'btn grow', onclick: () => { S.quick = !S.quick; S.guessing = false; S.pick = null; sfx.tick(); redraw(); } }, S.quick ? 'Back to faces' : 'Quick questions'),
        el('button', { class: 'btn ghost', onclick: () => { S.guessing = !S.guessing; S.quick = false; S.pick = null; sfx.tick(); redraw(); } }, S.guessing ? 'Cancel' : 'Guess'))];
  } else {
    ctl = [el('div', { class: 'qt', 'data-k': 'qt' }, v.phase === 'answer' ? `“${v.pending.text}”` : 'Tap faces to flip down the ones you can rule out.')];
  }
  morph(app, el('div', { class: 'onescreen typing' }, header, top, main, el('div', { class: 'gfp-ctl' }, ctl)));
}
