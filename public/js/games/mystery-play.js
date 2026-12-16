// Manor Mystery — phone: a detective notebook, your turn controls, and the map.
import { el, put, sfx, dieFace } from '../net.js';
import { CSS, art, board, cardInfo, evText, initial } from './mystery-common.js';

const css = CSS + `
.mp-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; background: rgba(0,0,0,.25); padding: 5px; border-radius: 16px; }
.mp-tab { height: 46px; border: 0; border-radius: 12px; background: transparent; color: var(--mint); font-weight: 700; font-size: 15px; position: relative; }
.mp-tab.on { background: var(--cream); color: var(--ink); }
.mp-tab .nd { position: absolute; top: 7px; right: 10px; width: 10px; height: 10px; border-radius: 50%; background: var(--gold); box-shadow: 0 0 0 2px rgba(0,0,0,.35); animation: myglow 1.2s infinite; }
.mp-me { display: flex; gap: 12px; align-items: center; }
.mp-me b { font-family: var(--serif); font-size: 19px; display: block; }
.mp-me span { font-size: 13px; color: var(--mint); }
.mp-hand { display: flex; flex-wrap: wrap; gap: 6px; }
.mp-chip { display: inline-flex; align-items: center; gap: 6px; background: rgba(0,0,0,.25); border-radius: 999px; padding: 4px 11px 4px 4px; font-size: 13px; font-weight: 600; }
.mp-status { font-family: var(--serif); font-size: 26px; font-weight: 700; line-height: 1.15; }
.mp-dice { display: flex; gap: 12px; align-items: center; }
.mp-dice .sum { font-family: var(--serif); font-size: 30px; font-weight: 700; color: var(--gold); }
.mp-grid { display: grid; gap: 8px; }
.mp-grid.c3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.mp-grid.c2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.mp-opt { display: flex; flex-direction: column; align-items: center; gap: 5px; border: 2px solid transparent; background: rgba(255,255,255,.07); color: var(--cream); border-radius: 14px; padding: 7px 4px; min-height: 76px; font-size: 12.5px; font-weight: 600; line-height: 1.15; text-align: center; }
.mp-opt.on { border-color: var(--gold); background: rgba(var(--gold-rgb), .2); }
.mp-opt.wide { flex-direction: row; justify-content: flex-start; text-align: left; padding: 8px 12px; font-size: 15px; gap: 10px; min-height: 56px; }
.mp-sec { font-size: 12px; font-weight: 700; letter-spacing: 1.8px; text-transform: uppercase; color: var(--gold); }
.mp-big { height: 58px; font-size: 19px; }
.mp-warn { background: rgba(200,70,70,.16); border: 1px solid rgba(220,100,100,.45); color: #f6cfc9; border-radius: 12px; padding: 10px 12px; font-size: 14px; line-height: 1.35; }
.mp-got { background: var(--cream); color: var(--ink); border-radius: 16px; padding: 10px 12px; display: flex; align-items: center; gap: 12px; font-size: 15px; line-height: 1.3; }
.mp-got b { font-family: var(--serif); font-size: 18px; display: block; }
.mp-log { display: flex; flex-direction: column; gap: 6px; font-size: 14px; color: var(--mint); }
.mp-log div:first-child { color: var(--cream); }
.mp-nb { width: 100%; border-collapse: collapse; table-layout: fixed; }
.mp-nb th { font-size: 10.5px; font-weight: 700; color: var(--mint); padding: 2px 0 6px; }
.mp-nb th i { display: flex; width: 26px; height: 26px; border-radius: 50%; margin: 0 auto 2px; align-items: center; justify-content: center; border: 2px solid #fff; color: #101a16; font-style: normal; font-weight: 800; font-size: 13px; font-family: var(--serif); }
.mp-nb th .nm { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 1px; }
.mp-nb td { padding: 0; border-top: 1px solid rgba(255,255,255,.07); height: 46px; }
.mp-nb td.sec { height: 30px; font-size: 12px; font-weight: 700; letter-spacing: 1.8px; text-transform: uppercase; color: var(--gold); padding-top: 8px; border-top: 0; }
.mp-nb td.nm { font-size: 13px; font-weight: 600; }
.mp-nb td.nm > div { display: flex; align-items: center; gap: 6px; }
.mp-nb td.nm small { display: block; font-size: 10px; color: var(--gold); font-weight: 700; letter-spacing: .8px; }
.mp-nb tr.mine td.nm { color: var(--gold); }
.mp-nb tr.solved td.nm { color: #fff; }
.mp-c { width: 100%; height: 46px; border: 0; background: transparent; color: var(--cream); font-size: 19px; font-weight: 800; padding: 0; border-left: 1px solid rgba(255,255,255,.05); }
.mp-c.y { color: #7fe0a4; } .mp-c.n { color: #e58a85; } .mp-c.q { color: var(--gold); }
.mp-c.auto { background: rgba(255,255,255,.04); cursor: default; }
.mp-c.auto.y { background: rgba(127,224,164,.18); color: #7fe0a4; }
.mp-c.auto.n { color: rgba(229,138,133,.55); font-weight: 600; }
.mp-c.auto.g { background: rgba(var(--gold-rgb), .25); color: var(--gold); }
.mp-hist { font-size: 13px; line-height: 1.35; color: var(--mint); display: flex; flex-direction: column; gap: 7px; }
.mp-hist b { color: var(--cream); }
.mp-map { display: flex; justify-content: center; }
.mp-legend { display: flex; flex-direction: column; gap: 8px; }
.mp-legend div { display: flex; align-items: center; gap: 10px; font-size: 14px; }
.mp-legend i { width: 24px; height: 24px; border-radius: 50%; border: 2px solid #fff; display: inline-flex; align-items: center; justify-content: center; font-style: normal; font-weight: 800; color: #101a16; font-size: 12px; flex-shrink: 0; }
`;
function ensureCss() { if (!document.getElementById('my-play-css')) document.head.append(el('style', { id: 'my-play-css' }, css)); }

