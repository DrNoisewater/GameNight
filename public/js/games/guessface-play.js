// Who's That? — phone: your secret face, your board of faces to flip, questions and guesses.
import { el, put, sfx } from '../net.js';
import { ensureStyle, withFocus, textInput, phoneResults } from './wordparty-common.js';
import { CSS, faceNode } from './guessface-common.js';

const css = CSS + `
.gfp-status { font-family: var(--serif); font-size: 25px; font-weight: 700; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gfp-me { display: flex; align-items: center; gap: 12px; background: var(--panel); border-radius: 16px; padding: 8px 14px 8px 8px; box-shadow: inset 0 0 0 1px var(--line); }
.gfp-me .fw { width: 54px; flex-shrink: 0; }
.gfp-me .t { font-size: 14px; color: var(--mint); line-height: 1.3; } .gfp-me .t b { color: var(--cream); font-size: 17px; }
.gfp-board { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px 6px; }
.gfp-board .gf-card { min-height: 44px; -webkit-tap-highlight-color: transparent; }
.gfp-board .gf-card .nm { font-size: 13px; }
.gfp-ask { display: flex; gap: 8px; } .gfp-ask input { flex: 1; min-width: 0; }
.gfp-ask .btn { padding: 0 18px; min-height: 52px; }
.gfp-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.gfp-chip { border: none; border-radius: 999px; min-height: 44px; padding: 0 14px; font-size: 14px; font-weight: 600; background: rgba(255,255,255,.09); color: var(--cream); }
.gfp-q { background: rgba(var(--gold-rgb), .14); border-radius: 16px; padding: 14px; display: flex; flex-direction: column; gap: 10px; }
.gfp-q .t { font-size: 22px; font-weight: 700; line-height: 1.2; }
.gfp-yn { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.gfp-yn .btn { min-height: 62px; font-size: 22px; }
.gfp-log { display: flex; flex-direction: column; gap: 6px; font-size: 15px; }
.gfp-log .r { display: flex; gap: 8px; align-items: center; } .gfp-log .q { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gfp-a { border-radius: 8px; padding: 2px 10px; font-weight: 800; font-size: 13px; color: #fff; }
.gfp-guess { position: sticky; bottom: 8px; background: var(--cream); color: var(--ink); border-radius: 18px; padding: 12px; display: flex; align-items: center; gap: 12px; box-shadow: 0 8px 24px rgba(0,0,0,.4); z-index: 5; }
.gfp-guess .fw { width: 56px; flex-shrink: 0; } .gfp-guess .t { flex: 1; font-weight: 700; font-size: 17px; }
`;
const S = { q: '', down: null, lastSeq: -1, guessing: false, pick: null, seen: null };

export function render(app, v, ctx) { ensureStyle('gf-play-css', css); withFocus(app, () => draw(app, v, ctx)); }

