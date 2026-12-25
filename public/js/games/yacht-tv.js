// Yacht — TV board.
import { el, dieFace, morph } from '../net.js';

const css = `
.y-wrap { display: flex; gap: 30px; height: 100%; }
.y-left { flex: 1; display: flex; flex-direction: column; gap: 18px; min-width: 0; }
.y-top { display: flex; align-items: center; justify-content: space-between; }
.y-top .t1 { display: flex; align-items: baseline; gap: 16px; }
.y-title { font-family: var(--serif); font-size: 40px; font-weight: 700; color: var(--cream); }
.y-center { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24px; }
.y-turn { font-family: var(--serif); font-size: 60px; font-weight: 700; text-align: center; line-height: 1.05; height: 1.2em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.y-status { font-size: 20px; line-height: 26px; height: 52px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; color: var(--mint); text-align: center; margin-top: 6px; }
.y-dice { display: flex; gap: 24px; align-items: flex-end; height: 170px; }
.y-dice .slot { display: flex; flex-direction: column; align-items: center; gap: 12px; }
.y-dice .die { width: 124px; height: 124px; border-radius: 24px; }
.y-dice button.die:hover { border-color: #f3d08a; }
.y-actions { display: flex; gap: 14px; align-items: center; height: 62px; }
.y-actions .btn { font-size: 22px; padding: 16px 34px; }
.y-players { display: grid; gap: 12px; }
.y-player { background: var(--panel); border: 2px solid transparent; border-radius: 16px; padding: 12px 16px; display: flex; align-items: center; gap: 12px; min-width: 0; }
.y-player .nm { font-weight: 700; font-size: 18px; line-height: 1.1; word-break: break-all; }
.y-player .dv { font-size: 13px; color: var(--mint); }
.y-player .sc { margin-left: auto; font-family: var(--serif); font-size: 28px; font-weight: 700; }
.y-player.active { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.y-player.active .dv { color: var(--ink-soft); }
.y-card { flex-shrink: 0; background: var(--panel); color: var(--cream); border-radius: 18px; padding: 16px 18px; box-shadow: inset 0 0 0 1px var(--line); backdrop-filter: blur(8px); display: flex; flex-direction: column; gap: 6px; }
.y-card h3 { font-family: var(--serif); font-size: 24px; margin: 0 0 2px; }
.yt { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 18px; table-layout: fixed; }
.yt th, .yt td { padding: 0 3px; height: 38px; border-bottom: 1px solid var(--line); text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.yt thead th { font-size: 13px; line-height: 1.1; font-weight: 700; border-bottom: 1px solid rgba(255,255,255,.25); height: 50px; white-space: normal; word-break: break-all; text-overflow: clip; vertical-align: bottom; padding-bottom: 4px; }
.yt thead th .hn { display: inline-block; max-width: 100%; border-bottom: 3px solid var(--sw, #999); padding-bottom: 1px; }
.yt .best { color: var(--gold); font-weight: 700; opacity: 1; }
.yt tbody th { text-align: left; font-weight: 500; }
.yt tr.sub th, .yt tr.sub td { font-size: 14px; color: var(--mint); height: 30px; }
.yt tr.split th, .yt tr.split td { border-bottom: 1px solid rgba(255,255,255,.25); }
.yt tfoot th, .yt tfoot td { border-bottom: none; font-family: var(--serif); font-weight: 700; font-size: 24px; height: 46px; }
.yt .cur { background: rgba(var(--gold-rgb), .1); }
.yt .ghost { color: var(--gold); opacity: .8; font-style: italic; }
.yt .zero { color: rgba(var(--mint-rgb), .45); }
.yt button.pick { width: 100%; height: 30px; border: 1.5px dashed rgba(var(--gold-rgb), .7); background: rgba(var(--gold-rgb), .1); color: var(--gold); border-radius: 9px; font-weight: 700; font-size: 17px; }
.yt button.pick.z { color: var(--mint); border-color: rgba(var(--mint-rgb), .35); background: transparent; }
.yt button.pick:hover { background: var(--gold); color: var(--on-accent); border-style: solid; }
.y-card { background: linear-gradient(180deg, #fbf8ee, #f1ead6); color: #0f2342; --line: rgba(15,35,66,.2); --mint: #4a6288; --mint-rgb: 74,98,136; --gold: #b3261e; --gold-rgb: 179,38,30; box-shadow: 0 0 0 5px #c9a766, 0 0 0 8px #8a6a2c, 0 12px 26px rgba(0,0,0,.45); backdrop-filter: none; border-radius: 6px; outline: 3px dotted rgba(138,106,44,.8); outline-offset: -8px; }
.y-card h3 { text-transform: uppercase; letter-spacing: 3px; text-align: center; color: #0f2342; border-bottom: 3px double #0f2342; padding-bottom: 4px; }
.yt thead th { color: #0f2342 !important; }
.yt thead th { border-bottom: 2px solid #0f2342; }
.yt tr.split th, .yt tr.split td { border-bottom: 2px solid #0f2342; }
.yt .cur { background: rgba(179,38,30,.1); }
.yt button.pick:hover { color: #fff; }
.yt tfoot th, .yt tfoot td { border-top: 2px solid #0f2342; }
.y-dice { box-sizing: border-box; padding: 10px 34px 0; border-radius: 14px; background: repeating-linear-gradient(0deg, #9b7447 0 38px, #6b4a28 38px 41px), #9b7447; box-shadow: 0 0 0 4px #5a3b1c, inset 0 6px 14px rgba(0,0,0,.45); }
.y-dice .die-label { color: #fff3d0; text-shadow: 0 1px 2px rgba(0,0,0,.6); }
.y-title { text-transform: uppercase; letter-spacing: 4px; color: #fff; text-shadow: 0 3px 0 #0f2342; }
.y-turn { text-shadow: 0 4px 0 rgba(15,35,66,.6); }
.y-player { background: #0f2342; color: #fff; border: 2px solid #c9d5e8; border-radius: 6px; box-shadow: 0 0 0 2px #0f2342, 0 4px 0 rgba(0,0,0,.3); }
.y-player .dv { color: #a9c1e6; }
.y-player.active { background: #fff; color: #0f2342; border-color: #b3261e; box-shadow: 0 0 0 2px #b3261e, 0 4px 0 rgba(0,0,0,.3); }
.y-player.active .dv { color: #4a6288; }
.y-log { font-size: 14px; color: var(--mint); height: 18px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
`;

