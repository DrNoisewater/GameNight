// Stack Words — TV board with tall, numbered stacks.
import { el, morph } from '../net.js';
import { ensureStyle } from './wordparty-common.js';
import { CSS, stackTile, cellNode, HCOL } from './stackwords-common.js';

const css = CSS + `
.swt { display: flex; gap: 34px; height: 100%; align-items: stretch; }
.swt-board-wrap { width: 800px; height: 800px; flex-shrink: 0; padding: 10px; background: #1d3a2f; border-radius: 22px; box-shadow: 0 14px 34px rgba(0,0,0,.4); --sw-gap: 5px; --sw-fs: 40px; --sw-bs: 26px; --sw-bfs: 17px; --sw-r: 8px; }
.swt-side { flex: 1; display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.swt-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); }
.swt-turn { background: var(--panel); border-radius: 20px; padding: 18px 22px; display: flex; flex-direction: column; gap: 6px; }
.swt-turn .who { font-family: var(--serif); font-size: 42px; font-weight: 700; line-height: 1.05; }
.swt-turn .what { font-size: 19px; color: var(--mint); min-height: 26px; } .swt-turn .what b { color: var(--cream); } .swt-turn .what .bad { color: #f0a48f; }
.swt-p { display: flex; align-items: center; gap: 14px; background: var(--panel); border: 2px solid transparent; border-radius: 16px; padding: 11px 18px; }
.swt-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.swt-p .nm { font-weight: 700; font-size: 20px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.swt-p .sc { font-family: var(--serif); font-weight: 800; font-size: 34px; min-width: 70px; text-align: right; }
.swt-backs { display: flex; gap: 3px; } .swt-backs i { width: 12px; height: 15px; border-radius: 3px; background: #d8c8a4; display: block; }
.swt-last { background: var(--panel); box-shadow: inset 0 0 0 1px var(--line); border-radius: 18px; padding: 14px 20px; display: flex; flex-direction: column; gap: 8px; }
.swt-last .h { font-size: 15px; font-weight: 700; letter-spacing: 1.6px; color: var(--mint); text-transform: uppercase; opacity: .8; }
.swt-word { background: rgba(255,255,255,.08); border-radius: 10px; padding: 6px 12px; font-weight: 700; font-size: 26px; letter-spacing: 1px; display: inline-block; margin: 0 8px 6px 0; }
.swt-word small { color: var(--gold); margin-left: 6px; letter-spacing: 0; }
.swt-key { display: flex; align-items: center; gap: 8px; font-size: 20px; color: var(--mint); }
.swt-key i { width: 26px; height: 26px; border-radius: 6px; display: flex; align-items: center; justify-content: center; font-style: normal; font-weight: 800; color: var(--ink); }
.swt-board-wrap { background: linear-gradient(135deg, #5d2a82, #2c0f3d); border: 3px solid #ffc45a; box-shadow: 0 0 0 4px #2c0f3d, 0 14px 34px rgba(0,0,0,.5); border-radius: 16px; }
.swt-turn { background: linear-gradient(#4a1d68, #331049); border: 2px solid rgba(255,196,90,.6); border-radius: 14px; }
.swt-p { background: rgba(60,20,90,.7); border-radius: 12px; }
.swt-p.on { background: linear-gradient(#f7e3a1, #f0b85a); border-color: #fff; box-shadow: 0 4px 0 #a8671a; }
.swt-backs i { background: linear-gradient(#f7e3a1, #e0a84a); box-shadow: 0 2px 0 #8a5510; border-radius: 2px; }
.swt-last { background: rgba(44,15,61,.8); border-radius: 14px; }
.swt-word { background: linear-gradient(#f7e3a1, #f0b85a); color: #240c00; box-shadow: 0 3px 0 #a8671a; border-radius: 6px; font-family: 'Zilla Slab', serif; }
.swt-word small { color: #7a2a00; }
.swt-key i { box-shadow: 0 3px 0 rgba(0,0,0,.4); }
`;

