// Who's That? — TV: faces left for each player, the question log, the whole gallery.
import { el, morph } from '../net.js';
import { ensureStyle } from './wordparty-common.js';
import { CSS, faceNode } from './guessface-common.js';

const css = CSS + `
.gft { display: flex; gap: 28px; height: 100%; align-items: stretch; }
.gft-side { width: 380px; flex-shrink: 0; background: var(--panel); border-radius: 26px; box-shadow: inset 0 0 0 2px var(--line); padding: 22px; display: flex; flex-direction: column; align-items: center; gap: 12px; border: 3px solid transparent; }
.gft-side.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.gft-side .nm { display: flex; align-items: center; gap: 12px; font-family: var(--serif); font-size: 36px; font-weight: 700; max-width: 100%; }
.gft-side .nm span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gft-side .num { font-family: var(--serif); font-size: 190px; font-weight: 800; line-height: .9; color: var(--gold); font-variant-numeric: tabular-nums; }
.gft-side.on .num { color: var(--gold-deep); }
.gft-side .lbl { font-size: 15px; font-weight: 700; letter-spacing: 1.8px; text-transform: uppercase; opacity: .75; }
.gft-bar { width: 100%; height: 14px; border-radius: 8px; background: rgba(127,127,127,.25); overflow: hidden; }
.gft-bar i { display: block; height: 100%; background: var(--gold); border-radius: 8px; transition: width .5s; }
.gft-secret { width: 190px; }
.gft-secret .t { font-size: 26px; font-weight: 800; text-align: center; margin-top: 6px; }
.gft-mid { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 14px; }
.gft-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); }
.gft-who { font-family: var(--serif); font-size: 44px; font-weight: 700; line-height: 1.05; }
.gft-sub { font-size: 20px; color: var(--mint); min-height: 28px; margin-top: 4px; }
.gft-log { flex: 1; min-height: 0; background: var(--panel); border-radius: 22px; box-shadow: inset 0 0 0 1px var(--line); padding: 14px 20px; display: flex; flex-direction: column; justify-content: flex-start; gap: 10px; overflow: hidden; }
.gft-row { display: flex; align-items: center; gap: 14px; font-size: 25px; line-height: 1.2; }
.gft-row .q { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gft-row .a { border-radius: 10px; padding: 4px 16px; font-weight: 800; font-size: 20px; color: #fff; }
.gft-row.pend .q { color: var(--gold); }
.gft-gal { display: grid; grid-template-columns: repeat(12, 1fr); gap: 6px; }
.gft-gal .gf-card { font-size: 11px; } .gft-gal .gf-card.hit .fc { box-shadow: 0 0 0 3px var(--gold); }
.gft-side { background: linear-gradient(#17707a, #0f3a40); border: 4px solid #ff8a2a; border-radius: 16px; box-shadow: 0 6px 0 #8a3a06, 0 14px 24px rgba(0,0,0,.4); }
.gft-side.on { background: linear-gradient(#fff3d8, #ffd49a); border-color: #ff8a2a; }
.gft-log { background: rgba(8,40,46,.8); border-radius: 14px; border: 3px solid #ff8a2a; }
.gft-gal { background: linear-gradient(#17707a, #0f4a52); padding: 14px 12px 10px; border-radius: 12px; border: 4px solid #ff8a2a; box-shadow: inset 0 6px 14px rgba(0,0,0,.4); }
.gft-row .a { border-radius: 4px; }
`;

export function render(root, v, ctx) {
  ensureStyle('gf-tv-css', css);
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const L = v.last;
  if (L && ctx.prev && ctx.prev.last?.seq !== L.seq) {
    if (L.kind === 'answer') L.ans === 'yes' ? ctx.sfx.chime(true) : ctx.sfx.chime(false);
    else if (L.kind === 'win') ctx.sfx.chime(true);
    else if (L.kind === 'miss') ctx.sfx.boom();
    else ctx.sfx.tick();
  }
  let who, sub = '';
  if (v.finished) { who = L.kind === 'win' ? `${name(v.winner)} wins!` : `${name(L.pid)} guessed wrong`; sub = `${name(L.pid)} guessed ${v.faces[v.guessed].name}`; }
  else if (v.phase === 'answer') { who = `${name(v.current)}, answer on your phone`; sub = `${name(v.pending.by)} asked: “${v.pending.text}”`; }
  else { who = `${name(v.turnPid)}'s turn`; sub = 'Ask a question, flip faces, or guess'; }

  const side = (id) => {
    const on = id === v.turnPid && !v.finished;
    const left = v.remaining[id];
    return el('div', { class: `gft-side${on || (v.finished && id === v.winner) ? ' on' : ''}` },
      el('div', { class: 'nm' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '24px', height: '24px' } }), el('span', {}, name(id))),
      v.finished
        ? el('div', { class: 'gft-secret' }, faceNode(v.faces[v.secrets[id]]), el('div', { class: 't' }, `${v.faces[v.secrets[id]].name}`), el('div', { class: 'lbl', style: { textAlign: 'center' } }, 'secret face'))
        : [el('div', { class: 'num' }, left), el('div', { class: 'lbl' }, 'faces left on the board'), el('div', { class: 'gft-bar' }, el('i', { style: { width: `${(left / 24) * 100}%` } }))],
      v.finished ? el('div', { class: 'num', style: { fontSize: '60px' } }, left) : null,
      v.finished ? el('div', { class: 'lbl' }, 'faces left') : null);
  };
  const rows = v.log.slice(-7).map(e => el('div', { class: 'gft-row' },
    el('span', { class: 'swatch', style: { background: P.get(e.by)?.color, width: '16px', height: '16px' } }),
    el('span', { class: 'q' }, e.text), el('span', { class: 'a', style: { background: e.ans === 'yes' ? '#2f9d68' : '#d2563c' } }, e.ans === 'yes' ? 'YES' : 'NO')));
  if (v.phase === 'answer' && v.pending && !v.finished) rows.push(el('div', { class: 'gft-row pend' }, el('span', { class: 'swatch', style: { background: P.get(v.pending.by)?.color, width: '16px', height: '16px' } }), el('span', { class: 'q' }, v.pending.text), el('span', { class: 'chip' }, 'waiting')));
  const secrets = v.finished ? new Set(Object.values(v.secrets)) : new Set();
  morph(root, el('div', { class: 'gft' },
    side(v.order[0]),
    el('div', { class: 'gft-mid' },
      el('div', { style: { display: 'flex', alignItems: 'baseline', gap: '14px' } }, el('span', { class: 'gft-title' }, "Who's That?"), el('span', { class: 'muted', style: { marginLeft: 'auto', fontSize: '20px' } }, `${v.qCount} question${v.qCount === 1 ? '' : 's'} asked`)),
      el('div', {}, el('div', { class: 'gft-who' }, who), el('div', { class: 'gft-sub' }, sub)),
      el('div', { class: 'gft-log' }, rows.length ? rows : el('div', { style: { fontSize: '26px', color: 'var(--mint)', textAlign: 'center', alignSelf: 'center', marginBottom: '50px' } }, 'No questions yet')),
      el('div', { class: 'gft-gal' }, v.faces.map((f, i) => el('div', { class: `gf-card${secrets.has(i) ? ' hit' : ''}` }, faceNode(f), el('span', { class: 'nm' }, f.name)))),
      el('div', {}, el('span', { class: 'chip keyhint' }, 'Esc / Start to pause'))),
    side(v.order[1])));
}
export const resultsBehind = true;
