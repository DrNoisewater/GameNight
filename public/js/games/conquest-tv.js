// Conquest — TV: the whole map, dice, players and log.
import { el, put } from '../net.js';
import { ensureCss, createMap, diceRow, pairing, phaseLabel, logText, T, REGIONS, gateNote } from './conquest-common.js';

const css = `
.cqt { display: flex; gap: 26px; height: 100%; }
.cqt-l { width: 1010px; flex-shrink: 0; display: flex; flex-direction: column; gap: 12px; }
.cqt-map { width: 1010px; height: 545px; flex-shrink: 0; }
.cqt-low { display: flex; gap: 16px; flex: 1; min-height: 0; }
.cqt-bat { width: 400px; background: var(--panel); border-radius: 16px; padding: 12px 16px; display: flex; flex-direction: column; gap: 8px; justify-content: center; }
.cqt-bat .row { display: flex; align-items: center; gap: 14px; }
.cqt-bat .row .lb { width: 92px; font-weight: 700; font-size: 17px; color: var(--mint); }
.cqt-bat .res { font-size: 19px; font-weight: 700; }
.cqt-log { flex: 1; background: var(--panel); border-radius: 16px; padding: 10px 16px; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end; gap: 4px; font-size: 17px; }
.cqt-log div { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; opacity: .75; } .cqt-log div:last-child { opacity: 1; font-weight: 700; }
.cqt-r { flex: 1; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.cqt-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); display: flex; justify-content: space-between; }
.cqt-title small { font-size: 18px; color: var(--mint); font-weight: 600; }
.cqt-status { font-family: var(--serif); font-size: 36px; font-weight: 700; line-height: 1.05; }
.cqt-sub { font-size: 19px; color: var(--mint); margin-top: 4px; min-height: 24px; }
.cqt-p { display: flex; align-items: center; gap: 12px; background: var(--panel); border: 2px solid transparent; border-radius: 14px; padding: 8px 14px; }
.cqt-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.cqt-p.out { opacity: .4; text-decoration: line-through; }
.cqt-p i { width: 26px; height: 26px; border-radius: 50%; flex-shrink: 0; box-shadow: inset 0 -3px 0 rgba(0,0,0,.2); }
.cqt-p .nm { font-weight: 700; font-size: 21px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cqt-p .st { font-size: 17px; font-weight: 700; text-align: right; white-space: nowrap; }
.cqt-reg { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 15px; margin-top: auto; }
.cqt-reg span { display: flex; align-items: center; gap: 6px; } .cqt-reg i { width: 14px; height: 14px; border-radius: 4px; }
.cqt-note { font-size: 13px; color: var(--mint); opacity: .8; }
`;
const S = { map: null, shell: null, battleSeq: undefined, lastSeq: -1, batKey: '' };

function shell(root) {
  if (!S.map) S.map = createMap({ mode: 'tv' });
  if (!S.shell || S.shell.wrap.parentNode !== root) {
    const hosts = { bat: el('div', { class: 'cqt-bat' }), log: el('div', { class: 'cqt-log' }), r: el('div', { class: 'cqt-r' }) };
    S.map.svg.parentNode && S.map.svg.remove();
    const mapBox = el('div', { class: 'cqt-map' }, S.map.svg);
    const wrap = el('div', { class: 'cqt' }, el('div', { class: 'cqt-l' }, mapBox, el('div', { class: 'cqt-low' }, hosts.bat, hosts.log)), hosts.r);
    S.shell = { wrap, ...hosts }; S.batKey = '';
    root.replaceChildren(wrap);
  }
  return S.shell;
}

export function render(root, v, ctx) {
  ensureCss(css, 'cq-tv-css');
  const sh = shell(root), P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  if (v.seq < S.lastSeq) S.battleSeq = undefined;
  S.lastSeq = v.seq;
  const freshBattle = S.battleSeq !== undefined && v.battle && v.battle.seq !== S.battleSeq;
  const b = v.battle;
  S.map.update(v, { quiet: S.battleSeq === undefined });
  if (freshBattle) {
    S.map.arrow(b.from, b.to, v.colors[b.by]);
    if (b.al) S.map.float(b.from, `−${b.al}`, 'loss');
    if (b.dl) S.map.float(b.to, `−${b.dl}`, 'loss', -30);
    if (b.captured) S.map.float(b.to, 'Captured!', 'cap', 36);
    ctx.sfx.rattle(); if (b.captured) setTimeout(() => ctx.sfx.chime(), 500);
  } else if (S.battleSeq !== undefined && v.ev && v.ev.k === 'place' && ctx.prev && ctx.prev.seq !== v.seq) ctx.sfx.tick();
  if (b) S.battleSeq = b.seq; else if (S.battleSeq === undefined) S.battleSeq = null;
  if (v.finished && ctx.prev && !ctx.prev.finished) ctx.sfx.chime();

  // battle panel
  const key = b ? `${b.seq}` : 'none';
  if (key !== S.batKey) {
    S.batKey = key;
    if (!b) sh.bat.replaceChildren(el('div', { class: 'res', style: { color: 'var(--mint)' } }, 'No battles yet'), el('div', { class: 'cqt-note' }, gateNote));
    else {
      const pr = pairing(b);
      sh.bat.replaceChildren(
        el('div', { class: 'res' }, `${T[b.from].name} → ${T[b.to].name}`),
        el('div', { class: 'row' }, el('span', { class: 'lb' }, name(b.by)), diceRow(b.atk, 'atk', freshBattle, pr.la)),
        el('div', { class: 'row' }, el('span', { class: 'lb' }, name(b.def)), diceRow(b.dfn, 'def', freshBattle, pr.ld)),
        el('div', { class: 'res' }, `${b.blitz ? `Blitz (${b.rolls} rolls): ` : ''}attacker −${b.al}, defender −${b.dl}${b.captured ? ' · captured!' : ''}`));
    }
  }
  sh.log.replaceChildren(...v.log.slice(-6).map(e => el('div', {}, logText(e, name))));

  let status, sub = '';
  if (v.finished) { status = `${name(v.winner)} wins!`; sub = v.resultTitle || ''; }
  else { status = `${name(v.current)}'s turn`; sub = `${phaseLabel(v)}${v.thinking ? ' · thinking' : ''}`; }
  const rows = v.stand.map(s => el('div', { class: `cqt-p${s.id === v.current ? ' on' : ''}${s.out ? ' out' : ''}` },
    el('i', { style: { background: v.colors[s.id] } }), el('span', { class: 'nm' }, name(s.id)),
    el('span', { class: 'st' }, s.out ? 'out' : `${s.lands} lands · ${s.armies} armies · ${v.cards[s.id]} card${v.cards[s.id] === 1 ? '' : 's'} · +${s.income}`)));
  put(sh.r,
    el('div', { class: 'cqt-title' }, el('span', {}, 'Conquest'), el('small', {}, `Round ${Math.min(v.round, v.limit || v.round)}${v.limit ? ' of ' + v.limit : ''}${v.goal === 'capital' ? ' · capitals' : ''}`)),
    el('div', {}, el('div', { class: 'cqt-status' }, status), el('div', { class: 'cqt-sub' }, sub)),
    rows,
    el('div', { class: 'cqt-reg' }, REGIONS.map(g => el('span', {}, el('i', { style: { background: g.tint } }), `${g.name} +${g.bonus}`))),
    el('div', { class: 'cqt-note' }, `Next card trade: ${v.nextTrade} armies · ties go to the defender`));
}
export const resultsBehind = true;