export function render(root, v, ctx) {
  ensureStyle('sw-tv-css', css);
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const lm = v.lastMove;
  const lastCells = new Set((lm?.kind === 'play' ? lm.cells : []).map(([r, c]) => r * v.n + c));
  const isNew = lm && ctx.prev && ctx.prev.lastMove?.seq !== lm.seq;
  if (isNew) {
    if (lm.kind === 'play') { ctx.sfx.chime(); ctx.toast(`${name(lm.pid)} played ${lm.words[0].word} for ${lm.score}${lm.stacked ? ` · ${lm.stacked} stacked` : ''}`); }
    else ctx.toast(`${name(lm.pid)} ${lm.kind === 'swap' ? `swapped ${lm.count}` : 'passed'}`);
  }
  const draft = new Map((v.draft || []).map(t => [t.r * v.n + t.c, t]));
  const bad = v.preview && !v.preview.ok;
  const cells = [];
  for (let r = 0; r < v.n; r++) for (let c = 0; c < v.n; c++) {
    const cell = cellNode(v, r, c), b = v.board[r][c], k = r * v.n + c;
    if (draft.has(k)) { const d = draft.get(k); cell.append(stackTile((b ? b.s : '') + d.l, { cls: `draft${bad ? ' bad' : ''}` })); }
    else if (b) cell.append(stackTile(b.s, { cls: `${lastCells.has(k) ? 'last' : ''} ${lastCells.has(k) && isNew ? 'fresh' : ''}` }));
    cells.push(cell);
  }
  const cur = v.current;
  let what;
  if (v.preview && v.draft?.length) what = v.preview.ok ? el('span', {}, 'Trying ', el('b', {}, v.preview.words.map(w => `${w.word} ${w.points}`).join(', ')), ` · ${v.preview.score} points`) : el('span', { class: 'bad' }, v.preview.error);
  else what = el('span', {}, cur ? 'Building a word on their phone…' : '');
  morph(root, el('div', { class: 'swt' },
    el('div', { class: 'swt-board-wrap' }, el('div', { class: 'sw-board', style: { '--n': v.n } }, cells)),
    el('div', { class: 'swt-side' },
      el('div', { style: { display: 'flex', alignItems: 'baseline', gap: '14px' } }, el('span', { class: 'swt-title' }, 'Stack Words'), el('span', { class: 'muted', style: { marginLeft: 'auto', fontSize: '18px' } }, `${v.bag} tiles in the bag`)),
      el('div', { class: 'swt-turn' }, el('div', { class: 'who' }, cur ? `${name(cur)}'s turn` : 'Final scores'), el('div', { class: 'what' }, what)),
      v.order.map(id => el('div', { class: `swt-p${id === cur ? ' on' : ''}` },
        el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '18px', height: '18px' } }), el('span', { class: 'nm' }, name(id)),
        el('span', { class: 'swt-backs' }, Array.from({ length: v.rackCounts[id] }, () => el('i'))), el('span', { class: 'sc' }, v.scores[id]))),
      el('div', { class: 'swt-last' }, el('div', { class: 'h' }, lm ? `Last move · ${name(lm.pid)}` : 'How to play'),
        lm?.kind === 'play' ? el('div', {}, lm.words.map(w => el('span', { class: 'swt-word' }, w.word, el('small', {}, `+${w.points}`))), lm.bingo ? el('span', { class: 'swt-word', style: { background: 'var(--gold)', color: 'var(--ink)' } }, 'ALL 7', el('small', { style: { color: 'var(--ink)' } }, '+20')) : null)
          : lm ? el('div', { style: { fontSize: '24px' } }, lm.kind === 'swap' ? `Swapped ${lm.count} tiles` : 'Passed')
          : el('div', { style: { fontSize: '24px', lineHeight: 1.45 } }, 'Make words, then stack new letters on old ones. A word scores the heights of its letters.'), el('div', { style: { fontSize: '22px', lineHeight: 1.6, color: 'var(--mint)' } }, 'Taller stacks are worth more, so build up where you can. Colours show how high each stack is.')),
      el('div', { class: 'swt-key' }, 'Height:', [1, 2, 3, 4, 5].map(h => el('i', { style: { background: HCOL[h] } }, h)), el('span', { style: { marginLeft: 'auto' } }, v.tallest ? `Tallest stack: ${v.tallest}` : '')),
      el('div', { style: { marginTop: 'auto' } }, el('span', { class: 'chip keyhint' }, 'Esc / Start to pause')))));
}
export const resultsBehind = true;