const S = { tab: 'turn', sel: null, sus: null, wep: null, acc: false, accPick: {}, accSure: false, show: null, gid: null, marks: {}, needKey: null, shownN: 0, seq: null };
let last = null;
const redraw = () => last && render(last.app, last.v, last.ctx);
const mkey = (v, me) => `mystery:${v.gid}:${me}`;
function loadMarks(v, me) {
  if (S.gid === v.gid) return;
  S.gid = v.gid; S.sel = S.sus = S.wep = null; S.acc = S.accSure = false; S.accPick = {}; S.show = null; S.tab = 'turn'; S.needKey = null; S.shownN = 0;
  try { S.marks = JSON.parse(localStorage.getItem(mkey(v, me)) || '{}'); } catch { S.marks = {}; }
}
function saveMarks(v, me) { try { localStorage.setItem(mkey(v, me), JSON.stringify(S.marks)); } catch {} }

// What the notebook can work out by itself.
function autoNotes(v, me) {
  const owner = {}, no = {}, env = {};
  for (const c of v.hand) owner[c] = me;
  for (const s of v.shown) owner[s.card] = s.from;
  for (const h of v.hist) for (const p of h.passed) for (const c of [h.suspect, h.weapon, h.room]) no[`${c}|${p}`] = true;
  for (const cat of [v.cast.suspects, v.cast.weapons, v.cast.rooms]) { const un = cat.filter(x => !owner[x.id]); if (un.length === 1) env[un[0].id] = true; }
  return { owner, no, env };
}

