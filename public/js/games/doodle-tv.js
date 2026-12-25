// Doodle Dash: TV. A big sheet of paper that never moves: the page is built once per game, and each update only
// touches the parts that changed. Pen strokes arrive on the live lane (see LivePaper).
import { el, put } from '../net.js';
import { ensureStyle } from './wordparty-common.js';
import { CSS, blanks, LivePaper } from './doodle-common.js';

const pen = `font-family: 'Permanent Marker', var(--serif), cursive; font-weight: 400;`;
const css = CSS + `
.dt { position: relative; width: 1508px; height: 820px; }
.dt-top { position: absolute; left: 0; top: 0; width: 1508px; height: 84px; }
.dt-who { position: absolute; left: 0; top: 0; width: 400px; height: 48px; line-height: 48px; font-size: 32px; ${pen} white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dt-sub { position: absolute; left: 0; top: 50px; width: 400px; font-size: 19px; line-height: 28px; color: var(--mint); white-space: nowrap; }
.dt-lvl { display: inline-block; margin-left: 12px; font-size: 15px; line-height: 24px; letter-spacing: 1.5px; text-transform: uppercase; font-weight: 800; padding: 0 12px; border-radius: 999px; background: var(--gold); color: var(--on-accent); }
.dt-timer { position: absolute; right: 0; top: 4px; width: 180px; height: 76px; line-height: 76px; font-size: 64px; text-align: right; ${pen} }
.dt-blanks { position: absolute; left: 410px; top: 8px; width: 900px; height: 68px; --dd-w: 46px; --dd-h: 62px; --dd-fs: 44px; }
.dt-blanks .dd-blanks { flex-wrap: nowrap; }
.dt-blanks.long { --dd-w: 32px; --dd-h: 54px; --dd-fs: 34px; }
.dt-blanks.xl { --dd-w: 23px; --dd-h: 48px; --dd-fs: 26px; }
.dt-stage { position: absolute; left: 12px; top: 112px; width: 928px; height: 696px; }
.dt-stage canvas { display: block; width: 928px; height: 696px; }
.dt-tape { position: absolute; top: -24px; left: 399px; width: 130px; height: 34px; background: rgba(255,236,90,.8); transform: rotate(-3deg); }
.dt-cover { position: absolute; left: 0; top: 0; width: 928px; height: 696px; border-radius: 4px; background: rgba(19,29,25,.86); display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 30px; animation: ddfade .3s ease-out; }
@keyframes ddfade { from { opacity: 0; } to { opacity: 1; } }
.dt-cover h2 { ${pen} font-size: 46px; margin: 0 0 14px; }
.dt-cover .big { ${pen} color: var(--gold); line-height: 1.1; margin: 14px 0 22px; font-size: 120px; }
.dt-cover .big.long { font-size: 74px; }
.dt-cover .rv-t { font-size: 32px; color: var(--mint); }
.dt-cover .rv-got { ${pen} font-size: 38px; line-height: 1.35; margin-bottom: 16px; }
.dt-cover .rv-got.many { font-size: 28px; }
.dt-cover .rv-got b { color: #7fe0a8; margin-left: 12px; font-weight: 400; }
.dt-side { position: absolute; left: 976px; top: 100px; width: 532px; height: 720px; display: flex; flex-direction: column; }
.dt-feed { flex: 1; min-height: 0; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end; padding: 4px 6px 14px; }
.dt-msg { flex-shrink: 0; margin-top: 9px; background: #fff3a0; color: #2a2400; padding: 8px 14px; border-radius: 2px; box-shadow: 2px 3px 0 rgba(0,0,0,.3); ${pen} font-size: 24px; line-height: 1.2; animation: ddfade .25s ease-out; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dt-msg.c1 { background: #b8f0c8; } .dt-msg.c2 { background: #ffc8dc; }
.dt-msg.ok { background: #7fe0a8; color: #06301a; }
.dt-msg b { font-weight: 400; margin-right: 10px; }
.dt-empty { color: var(--mint); font-size: 24px; text-align: center; padding: 0 30px 40px; }
.dt-scores { flex-shrink: 0; display: grid; grid-template-columns: minmax(0, 1fr); grid-gap: 7px; padding: 0 5px 5px 0; }
.dt-scores.two { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.dt-row { display: flex; align-items: center; height: 46px; padding: 0 14px; background: #f7f2e2; color: #1d1a00; border-radius: 3px; border: 2px solid #1d1a00; box-shadow: 3px 3px 0 rgba(0,0,0,.35); ${pen} font-size: 24px; }
.dt-row.draw { background: var(--gold); }
.dt-row.got { background: #7fe0a8; }
.dt-row .swatch { flex-shrink: 0; width: 20px; height: 20px; margin-right: 12px; }
.dt-row .nm { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dt-row .mk { flex-shrink: 0; margin: 0 10px; font-size: 22px; font-family: var(--sans); font-weight: 800; }
`;

let T = null;
function build(v, ctx) {
  const paper = new LivePaper('dd-paper');
  const t = { game: ctx.gameKey, paper, seen: {} };
  t.who = el('div', { class: 'dt-who' }); t.sub = el('div', { class: 'dt-sub' });
  t.blanks = el('div', { class: 'dt-blanks' }); t.timer = el('div', { class: 'dd-timer dt-timer' });
  t.stage = el('div', { class: 'dt-stage' }, paper.c, el('div', { class: 'dt-tape' }));
  t.feed = el('div', { class: 'dt-feed' }); t.notes = new Map();
  t.rows = v.order.map(id => {
    const p = ctx.players.get(id), mk = el('span', { class: 'mk' }), sc = el('b', {});
    return { id, mk, sc, node: el('div', { class: 'dt-row' }, el('span', { class: 'swatch', style: { background: p?.color } }), el('span', { class: 'nm' }, p?.name || '?'), mk, sc) };
  });
  t.root = el('div', { class: 'dt' }, el('div', { class: 'dt-top' }, t.who, t.sub, t.blanks, t.timer), t.stage,
    el('div', { class: 'dt-side' }, t.feed, el('div', { class: `dt-scores${v.order.length > 5 ? ' two' : ''}` }, t.rows.map(r => r.node))));
  return t;
}
// Run fn only when this part's content is different from last time.
function part(name, key, fn) { key = JSON.stringify(key); if (T.seen[name] !== key) { T.seen[name] = key; fn(); } }

