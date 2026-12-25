// Life Path — phone: flick the wheel, watch your car move and the event card, make the choices.
// The same playback queue as the TV (lifepath-flow.js): spin, move, card; actions unlock when it is your turn and the show is over.
import { el, sfx } from '../net.js';
import { CSS, money, icon, makeWheel, pegs, careerCard, houseCard, tallyTable } from './lifepath-common.js';
import { createFlow, STEP_MS } from './lifepath-flow.js';

const css = CSS + `
.lpp-root { display: flex; flex-direction: column; gap: 8px; }
.lpp-head { flex-shrink: 0; }
.lpp-status { font-family: var(--serif); font-size: 24px; font-weight: 800; text-align: center; line-height: 29px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 2px 0 rgba(0,0,0,.25); }
.lpp-sub { height: 18px; line-height: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 14px; color: var(--mint); text-align: center; }
.lpp-spin { flex: 1 1 0; min-height: 0; max-height: 340px; display: flex; justify-content: center; touch-action: none; padding-top: 6px; overflow: hidden; }
.lpp-spin .lp-wheel { height: 100% !important; width: auto !important; aspect-ratio: 1; touch-action: none; cursor: pointer; }
.lpp-main { flex: 1 1 0; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; align-items: stretch; padding: 2px 2px 5px; }
.lpp-main > * { flex-shrink: 0; }
.lpp-main > :first-child { margin-top: auto; } .lpp-main > :last-child { margin-bottom: auto; }
.lpp-root.wheel .lpp-main { flex: 0 0 auto; }
.lpp-root > :last-child { margin-top: auto; }
.lpp-big { font-size: 20px; padding: 8px 18px; width: 100%; min-height: 50px; margin: 0; }
.lpp-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.lpp-pair .lp-card { padding: 8px 10px; gap: 2px; min-height: 0; justify-content: flex-start; }
.lpp-pair .lp-card .nm { font-size: 17px; } .lpp-pair .lp-card .big { font-size: 24px; } .lpp-pair .lp-card .sub { font-size: 13px; line-height: 1.25; }
.lpp-me { flex-shrink: 0; background: #fffaf0; color: #1d4f87; border: 3px solid #bfe0ff; border-radius: 14px; padding: 6px 10px; box-shadow: 0 4px 0 rgba(0,0,0,.22); display: flex; flex-direction: column; gap: 1px; margin-bottom: 4px; }
.lpp-me .top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.lpp-me .cash { font-family: var(--serif); font-size: 30px; font-weight: 800; line-height: 34px; white-space: nowrap; color: #1f7a4b; font-variant-numeric: tabular-nums; }
.lpp-me .line { font-size: 13px; line-height: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lpp-me .debt { color: #c9472f; font-weight: 700; }
.lpp-me .delta { font-size: 16px; margin-left: 8px; } .lpp-me .delta.up { color: #1f7a4b; } .lpp-me .delta.down { color: #c9472f; }
.lpp-loans { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 5px; }
.lpp-loans .btn { font-size: 14px; padding: 4px 6px; min-height: 40px; margin: 0; }
.lpp-nums { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
.lpp-nums .btn { padding: 0; min-height: 44px; font-size: 22px; margin: 0; }
.lpp-vs { display: flex; flex-direction: column; gap: 6px; }
.lpp-rank { display: flex; align-items: center; gap: 10px; background: var(--panel); border-radius: 14px; padding: 10px 14px; font-weight: 700; font-size: 17px; }
.lpp-rank.win { background: var(--cream); color: var(--ink); }
.lpp-rank .sc { margin-left: auto; font-family: var(--serif); font-weight: 800; }
.lpp-scroll { overflow-x: auto; background: var(--panel); border-radius: 14px; padding: 6px; }
.lpp-scroll .lp-tally { font-size: 14px; } .lpp-scroll .lp-tally th, .lpp-scroll .lp-tally td { padding: 6px 4px; } .lpp-scroll .lp-tally th:first-child, .lpp-scroll .lp-tally td:first-child { white-space: normal; width: 26%; line-height: 1.15; } .lpp-scroll .lp-tally tr.total td { font-size: 16px; }
.lpp-road { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6px; padding: 8px 6px; background: var(--panel); border-radius: 16px; }
.lpp-road i { width: 18px; height: 18px; border-radius: 50%; background: rgba(255,255,255,.14); display: inline-block; transition: background .2s, transform .2s; }
.lpp-road i.on { background: var(--gold); transform: scale(1.15); }
.lpp-road i.here { background: #fff; transform: scale(1.4); box-shadow: 0 0 0 3px var(--gold); }
.lpp-road i.pay { background: #3fae6a; }
.lpp-bigspin { font-family: var(--serif); font-size: 44px; font-weight: 800; line-height: 1; text-align: center; animation: lppop2 .4s ease-out both; }
@keyframes lppop2 { from { opacity: 0; transform: scale(.5); } to { opacity: 1; transform: none; } }
.lpp-card { background: #fffaf0; color: var(--ink); border: 3px solid #1d4f87; border-top-width: 10px; border-radius: 16px; padding: 8px 12px; display: flex; flex-direction: column; gap: 4px; animation: lppop2 .45s ease-out both; }
.lpp-card.g { border-top-color: #2f9e68; } .lpp-card.b { border-top-color: #d9573f; }
.lpp-card .who { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 700; color: var(--ink-soft); letter-spacing: .6px; text-transform: uppercase; }
.lpp-card .ico { width: 28px; height: 28px; border-radius: 50%; background: #ff8a5c; color: #fff; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.lpp-card h3 { margin: 0; font-family: var(--serif); font-size: 20px; line-height: 1.15; }
.lpp-card p { margin: 0; font-size: 15px; line-height: 1.3; }
.lpp-chips { display: flex; gap: 8px; flex-wrap: wrap; }
.lpp-chip { font-family: var(--serif); font-weight: 800; font-size: 20px; padding: 1px 12px; border-radius: 999px; color: #fff; }
.lpp-chip.up { background: #1f7a4b; } .lpp-chip.down { background: #b3361f; }
.lpp-wait { text-align: center; color: var(--mint); font-size: 14px; font-weight: 700; }
.lpp-spinbtn { font-size: 30px; min-height: 60px; border-radius: 26px; animation: lppulse2 1.1s ease-in-out infinite; }
@keyframes lppulse2 { 50% { transform: scale(1.03); } }
`;
function ensureCss() { if (!document.getElementById('lp-play-css')) document.head.append(el('style', { id: 'lp-play-css' }, css)); }
const S = { wheel: makeWheel(250), cardKey: null, busy: false, flow: null, app: null, ctx: null, shell: null, spun: null, step: null, chips: null, reveal: true, q: null };
const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* ignore */ } };

