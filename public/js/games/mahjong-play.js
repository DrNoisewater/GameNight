// Mahjong — phone.
import { el, put, sfx } from '../net.js';
import { CSS, tile, tileSvg, meldNode, logText, WIND, tileName } from './mahjong-common.js';

const css = CSS + `
.mjp-opp { display: flex; flex-direction: column; gap: 5px; }
.mjp-o { background: var(--panel); border: 2px solid transparent; border-radius: 14px; padding: 6px 10px; }
.mjp-o.on { border-color: var(--gold); } .mjp-o.dec { border-color: #7be0b0; }
.mjp-o .hd { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 700; }
.mjp-o .hd i { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; }
.mjp-o .hd u { text-decoration: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mjp-o .hd span { margin-left: auto; font-weight: 600; color: var(--mint); white-space: nowrap; }
.mjp-o .tl { display: flex; flex-wrap: wrap; gap: 1px; margin-top: 4px; min-height: 24px; align-items: center; }
.mjp-mid { display: flex; align-items: center; gap: 12px; background: rgba(255,255,255,.05); border-radius: 14px; padding: 8px 12px; }
.mjp-mid { min-height: 60px; box-sizing: border-box; }
.mjp-mid .tx { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 14px; color: var(--mint); line-height: 1.35; }
.mjp-status { font-family: var(--serif); font-size: 24px; font-weight: 700; text-align: center; line-height: 1.2; height: 1.2em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mjp-sub { font-size: 14px; color: var(--mint); text-align: center; margin-top: 2px; height: 18px; line-height: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mjp-hand { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.mjp-ht { position: relative; display: block; border: none; background: none; padding: 0; margin: 0; padding-top: 130%; width: 100%; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: transform .1s; }
.mjp-ht svg { position: absolute; left: 0; top: 0; width: 100%; height: 100%; filter: drop-shadow(0 2px 2px rgba(0,0,0,.5)); }
.mjp-ht.sel { transform: translateY(-9px); }
.mjp-ht.sel::after { content: ''; position: absolute; left: -2px; top: -2px; right: -2px; bottom: -2px; border-radius: 9px; border: 3px solid var(--gold); box-shadow: 0 0 14px rgba(var(--gold-rgb), .8); pointer-events: none; }
.mjp-ht.hl::before { content: ''; position: absolute; left: -2px; top: -2px; right: -2px; bottom: -2px; border-radius: 9px; border: 3px solid #7be0b0; box-shadow: 0 0 12px #7be0b0; pointer-events: none; z-index: 1; }
.mjp-ht.drawn::after { content: ''; position: absolute; right: 3px; top: -6px; width: 10px; height: 10px; border-radius: 50%; background: var(--gold); }
.mjp-ht.sel.drawn::after { right: 3px; top: -6px; left: auto; bottom: auto; border: none; box-shadow: none; width: 10px; height: 10px; }
.mjp-ht.off { opacity: .75; }
.mjp-claim { background: var(--cream); color: var(--ink); border-radius: 16px; padding: 12px; display: flex; flex-direction: column; gap: 10px; box-shadow: 0 0 0 3px var(--gold); }
.mjp-claim .t { display: flex; align-items: center; gap: 12px; font-weight: 700; font-size: 17px; }
.mjp-claim .bs { display: flex; flex-wrap: wrap; gap: 8px; }
.mjp-claim .btn { flex: 1 1 40%; min-height: 52px; }
.mjp-claim .btn.ghost { background: rgba(0,0,0,.1); color: var(--ink); box-shadow: inset 0 0 0 2px rgba(0,0,0,.3); }
.mjp-claim .cd { margin-left: auto; font-size: 22px; font-weight: 800; }
.mjp-act { display: flex; flex-wrap: wrap; gap: 8px; min-height: 52px; }
.mjp-act .btn.mjp-hintbtn { flex: 0 0 112px; margin-left: auto; white-space: nowrap; }
.mjp-act .btn { flex: 1 1 30%; min-height: 52px; }
.mjp-hint { min-height: 96px; box-sizing: border-box; background: rgba(123,224,176,.12); border: 1.5px solid rgba(123,224,176,.5); border-radius: 14px; padding: 8px 12px; font-size: 14px; display: flex; flex-direction: column; gap: 6px; }
.mjp-hint .ws { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.mjp-lab { font-size: 12px; letter-spacing: 1.2px; text-transform: uppercase; color: var(--mint); }
.mjp-res .row { background: var(--panel); border-radius: 14px; padding: 8px 12px; margin-bottom: 8px; }
.mjp-res .hd { display: flex; justify-content: space-between; font-weight: 700; }
.mjp-res .tl { display: flex; flex-wrap: wrap; gap: 1px; margin-top: 6px; }
.mjp-items { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
.mjp-items span { background: rgba(255,255,255,.1); border-radius: 999px; padding: 3px 11px; font-size: 14px; }
.mjp-o { background: linear-gradient(180deg, #4a0d08, #2e0705); border-color: #b8913d; color: #f6e2b0; }
.mjp-o.on { border-color: var(--gold); box-shadow: 0 0 0 2px var(--gold); } .mjp-o.dec { border-color: #7be0b0; }
.mjp-o .hd span { color: #e6c46a; }
.mjp-mid { background: radial-gradient(120% 140% at 50% 30%, #8a1c12, #4a0d08); border: 2px solid #d9ae4a; }
`;
function ensureCss() { if (!document.getElementById('mj-play-css')) document.head.append(el('style', { id: 'mj-play-css' }, css)); }
const S = { sel: null, hint: false, gid: null, seq: -1 };

