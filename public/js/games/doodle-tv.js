// Doodle Dash: TV. Big live canvas, timer, word blanks, guess feed and scores.
import { el, put } from '../net.js';
import { ensureStyle, CHIP_CSS } from './wordparty-common.js';
import { CSS, blanks, keepCanvas } from './doodle-common.js';

const css = CSS + CHIP_CSS + `
.dt { display: flex; flex-direction: column; gap: 14px; height: 100%; }
.dt-top { display: flex; align-items: center; gap: 22px; height: 66px; flex-shrink: 0; }
.dt-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); }
.dt-who { white-space: nowrap; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-family: var(--serif); font-size: 34px; font-weight: 700; }
.dt-timer { margin-left: auto; font-size: 64px; line-height: 1; min-width: 150px; text-align: right; }
.dt-lvl { font-size: 15px; letter-spacing: 1.5px; text-transform: uppercase; font-weight: 800; padding: 4px 12px; border-radius: 999px; background: rgba(255,255,255,.1); color: var(--mint); }
.dt-main { flex: 1; min-height: 0; display: flex; gap: 28px; }
.dt-stage { position: relative; height: 100%; aspect-ratio: 4 / 3; max-width: 66%; }
.dt-stage canvas { height: 100%; width: 100%; }
.dt-cover { position: absolute; inset: 0; border-radius: 16px; background: rgba(19,29,25,.86); display: flex; flex-direction: column; gap: 14px; align-items: center; justify-content: center; text-align: center; padding: 30px; animation: ddfade .35s ease-out; }
@keyframes ddfade { from { opacity: 0; } to { opacity: 1; } }
.dt-cover h2 { font-family: var(--serif); font-size: 46px; margin: 0; }
.dt-cover .big { font-family: var(--serif); font-size: 76px; font-weight: 800; color: var(--gold); line-height: 1; }
.dt-cover.rv { gap: 22px; background: rgba(19,29,25,.8); }
.dt-cover.rv .big { font-size: 140px; letter-spacing: .02em; }
.dt-cover.rv .rv-t { font-size: 34px; color: var(--mint); }
.dt-cover.rv .rv-got { font-size: 44px; line-height: 1.45; font-family: var(--serif); font-weight: 700; }
.dt-cover.rv .rv-got b { color: #7fe0a8; margin-left: 12px; }
.dt-side { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 14px; }
.dt-feed { flex: 1; min-height: 0; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end; gap: 7px; background: var(--panel); border-radius: 20px; box-shadow: inset 0 0 0 1px var(--line); padding: 16px 18px; }
.dt-msg { font-size: 25px; line-height: 1.2; display: flex; gap: 10px; align-items: baseline; animation: ddfade .3s ease-out; }
.dt-msg b { font-weight: 700; flex-shrink: 0; }
.dt-msg.ok { color: #7fe0a8; font-weight: 700; }
.dt-empty { color: var(--mint); font-size: 22px; text-align: center; }
.dt-scores { display: flex; flex-direction: column; gap: 6px; }
.dt-row { display: flex; align-items: center; gap: 12px; font-size: 24px; padding: 6px 14px; border-radius: 14px; background: var(--panel); border: 2px solid transparent; }
.dt-row.draw { border-color: var(--gold); }
.dt-row.got { background: rgba(63,166,107,.22); }
.dt-row .nm { flex: 1; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dt-row b { font-family: var(--serif); font-size: 28px; }
.dt-tag { font-size: 14px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: var(--gold); }
.dt-blanks { --dd-w: 46px; --dd-h: 60px; --dd-fs: 44px; height: 66px; flex-shrink: 0; }
.dt-blanks.long { --dd-w: 34px; --dd-h: 50px; --dd-fs: 34px; }
.dt-title { font-size: 34px; transform: rotate(-2deg); display: inline-block; text-shadow: 3px 3px 0 rgba(0,0,0,.35); }
.dt-who { font-family: 'Permanent Marker', var(--serif), cursive; font-weight: 400; }
.dt-timer { font-family: 'Permanent Marker', var(--serif), cursive; font-weight: 400; }
.dt-stage::before { content: ''; position: absolute; top: -20px; left: 50%; width: 130px; height: 34px; margin-left: -65px; background: rgba(255,236,90,.75); transform: rotate(-3deg); z-index: 3; box-shadow: 0 2px 4px rgba(0,0,0,.25); }
.dt-lvl { background: var(--gold); color: var(--on-accent); transform: rotate(2deg); }
.dt-feed { background: transparent; box-shadow: none; padding: 6px 4px; }
.dt-msg { background: #fff3a0; color: #2a2400; padding: 8px 14px; border-radius: 2px; box-shadow: 2px 3px 0 rgba(0,0,0,.3); transform: rotate(-.8deg); font-family: 'Permanent Marker', var(--serif), cursive; font-size: 22px; }
.dt-msg:nth-child(even) { background: #b8f0c8; transform: rotate(.9deg); }
.dt-msg:nth-child(3n) { background: #ffc8dc; }
.dt-msg.ok { background: #7fe0a8; color: #06301a; }
.dt-row { background: #f7f2e2; color: #1d1a00; border-radius: 3px; border: 2px solid #1d1a00; box-shadow: 3px 3px 0 rgba(0,0,0,.35); font-family: 'Permanent Marker', var(--serif), cursive; font-size: 22px; }
.dt-row.draw { background: var(--gold); border-color: #1d1a00; }
.dt-row.got { background: #b8f0c8; }
.dt-row b { font-family: 'Permanent Marker', var(--serif), cursive; font-weight: 400; }
.dt-tag { color: #6a5a00; }
`;

