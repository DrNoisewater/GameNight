// Spades — TV: team scores and bags, bids, the trick in the middle, hand summary.
import { el, morph } from '../net.js';
import { ensureCss } from './rummy-common.js';
import { CSS as TCSS, trickTable, SYM } from './hearts-common.js';

const CSS = TCSS + `
.spt { display: flex; flex-direction: column; gap: 14px; height: 100%; }
.spt-top { display: flex; align-items: baseline; gap: 14px; height: 50px; flex-shrink: 0; }
.spt-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.spt-row { flex: 1; display: flex; gap: 24px; min-height: 0; }
.spt-side { width: 400px; display: flex; flex-direction: column; gap: 14px; }
.spt-team { background: var(--panel); border: 3px solid transparent; border-radius: 22px; padding: 16px 22px; display: flex; flex-direction: column; gap: 4px; }
.spt-team.lead { border-color: var(--gold); }
.spt-team .nm { font-size: 24px; line-height: 30px; height: 30px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 700; color: var(--mint); } .spt-team .big { font-family: var(--serif); font-size: 90px; font-weight: 800; line-height: 1; }
.spt-team .sm { font-size: 21px; line-height: 26px; height: 26px; white-space: nowrap; overflow: hidden; color: var(--mint); }
.spt-pips { display: flex; gap: 5px; margin-top: 6px; flex-wrap: wrap; height: 20px; overflow: hidden; } .spt-pips i { width: 20px; height: 20px; border-radius: 50%; background: rgba(255,255,255,.12); } .spt-pips i.w { background: var(--gold); } .spt-pips i.x { background: #ef6a55; }
.spt-bags { display: flex; gap: 4px; margin-top: 2px; } .spt-bags i { width: 16px; height: 16px; border-radius: 4px; background: rgba(255,255,255,.12); } .spt-bags i.w { background: #b98a5a; }
.spt-center { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; }
.spt-say { background: var(--cream); color: var(--ink); border-radius: 22px; padding: 0 28px; font-size: 30px; line-height: 66px; height: 66px; box-sizing: border-box; font-weight: 600; text-align: center; max-width: 900px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-shrink: 0; }
.spt-say b { font-family: var(--serif); }
.spt-chip { flex-shrink: 0; height: 44px; box-sizing: border-box; display: inline-flex; gap: 10px; align-items: center; background: rgba(0,0,0,.3); border-radius: 999px; padding: 6px 22px; font-size: 24px; font-weight: 700; }
.spt .tk-table { width: 1040px; }
.spt .tk-seat .nm { padding: 4px 12px; }
.spt .tk-seat .nm .tag { font-size: 16px; padding: 0 5px; }
.spt-sum { background: var(--panel); border-radius: 22px; padding: 22px 36px; min-width: 800px; display: flex; flex-direction: column; gap: 8px; font-size: 30px; }
.spt-sum .r { display: grid; grid-template-columns: 1fr 160px 160px; gap: 12px; align-items: center; } .spt-sum .r.h { font-size: 20px; color: var(--mint); }
.spt-sum .r span + span, .spt-sum .r b { text-align: right; } .spt-sum small { display: block; font-size: 19px; color: var(--mint); }
.spt-title { background: linear-gradient(#ffffff, #8c9bb8); -webkit-background-clip: text; background-clip: text; color: transparent; letter-spacing: .04em; }
.spt-title::after { content: ' ♠'; -webkit-text-fill-color: #7d93bd; font-size: .6em; }
.spt-team { position: relative; background: linear-gradient(160deg, #141826, #05060a); border: 2px solid #5f78a8; border-radius: 16px; box-shadow: 0 0 0 4px #05060a, 0 0 0 5px rgba(130,160,220,.4), 0 0 22px rgba(110,150,230,.22), inset 0 0 30px rgba(0,0,0,.6); }
.spt-team.lead { border-color: #d6e2ff; box-shadow: 0 0 0 4px #05060a, 0 0 0 6px #d6e2ff, 0 0 26px rgba(160,195,255,.4), inset 0 0 30px rgba(0,0,0,.6); }
.spt-team .nm { display: inline-block; align-self: flex-start; max-width: 100%; box-sizing: border-box; padding: 0 12px; border-radius: 6px; background: linear-gradient(#e9eef8, #a9b5cc); color: #0b1020; font-size: 20px; letter-spacing: .04em; text-transform: uppercase; }
.spt-team .big { background: linear-gradient(#ffffff, #8fa3cc); -webkit-background-clip: text; background-clip: text; color: transparent; font-weight: 400; font-size: 100px; text-shadow: none; }
.spt-team .sm { font-family: ui-monospace, 'Courier New', monospace; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: #8fc4ff; font-size: 18px; text-shadow: 0 0 8px rgba(120,185,255,.55); }
.spt-pips i { background: #121624; box-shadow: inset 0 0 0 2px #2c3750; } .spt-pips i.w { background: #bfe0ff; box-shadow: 0 0 10px #6fb2ff, 0 0 0 2px #2c3750; } .spt-pips i.x { background: #ff7b7b; box-shadow: 0 0 10px #ff4b4b; }
.spt-bags i { background: #121624; box-shadow: inset 0 0 0 2px #2c3750; border-radius: 3px 3px 7px 7px; } .spt-bags i.w { background: #c9a66b; box-shadow: none; }
.spt-say { background: linear-gradient(#f6f8fc, #bcc7da); color: #0b1020; border: 3px solid #5f78a8; border-radius: 14px; }
.spt-say b { color: #1f3a78; }
.spt-chip { background: #05060a; box-shadow: inset 0 0 0 2px #5f78a8, 0 0 14px rgba(110,150,230,.3); font-family: ui-monospace, 'Courier New', monospace; letter-spacing: 3px; text-transform: uppercase; font-size: 20px; color: #bfe0ff; }
.spt .tk-table { padding: 22px 34px; }
.spt-sum { background: linear-gradient(160deg, #141826, #05060a); border: 2px solid #5f78a8; border-radius: 16px; box-shadow: 0 0 0 4px #05060a, 0 0 0 5px rgba(130,160,220,.4); }
.spt-sum .r.h { font-family: ui-monospace, 'Courier New', monospace; letter-spacing: 2px; text-transform: uppercase; color: #8fc4ff; }
.spt-sum .r b { font-family: var(--serif); font-weight: 400; font-size: 40px; color: #e6eeff; }
.spt-sum .r { border-bottom: 1px solid rgba(130,160,220,.25); padding-bottom: 4px; }
`;