function diff(a, b, id) {
  const x = a.players[id], y = b.players[id], out = [];
  if (!x || !y) return out;
  if (y.cash !== x.cash) out.push({ t: (y.cash > x.cash ? '+' : '-') + money(Math.abs(y.cash - x.cash)).replace('-', ''), up: y.cash > x.cash, cash: true });
  if (y.kids !== x.kids) out.push({ t: `${y.kids > x.kids ? '+' : '-'}${Math.abs(y.kids - x.kids)} kid${Math.abs(y.kids - x.kids) > 1 ? 's' : ''}`, up: y.kids > x.kids });
  if (y.mem !== x.mem) out.push({ t: `${y.mem > x.mem ? '+' : '-'}${Math.abs(y.mem - x.mem)} memor${Math.abs(y.mem - x.mem) > 1 ? 'ies' : 'y'}`, up: y.mem > x.mem });
  return out;
}

const hooks = {
  reset(v) {
    S.spun = v.last && !v.last.cont ? { pid: v.last.pid, spin: v.last.spin } : null;
    if (S.spun) S.wheel.set(S.spun.spin);
    S.step = null; S.chips = null; S.reveal = true; S.shell = null;
  },
  enter(stage, item, f) {
    const v = item.v, L = v.last, me = S.ctx.pid;
    if (stage === 'spin') {
      S.spun = { pid: L.pid, spin: null }; S.step = null;
      S.wheel.spinTo(L.spin, 2300);
      f.later(2350, () => { S.spun.spin = L.spin; if (L.pid === me) buzz(30); else sfx.tick(); paint(); });
    } else if (stage === 'move') {
      const path = L.path.slice(1);
      S.step = { n: 0, of: path.length, pid: L.pid, path };
      path.forEach((n, i) => f.later(260 + i * STEP_MS, () => { S.step.n = i + 1; if (L.pid === me) buzz(10); paint(); }));
    } else if (stage === 'card') {
      S.step = S.step && item.newSeq ? { ...S.step, n: S.step.of } : null;
      const c = v.card;
      if (item.newCard && c) {
        S.chips = { seq: c.seq, d: diff(f.done, v, c.pid) };
        S.reveal = c.spin == null;
        if (c.spin != null) {
          S.wheel.spinTo(c.spin, 1700);
          if (c.spin2 != null) { f.later(1800, () => { S.wheel.spinTo(c.spin2, 1500); paint(); }); f.later(3500, () => { S.reveal = true; paint(); }); }
          else f.later(1900, () => { S.reveal = true; paint(); });
        }
        if (c.pid === me) buzz(S.chips.d.length ? [30, 40, 30] : 20);
      }
    }
  },
  idle() { S.step = null; },
  render() { paint(); },
};

