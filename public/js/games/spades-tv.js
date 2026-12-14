// Spades — TV: team scores and bags, bids, the trick in the middle, hand summary.
import { el, put } from '../net.js';
import { ensureCss } from './rummy-common.js';
import { CSS as TCSS, trickTable, SYM } from './hearts-common.js';

const CSS = TCSS + `
.st { display: flex; flex-direction: column; gap: 14px; height: 100%; }
.st-top { display: flex; align-items: baseline; gap: 14px; }
.st-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.st-row { flex: 1; display: flex; gap: 24px; min-height: 0; }
.st-side { width: 400px; display: flex; flex-direction: column; gap: 14px; }
.st-team { background: var(--panel); border: 3px solid transparent; border-radius: 22px; padding: 16px 22px; display: flex; flex-direction: column; gap: 4px; }
.st-team.lead { border-color: var(--gold); }
.st-team .nm { font-size: 24px; font-weight: 700; color: var(--mint); } .st-team .big { font-family: var(--serif); font-size: 90px; font-weight: 800; line-height: 1; }
.st-team .sm { font-size: 21px; color: var(--mint); }
.st-pips { display: flex; gap: 5px; margin-top: 6px; flex-wrap: wrap; } .st-pips i { width: 20px; height: 20px; border-radius: 50%; background: rgba(255,255,255,.12); } .st-pips i.w { background: var(--gold); } .st-pips i.x { background: #ef6a55; }
.st-bags { display: flex; gap: 4px; margin-top: 2px; } .st-bags i { width: 16px; height: 16px; border-radius: 4px; background: rgba(255,255,255,.12); } .st-bags i.w { background: #b98a5a; }
.st-center { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; }
.st-say { background: var(--cream); color: var(--ink); border-radius: 22px; padding: 14px 28px; font-size: 30px; font-weight: 600; text-align: center; max-width: 900px; }
.st-say b { font-family: var(--serif); }
.st-chip { display: inline-flex; gap: 10px; align-items: center; background: rgba(0,0,0,.3); border-radius: 999px; padding: 6px 22px; font-size: 24px; font-weight: 700; }
.st .tk-table { width: 780px; }
.st .tk-seat .nm { padding: 4px 16px; }
.st-sum { background: var(--panel); border-radius: 22px; padding: 22px 36px; min-width: 800px; display: flex; flex-direction: column; gap: 8px; font-size: 30px; }
.st-sum .r { display: grid; grid-template-columns: 1fr 160px 160px; gap: 12px; align-items: center; } .st-sum .r.h { font-size: 20px; color: var(--mint); }
.st-sum .r span + span, .st-sum .r b { text-align: right; } .st-sum small { display: block; font-size: 19px; color: var(--mint); }
`;

export function render(root, v, ctx) {
  ensureCss('st-tv-css', CSS);
  const P = ctx.players, name = (id) => P.get(id)?.name || '?';
  const ev = v.lastEvent;
  if (ev && ctx.prev && ctx.prev.seq !== v.seq) {
    if (ev.kind === 'play' || ev.kind === 'deal') ctx.sfx.flip();
    else if (ev.kind === 'bid' || ev.kind === 'bidsIn' || ev.kind === 'trick' || ev.kind === 'score') ctx.sfx.chime();
  }
  const teamNames = [0, 1].map(t => v.order.filter(id => v.teams[id] === t).map(name).join(' & '));
  const head = el('div', { class: 'st-top' }, el('span', { class: 'st-title' }, 'Spades'),
    el('span', { class: 'muted', style: { fontSize: '20px', marginLeft: '12px' } }, `Hand ${v.handNo} · first to ${v.target}${v.current ? ` · ${name(v.current)}'s turn` : ''}`),
    el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause'));
  const bidding = v.phase === 'bid';
  const team = (t) => {
    const bid = v.teamBids[t], won = v.teamTricks[t], n = Math.max(bid, won);
    return el('div', { class: `st-team${v.scores[t] === Math.max(...v.scores) && v.scores[0] !== v.scores[1] ? ' lead' : ''}` },
      el('div', { class: 'nm' }, teamNames[t]), el('div', { class: 'big' }, String(v.scores[t])),
      el('div', { class: 'sm' }, bidding ? `Bid so far: ${bid}` : `Bid ${bid} · won ${won}`),
      bidding ? null : el('div', { class: 'st-pips' }, Array.from({ length: n }, (_, i) => el('i', { class: i < won ? (i >= bid ? 'x' : 'w') : '' }))),
      el('div', { class: 'sm', style: { fontSize: '17px' } }, `Bags ${v.bags[t]}/10`),
      el('div', { class: 'st-bags' }, Array.from({ length: 10 }, (_, i) => el('i', { class: i < v.bags[t] ? 'w' : '' }))));
  };
  const side = el('div', { class: 'st-side' }, team(0), team(1));
  const tags = (pid) => {
    const b = v.bids[pid];
    return [b !== null ? { text: b === 0 ? 'NIL' : `bid ${b}`, ok: b === 0 } : null, !bidding && b !== null ? `won ${v.tricks[pid]}` : null, pid === v.dealer ? 'dealer' : null].filter(Boolean);
  };
  let say = '', center;
  const me0 = v.order[0];
  if (v.phase === 'scored') {
    const r = v.result.teams;
    center = el('div', { class: 'st-center' }, el('div', { class: 'st-sum' },
      el('div', { class: 'r h' }, el('span', {}, 'Hand over'), el('span', {}, 'Bid / won'), el('span', {}, 'Points')),
      [0, 1].map(t => el('div', { class: 'r' },
        el('span', {}, teamNames[t], ...r[t].nil.map(n => el('small', {}, `${name(n.pid)} nil: ${n.ok ? 'made it +100' : 'failed -100'}`)), r[t].bagsAdded ? el('small', {}, `${r[t].bagsAdded} bag${r[t].bagsAdded > 1 ? 's' : ''}${r[t].penalty ? ' · ten bags: -100' : ''}`) : (r[t].penalty ? el('small', {}, 'Ten bags: -100') : null)),
        el('span', {}, `${r[t].bid || 'nil'} / ${r[t].tricks}`), el('b', {}, `${r[t].delta >= 0 ? '+' : ''}${r[t].delta}`))),
      v.nextAt ? el('div', { class: 'muted', style: { fontSize: '22px', marginTop: '8px' } }, 'Next hand in ', el('span', { 'data-ends': v.nextAt, 'data-fmt': 's' }, ''), 's — or tap Next on your phone') : null));
  } else {
    if (bidding) say = [el('b', {}, name(v.current)), ' — how many tricks? (0 is nil)'];
    else if (v.phase === 'trickEnd') say = [el('b', {}, name(v.lastTrick.winner)), ' takes the trick.'];
    else if (v.leader) say = [el('b', {}, name(v.leader)), ' leads.'];
    const chip = el('span', { class: 'st-chip' }, el('span', { style: { color: v.broken ? 'var(--cream)' : 'rgba(255,255,255,.4)' } }, SYM.s), v.broken ? 'Spades broken' : 'Spades not broken');
    center = el('div', { class: 'st-center' }, chip, trickTable(v, me0, P, { w: 110, fs: 22, you: false, tags }), say ? el('div', { class: 'st-say' }, say) : null);
  }
  put(root, el('div', { class: 'st' }, head, el('div', { class: 'st-row' }, side, center)));
}
export const resultsBehind = true;