export function render(root, v, ctx) {
  ensureCss('spades-tv-css', CSS);
  const P = ctx.players, name = (id) => P.get(id)?.name || '?';
  const ev = v.lastEvent;
  if (ev && ctx.prev && ctx.prev.seq !== v.seq) {
    if (ev.kind === 'play' || ev.kind === 'deal') ctx.sfx.flip();
    else if (ev.kind === 'bid' || ev.kind === 'bidsIn' || ev.kind === 'trick' || ev.kind === 'score') ctx.sfx.chime();
  }
  const teamNames = [0, 1].map(t => v.order.filter(id => v.teams[id] === t).map(name).join(' & '));
  const head = el('div', { class: 'spt-top' }, el('span', { class: 'spt-title' }, 'Spades'),
    el('span', { class: 'muted', style: { fontSize: '20px', marginLeft: '12px' } }, `Hand ${v.handNo} · first to ${v.target}${v.current ? ` · ${name(v.current)}'s turn` : ''}`),
    el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause'));
  const bidding = v.phase === 'bid';
  const team = (t) => {
    const bid = v.teamBids[t], won = v.teamTricks[t], n = Math.max(bid, won);
    return el('div', { class: `spt-team${v.scores[t] === Math.max(...v.scores) && v.scores[0] !== v.scores[1] ? ' lead' : ''}` },
      el('div', { class: 'nm' }, teamNames[t]), el('div', { class: 'big' }, String(v.scores[t])),
      el('div', { class: 'sm' }, bidding ? `Bid so far: ${bid}` : `Bid ${bid} · won ${won}`),
      el('div', { class: 'spt-pips' }, bidding ? [] : Array.from({ length: n }, (_, i) => el('i', { class: i < won ? (i >= bid ? 'x' : 'w') : '' }))),
      el('div', { class: 'sm', style: { fontSize: '17px', height: '22px', lineHeight: '22px' } }, `Bags ${v.bags[t]}/10`),
      el('div', { class: 'spt-bags' }, Array.from({ length: 10 }, (_, i) => el('i', { class: i < v.bags[t] ? 'w' : '' }))));
  };
  const side = el('div', { class: 'spt-side' }, team(0), team(1));
  const tags = (pid) => {
    const b = v.bids[pid];
    return [b !== null ? { text: b === 0 ? 'NIL' : `bid ${b}`, ok: b === 0 } : null, !bidding && b !== null ? `won ${v.tricks[pid]}` : null, pid === v.dealer ? 'D' : null].filter(Boolean);
  };
  let say = '', center;
  const me0 = v.order[0];
  if (v.phase === 'scored') {
    const r = v.result.teams;
    center = el('div', { class: 'spt-center' }, el('div', { class: 'spt-sum' },
      el('div', { class: 'r h' }, el('span', {}, 'Hand over'), el('span', {}, 'Bid / won'), el('span', {}, 'Points')),
      [0, 1].map(t => el('div', { class: 'r' },
        el('span', {}, teamNames[t], ...r[t].nil.map(n => el('small', {}, `${name(n.pid)} nil: ${n.ok ? 'made it +100' : 'failed -100'}`)), r[t].bagsAdded ? el('small', {}, `${r[t].bagsAdded} bag${r[t].bagsAdded > 1 ? 's' : ''}${r[t].penalty ? ' · ten bags: -100' : ''}`) : (r[t].penalty ? el('small', {}, 'Ten bags: -100') : null)),
        el('span', {}, `${r[t].bid || 'nil'} / ${r[t].tricks}`), el('b', {}, `${r[t].delta >= 0 ? '+' : ''}${r[t].delta}`))),
      v.nextAt ? el('div', { class: 'muted', style: { fontSize: '22px', marginTop: '8px' } }, 'Next hand in ', el('span', { 'data-ends': v.nextAt, 'data-fmt': 's' }, ''), 's — or tap Next on your phone') : null));
  } else {
    if (bidding) say = [el('b', {}, name(v.current)), ' — how many tricks? (0 is nil)'];
    else if (v.phase === 'trickEnd') say = [el('b', {}, name(v.lastTrick.winner)), ' takes the trick.'];
    else if (v.leader) say = [el('b', {}, name(v.leader)), ' leads.'];
    const chip = el('span', { class: 'spt-chip' }, el('span', { style: { color: v.broken ? 'var(--cream)' : 'rgba(255,255,255,.4)' } }, SYM.s), v.broken ? 'Spades broken' : 'Spades not broken');
    center = el('div', { class: 'spt-center' }, chip, trickTable(v, me0, P, { w: 110, fs: 22, you: false, tags, theme: 'tk-s' }), el('div', { class: 'spt-say', style: say ? null : { visibility: 'hidden' } }, say || ' '));
  }
  morph(root, el('div', { class: 'spt' }, head, el('div', { class: 'spt-row' }, side, center)));
}
export const resultsBehind = true;