function notebook(v, me, nm, colors) {
  const cast = v.cast, A = autoNotes(v, me), others = v.order.filter(id => id !== me);
  const cols = [...others, 'env'];
  const cw = Math.min(40, Math.floor(228 / cols.length));
  const head = el('tr', {}, el('th', { style: { textAlign: 'left' } }),
    cols.map(c => c === 'env' ? el('th', { style: { width: cw + 'px' } }, el('i', { style: { background: 'var(--gold)' } }, '?'), el('span', { class: 'nm' }, 'Case'))
      : el('th', { style: { width: cw + 'px' } }, el('i', { style: { background: colors.get(c) } }, initial(cast, v.suspectOf[c])), el('span', { class: 'nm' }, nm(c).slice(0, 6)))));
  const rows = [];
  for (const [title, list] of [['Suspects', cast.suspects], ['Weapons', cast.weapons], ['Rooms', cast.rooms]]) {
    rows.push(el('tr', {}, el('td', { class: 'sec', colspan: String(cols.length + 1) }, title)));
    for (const c of list) {
      const own = A.owner[c.id];
      rows.push(el('tr', { class: `${own === me ? 'mine' : ''}${A.env[c.id] ? ' solved' : ''}` },
        el('td', { class: 'nm' }, el('div', {}, art(cast, c.id, 26), el('span', {}, c.short, own === me ? el('small', {}, 'YOURS') : A.env[c.id] ? el('small', {}, 'MUST BE IT') : null))),
        cols.map(col => {
          const k = `${c.id}|${col}`;
          let auto = null;
          if (col === 'env') auto = own ? ['n', '✗'] : A.env[c.id] ? ['y g', '✓'] : null;
          else if (own === col) auto = ['y', '✓'];
          else if (own) auto = ['n', '✗'];
          else if (A.no[k]) auto = ['n', '✗'];
          if (auto) return el('td', {}, el('div', { class: `mp-c auto ${auto[0]}`, style: { display: 'flex', alignItems: 'center', justifyContent: 'center' } }, auto[1]));
          const m = S.marks[k] || '';
          return el('td', {}, el('button', { class: `mp-c ${m}`, 'aria-label': `${c.name}: ${nm(col === 'env' ? me : col)}`, onclick: () => {
            const nx = { '': 'y', y: 'n', n: 'q', q: '' }[m]; if (nx) S.marks[k] = nx; else delete S.marks[k];
            saveMarks(v, me); redraw();
          } }, { y: '✓', n: '✗', q: '?' }[m] || ''));
        })));
    }
  }
  return el('div', { class: 'panel' },
    el('div', { class: 'sub', style: { marginTop: 0, fontSize: '13px' } }, 'Tap a square to mark it: ✓, ✗ or ?. Your cards and the ones shown to you fill in on their own.'),
    el('table', { class: 'mp-nb' }, el('thead', {}, head), el('tbody', {}, rows)));
}

function histList(v, me, nm) {
  if (!v.hist.length) return null;
  const cast = v.cast;
  return el('div', { class: 'panel' }, el('div', { class: 'mp-sec' }, 'Suggestions so far'),
    el('div', { class: 'mp-hist' }, [...v.hist].reverse().map(h => {
      const sh = h.shownBy ? (h.by === me ? `${nm(h.shownBy)} showed you ${cardInfo(cast, v.shown.find(s => s.n === h.n)?.card).short}.` : `${nm(h.shownBy)} showed ${nm(h.by)} a card.`) : 'Nobody could disprove it.';
      const ps = h.passed.length ? ` No match: ${h.passed.map(nm).join(', ')}.` : '';
      return el('div', {}, el('b', {}, h.by === me ? 'You' : nm(h.by)), `: ${cardInfo(cast, h.suspect).short}, ${cardInfo(cast, h.weapon).short}, ${cardInfo(cast, h.room).short}. `, sh, ps);
    })));
}

const grid = (cast, ids, cur, onPick, cols = 3) => el('div', { class: `mp-grid c${cols}` }, ids.map(id =>
  el('button', { class: `mp-opt${cur === id ? ' on' : ''}`, onclick: () => onPick(id) }, art(cast, id, 38), cardInfo(cast, id).short)));

