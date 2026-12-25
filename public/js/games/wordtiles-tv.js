// Word Tiles — TV board.
import { el, morph } from '../net.js';
import { CSS, tileNode, cellBase } from './wordtiles-common.js';

const css = CSS + `
.wtv { display: flex; gap: 34px; height: 100%; align-items: stretch; }
.wtv-board-wrap { width: 800px; height: 800px; flex-shrink: 0; padding: 10px; background: var(--wood-dark); border-radius: 18px; box-shadow: 0 14px 34px rgba(0,0,0,.4); --wt-fs: 28px; --wt-vfs: 11px; --wt-pfs: 13px; }
.wtv-side { flex: 1; display: flex; flex-direction: column; gap: 18px; min-width: 0; }
.wtv-top { display: flex; align-items: baseline; gap: 14px; flex-wrap: wrap; }
.wtv-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); letter-spacing: .2px; }
.wtv-turn { background: var(--panel); border-radius: 20px; padding: 20px 22px; display: flex; flex-direction: column; gap: 6px; }
.wtv-turn .who { font-family: var(--serif); font-size: 44px; font-weight: 700; line-height: 1.05; }
.wtv-turn .what { font-size: 19px; color: var(--mint); min-height: 26px; }
.wtv-turn .what b { color: var(--cream); }
.wtv-turn .what .bad { color: #f0a48f; }
.wtv-players { display: flex; flex-direction: column; gap: 10px; }
.wtv-p { display: flex; align-items: center; gap: 14px; background: var(--panel); border: 2px solid transparent; border-radius: 16px; padding: 12px 18px; }
.wtv-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.wtv-p .nm { font-weight: 700; font-size: 20px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wtv-p .sc { font-family: var(--serif); font-weight: 700; font-size: 32px; min-width: 70px; text-align: right; }
.wtv-backs { display: flex; gap: 3px; }
.wtv-backs i { width: 12px; height: 15px; border-radius: 3px; background: #d8c8a4; display: block; }
.wtv-p.on .wtv-backs i { background: var(--gold-deep); }
.wtv-last { background: var(--panel); box-shadow: inset 0 0 0 1px var(--line); color: var(--cream); border-radius: 18px; padding: 16px 20px; display: flex; flex-direction: column; gap: 8px; }
.wtv-last .h { font-size: 15px; font-weight: 700; letter-spacing: 1.6px; color: var(--mint); opacity: .8; text-transform: uppercase; }
.wtv-words { display: flex; flex-wrap: wrap; gap: 8px; }
.wtv-word { background: rgba(255,255,255,.08); box-shadow: inset 0 0 0 1px var(--line); border-radius: 10px; padding: 6px 12px; font-weight: 700; font-size: 26px; letter-spacing: 1px; }
.wtv-word small { font-weight: 600; color: var(--gold); letter-spacing: 0; margin-left: 6px; }
.wtv-log { font-size: 20px; color: var(--mint); display: flex; flex-direction: column; gap: 3px; }
.wtv-foot { margin-top: auto; display: flex; gap: 10px; flex-wrap: wrap; }
.wtv-board-wrap { background: linear-gradient(135deg, #8a6234, #5a3a1c 60%, #7a5328); box-shadow: inset 0 2px 0 rgba(255,255,255,.2), inset 0 -3px 0 rgba(0,0,0,.35), 0 14px 34px rgba(0,0,0,.5); border-radius: 14px; }
.wtv-turn { background: linear-gradient(#6b4726, #4a3019); border: 2px solid #a8844f; border-radius: 14px; box-shadow: inset 0 2px 0 rgba(255,255,255,.15), 0 6px 14px rgba(0,0,0,.35); }
.wtv-p { background: rgba(58,36,20,.7); border-radius: 12px; }
.wtv-p.on { background: linear-gradient(#f3d9a0, #e0b86e); border-color: #fff3d0; box-shadow: 0 3px 0 #8a6330; }
.wtv-backs i { background: linear-gradient(#f3d9a0, #d9b068); box-shadow: 0 2px 0 #8a6330; border-radius: 2px; }
.wtv-word { background: linear-gradient(135deg, #f3d9a0, #dcb066); color: #2b1a08; box-shadow: 0 3px 0 #8a6330; border-radius: 6px; font-family: 'Zilla Slab', serif; }
.wtv-word small { color: #9c3a22; }
.wtv-last { background: rgba(58,36,20,.7); border-radius: 14px; }
`;
function ensureCss() { if (!document.getElementById('wt-tv-css')) document.head.append(el('style', { id: 'wt-tv-css' }, css)); }

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const lm = v.lastMove;
  const lastCells = new Set((lm?.kind === 'play' ? lm.cells : []).map(([r, c]) => r * 15 + c));
  const isNewMove = lm && ctx.prev && ctx.prev.lastMove?.seq !== lm.seq;

  if (isNewMove) {
    if (lm.kind === 'play') {
      ctx.sfx.chime();
      ctx.toast(lm.bingo ? `BINGO! ${name(lm.pid)} used all seven tiles · +${lm.score}` : `${name(lm.pid)} played ${lm.words[0].word} for ${lm.score}`);
    } else if (lm.kind === 'swap') ctx.toast(`${name(lm.pid)} swapped ${lm.count} tile${lm.count > 1 ? 's' : ''}`);
    else ctx.toast(`${name(lm.pid)} passed`);
  }

  const draft = new Map((v.draft || []).map(t => [t.r * 15 + t.c, t]));
  const bad = v.preview && !v.preview.ok;
  const cells = [];
  for (let r = 0; r < 15; r++) for (let c = 0; c < 15; c++) {
    const cell = cellBase(v.premium, r, c);
    const b = v.board[r][c];
    const k = r * 15 + c;
    if (b) cell.append(tileNode(b.l, { blank: b.b, value: v.values[b.l], cls: `${lastCells.has(k) ? 'last' : ''} ${lastCells.has(k) && isNewMove ? 'fresh' : ''}` }));
    else if (draft.has(k)) { const t = draft.get(k); cell.append(tileNode(t.l, { blank: t.blank, value: v.values[t.l], cls: `draft${bad ? ' bad' : ''}` })); }
    cells.push(cell);
  }

  const cur = v.current;
  let what;
  if (v.preview && v.draft?.length) {
    what = v.preview.ok
      ? el('span', {}, 'Trying ', el('b', {}, v.preview.words.map(w => w.word).join(', ')), ` · ${v.preview.score} points${v.preview.bingo ? ' · BINGO' : ''}`)
      : el('span', { class: 'bad' }, v.preview.error);
  } else what = el('span', {}, cur ? 'Building a word on their phone…' : '');

  const players = v.order.map(id => el('div', { class: `wtv-p${id === cur ? ' on' : ''}` },
    el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '18px', height: '18px' } }),
    el('span', { class: 'nm' }, name(id)),
    el('span', { class: 'wtv-backs', 'aria-label': `${v.rackCounts[id]} tiles` }, Array.from({ length: v.rackCounts[id] }, () => el('i'))),
    el('span', { class: 'sc' }, v.scores[id])));

  const last = lm ? el('div', { class: 'wtv-last' },
    el('div', { class: 'h' }, `Last move · ${name(lm.pid)}`),
    lm.kind === 'play'
      ? el('div', { class: 'wtv-words' }, lm.words.map(w => el('span', { class: 'wtv-word' }, w.word, el('small', {}, `+${w.points}`))),
          lm.bingo ? el('span', { class: 'wtv-word', style: { background: 'var(--gold)' } }, 'BINGO', el('small', {}, '+50')) : null)
      : el('div', { style: { fontSize: '24px' } }, lm.kind === 'swap' ? `Swapped ${lm.count} tiles` : 'Passed'),
    v.log.length > 1 ? el('div', { class: 'wtv-log' }, v.log.slice(1, 4).map(x => el('div', {}, `${name(x.pid)} · ${x.text}${x.score ? ` · ${x.score}` : ''}`))) : null)
    : el('div', { class: 'wtv-last' }, el('div', { class: 'h' }, 'How to play'),
        el('div', { style: { fontSize: '24px', lineHeight: 1.45 } }, 'Drag tiles from your phone onto the board. The first word covers the star. Every new word must connect, and all words formed must be real.'),
        el('div', { style: { fontSize: '22px', lineHeight: 1.6, color: 'var(--mint)' } }, 'Light blue 2L and dark blue 3L multiply a letter. Pink 2W and red 3W multiply the whole word. Play all 7 tiles in one go for a 50 point bonus.'));

  morph(root, el('div', { class: 'wtv' },
    el('div', { class: 'wtv-board-wrap' }, el('div', { class: 'wt-board' }, cells)),
    el('div', { class: 'wtv-side' },
      el('div', { class: 'wtv-top' }, el('span', { class: 'wtv-title' }, 'Word Tiles'),
        el('span', { class: 'muted', style: { fontSize: '18px', marginLeft: 'auto' } }, `${v.bag} tiles in the bag`)),
      el('div', { class: 'wtv-turn' }, el('div', { class: 'who' }, cur ? `${name(cur)}'s turn` : 'Final scores'), el('div', { class: 'what' }, what)),
      el('div', { class: 'wtv-players' }, players),
      last,
      el('div', { class: 'wtv-foot' }, el('span', { class: 'chip keyhint' }, 'Esc / Start to pause'),
        v.scoreless >= 3 ? el('span', { class: 'chip' }, `${6 - v.scoreless} more scoreless turns ends the game`) : null))));
}

export const resultsBehind = true;
