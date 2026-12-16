// Conquest — TV: the whole map, dice, players and log.
import { el, put } from '../net.js';
import { ensureCss, createMap, diceRow, pairing, phaseLabel, logText, T, REGIONS, gateNote } from './conquest-common.js';

const css = `
.cqt { display: flex; gap: 26px; height: 100%; }
.cqt-l { width: 1100px; flex-shrink: 0; display: flex; flex-direction: column; gap: 12px; }
.cqt-map { width: 1100px; height: 594px; flex-shrink: 0; }
.cqt-low { display: flex; gap: 16px; flex: 1; min-height: 0; }
.cqt-bat { flex: 1; min-width: 0; background: var(--panel); border-radius: 16px; padding: 10px 22px; display: flex; flex-direction: column; gap: 6px; justify-content: center; overflow: hidden; }
.cqt-bat .duo { display: flex; gap: 48px; } .cqt-bat .row { display: flex; align-items: center; gap: 14px; }
.cqt-bat .row .lb { min-width: 80px; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 700; font-size: 22px; color: var(--mint); }
.cqt-bat .res { font-size: 24px; font-weight: 700; }
.cqt-log { flex: 1; min-height: 0; background: var(--panel); border-radius: 16px; padding: 10px 16px; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end; gap: 6px; font-size: 19px; }
.cqt-log div { opacity: .75; line-height: 1.2; } .cqt-log div:last-child { opacity: 1; font-weight: 700; }
.cqt-r { flex: 1; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.cqt-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); display: flex; justify-content: space-between; }
.cqt-title small { font-size: 18px; color: var(--mint); font-weight: 600; }
.cqt-status { font-family: var(--serif); font-size: 36px; font-weight: 700; line-height: 1.05; }
.cqt-sub { font-size: 19px; color: var(--mint); margin-top: 4px; min-height: 24px; }
.cqt-p { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 12px; background: var(--panel); border: 2px solid transparent; border-radius: 14px; padding: 8px 14px; }
.cqt-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.cqt-p.out { opacity: .4; text-decoration: line-through; }
.cqt-p i { width: 26px; height: 26px; border-radius: 50%; flex-shrink: 0; box-shadow: inset 0 -3px 0 rgba(0,0,0,.2); }
.cqt-p .nm { font-weight: 700; font-size: 21px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cqt-p .st { font-size: 18px; font-weight: 600; flex-basis: 100%; padding-left: 38px; white-space: nowrap; opacity: .85; }
.cqt-reg { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 16px; margin-top: 4px; } .cqt-bat .cqt-reg { margin-top: auto; }
.cqt-reg span { display: flex; align-items: center; gap: 6px; } .cqt-reg i { width: 14px; height: 14px; border-radius: 4px; }
.cqt-note { font-size: 18px; color: var(--mint); opacity: .8; }
.cqt-bat, .cqt-log { background: linear-gradient(180deg, #4a2e1a, #33200f); border: 2px solid #b08a3c; box-shadow: inset 0 0 0 2px rgba(0,0,0,.35), inset 0 2px 0 rgba(255,220,150,.2), 0 3px 0 rgba(0,0,0,.4); color: #f1e2bd; border-radius: 8px; }
.cqt-p { background: linear-gradient(180deg, #4a2e1a, #33200f); border: 2px solid #b08a3c; box-shadow: inset 0 0 0 2px rgba(0,0,0,.35), inset 0 2px 0 rgba(255,220,150,.2), 0 3px 0 rgba(0,0,0,.4); color: #f1e2bd; border-radius: 8px; }
.cqt-p.on { background: linear-gradient(180deg, #e8d6a4, #cdb67c); color: #2a1a0a; border-color: #fff; }
.cqt-p .nm { font-family: var(--serif); }
.cqt-bat .row .lb { color: #d9bf84; font-family: var(--serif); }
.cqt-title { font-size: 30px; letter-spacing: 2px; text-transform: uppercase; color: #e2be78; text-shadow: 0 3px 0 rgba(0,0,0,.5); }
.cqt-status { letter-spacing: 1px; }
.cqt-sub, .cqt-note { color: #d9bf84; }
`;
const S = { map: null, shell: null, battleSeq: undefined, lastSeq: -1, batKey: '' };

function shell(root) {
  if (!S.map) S.map = createMap({ mode: 'tv' });
  if (!S.shell || S.shell.wrap.parentNode !== root) {
    const hosts = { bat: el('div', { class: 'cqt-bat' }), log: el('div', { class: 'cqt-log' }), r: el('div', { class: 'cqt-r' }) };
    S.map.svg.parentNode && S.map.svg.remove();
    const mapBox = el('div', { class: 'cqt-map' }, S.map.svg);
    const wrap = el('div', { class: 'cqt' }, el('div', { class: 'cqt-l' }, mapBox, el('div', { class: 'cqt-low' }, hosts.bat)), hosts.r);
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
  const reg = () => el('div', { class: 'cqt-reg' }, REGIONS.map(g => el('span', {}, el('i', { style: { background: g.tint } }), `${g.name} +${g.bonus}`)));
  if (key !== S.batKey) {
    S.batKey = key;
    if (!b) sh.bat.replaceChildren(el('div', { class: 'res', style: { color: 'var(--mint)' } }, 'No battles yet'), el('div', { class: 'cqt-note' }, gateNote), reg());
    else {
      const pr = pairing(b);
      sh.bat.replaceChildren(
        el('div', { class: 'res' }, `${T[b.from].name} → ${T[b.to].name}`),
        el('div', { class: 'duo' },
          el('div', { class: 'row' }, el('span', { class: 'lb' }, name(b.by)), diceRow(b.atk, 'atk', freshBattle, pr.la)),
          el('div', { class: 'row' }, el('span', { class: 'lb' }, name(b.def)), diceRow(b.dfn, 'def', freshBattle, pr.ld))),
        el('div', { class: 'res' }, `${b.blitz ? `Blitz (${b.rolls} rolls): ` : ''}attacker −${b.al}, defender −${b.dl}${b.captured ? ' · captured!' : ''}`),
        reg());
    }
  }
  sh.log.replaceChildren(...v.log.slice(-8).map(e => el('div', {}, logText(e, name))));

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
    sh.log,
    el('div', { class: 'cqt-note' }, `Next card trade: ${v.nextTrade} armies · ties go to the defender`));
}
export const resultsBehind = true;