export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  const P = ctx.players, cast = v.cast, me = ctx.pid;
  const nm = id => P.get(id)?.name || '?';
  const colors = new Map(v.order.map(id => [id, P.get(id)?.color || '#999']));
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Manor Mystery'), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.finished ? 'Case closed' : `${nm(v.current)}'s turn`));
  const sus = (id) => cardInfo(cast, id);
  const roomName = (id) => cardInfo(cast, id).name;
  const cellPx = Math.floor((Math.min(window.innerWidth || 390, 520) - 34) / 19);
  const mapNode = (opts = {}) => el('div', { class: 'mp-map' }, board(v, cellPx, { colors, scale: 1.5, ...opts }));
  const legend = el('div', { class: 'panel' }, el('div', { class: 'mp-legend' }, v.order.map(id => el('div', {},
    el('i', { style: { background: colors.get(id) } }, initial(cast, v.suspectOf[id])), el('span', {}, `${nm(id)}${id === me ? ' (you)' : ''} · ${sus(v.suspectOf[id]).short} · ${roomName(v.pawns[v.suspectOf[id]]) || 'corridor'}`))), el('div', { style: { color: 'var(--gold)' } }, '⇄ Corner rooms have secret passages.')));
  const tabs = (need) => el('div', { class: 'mp-tabs' }, [['turn', 'Turn'], ['book', 'Notebook'], ['map', 'Map']].map(([k, t]) => el('button', { class: `mp-tab${S.tab === k ? ' on' : ''}`, onclick: () => { S.tab = k; redraw(); } }, t, k === 'turn' && need && S.tab !== 'turn' ? el('span', { class: 'nd' }) : null)));

  if (!v.order.includes(me)) {
    put(app, header, el('div', { class: 'spect' }, "You're watching. Follow along on the TV."), mapNode(), legend); return;
  }
  loadMarks(v, me);

  if (v.finished) {
    const r = v.results.find(x => x.id === me), t = (id) => el('div', { class: 'mp-opt wide', style: { cursor: 'default' } }, art(cast, id, 40), cardInfo(cast, id).name);
    if (S.seq !== v.seq) { S.seq = v.seq; r?.win ? sfx.chime() : sfx.chime(false); }
    put(app, header,
      el('div', {}, el('h1', {}, r?.win ? 'You cracked the case!' : (v.resultTitle || 'Case closed')), el('div', { class: 'sub' }, v.resultNote)),
      el('div', { class: 'panel' }, el('div', { class: 'mp-sec' }, 'The case file'), t(v.solution.suspect), t(v.solution.weapon), t(v.solution.room)),
      el('div', { class: 'panel' }, v.results.map((x, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
        el('span', { class: 'swatch', style: { background: colors.get(x.id) } }), el('span', {}, nm(x.id)), el('b', { style: { marginLeft: 'auto', fontSize: '13px' } }, x.label)))),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'mystery', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const mine = v.current === me && !v.elim[me];
  const disprove = !!v.options;
  const need = disprove || (mine && v.phase !== 'disprove');
  // pull the player to the Turn tab when something needs them
  const nk = `${v.phase}|${v.current}|${v.options ? v.options.join() : ''}|${need}`;
  if (need && S.needKey !== nk) { if (S.needKey !== null) { S.tab = 'turn'; try { navigator.vibrate?.([70, 40, 70]); } catch {} sfx.chime(); } S.sel = null; S.show = null; }
  if (!need && S.needKey !== nk) { S.sel = null; }
  S.needKey = nk;
  if (v.shown.length > S.shownN) { if (S.shownN || S.seq !== null) { sfx.flip(); try { navigator.vibrate?.(40); } catch {} } S.shownN = v.shown.length; }
  S.seq = v.seq;

  const me_s = sus(v.mySuspect);
  const meCard = el('div', { class: 'panel' }, el('div', { class: 'mp-me' }, art(cast, v.mySuspect, 54), el('div', {}, el('b', {}, `You are ${me_s.name}`), el('span', {}, `${me_s.role} · ${v.hand.length} cards in your hand`))),
    el('div', { class: 'mp-hand' }, v.hand.map(c => el('span', { class: 'mp-chip' }, art(cast, c, 24), cardInfo(cast, c).short))));
  const logItems = v.log.filter(e => e.kind !== 'end').slice(0, 4);
  const log = logItems.length ? el('div', { class: 'panel' }, el('div', { class: 'mp-log' }, logItems.map(e => el('div', {}, evText(e, nm, cast))))) : null;
  const lastShown = v.shown.length ? v.shown[v.shown.length - 1] : null;
  const gotNode = lastShown && v.hist[v.hist.length - 1]?.n === lastShown.n && v.phase === 'after' && mine
    ? el('div', { class: 'mp-got' }, art(cast, lastShown.card, 46), el('div', {}, el('b', {}, cardInfo(cast, lastShown.card).name), `${nm(lastShown.from)} showed you this card.`)) : null;

  let main = [];
  const send = (a) => { S.sel = null; ctx.act(a).catch(() => {}); };
  const accuseBtn = el('button', { class: 'btn ghost wide', style: { height: '50px' }, onclick: () => { S.acc = true; S.accSure = false; redraw(); } }, 'Make an accusation');

  if (S.acc && mine) {
    const ap = S.accPick, ok = ap.s && ap.w && ap.r;
    main = [el('div', {}, el('h1', {}, 'Accusation'), el('div', { class: 'sub' }, 'Name the culprit, the weapon and the room.')),
      el('div', { class: 'mp-warn' }, 'Get it wrong and you are out of the chase. You will still have to disprove other detectives.'),
      el('div', { class: 'mp-sec' }, 'Who'), grid(cast, cast.suspects.map(x => x.id), ap.s, id => { ap.s = id; S.accSure = false; redraw(); }),
      el('div', { class: 'mp-sec' }, 'With what'), grid(cast, cast.weapons.map(x => x.id), ap.w, id => { ap.w = id; S.accSure = false; redraw(); }),
      el('div', { class: 'mp-sec' }, 'Where'), grid(cast, cast.rooms.map(x => x.id), ap.r, id => { ap.r = id; S.accSure = false; redraw(); }),
      !S.accSure ? el('button', { class: 'btn wide mp-big', disabled: !ok, onclick: () => { S.accSure = true; redraw(); } }, ok ? 'Accuse…' : 'Pick all three')
        : el('div', { class: 'mp-warn' }, `${sus(ap.s).name}, ${cardInfo(cast, ap.w).name}, ${roomName(ap.r)}. Final answer?`,
          el('button', { class: 'btn wide mp-big', style: { marginTop: '10px' }, onclick: () => { const a = { type: 'accuse', suspect: ap.s, weapon: ap.w, room: ap.r }; S.acc = false; S.accPick = {}; S.accSure = false; send(a); } }, 'Yes, accuse!')),
      el('button', { class: 'btn ghost wide', style: { height: '50px' }, onclick: () => { S.acc = false; S.accSure = false; redraw(); } }, 'Not yet')];
  } else if (disprove) {
    const pe = v.pend, pick = S.show && v.options.includes(S.show) ? S.show : null;
    main = [el('div', {}, el('h1', {}, 'Show a card'), el('div', { class: 'sub' }, `${nm(pe.by)} suggests ${sus(pe.suspect).name} with the ${cardInfo(cast, pe.weapon).name} in the ${roomName(pe.room)}. You hold more than one of these. Pick one to show ${nm(pe.by)} in private.`)),
      el('div', { class: 'mp-grid c2' }, v.options.map(c => el('button', { class: `mp-opt wide${pick === c ? ' on' : ''}`, onclick: () => { S.show = c; redraw(); } }, art(cast, c, 40), cardInfo(cast, c).name))),
      el('button', { class: 'btn wide mp-big', disabled: !pick, onclick: () => { const c = pick; S.show = null; send({ type: 'show', card: c }); } }, pick ? `Show ${cardInfo(cast, pick).short} to ${nm(pe.by)}` : 'Pick a card')];
  } else if (mine) {
    const pos = v.pawns[v.mySuspect], inRoom = v.board.rooms.find(r => r.id === pos);
    if (v.phase === 'start') {
      main = [el('div', {}, el('h1', {}, 'Your turn'), el('div', { class: 'sub' }, inRoom ? `You are in the ${inRoom.name}.` : 'You are in the corridors.')),
        v.pulled && inRoom ? el('div', { class: 'mp-warn', style: { background: 'rgba(var(--gold-rgb), .14)', borderColor: 'rgba(var(--gold-rgb), .5)', color: 'var(--cream)' } }, `You were called into the ${inRoom.name}. You can question everyone from right here, or roll and walk on.`) : null,
        el('button', { class: 'btn wide mp-big', onclick: () => send({ type: 'roll' }) }, 'Roll the dice'),
        v.pulled && inRoom ? el('button', { class: 'btn ghost wide', style: { height: '54px' }, onclick: () => { S.tab = 'turn'; S.sug = true; redraw(); } }, 'Suggest from here') : null,
        v.pulled && inRoom && S.sug ? sugPanel(cast, inRoom, send, true) : null,
        inRoom?.passage ? el('button', { class: 'btn ghost wide', style: { height: '54px' }, onclick: () => send({ type: 'passage' }) }, `Secret passage to the ${roomName(inRoom.passage)}`) : null,
        accuseBtn];
    } else if (v.phase === 'move') {
      const sum = v.dice[0] + v.dice[1], sel = S.sel && v.reach.includes(S.sel) ? S.sel : null;
      const rooms = v.reach.filter(n => v.board.rooms.some(r => r.id === n));
      main = [el('div', { class: 'mp-dice' }, v.dice.map(d => el('div', { class: 'die my-die' }, dieFace(d))), el('span', { class: 'sum' }, `= ${sum}`)),
        el('div', { class: 'sub', style: { marginTop: 0 } }, 'Tap a glowing square or room on the map, then confirm.'),
        rooms.length ? el('div', { class: 'mp-grid c2' }, rooms.map(n => el('button', { class: `mp-opt wide${sel === n ? ' on' : ''}`, onclick: () => { S.sel = n; redraw(); } }, art(cast, n, 34), roomName(n)))) : null,
        mapNode({ reach: v.reach, sel, pick: (n) => { S.sel = n; redraw(); } }),
        el('button', { class: 'btn wide mp-big', disabled: !sel, onclick: () => send({ type: 'move', to: sel }) }, sel ? (v.board.rooms.some(r => r.id === sel) ? `Go to the ${roomName(sel)}` : 'Move here') : 'Pick where to go'),
        el('button', { class: 'btn ghost wide', style: { height: '48px' }, onclick: () => send({ type: 'end' }) }, 'Stay put and end turn'), accuseBtn];
    } else if (v.phase === 'suggest') {
      main = [el('div', {}, el('h1', {}, `The ${inRoom.name}`), el('div', { class: 'sub' }, 'Make a suggestion. The suspect you name is called into this room.')),
        sugPanel(cast, inRoom, send, false),
        el('button', { class: 'btn ghost wide', style: { height: '50px' }, onclick: () => send({ type: 'end' }) }, 'Skip and end turn'), accuseBtn];
    } else {
      main = [el('div', {}, el('h1', {}, 'Questioning done'), el('div', { class: 'sub' }, 'Check your notebook. Sure of the answer? Accuse. Otherwise end your turn.')), gotNode,
        el('button', { class: 'btn wide mp-big', onclick: () => send({ type: 'end' }) }, 'End turn'), accuseBtn];
    }
  } else {
    const waitMsg = v.elim[me] ? 'You are out of the chase, but you still help disprove suggestions.'
      : v.phase === 'disprove' ? (v.pend.who && v.pend.who !== me ? `${nm(v.pend.who)} is choosing a card to show ${nm(v.pend.by)}…` : `${nm(v.pend.by)} is waiting for an answer…`)
      : `${nm(v.current)} is taking a turn…`;
    main = [el('div', {}, el('div', { class: 'mp-status' }, waitMsg), el('div', { class: 'sub' }, 'Watch the TV, and keep your notebook up to date.')), log];
  }

  const body = S.tab === 'book' ? [notebook(v, me, nm, colors), histList(v, me, nm)]
    : S.tab === 'map' ? [mapNode(), legend]
    : [meCard, ...main];
  put(app, header, tabs(need), body);
}

function sugPanel(cast, room, send, pulled) {
  const ready = S.sus && S.wep;
  return el('div', { class: 'panel' },
    el('div', { class: 'mp-sec' }, 'Who did it?'), grid(cast, cast.suspects.map(x => x.id), S.sus, id => { S.sus = id; redraw(); }),
    el('div', { class: 'mp-sec' }, 'With what?'), grid(cast, cast.weapons.map(x => x.id), S.wep, id => { S.wep = id; redraw(); }),
    el('button', { class: 'btn wide mp-big', disabled: !ready, onclick: () => { const a = { type: 'suggest', suspect: S.sus, weapon: S.wep }; S.sus = S.wep = null; S.sug = false; send(a); } },
      ready ? `Suggest ${cardInfo(cast, S.sus).short} with the ${cardInfo(cast, S.wep).short}` : 'Pick a suspect and a weapon'));
}