const holder = {};
let hintN = 0;

export function render(root, v, ctx) {
  ensureStyle('dd-tv-css', css);
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const prev = ctx.prev;
  const L = v.last;
  const fresh = L && prev && prev.last?.seq !== L.seq;
  if (fresh) {
    if (L.kind === 'got') { ctx.sfx.chime(true); ctx.toast(`${name(L.pid)} got it!`); }
    else if (L.kind === 'hint') ctx.sfx.chime(true);
    else if (L.kind === 'timeup') ctx.sfx.boom();
    else if (L.kind === 'start') ctx.sfx.flip && ctx.sfx.flip();
  }
  if (fresh && v.phase === 'reveal' && L.kind === 'got') ctx.sfx.chime(true);

  const h = keepCanvas(holder, `${v.turn}`);
  h.p.sync(v.strokes, !!prev && prev.turn === v.turn);

  // letters that just appeared as hints
  const fr = new Set();
  if (prev && prev.turn === v.turn && prev.mask && v.mask) v.mask.forEach((c, i) => { if (c !== '_' && prev.mask[i] === '_') fr.add(i); });

  const drawing = v.phase === 'draw';
  const word = v.reveal && v.phase !== 'draw' ? v.reveal.word : null;
  const mask = word ? [...word] : v.mask;
  const long = mask && mask.length > 13;
  const blankEl = el('div', { class: `dt-blanks${long ? ' long' : ''}` }, blanks(mask, { open: !!word, fresh: fr }));

  let cover = null;
  if (v.phase === 'pick') cover = el('div', { class: 'dt-cover' }, el('h2', {}, `${name(v.drawer)} is picking a word`), el('div', { class: 'muted', style: { fontSize: '26px' } }, 'Get ready to guess on your phone!'));
  else if (v.phase === 'reveal') {
    const got = v.reveal.got;
    cover = el('div', { class: 'dt-cover rv' },
      el('div', { class: 'rv-t' }, got.length ? 'The word was' : 'Nobody got it. The word was'),
      el('div', { class: 'big' }, v.reveal.word.toUpperCase()),
      got.length ? el('div', { class: 'rv-got' }, got.map(g => el('div', {}, name(g.id), el('b', {}, `+${g.pts}`)))) : null,
      v.reveal.drawerPts ? el('div', { class: 'rv-t' }, `${name(v.drawer)} earns +${v.reveal.drawerPts} for drawing`) : null);
  }

  const feed = v.feed.slice(-9).map(f => f.ok
    ? el('div', { class: 'dt-msg ok' }, `✓ ${name(f.pid)} got it!`)
    : el('div', { class: 'dt-msg' }, el('b', { style: { color: P.get(f.pid)?.color } }, name(f.pid)), el('span', {}, f.text)));

  const rows = v.order.map(id => el('div', { class: `dt-row${id === v.drawer && v.phase !== 'done' ? ' draw' : ''}${v.got.includes(id) && v.phase === 'draw' ? ' got' : ''}` },
    el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '20px', height: '20px' } }),
    el('span', { class: 'nm' }, name(id)),
    id === v.drawer && !v.finished ? el('span', { class: 'dt-tag' }, 'drawing') : v.got.includes(id) && v.phase === 'draw' ? el('span', { class: 'dt-tag', style: { color: '#7fe0a8' } }, '✓') : null,
    el('b', {}, v.scores[id])));

  const who = v.finished ? 'All done!' : v.phase === 'pick' ? `${name(v.drawer)} is choosing` : drawing ? `${name(v.drawer)} is drawing` : `${name(v.drawer)} drew…`;
  put(root, el('div', { class: 'dt' },
    el('div', { class: 'dt-top' },
      el('span', { class: 'dt-title' }, 'Doodle Dash'),
      el('span', { class: 'dt-who' }, who),
      v.level && drawing ? el('span', { class: 'dt-lvl' }, v.level) : null,
      el('span', { class: 'muted', style: { fontSize: '20px' } }, v.finished ? '' : `Turn ${Math.min(v.turn + 1, v.turns)} of ${v.turns}`),
      drawing ? el('span', { class: 'dd-timer dt-timer', 'data-ends': v.endsAt }, '') : null),
    blankEl,
    el('div', { class: 'dt-main' },
      el('div', { class: 'dt-stage' }, h.c, cover),
      el('div', { class: 'dt-side' },
        el('div', { class: 'dt-feed' }, feed.length ? feed : el('div', { class: 'dt-empty' }, drawing ? 'Guesses show up here. Type yours on your phone!' : '')),
        el('div', { class: 'dt-scores' }, rows)))));
}
export const resultsBehind = true;
