// Manor Mystery — phone: a detective notebook, your turn controls, and the map.
import { el, put, sfx, dieFace } from '../net.js';
import { CSS, art, board, cardInfo, evText, initial } from './mystery-common.js';

const css = CSS + `
.mp-root .bar .eyebrow { color: var(--gold); }
.mp-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; background: rgba(0,0,0,.25); padding: 4px; border-radius: 14px; flex-shrink: 0; }
.mp-tab { height: 40px; border: 0; border-radius: 11px; background: transparent; color: var(--mint); font-weight: 700; font-size: 15px; position: relative; }
.mp-tab.on { background: var(--cream); color: var(--ink); }
.mp-tab .nd { position: absolute; top: 6px; right: 10px; width: 10px; height: 10px; border-radius: 50%; background: var(--gold); box-shadow: 0 0 0 2px rgba(0,0,0,.35); }
.mp-body { flex: 1 1 0; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; }
.mp-body > * { flex-shrink: 0; }
.mp-h { font-family: var(--serif); font-size: 22px; font-weight: 700; line-height: 1.15; }
.mp-note { font-size: 13px; color: var(--mint); line-height: 1.3; }
.mp-card { background: var(--panel); border-radius: 14px; padding: 8px 10px; box-shadow: inset 0 0 0 1px var(--line); display: flex; flex-direction: column; gap: 6px; }
.mp-me { display: flex; gap: 10px; align-items: center; }
.mp-me > div { min-width: 0; }
.mp-me b { font-family: var(--serif); font-size: 17px; display: block; }
.mp-me span.r { font-size: 13px; color: var(--mint); display: block; }
.mp-hand { display: flex; flex-wrap: wrap; gap: 5px; }
.mp-chip { display: inline-flex; align-items: center; gap: 5px; background: rgba(0,0,0,.25); border-radius: 999px; padding: 3px 9px 3px 3px; font-size: 13px; font-weight: 600; }
.mp-dice { display: flex; gap: 8px; align-items: center; }
.mp-dice .my-die { width: 40px; height: 40px; border-radius: 9px; box-shadow: 0 3px 0 #c9b893; border-width: 2px; flex-shrink: 0; }
.mp-dice .sum { font-family: var(--serif); font-size: 24px; font-weight: 700; color: var(--gold); white-space: nowrap; }
.mp-dice .mp-note { flex: 1; min-width: 0; }
.mp-grid { display: grid; gap: 6px; }
.mp-grid.c3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.mp-opt { display: flex; align-items: center; gap: 6px; border: 2px solid transparent; background: rgba(255,255,255,.07); color: var(--cream); border-radius: 12px; padding: 3px 5px; min-height: 44px; font-size: 13px; font-weight: 600; line-height: 1.15; text-align: left; min-width: 0; }
.mp-opt.on { border-color: var(--gold); background: rgba(var(--gold-rgb), .2); }
.mp-opt.wide { padding: 6px 12px; font-size: 16px; gap: 10px; min-height: 54px; }
.mp-sec { font-size: 13px; font-weight: 700; letter-spacing: 1.6px; text-transform: uppercase; color: var(--gold); }
.mp-big { min-height: 48px; height: 48px; font-size: 17px; flex-shrink: 0; padding: 0 10px !important; }
.mp-row { display: flex; gap: 8px; }
.mp-row > button { flex: 1; min-width: 0; min-height: 44px; font-size: 14px; line-height: 1.15; padding: 4px 8px !important; }
.mp-warn { background: rgba(200,70,70,.16); border: 1px solid rgba(220,100,100,.45); color: #f6cfc9; border-radius: 12px; padding: 7px 10px; font-size: 13px; line-height: 1.3; }
.mp-warn.gold { background: rgba(var(--gold-rgb), .14); border-color: rgba(var(--gold-rgb), .5); color: var(--cream); }
.mp-steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.mp-step { min-height: 46px; border: 2px solid var(--line); border-radius: 12px; background: rgba(0,0,0,.25); color: var(--mint); font-size: 13px; font-weight: 700; line-height: 1.15; padding: 3px; }
.mp-step b { display: block; color: var(--cream); font-size: 13px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.mp-step.on { border-color: var(--gold); }
.mp-got { background: var(--cream); color: var(--ink); border-radius: 14px; padding: 8px 12px; display: flex; align-items: center; gap: 12px; font-size: 14px; line-height: 1.3; }
.mp-got b { font-family: var(--serif); font-size: 17px; display: block; }
.mp-log { display: flex; flex-direction: column; gap: 4px; font-size: 13px; line-height: 1.3; color: var(--mint); }
.mp-log div:first-child { color: var(--cream); }
.mp-sub { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
.mp-sub button { height: 38px; border: 0; border-radius: 10px; background: rgba(0,0,0,.25); color: var(--mint); font-weight: 700; font-size: 13px; padding: 0; }
.mp-sub button.on { background: var(--gold); color: #241a05; }
.mp-nbwrap { background: var(--panel); border-radius: 14px; padding: 4px 6px; }
.mp-nb { width: 100%; border-collapse: collapse; table-layout: fixed; }
.mp-nb th { font-size: 13px; font-weight: 700; color: var(--mint); padding: 0 0 2px; }
.mp-nb th i { display: flex; width: 22px; height: 22px; border-radius: 50%; margin: 0 auto; align-items: center; justify-content: center; border: 2px solid #fff; color: #101a16; font-style: normal; font-weight: 800; font-size: 13px; font-family: var(--serif); }
.mp-nb th .nm { display: block; overflow: hidden; white-space: nowrap; }
.mp-nb td { padding: 0; border-top: 1px solid rgba(255,255,255,.07); height: 36px; }
.mp-nb td.nm { font-size: 13px; font-weight: 600; }
.mp-nb td.nm > div { display: flex; align-items: center; gap: 6px; }
.mp-nb td.nm span:last-child { min-width: 0; line-height: 1.1; }
.mp-nb tr.mine td.nm { color: var(--gold); }
.mp-nb tr.solved td.nm { color: #fff; font-weight: 800; }
.mp-c { display: block; width: 100%; height: 35px; border: 0; background: transparent; color: var(--cream); font-size: 18px; font-weight: 800; padding: 0; border-left: 1px solid rgba(255,255,255,.05); }
.mp-c.y { color: #7fe0a4; } .mp-c.n { color: #e58a85; } .mp-c.q { color: var(--gold); }
.mp-c.auto { background: rgba(255,255,255,.04); cursor: default; }
.mp-c.auto.y { background: rgba(127,224,164,.18); color: #7fe0a4; }
.mp-c.auto.n { color: rgba(229,138,133,.55); font-weight: 600; }
.mp-c.auto.g { background: rgba(var(--gold-rgb), .25); color: var(--gold); }
.mp-hist { font-size: 13px; line-height: 1.35; color: var(--mint); display: flex; flex-direction: column; gap: 7px; }
.mp-hist b { color: var(--cream); }
.mp-map { display: flex; justify-content: center; padding: 7px 0; }
.mp-legend { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 10px; }
.mp-legend div { display: flex; align-items: center; gap: 7px; font-size: 13px; line-height: 1.2; min-width: 0; }
.mp-legend div span { min-width: 0; }
.mp-legend i { width: 22px; height: 22px; border-radius: 50%; border: 2px solid #fff; display: inline-flex; align-items: center; justify-content: center; font-style: normal; font-weight: 800; color: #101a16; font-size: 13px; flex-shrink: 0; }
`;
function ensureCss() { if (!document.getElementById('my-play-css')) document.head.append(el('style', { id: 'my-play-css' }, css)); }