export function render(app, v, ctx) {
  ensureCss();
  const P = ctx.players, me = ctx.pid, name = id => P.get(id)?.name || '?';
  const mySeat = v.order.indexOf(me);
  if (S.gid !== v.gid) { S.gid = v.gid; S.sel = null; S.seq = -1; }
  if (S.seq !== v.seq) {
    if (S.seq >= 0 && v.last && v.last.seq === v.seq && v.last.by !== me) { try { navigator.vibrate?.(15); } catch {} }
    S.seq = v.seq;
  }
  const mine = v.current === me;
  if (!mine || !v.hand || !v.hand.includes(S.sel)) S.sel = mine ? S.sel : null;
  if (S.sel != null && !(v.hand || []).includes(S.sel)) S.sel = null;
  const act = (a) => { S.sel = null; ctx.act(a).catch(() => {}); };
  const meSeat = v.seats[mySeat];
  const redraw = () => render(app, v, ctx);

  // opponents: the next three seats in turn order
  const opps = mySeat < 0 ? v.seats : [1, 2, 3].map(d => v.seats[(mySeat + d) % 4]);
  const oppNode = (s) => el('div', { class: `mjp-o${s.id === v.current ? ' on' : ''}${v.deciding.includes(s.id) ? ' dec' : ''}` },
    el('div', { class: 'hd' }, el('i', { style: { background: P.get(s.id)?.color || '#888' } }), el('u', {}, name(s.id)), el('span', {}, `${WIND[s.wind]}${s.dealer ? ' · dealer' : ''} · ${s.count} tiles · ${s.score > 0 ? '+' : ''}${s.score}`)),
    el('div', { class: 'tl' }, s.melds.map(m => meldNode(m, 16)), s.pond.slice(-9).map(k => tile(k, { w: 17 }))));

  const lastLog = v.log[v.log.length - 1];
  let status, sub = '';
  const co = v.claimOpts;
  const claimLive = v.phase === 'claim' && co && !co.answered;
  if (v.phase === 'handEnd' || v.phase === 'done') {
    const r = v.result;
    status = !r.winner ? 'Draw: nobody wins' : r.winner === me ? 'You win the hand!' : `${name(r.winner)} wins the hand`;
    sub = r.winner ? `${r.faan} faan · ${r.pts} points${r.payments[me] ? ` · you ${r.payments[me] > 0 ? '+' : ''}${r.payments[me]}` : ''}` : '';
  } else if (claimLive) { status = 'Claim?'; sub = `${name(v.claimFrom)} threw ${tileName(co.tile)}`; }
  else if (v.phase === 'claim') { status = 'Tile thrown'; sub = v.deciding.length ? `Waiting for ${v.deciding.map(name).join(', ')}` : ''; }
  else if (mine) { status = v.drawn != null ? 'Your turn: discard a tile' : 'Claimed: now discard'; sub = S.sel != null ? `Discard ${tileName(S.sel)}?` : 'Tap a tile, then press Discard'; }
  else { status = v.thinking ? `${name(v.current)} is thinking…` : `${name(v.current)}'s turn`; sub = lastLog ? logText(lastLog, name) : ''; }

  const parts = [el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Mahjong'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `${WIND[v.roundWind]} round · hand ${v.handNo}/${v.handsTotal} · wall ${v.wall}`))];
  if (v.phase === 'handEnd' || v.phase === 'done') {
    const r = v.result;
    parts.push(el('div', {}, el('div', { class: 'mjp-status' }, status), el('div', { class: 'mjp-sub' }, sub)));
    if (r.winner) parts.push(el('div', { class: 'mjp-items' }, r.items.map(([n, f]) => el('span', {}, `${n} +${f}`))));
    parts.push(el('div', { class: 'mjp-res' }, v.order.map(id => { const h = r.reveal[id]; return el('div', { class: 'row' },
      el('div', { class: 'hd' }, el('span', {}, id === me ? 'You' : name(id)), el('span', { style: { color: r.payments[id] > 0 ? '#7be0b0' : r.payments[id] < 0 ? '#ff8f7a' : 'var(--mint)' } }, `${r.payments[id] > 0 ? '+' : ''}${r.payments[id]}`)),
      el('div', { class: 'tl' }, h.melds.map(m => meldNode(m, 20)), h.hand.map(k => tile(k, { w: 20, cls: id === r.winner && k === r.tile ? 'gold' : '' })))); })));
    if (v.phase === 'handEnd' && mySeat >= 0) parts.push(el('button', { class: 'btn wide', style: { minHeight: '52px' }, onclick: () => act({ type: 'next' }) }, 'Next hand'));
    if (v.finished) parts.push(
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'mahjong', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    put(app, parts); return;
  }

  parts.push(el('div', { class: 'mjp-opp' }, opps.map(oppNode)));
  const ld = v.lastDiscard;
  parts.push(el('div', { class: 'mjp-mid' }, ld ? tile(ld.tile, { w: 44, cls: claimLive && co.win && S.hint ? 'hl' : '' }) : null,
    el('div', { class: 'tx' }, ld ? `Last discard: ${tileName(ld.tile)} by ${name(ld.by)}` : 'No discards yet', el('br'), v.phase === 'claim' && v.deciding.length ? ['Claim window ', el('b', { 'data-ends': String(v.claimUntil), 'data-fmt': 's' }, ''), 's'] : `Wall: ${v.wall} tiles`)));
  parts.push(el('div', {}, el('div', { class: 'mjp-status' }, status), el('div', { class: 'mjp-sub' }, sub)));

  if (claimLive) {
    const bs = [];
    const go = (kind, lo) => { sfx.flip(); act({ type: 'claim', kind, lo }); };
    if (co.win) bs.push(el('button', { class: 'btn', onclick: () => go('win') }, 'Win!'));
    if (co.kong) bs.push(el('button', { class: 'btn', onclick: () => go('kong') }, 'Kong'));
    if (co.pung) bs.push(el('button', { class: 'btn', onclick: () => go('pung') }, 'Pung'));
    for (const lo of co.chows) bs.push(el('button', { class: 'btn', onclick: () => go('chow', lo) }, `Chow ${[lo, lo + 1, lo + 2].map(k => (k % 9) + 1).join('-')}`));
    bs.push(el('button', { class: 'btn ghost', onclick: () => { act({ type: 'pass' }); } }, 'Pass'));
    parts.push(el('div', { class: 'mjp-claim' }, el('div', { class: 't' }, tile(co.tile, { w: 40 }), 'Claim this tile?', el('span', { class: 'cd', 'data-ends': String(v.claimUntil), 'data-fmt': 's' }, '')), el('div', { class: 'bs' }, bs)));
  }

  if (meSeat && meSeat.melds.length) parts.push(el('div', { class: 'mj-row' }, meSeat.melds.map(m => meldNode(m, 30))));

  if (v.hand) {
    const d = v.hint.discards || {};
    const hand = v.hand.map((k, i) => {
      const lastIdx = v.drawn != null ? v.hand.lastIndexOf(v.drawn) : -1;
      const hl = S.hint && mine && d[k];
      return el('button', { class: `mjp-ht${S.sel === k && (S.selIdx == null || S.selIdx === i) ? ' sel' : ''}${hl ? ' hl' : ''}${i === lastIdx ? ' drawn' : ''}`, html: tileSvg(k), 'aria-label': tileName(k),
        onclick: () => { if (!mine) return; sfx.tick(); if (S.sel === k) { S.sel = null; } else S.sel = k; redraw(); } });
    });
    parts.push(el('div', { class: 'mjp-hand' }, hand));
    const acts = [];
    if (mine) {
      acts.push(el('button', { class: 'btn', disabled: S.sel == null, onclick: () => { sfx.flip(); act({ type: 'discard', tile: S.sel }); } }, S.sel == null ? 'Discard' : `Discard ${tileName(S.sel).split(' ')[0]}`));
      if (v.canTsumo) acts.unshift(el('button', { class: 'btn', onclick: () => act({ type: 'tsumo' }) }, `Win! (${v.tsumo.faan} faan)`));
      for (const k of v.kongs || []) acts.push(el('button', { class: 'btn ghost', onclick: () => act({ type: 'kong', tile: k }) }, `Kong ${tileName(k).split(' ')[0]}`));
    }
    acts.push(el('button', { class: `btn ghost mjp-hintbtn`, 'aria-pressed': S.hint ? 'true' : 'false', onclick: () => { S.hint = !S.hint; redraw(); } }, S.hint ? 'Hint: on' : 'Hint'));
    parts.push(el('div', { class: 'mjp-act' }, acts));
    if (S.hint) {
      const box = [];
      if (mine && v.hint.discards) {
        const keys = Object.keys(v.hint.discards);
        if (S.sel != null && v.hint.discards[S.sel]) box.push(el('div', {}, `Discard ${tileName(S.sel)} and you wait for:`), el('div', { class: 'ws' }, v.hint.discards[S.sel].map(w => tile(w.k, { w: 30, cls: 'hl' + (w.ok ? '' : ' dim') }))));
        else if (keys.length) box.push(el('div', {}, 'Green tiles: discard one and you are one tile from winning. Tap one to see which tiles win.'));
        else box.push(el('div', {}, 'No discard leaves you ready yet. Keep building sets.'));
      } else if (v.hint.waits) {
        box.push(el('div', {}, v.hint.waits.length ? 'You are waiting for:' : 'Not ready yet. Keep building sets.'), v.hint.waits.length ? el('div', { class: 'ws' }, v.hint.waits.map(w => tile(w.k, { w: 30, cls: 'hl' + (w.ok ? '' : ' dim') }))) : null,
          v.hint.waits.some(w => !w.ok) ? el('div', { class: 'muted', style: { fontSize: '12px' } }, 'Faded tiles only win by self-draw (not enough faan from a discard).') : null);
      } else box.push(el('div', {}, 'Hints show once you are one tile away.'));
      parts.push(el('div', { class: 'mjp-hint' }, box));
    }
    if (meSeat && meSeat.pond.length) parts.push(el('div', {}, el('div', { class: 'mjp-lab' }, 'Your discards'), el('div', { class: 'mj-row', style: { marginTop: '4px', '--gap': '1px' } }, meSeat.pond.map(k => tile(k, { w: 22 })))));
  }
  put(app, parts);
}