export function render(root, v, ctx) {
  ensureStyle('dd-tv-css', css);
  if (!T || T.game !== ctx.gameKey) T = build(v, ctx);
  if (T.root.parentNode !== root) put(root, T.root);
  const name = id => ctx.players.get(id)?.name || '?';
  const prev = ctx.prev, L = v.last;
  if (L && prev && prev.last?.seq !== L.seq) {
    if (v.got.length > prev.got.length || L.kind === 'got') ctx.sfx.chime(true);
    else if (L.kind === 'hint') ctx.sfx.play('sparkle');
    else if (L.kind === 'timeup') ctx.sfx.boom();
    else if (L.kind === 'start' || L.kind === 'auto') ctx.sfx.play('pencil');
    else if (L.kind === 'guess') ctx.sfx.play('paper');
  }

  T.paper.adopt(v, ctx.gameKey);
  ctx.onLive('doodle', (d) => T && T.paper.add(d));

  const drawing = v.phase === 'draw';
  part('who', [v.finished, v.phase, name(v.drawer)], () => { T.who.textContent = v.finished ? 'All done!' : `${name(v.drawer)} ${v.phase === 'pick' ? 'is choosing' : drawing ? 'is drawing' : 'drew this'}`; });
  part('sub', [v.finished, v.turn, v.turns, drawing && v.level], () => put(T.sub, v.finished ? 'Doodle Dash' : `Turn ${Math.min(v.turn + 1, v.turns)} of ${v.turns}`, drawing && v.level ? el('span', { class: 'dt-lvl' }, v.level) : null));
  part('time', drawing ? v.endsAt : 0, () => { if (drawing) T.timer.dataset.ends = v.endsAt; else { delete T.timer.dataset.ends; T.timer.textContent = ''; T.timer.classList.remove('low'); } });

  const word = v.reveal && !drawing ? v.reveal.word : null, mask = word ? [...word] : v.mask;
  part('blanks', [v.turn, mask, !!word], () => {
    const fresh = new Set(); // letters that just appeared as hints
    if (T.mask && T.mask.turn === v.turn && mask && !word) mask.forEach((c, i) => { if (c !== '_' && T.mask.m[i] === '_') fresh.add(i); });
    T.mask = mask ? { turn: v.turn, m: mask } : null;
    T.blanks.className = `dt-blanks${mask && mask.length > 24 ? ' xl' : mask && mask.length > 14 ? ' long' : ''}`;
    put(T.blanks, blanks(mask, { open: !!word, fresh }));
  });

  part('cover', [v.phase, v.turn, name(v.drawer), v.reveal], () => {
    if (T.cover) { T.cover.remove(); T.cover = null; }
    if (v.phase === 'pick') T.cover = el('div', { class: 'dt-cover' }, el('h2', {}, `${name(v.drawer)} is picking a word`), el('div', { class: 'rv-t' }, 'Get ready to guess on your phone!'));
    else if (v.phase === 'reveal') {
      const r = v.reveal;
      T.cover = el('div', { class: 'dt-cover' },
        el('div', { class: 'rv-t' }, r.got.length ? 'The word was' : 'Nobody got it. The word was'),
        el('div', { class: `big${r.word.length > 11 ? ' long' : ''}` }, r.word.toUpperCase()),
        r.got.length ? el('div', { class: `rv-got${r.got.length > 5 ? ' many' : ''}` }, r.got.map(g => el('div', {}, name(g.id), el('b', {}, `+${g.pts}`)))) : null,
        r.drawerPts ? el('div', { class: 'rv-t' }, `${name(v.drawer)} earns +${r.drawerPts} for drawing`) : null);
    }
    if (T.cover) T.stage.append(T.cover);
  });

  part('feed', [v.turn, v.feed.length ? v.feed[v.feed.length - 1].n : 0, drawing], () => {
    const show = v.feed.slice(-8), keep = new Set(show.map(f => f.n));
    if (T.empty) { T.empty.remove(); T.empty = null; }
    for (const [n, node] of T.notes) if (!keep.has(n)) { node.remove(); T.notes.delete(n); }
    for (const f of show) if (!T.notes.has(f.n)) {
      const node = f.ok ? el('div', { class: 'dt-msg ok' }, `✓ ${name(f.pid)} got it!`) : el('div', { class: `dt-msg c${f.n % 3}` }, el('b', {}, `${name(f.pid)}:`), f.text);
      T.notes.set(f.n, node); T.feed.append(node);
    }
    if (!show.length && drawing) T.feed.append(T.empty = el('div', { class: 'dt-empty' }, 'Guesses show up here. Type yours on your phone!'));
  });

  for (const r of T.rows) {
    const got = drawing && v.got.includes(r.id), draw = r.id === v.drawer && !v.finished;
    part(`row${r.id}`, [got, draw, v.scores[r.id]], () => { r.node.className = `dt-row${draw ? ' draw' : got ? ' got' : ''}`; r.mk.textContent = draw ? '✎' : got ? '✓' : ''; r.sc.textContent = v.scores[r.id]; });
  }
}
export const resultsBehind = true;