const S = { tab: 'turn', book: 'suspects', step: 's', scroll: {}, sel: null, sus: null, wep: null, acc: false, accPick: {}, accSure: false, show: null, gid: null, marks: {}, needKey: null, shownN: 0, seq: null };
let last = null;
const redraw = () => last && render(last.app, last.v, last.ctx);
const mkey = (v, me) => `mystery:${v.gid}:${me}`;
function loadMarks(v, me) {
  if (S.gid === v.gid) return;
  S.gid = v.gid; S.sel = S.sus = S.wep = null; S.acc = S.accSure = S.sug = false; S.accPick = {}; S.step = 's'; S.book = 'suspects'; S.scroll = {}; S.show = null; S.tab = 'turn'; S.needKey = null; S.shownN = 0;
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
  const cw = Math.min(44, Math.floor(216 / cols.length));
  const head = el('tr', {}, el('th', { style: { textAlign: 'left' } }),
    cols.map(c => c === 'env' ? el('th', { style: { width: cw + 'px' } }, el('i', { style: { background: 'var(--gold)' } }, '?'), el('span', { class: 'nm' }, 'Case'))
      : el('th', { style: { width: cw + 'px' } }, el('i', { style: { background: colors.get(c) } }, initial(cast, v.suspectOf[c])), el('span', { class: 'nm' }, nm(c).slice(0, 4)))));
  const rows = [];
  for (const list of [cast[S.book]]) {
    for (const c of list) {
      const own = A.owner[c.id];
      rows.push(el('tr', { class: `${own === me ? 'mine' : ''}${A.env[c.id] ? ' solved' : ''}` },
        el('td', { class: 'nm' }, el('div', {}, art(cast, c.id, 24), el('span', {}, c.short))),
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
            saveMarks(v, me); sfx.play('pencil'); redraw();
          } }, { y: '✓', n: '✗', q: '?' }[m] || ''));
        })));
    }
  }
  return el('div', { class: 'mp-nbwrap' }, el('table', { class: 'mp-nb' }, el('thead', {}, head), el('tbody', {}, rows)));
}