function ensureShell() {
  if (S.shell && S.shell.parentNode === S.app) return;
  const X = {};
  X.bar = el('div', { class: 'bar' }); X.head = el('div', {}); X.wheelHost = el('div', { class: 'lpp-spin' }, S.wheel.node); X.main = el('div', { class: 'lpp-main' }); X.panel = el('div', { style: { flexShrink: '0' } });
  X.head.className = 'lpp-head';
  X.root = el('div', { class: 'onescreen lpp-root' }, X.bar, X.head, X.wheelHost, X.main, X.panel);
  S.cardKey = null;
  S.X = X; S.shell = X.root; S.app.replaceChildren(X.root);
}

function paint() {
  const f = S.flow, ctx = S.ctx;
  if (!f || !f.latest || !S.app) return;
  ensureShell();
  const X = S.X, me = ctx.pid, P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const FALL = ['#e0654f', '#4d8fd1', '#4fb286', '#f4b942', '#a974d6', '#e88aa6'];
  const color = id => P.get(id)?.color || FALL[Math.max(0, f.latest.order.indexOf(id)) % 6];
  const dv = f.data(), stage = f.stage, item = f.item;
  const latest = f.latest;
  const L = item ? item.v.last : dv.last;
  const showFinal = dv.finished && (stage === 'idle' || stage === 'end');
  const mine = latest.current === me && !latest.finished;
  const idle = !item;
  const p = dv.players[me];
  const act = (a) => () => { if (S.busy) return; S.busy = true; sfx.flip(); buzz(15); ctx.act(a).catch(() => {}).then(() => { S.busy = false; }); };
  const doSpin = () => { if (S.busy) return; S.busy = true; S.wheel.kick(); sfx.rattle(); buzz([20, 30, 20]); ctx.act({ type: 'spin' }).catch(() => {}).then(() => { S.busy = false; }); };

  // decision visible as soon as the car has stopped (card stage) or when idle
  const dvc = item && (stage === 'card' || stage === 'end') ? item.v : latest;
  const decide = mine && !showFinal && (idle || stage === 'card') && dvc.phase !== 'spin' && dvc.current === me;
  const canSpin = mine && idle && latest.phase === 'spin' && !showFinal;

  let status, sub = '';
  if (showFinal) { const w = dv.results[0]; status = w.id === me ? 'You retired richest!' : `${name(w.id)} wins`; sub = 'Final fortunes'; }
  else if (stage === 'spin') { const who = L.pid === me ? 'You' : name(L.pid); status = S.spun && S.spun.spin != null ? `${who} spun a ${S.spun.spin}` : `${who} ${L.pid === me ? 'are' : 'is'} spinning...`; sub = L.pid === me ? 'Watch the TV too' : ''; }
  else if (stage === 'move') { status = L.pid === me ? 'Moving your car' : `${name(L.pid)} is moving`; sub = S.step && S.step.n ? `Space ${S.step.n} of ${S.step.of}` : ''; }
  else if (decide) { status = { fork: 'Choose your road', career: 'Pick your career', house: 'Pick your house', offer: 'Your choice', invest: 'Pick a lucky number', target: 'Who to take to court?' }[dvc.phase] || 'Your turn'; }
  else if (canSpin) { status = 'Your turn!'; sub = 'Flick the wheel or tap Spin'; }
  else if (mine) { status = 'Your turn'; sub = 'Hold on, the TV is still showing the last move'; }
  else { status = `${name(latest.current)}'s turn`; sub = 'Watch the TV'; }
  X.bar.replaceChildren(el('span', { class: 'eyebrow' }, 'Life Path'), el('span', { class: 'muted', style: { fontSize: '13px' } }, canSpin || decide ? 'Your move' : showFinal ? 'Game over' : 'Waiting'));
  X.head.replaceChildren(el('div', { class: 'lpp-status' }, status), el('div', { class: 'lpp-sub' }, sub));

  // wheel: shown while spinning or when it is my turn to spin
  const wheelOn = !showFinal && (stage === 'spin' || canSpin || (stage === 'card' && item && item.v.card && item.v.card.spin != null && item.newCard) || (idle && !mine && latest.last && !latest.last.cont && false));
  X.wheelHost.style.display = wheelOn ? '' : 'none';
  // the wheel takes the spare height; at the end the page is a normal scrolling list
  X.root.className = showFinal ? 'lpp-root' : `onescreen lpp-root${wheelOn ? ' wheel' : ''}`;
  S.wheel.node.onpointerdown = null; S.wheel.node.onpointerup = null; S.wheel.node.onpointercancel = null;
  if (canSpin) {
    let down = false;
    S.wheel.node.onpointerdown = () => { down = true; };
    S.wheel.node.onpointerup = () => { if (!down) return; down = false; doSpin(); };
    S.wheel.node.onpointercancel = () => { down = false; };
  }

  const main = [];
  if (showFinal) {
    main.push(el('div', { class: 'lpp-vs' }, dv.results.map((r, i) => el('div', { class: `lpp-rank${r.win ? ' win' : ''}` }, el('span', {}, i + 1), el('span', { class: 'swatch', style: { background: color(r.id) } }), name(r.id) + (r.id === me ? ' (you)' : ''), el('span', { class: 'sc' }, r.label)))));
    main.push(el('div', { class: 'lpp-scroll' }, tallyTable(dv, dv.results.map(r => r.id), name, color, me)));
    main.push(el('button', { class: 'btn wide lpp-big', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'lifepath', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'));
    main.push(el('button', { class: 'btn ghost wide lpp-big', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
  } else {
    if (canSpin) main.push(el('button', { class: 'btn lpp-big lpp-spinbtn', onclick: doSpin }, 'SPIN'));
    if (stage === 'spin' && S.spun && S.spun.spin != null) main.push(el('div', { class: 'lpp-bigspin' }, String(S.spun.spin)));
    if (stage === 'move' && S.step) {
      const st = S.step, passed = new Set(st.path.slice(0, st.n));
      const payAt = new Set((L.pays || []).filter(x => passed.has(x.at)).map(x => x.at));
      main.push(el('div', { class: 'lpp-road' }, st.path.map((sp, i) => el('i', { class: `${i < st.n ? 'on' : ''}${i === st.n - 1 ? ' here' : ''}${payAt.has(sp) && i < st.n ? ' pay' : ''}` }))));
      (L.pays || []).filter(x => passed.has(x.at)).forEach(x => main.push(el('div', { class: 'lpp-wait', style: { color: '#7fe0a6' } }, `${name(x.id)} passes payday: +${money(x.amt)}`)));
    }
    // event card (mine or anyone's)
    const c = (stage === 'card' || stage === 'end') && item ? item.v.card : idle ? latest.card : null;
    if (c && (stage === 'card' || idle)) {
      const d = S.chips && S.chips.seq === c.seq ? S.chips.d : [];
      const tone = d.length ? (d[0].up ? 'g' : 'b') : '';
      const terse = decide && (dvc.phase === 'career' || dvc.phase === 'house' || dvc.phase === 'fork');
      if (!terse && !(canSpin && wheelOn)) main.push(el('div', { class: `lpp-card ${tone}` }, el('div', { class: 'who' }, el('span', { class: 'ico' }, icon(c.ic, 22)), el('span', { class: 'swatch', style: { background: color(c.pid) } }), c.pid === me ? 'You' : name(c.pid)),
        el('h3', {}, c.title), el('p', {}, c.spin != null && !S.reveal ? 'Spinning for the result...' : c.text),
        d.length && S.reveal ? el('div', { class: 'lpp-chips' }, d.map(x => el('span', { class: `lpp-chip ${x.up ? 'up' : 'down'}` }, x.t))) : null));
    }
    if (decide) {
      const ph = dvc.phase, pp = dvc.players[me];
      if (ph === 'fork') main.push(el('div', { class: 'lpp-pair' }, (dvc.opts[pp.pos] || []).map((o, i) => el('button', { class: 'lp-card', onclick: act({ type: 'fork', i }) }, el('div', { class: 'nm' }, o.label), el('div', { class: 'sub' }, o.desc)))));
      else if (ph === 'career') main.push(el('div', { class: 'lpp-pair' }, dvc.pend.cards.map((c2, i) => careerCard({ ...c2, deg: dvc.pend.deg }, act({ type: 'pick', i })))));
      else if (ph === 'house') {
        main.push(el('div', { class: 'lpp-pair' }, dvc.pend.cards.map((h, i) => houseCard(h, act({ type: 'pick', i })))));
        main.push(el('button', { class: 'btn ghost lpp-big', onclick: act({ type: 'skip' }) }, 'Keep renting'));
      } else if (ph === 'offer') {
        main.push(el('div', { class: 'lpp-pair' }, el('button', { class: 'btn lpp-big', onclick: act({ type: 'accept' }) }, 'Yes, do it'), el('button', { class: 'btn ghost lpp-big', onclick: act({ type: 'decline' }) }, 'No thanks')));
      } else if (ph === 'invest') {
        main.push(el('div', { class: 'lpp-nums' }, Array.from({ length: 10 }, (_, i) => el('button', { class: 'btn', onclick: act({ type: 'number', n: i + 1 }) }, String(i + 1)))));
        main.push(el('button', { class: 'btn ghost lpp-big', onclick: act({ type: 'skip' }) }, 'Keep my money'));
      } else if (ph === 'target') {
        main.push(el('div', { class: 'lpp-pair' }, dvc.order.filter(id => id !== me).map(id => el('button', { class: 'lp-card', onclick: act({ type: 'target', id }) }, el('div', { class: 'nm', style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, name(id)), el('div', { class: 'sub' }, `Cash ${money(dvc.players[id].cash)}`)))));
      }
    }
  }
  X.main.replaceChildren(...main);
  // Nothing else to show while waiting: the wheel rests there, faded, so the screen isn't blank.
  const rest = !showFinal && !wheelOn && !main.length;
  if (rest) { X.wheelHost.style.display = ''; X.root.classList.add('wheel'); }
  X.wheelHost.style.opacity = rest ? '.55' : '';

  const C = dv.constants;
  const dm = item && stage === 'card' && item.newCard ? diff(f.done, item.v, me).find(x => x.cash) : null;
  if (showFinal) { X.panel.replaceChildren(); return; }
  const family = [p.partner ? 'partner' : '', p.kids ? `${p.kids} kid${p.kids > 1 ? 's' : ''}` : '', p.mem ? `${p.mem} memor${p.mem > 1 ? 'ies' : 'y'}` : '', p.insured ? 'storm cover' : '', p.invest ? `lucky ${p.invest}` : ''].filter(Boolean).join(', ');
  X.panel.replaceChildren(el('div', { class: 'lpp-me' },
    el('div', { class: 'top' }, el('div', { class: 'cash' }, money(p.cash), dm ? el('span', { class: `delta ${dm.up ? 'up' : 'down'}` }, dm.t) : null), pegs(color(me), p.kids, p.partner, 0)),
    el('div', { class: 'line' }, `${p.retired ? `Retired #${p.rank}` : p.career ? `${p.career.name} ${money(p.career.salary + p.career.bonus)}` : p.college ? 'Student' : 'No job yet'} · ${p.house ? p.house.name : 'No house'}`),
    el('div', { class: 'line' }, p.loans ? el('span', { class: 'debt' }, `Owe ${money(p.loans * C.due)} at the end`) : 'No loans', family ? ` · ${family}` : ''),
    mine && idle ? el('div', { class: 'lpp-loans' },
      el('button', { class: 'btn ghost', style: { color: '#1d4f87', boxShadow: 'inset 0 0 0 2px #bfe0ff' }, disabled: p.loans >= 6, onclick: act({ type: 'loan' }) }, `Loan +${money(C.loan)}`),
      el('button', { class: 'btn ghost', style: { color: '#1d4f87', boxShadow: 'inset 0 0 0 2px #bfe0ff' }, disabled: !p.loans || p.cash < C.loan, onclick: act({ type: 'repay' }) }, `Repay -${money(C.loan)}`)) : null));
}

export function render(app, v, ctx) {
  ensureCss();
  S.ctx = ctx;
  if (S.app !== app) { S.app = app; S.shell = null; }
  if (!S.flow) S.flow = createFlow(hooks);
  S.flow.feed(v);
  paint();
}