function ensureCss() {
  if (document.getElementById('yacht-tv-css')) return;
  document.head.append(el('style', { id: 'yacht-tv-css' }, css));
}

function deviceText(p) {
  if (!p) return '';
  if (p.kind === 'phone') return p.connected ? 'Phone' : 'Phone · reconnecting';
  return p.input === 'gamepad' ? 'Controller' : 'Keyboard & mouse';
}

let tumble = {};
export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const cur = P.get(v.current);
  const local = v.current && ctx.isLocal(v.current);
  const rolledNow = ctx.prev && ctx.prev.game === 'yacht' && ctx.prev.rollId !== v.rollId;

  // Sounds & announcements
  if (rolledNow) {
    ctx.sfx.rattle();
    if (v.dice.every(d => d === v.dice[0])) setTimeout(() => { ctx.sfx.chime(); ctx.toast('YACHT! Five of a kind!'); }, 500);
  }
  const prevTop = ctx.prev?.log?.[0], top = v.log[0];
  if (top && ctx.prev?.game === 'yacht' && JSON.stringify(prevTop) !== JSON.stringify(top)) {
    const who = P.get(top.pid)?.name || 'Someone';
    ctx.toast(`${who} scored ${top.points} in ${top.cat}`);
    ctx.sfx.chime(top.points > 0);
  }

  else if (ctx.prev?.game === 'yacht' && v.rolled && !rolledNow && String(ctx.prev.held) !== String(v.held)) ctx.sfx.tick();

  // Dice that were just rolled tumble once: a new data-k makes them new elements, so the animation starts again.
  if (tumble.key !== ctx.gameKey) tumble = { key: ctx.gameKey, k: [] };
  if (rolledNow) v.dice.forEach((_, i) => { if (!v.held[i]) tumble.k[i] = v.rollId; });
  const dice = v.dice.map((d, i) => {
    const held = v.rolled && v.held[i];
    const canHold = local && v.rolled && v.rollsLeft > 0;
    const cls = `die${held ? ' held' : ''}${!v.rolled ? ' blank' : ''}${tumble.k[i] ? ' rolling' : ''}`, k = tumble.k[i] || null;
    const face = canHold
      ? el('button', { class: cls, 'data-k': k, 'data-nav': `die:${i}`, 'aria-label': `Die ${i + 1}: ${d}${held ? ', held' : ''}`, onclick: () => ctx.act({ type: 'hold', index: i }) }, dieFace(d))
      : el('div', { class: cls, 'data-k': k, style: k ? { animationDelay: `${i * 40}ms` } : null }, dieFace(d));
    return el('div', { class: 'slot' }, face, el('span', { class: 'die-label' }, held ? 'HELD' : ''));
  });

  // Status line
  const rollNo = 3 - v.rollsLeft;
  let status;
  if (!v.rolled) status = local ? 'Press Roll to start your turn' : `Waiting for ${cur?.name || 'player'} to roll`;
  else if (v.rollsLeft > 0) status = `Roll ${rollNo} of 3 · ${local ? 'click dice to hold them' : 'choosing dice to hold'}`;
  else status = 'Out of rolls · pick a box on the scorecard';
  if (v.joker) status = 'Extra Yacht! +100 bonus, and straights & full house score full points';

  // Best options as chips
  const pots = Object.entries(v.potentials).filter(([, p]) => p > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const nameOf = id => v.cats.find(c => c.id === id).name;
  const chips = pots.map(([id, p], i) => el('span', { class: `chip${i === 0 ? ' solid' : ''}` }, `${nameOf(id)} · ${p}`));

  const actions = local
    ? [el('button', { class: 'btn', 'data-nav': 'roll', disabled: v.rollsLeft <= 0 || (v.rolled && v.held.every(Boolean)), onclick: () => ctx.act({ type: 'roll' }) },
        v.rolled ? (v.rollsLeft > 0 ? `Roll again (${v.rollsLeft} left)` : 'No rolls left') : 'Roll dice'),
       el('span', { class: 'muted', style: { fontSize: '15px' } }, cur?.input === 'gamepad' ? 'A select · X roll · Start pause' : 'R roll · 1–5 hold · arrows + Enter · Esc pause')]
    : [el('span', { class: 'muted', style: { fontSize: '17px' } }, cur ? `${cur.name} is playing on their ${cur.kind === 'phone' ? 'phone' : 'seat'}` : '')];

  // Players strip
  const n = v.order.length;
  const strip = el('div', { class: 'y-players', style: { gridTemplateColumns: `repeat(${Math.min(n, 4)}, minmax(0, 1fr))` } },
    v.order.map(id => {
      const p = P.get(id);
      return el('div', { class: `y-player${id === v.current ? ' active' : ''}` },
        el('span', { class: 'swatch', style: { background: p?.color || '#999', width: '16px', height: '16px' } }),
        el('div', { style: { minWidth: 0 } }, el('div', { class: 'nm' }, p?.name || 'Left'), el('div', { class: 'dv' }, deviceText(p))),
        el('span', { class: 'sc' }, v.scores[id].total));
    }));

  // Scorecard
  const colW = n > 6 ? 66 : n > 4 ? 72 : 90;
  const cardW = Math.max(460, 132 + colW * n + 36);
  const head = el('tr', {}, el('th', { scope: 'col', style: { width: '132px', textAlign: 'left' } }, ''),
    v.order.map(id => { const p = P.get(id); const nm = p?.name || '?'; return el('th', { scope: 'col', class: id === v.current ? 'cur' : null, title: nm, style: { color: 'var(--cream)' } },
      el('span', { class: 'hn', style: { '--sw': p?.color || '#999' } }, nm)); }));

  const bestPts = Math.max(0, ...Object.values(v.potentials));
  const cell = (id, cat) => {
    const val = v.cards[id][cat.id], isCur = id === v.current;
    if (val != null) return el('td', { class: `${isCur ? 'cur' : ''} ${val === 0 ? 'zero' : ''}` }, val);
    if (isCur && v.rolled && cat.id in v.potentials) {
      const p = v.potentials[cat.id];
      if (local) return el('td', { class: 'cur' }, el('button', { class: `pick${p === 0 ? ' z' : ''}${p > 0 && p === bestPts ? ' best' : ''}`, 'data-nav': `cat:${cat.id}`, 'aria-label': `Score ${p} in ${cat.name}`, onclick: () => ctx.act({ type: 'score', cat: cat.id }) }, p));
      return el('td', { class: `cur ghost${p > 0 && p === bestPts ? ' best' : ''}` }, p);
    }
    return el('td', { class: isCur ? 'cur' : null }, '');
  };
  const rows = [];
  v.cats.forEach((cat, i) => {
    rows.push(el('tr', { class: i === 5 ? 'split' : null }, el('th', { scope: 'row' }, cat.name), v.order.map(id => cell(id, cat))));
    if (i === 5) rows.push(el('tr', { class: 'sub split' }, el('th', { scope: 'row' }, 'Bonus (63+)'),
      v.order.map(id => { const s = v.scores[id]; return el('td', { class: id === v.current ? 'cur' : null }, s.upperBonus ? '+35' : `${s.upper}/63`); })));
  });
  if (v.order.some(id => v.scores[id].yachtBonus)) rows.push(el('tr', { class: 'sub' }, el('th', { scope: 'row' }, 'Yacht bonus'),
    v.order.map(id => el('td', { class: id === v.current ? 'cur' : null }, v.scores[id].yachtBonus ? `+${v.scores[id].yachtBonus}` : ''))));

  const card = el('div', { class: 'y-card', style: { width: `${cardW}px` } },
    el('h3', {}, 'Score card'),
    el('table', { class: 'yt' }, el('thead', {}, head), el('tbody', {}, rows),
      el('tfoot', {}, el('tr', {}, el('th', { scope: 'row', style: { textAlign: 'left' } }, 'Total'),
        v.order.map(id => el('td', { class: id === v.current ? 'cur' : null }, v.scores[id].total))))),
    el('div', { class: 'y-log' }, top ? `Last: ${P.get(top.pid)?.name || '?'} · ${top.cat} for ${top.points}` : ''));

  morph(root, el('div', { class: 'y-wrap' },
    el('div', { class: 'y-left' },
      el('div', { class: 'y-top' },
        el('div', { class: 't1' }, el('span', { class: 'y-title' }, 'Yacht'),
          el('span', { class: 'muted', style: { fontSize: '18px' } }, `Round ${v.round} of ${v.rounds}`)),
        el('span', { class: 'chip keyhint' }, 'Esc / Start to pause')),
      el('div', { class: 'y-center' },
        el('div', { style: { width: '100%' } }, el('div', { class: 'y-turn' }, cur ? `${cur.name}'s turn` : ''), el('div', { class: 'y-status' }, status)),
        el('div', { class: 'y-dice' }, dice),
        el('div', { style: { display: 'flex', gap: '10px', height: '38px' } }, chips),
        el('div', { class: 'y-actions' }, actions)),
      strip),
    card));
}

export function hotkey(k, v, ctx) {
  if (k === 'roll') return ctx.act({ type: 'roll' });
  const m = /^k([1-5])$/.exec(k);
  if (m && v.rolled && v.rollsLeft > 0) return ctx.act({ type: 'hold', index: Number(m[1]) - 1 });
}

export function results(v, players) {
  return v.order.map(id => ({ id, name: players.get(id)?.name || '?', color: players.get(id)?.color, score: v.scores[id].total, win: v.winners.includes(id) }))
    .sort((a, b) => b.score - a.score);
}