function histList(v, me, nm) {
  if (!v.hist.length) return el('div', { class: 'mp-note' }, 'No suggestions yet. Every one made at the table is listed here.');
  const cast = v.cast;
  return el('div', { class: 'mp-card' },
    el('div', { class: 'mp-hist' }, [...v.hist].reverse().map(h => {
      const sh = h.shownBy ? (h.by === me ? `${nm(h.shownBy)} showed you ${cardInfo(cast, v.shown.find(s => s.n === h.n)?.card).short}.` : `${nm(h.shownBy)} showed ${nm(h.by)} a card.`) : 'Nobody could disprove it.';
      const ps = h.passed.length ? ` No match: ${h.passed.map(nm).join(', ')}.` : '';
      return el('div', {}, el('b', {}, h.by === me ? 'You' : nm(h.by)), `: ${cardInfo(cast, h.suspect).short}, ${cardInfo(cast, h.weapon).short}, ${cardInfo(cast, h.room).short}. `, sh, ps);
    })));
}

const grid = (cast, ids, cur, onPick, cols = 3) => el('div', { class: `mp-grid c${cols}` }, ids.map(id =>
  el('button', { class: `mp-opt${cur === id ? ' on' : ''}`, onclick: () => { sfx.tick(); onPick(id); } }, art(cast, id, 26), el('span', {}, cardInfo(cast, id).short))));