function draw(app, v, ctx) {
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const me = ctx.pid, playing = v.order.includes(me);
  const redraw = () => draw(app, v, ctx);
  const opp = v.order.find(x => x !== me);
  if (playing && (S.down == null || v.seq < S.lastSeq)) { S.down = v.down.slice(); S.guessing = false; S.pick = null; S.q = ''; }
  S.lastSeq = v.seq;
  if (v.last && v.last.seq !== S.seen) { if (S.seen !== null) { if (v.last.kind === 'answer') sfx.tick(); try { navigator.vibrate?.(20); } catch (_) {} } S.seen = v.last.seq; }
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, "Who's That?"), el('span', { class: 'muted', style: { fontSize: '13px' } }, playing ? `${v.remaining[me]} faces left` : 'Watching'));

  if (v.finished) {
    const right = v.last.kind === 'win';
    const title = !playing ? 'Game over' : v.winner === me ? 'You win!' : 'You lose';
    const note = `${name(v.last.pid)} guessed ${v.faces[v.guessed].name}, ${right ? 'and it was right!' : `but ${name(opp === v.last.pid ? me : opp)}’s face was ${v.faces[v.secrets[v.last.pid === me ? opp : me]].name}.`}`;
    put(app, header,
      el('div', { style: { display: 'flex', gap: '12px', justifyContent: 'center' } }, v.order.map(id => el('div', { style: { width: '120px', textAlign: 'center' } }, faceNode(v.faces[v.secrets[id]]), el('div', { class: 'sub' }, `${name(id)}: ${v.faces[v.secrets[id]].name}`)))),
      ...phoneResults({ ...v, resultNote: note }, ctx, 'guessface', title));
    return;
  }
  if (!playing) { put(app, header, el('div', { class: 'spect' }, "You're watching this game. Watch the TV!")); return; }

  const mineTurn = v.turnPid === me;
  const answering = v.phase === 'answer' && v.pending.by !== me;
  const blocks = [header];
  const myFace = v.faces[v.secret];
  blocks.push(el('div', { class: 'gfp-me' }, el('div', { class: 'fw' }, faceNode(myFace)), el('div', { class: 't' }, 'Your secret face is', el('br'), el('b', {}, myFace.name), ` · ${name(opp)} is trying to find it`)));

  if (answering) {
    blocks.push(el('div', { class: 'gfp-q' }, el('div', { class: 'sub', style: { marginTop: 0 } }, `${name(v.pending.by)} asks about your face:`), el('div', { class: 't' }, v.pending.text),
      el('div', { class: 'gfp-yn' }, el('button', { class: 'btn', style: { background: '#2f9d68', color: '#fff' }, onclick: () => ctx.act({ type: 'answer', ans: 'yes' }).catch(() => {}) }, 'Yes'),
        el('button', { class: 'btn', style: { background: '#d2563c', color: '#fff' }, onclick: () => ctx.act({ type: 'answer', ans: 'no' }).catch(() => {}) }, 'No'))));
  } else if (v.phase === 'answer') {
    blocks.push(el('div', { class: 'panel' }, el('div', { class: 'gfp-status' }, 'Waiting for the answer'), el('div', { class: 'sub' }, `“${v.pending.text}”`)));
  } else if (mineTurn) {
    const send = () => { const t = S.q.trim(); if (t.length < 3) return; S.q = ''; ctx.act({ type: 'ask', text: t }).catch(() => {}); };
    blocks.push(el('div', {}, el('div', { class: 'gfp-status' }, 'Your turn'), el('div', { class: 'sub' }, v.solo ? 'Pick a quick question, then flip faces down.' : 'Ask one question, then keep flipping faces down.')),
      v.solo ? null : el('div', { class: 'gfp-ask' }, textInput(S, 'q', { placeholder: 'Type a yes/no question', max: 100, keep: 'q', onEnter: send }), el('button', { class: 'btn', disabled: S.q.trim().length < 3, onclick: send }, 'Ask')),
      el('div', { class: 'su-label', style: { color: 'var(--mint)' } }, 'Quick questions (answered for you)'),
      el('div', { class: 'gfp-chips' }, v.traits.map(t => el('button', { class: 'gfp-chip', onclick: () => { sfx.flip(); ctx.act({ type: 'quick', trait: t.id }).catch(() => {}); } }, t.label + '?'))));
  } else {
    blocks.push(el('div', { class: 'panel' }, el('div', { class: 'gfp-status' }, `${name(v.turnPid)}${v.solo ? ' is thinking…' : "'s turn"}`), el('div', { class: 'sub' }, 'Flip down faces you can rule out while you wait.')));
  }

  if (v.log.length) {
    blocks.push(el('div', { class: 'gfp-log' }, v.log.slice(-5).map(e => el('div', { class: 'r' },
      el('span', { class: 'swatch', style: { background: P.get(e.by)?.color, width: '12px', height: '12px' } }),
      el('span', { class: 'q' }, e.text), el('span', { class: 'gfp-a', style: { background: e.ans === 'yes' ? '#2f9d68' : '#d2563c' } }, e.ans === 'yes' ? 'YES' : 'NO')))));
  }

  // Board
  const canGuess = mineTurn && v.phase === 'ask';
  blocks.push(el('div', { class: 'su-label', style: { color: 'var(--mint)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
    el('span', {}, S.guessing ? 'Tap the face to guess' : 'Tap a face to flip it down'),
    canGuess ? el('button', { class: 'link', style: { padding: '6px 4px', color: S.guessing ? '#f2a892' : 'var(--gold)' }, onclick: () => { S.guessing = !S.guessing; S.pick = null; redraw(); } }, S.guessing ? 'Cancel guess' : 'Make a guess') : null));
  blocks.push(el('div', { class: 'gfp-board' }, v.faces.map((f, i) => {
    const down = S.down[i];
    return el('button', {
      class: `gf-card${down ? ' down' : ''}${S.pick === i ? ' pick' : ''}`, 'aria-label': `${f.name}${down ? ' (flipped down)' : ''}`,
      onclick: () => {
        if (S.guessing) { S.pick = i; redraw(); return; }
        S.down = S.down.slice(); S.down[i] = !S.down[i]; try { navigator.vibrate?.(8); } catch (_) {}
        ctx.act({ type: 'flip', down: S.down }).catch(() => {}); redraw();
      },
    }, faceNode(f), el('span', { class: 'nm' }, f.name));
  })));
  if (S.guessing && S.pick != null) {
    const f = v.faces[S.pick];
    blocks.push(el('div', { class: 'gfp-guess' }, el('div', { class: 'fw' }, faceNode(f)), el('div', { class: 't' }, `Is it ${f.name}? A wrong guess loses!`),
      el('button', { class: 'btn', style: { minHeight: '52px' }, onclick: () => { const face = S.pick; S.guessing = false; S.pick = null; ctx.act({ type: 'guess', face }).catch(() => {}); } }, 'Guess')));
  }
  put(app, ...blocks);
}