export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  const P = ctx.players, cast = v.cast, me = ctx.pid;
  const nm = id => P.get(id)?.name || '?';
  const colors = new Map(v.order.map(id => [id, P.get(id)?.color || '#999']));
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Manor Mystery'), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.finished ? 'Case closed' : `${nm(v.current)}'s turn`));
  const sus = (id) => cardInfo(cast, id);
  const roomName = (id) => cardInfo(cast, id).name;
  // As big as the width allows, but never so tall that the move buttons fall off the screen.
  const cellPx = Math.max(11, Math.min(Math.floor((Math.min(window.innerWidth || 390, 700) - 46) / 19), Math.floor(((window.innerHeight || 664) - 298) / 16)));
  const mapNode = (opts = {}) => el('div', { class: 'mp-map' }, board(v, cellPx, { colors, scale: 1.5, ...opts }));
  const roomAt = (pos) => v.board.rooms.find(r => r.id === pos)?.name || 'Corridor';
  const legend = el('div', { class: 'mp-card' }, el('div', { class: 'mp-legend' }, v.order.map(id => el('div', {},
    el('i', { style: { background: colors.get(id) } }, initial(cast, v.suspectOf[id])), el('span', {}, el('b', {}, id === me ? 'You' : nm(id)), `, ${roomAt(v.pawns[v.suspectOf[id]])}`)))),
    el('div', { class: 'mp-note' }, 'Corner rooms have secret passages.'));
  const tabs = (need) => el('div', { class: 'mp-tabs' }, [['turn', 'Turn'], ['book', 'Notebook'], ['map', 'Map']].map(([k, t]) => el('button', { class: `mp-tab${S.tab === k ? ' on' : ''}`, onclick: () => { S.tab = k; sfx.play('paper'); redraw(); } }, t, k === 'turn' && need && S.tab !== 'turn' ? el('span', { class: 'nd' }) : null)));
  // One screen: header, tabs and a body that only scrolls inside itself if something really can't fit.
  const screen = (key, ...kids) => {
    const old = app.querySelector('.mp-body'); if (old) S.scroll[old.dataset.k] = old.scrollTop;
    const body = el('div', { class: 'mp-body', 'data-k': key }, kids.shift());
    put(app, el('div', { class: 'onescreen mp-root' }, header, ...kids, body));
    ctx.shell?.(); // the ? and menu buttons go back in after a redraw of our own
    body.scrollTop = S.scroll[key] || 0;
  };

  if (!v.order.includes(me)) {
    screen('spect', [el('div', { class: 'mp-note' }, "You're watching. Follow along on the TV."), mapNode(), legend]); return;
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
  if (need && S.needKey !== nk) { if (S.needKey !== null) { S.tab = 'turn'; try { navigator.vibrate?.([70, 40, 70]); } catch {} sfx.chime(); } S.sel = null; S.show = null; S.sug = false; }
  if (!need && S.needKey !== nk) { S.sel = null; }
  S.needKey = nk;
  if (v.shown.length > S.shownN) { if (S.shownN || S.seq !== null) { sfx.flip(); try { navigator.vibrate?.(40); } catch {} } S.shownN = v.shown.length; }
  S.seq = v.seq;

  const me_s = sus(v.mySuspect);
  const meCard = el('div', { class: 'mp-card' }, el('div', { class: 'mp-me' }, art(cast, v.mySuspect, 40), el('div', {}, el('b', {}, `You are ${me_s.short}`), el('span', { class: 'r' }, me_s.role))),
    el('div', { class: 'mp-hand' }, v.hand.map(c => el('span', { class: 'mp-chip' }, art(cast, c, 22), cardInfo(cast, c).short))));
  const logItems = v.log.filter(e => e.kind !== 'end').slice(0, 3);
  const log = logItems.length ? el('div', { class: 'mp-card' }, el('div', { class: 'mp-log' }, logItems.map(e => el('div', {}, evText(e, nm, cast))))) : null;
  const lastShown = v.shown.length ? v.shown[v.shown.length - 1] : null;
  const gotNode = lastShown && v.hist[v.hist.length - 1]?.n === lastShown.n && v.phase === 'after' && mine
    ? el('div', { class: 'mp-got' }, art(cast, lastShown.card, 44), el('div', {}, el('b', {}, cardInfo(cast, lastShown.card).name), `${nm(lastShown.from)} showed you this card.`)) : null;

  let main = [], view = 'wait';
  const send = (a) => { S.sel = null; ctx.act(a).catch(() => {}); };
  const ghost = (label, onclick) => el('button', { class: 'btn ghost', onclick }, label);
  const accuse = () => ghost('Accuse…', () => { S.acc = true; S.accSure = false; S.step = 's'; sfx.play('woodKnock'); redraw(); });
  const title = (h, note) => el('div', {}, el('div', { class: 'mp-h' }, h), note ? el('div', { class: 'mp-note' }, note) : null);

  if (S.acc && mine) {
    view = 'acc';
    const ap = S.accPick, ok = ap.s && ap.w && ap.r;
    const steps = [['s', 'Who', cast.suspects], ['w', 'With what', cast.weapons], ['r', 'Where', cast.rooms]];
    const list = steps.find(x => x[0] === S.step)[2];
    main = [title('Accusation', 'Wrong and you are out of the chase.'),
      el('div', { class: 'mp-steps' }, steps.map(([k, t]) => el('button', { class: `mp-step${S.step === k ? ' on' : ''}`, onclick: () => { S.step = k; S.accSure = false; sfx.tick(); redraw(); } }, t, el('b', {}, ap[k] ? cardInfo(cast, ap[k]).short : '?')))),
      !S.accSure ? grid(cast, list.map(x => x.id), ap[S.step], id => { ap[S.step] = id; const next = steps.find(x => !ap[x[0]]); if (next) S.step = next[0]; redraw(); })
        : el('div', { class: 'mp-warn' }, `${sus(ap.s).name}, with the ${cardInfo(cast, ap.w).name}, in the ${roomName(ap.r)}. Final answer?`),
      !S.accSure ? el('button', { class: 'btn wide mp-big', disabled: !ok, onclick: () => { S.accSure = true; sfx.play('woodKnock'); redraw(); } }, ok ? 'Accuse…' : 'Pick all three')
        : el('button', { class: 'btn wide mp-big', onclick: () => { const a = { type: 'accuse', suspect: ap.s, weapon: ap.w, room: ap.r }; S.acc = false; S.accPick = {}; S.accSure = false; sfx.play('gong'); send(a); } }, 'Yes, accuse!'),
      el('div', { class: 'mp-row' }, ghost('Not yet', () => { S.acc = false; S.accSure = false; sfx.tick(); redraw(); }))];
  } else if (disprove) {
    view = 'show';
    const pe = v.pend, pick = S.show && v.options.includes(S.show) ? S.show : null;
    main = [title('Show a card', `${nm(pe.by)} suggests ${sus(pe.suspect).short}, ${cardInfo(cast, pe.weapon).name}, ${roomName(pe.room)}. Show one in private.`),
      ...v.options.map(c => el('button', { class: `mp-opt wide${pick === c ? ' on' : ''}`, onclick: () => { S.show = c; sfx.play('cardSlide'); redraw(); } }, art(cast, c, 40), cardInfo(cast, c).name)),
      el('button', { class: 'btn wide mp-big', disabled: !pick, onclick: () => { const c = pick; S.show = null; sfx.flip(); send({ type: 'show', card: c }); } }, pick ? `Show ${cardInfo(cast, pick).short}` : 'Pick a card')];
  } else if (mine) {
    const pos = v.pawns[v.mySuspect], inRoom = v.board.rooms.find(r => r.id === pos);
    const canPull = v.phase === 'start' && v.pulled && inRoom;
    if (v.phase === 'start' && !(canPull && S.sug)) {
      view = 'start';
      main = [meCard, title('Your turn', inRoom ? `You are in the ${inRoom.name}.` : 'You are in the corridors.'),
        canPull ? el('div', { class: 'mp-warn gold' }, 'You were called in here. Suggest now, or roll and walk on.') : null,
        el('button', { class: 'btn wide mp-big', onclick: () => { sfx.rattle(); send({ type: 'roll' }); } }, 'Roll the dice'),
        el('div', { class: 'mp-row' }, canPull ? ghost('Suggest here', () => { S.sug = true; sfx.tick(); redraw(); }) : null,
          inRoom?.passage ? ghost(`Passage to ${roomName(inRoom.passage)}`, () => { sfx.play('passage'); send({ type: 'passage' }); }) : null,
          accuse())];
    } else if (v.phase === 'move') {
      view = 'move';
      const sum = v.dice[0] + v.dice[1], sel = S.sel && v.reach.includes(S.sel) ? S.sel : null;
      main = [el('div', { class: 'mp-dice' }, v.dice.map(d => el('div', { class: 'die my-die' }, dieFace(d))), el('span', { class: 'sum' }, `= ${sum}`),
          el('div', { class: 'mp-note' }, 'Tap a glowing square or room.')),
        mapNode({ reach: v.reach, sel, pick: (n) => { S.sel = n; sfx.tick(); redraw(); } }),
        el('button', { class: 'btn wide mp-big', disabled: !sel, onclick: () => { sfx.play('steps'); send({ type: 'move', to: sel }); } }, sel ? (v.board.rooms.some(r => r.id === sel) ? `Go to the ${roomName(sel)}` : 'Move here') : 'Pick where to go'),
        el('div', { class: 'mp-row' }, ghost('Stay and end turn', () => { sfx.tick(); send({ type: 'end' }); }), accuse())];
    } else if (v.phase === 'suggest' || canPull) {
      view = 'sug';
      main = [title(`The ${inRoom.name}`, 'Suggest who and what. They are called in here.'),
        ...sugPanel(cast, send),
        el('div', { class: 'mp-row' }, canPull ? ghost('Back', () => { S.sug = false; sfx.tick(); redraw(); }) : ghost('Skip and end turn', () => { sfx.tick(); send({ type: 'end' }); }), accuse())];
    } else {
      view = 'after';
      main = [meCard, title('Questioning done', 'Sure of the answer? Accuse. If not, end your turn.'), gotNode,
        el('button', { class: 'btn wide mp-big', onclick: () => { sfx.tick(); send({ type: 'end' }); } }, 'End turn'), el('div', { class: 'mp-row' }, accuse())];
    }
  } else {
    const waitMsg = v.elim[me] ? 'You are out, but still show cards when asked.'
      : v.phase === 'disprove' ? (v.pend.who && v.pend.who !== me ? `${nm(v.pend.who)} is choosing a card…` : `${nm(v.pend.by)} is waiting for an answer…`)
      : `${nm(v.current)} is taking a turn…`;
    main = [meCard, title(waitMsg), log];
  }

  if (S.tab === 'book') {
    const sub = el('div', { class: 'mp-sub' }, [['suspects', 'Who'], ['weapons', 'Weapon'], ['rooms', 'Room'], ['hist', 'Clues']].map(([k, t]) => el('button', { class: S.book === k ? 'on' : '', onclick: () => { S.book = k; sfx.play('paper'); redraw(); } }, t)));
    screen(`book-${S.book}`, [S.book === 'hist' ? histList(v, me, nm) : notebook(v, me, nm, colors),
      S.book === 'hist' || S.book === 'rooms' ? null : el('div', { class: 'mp-note' }, 'Tap a square: ✓, ✗ or ?')], tabs(need), sub);
  } else if (S.tab === 'map') screen('map', [mapNode(), legend], tabs(need));
  else screen(view, main, tabs(need));
}

function sugPanel(cast, send) {
  const ready = S.sus && S.wep;
  return [grid(cast, cast.suspects.map(x => x.id), S.sus, id => { S.sus = id; redraw(); }),
    grid(cast, cast.weapons.map(x => x.id), S.wep, id => { S.wep = id; redraw(); }),
    el('button', { class: 'btn wide mp-big', disabled: !ready, onclick: () => { const a = { type: 'suggest', suspect: S.sus, weapon: S.wep }; S.sus = S.wep = null; S.sug = false; sfx.play('bell'); send(a); } },
      ready ? `Suggest ${cardInfo(cast, S.sus).short}, ${cardInfo(cast, S.wep).short}` : 'Pick a suspect and a weapon')];
}
