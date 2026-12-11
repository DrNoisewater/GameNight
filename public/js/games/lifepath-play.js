// Life Path — phone: flick the wheel, make the choices, watch your money.
import { el, put, sfx } from '../net.js';
import { CSS, money, icon, makeWheel, pegs, careerCard, houseCard, tallyTable } from './lifepath-common.js';

const css = CSS + `
.lpp-status { font-family: var(--serif); font-size: 28px; font-weight: 800; text-align: center; line-height: 1.1; }
.lpp-sub { font-size: 14.5px; color: var(--mint); text-align: center; margin-top: 3px; }
.lpp-main { display: flex; flex-direction: column; gap: 10px; align-items: stretch; }
.lpp-spin { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 14px 0 4px; touch-action: none; }
.lpp-spin .lp-wheel { touch-action: none; cursor: pointer; }
.lpp-big { font-size: 22px; padding: 18px 22px; width: 100%; min-height: 64px; }
.lpp-me { background: var(--panel); border-radius: 18px; padding: 14px 16px; box-shadow: inset 0 0 0 1px var(--line); display: flex; flex-direction: column; gap: 8px; }
.lpp-me .cash { font-family: var(--serif); font-size: 38px; font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; }
.lpp-me .row { display: flex; justify-content: space-between; gap: 10px; align-items: baseline; font-size: 15px; }
.lpp-me .row b { font-weight: 700; text-align: right; min-width: 0; }
.lpp-me .debt { color: #ff9b86; }
.lpp-loans { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.lpp-loans .btn { font-size: 15px; padding: 12px 8px; min-height: 48px; }
.lpp-note { background: var(--cream); color: var(--ink); border-radius: 16px; padding: 14px 16px; display: flex; flex-direction: column; gap: 4px; }
.lpp-note h3 { margin: 0; font-family: var(--serif); font-size: 21px; }
.lpp-note p { margin: 0; font-size: 16px; line-height: 1.35; }
.lpp-nums { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
.lpp-nums .btn { padding: 0; min-height: 56px; font-size: 24px; }
.lpp-vs { display: flex; flex-direction: column; gap: 6px; }
.lpp-rank { display: flex; align-items: center; gap: 10px; background: var(--panel); border-radius: 14px; padding: 10px 14px; font-weight: 700; font-size: 17px; }
.lpp-rank.win { background: var(--cream); color: var(--ink); }
.lpp-rank .sc { margin-left: auto; font-family: var(--serif); font-weight: 800; }
.lpp-scroll { overflow-x: auto; background: var(--panel); border-radius: 14px; padding: 6px; }
.lpp-scroll .lp-tally { font-size: 13.5px; } .lpp-scroll .lp-tally th, .lpp-scroll .lp-tally td { padding: 6px 7px; }
`;
function ensureCss() { if (!document.getElementById('lp-play-css')) document.head.append(el('style', { id: 'lp-play-css' }, css)); }
const S = { wheel: makeWheel(250), seq: null, holdUntil: 0, busy: false, spun: null, key: null };
const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* ignore */ } };

export function render(app, v, ctx) {
  ensureCss();
  const P = ctx.players, me = ctx.pid;
  const name = id => P.get(id)?.name || '?';
  const color = id => P.get(id)?.color || '#ccc';
  const mine = v.current === me && !v.finished;
  const key = v.order.join();
  if (S.key !== key) { S.key = key; S.seq = null; S.holdUntil = 0; S.spun = null; }
  if (S.seq === null) { S.seq = v.seq; if (v.last && !v.last.cont) { S.wheel.set(v.last.spin); S.spun = { pid: v.last.pid, spin: v.last.spin }; } }
  else if (v.seq !== S.seq) {
    S.seq = v.seq;
    if (v.last && !v.last.cont) {
      S.wheel.spinTo(v.last.spin, 2000); S.spun = { pid: v.last.pid, spin: v.last.spin };
      S.holdUntil = Date.now() + 2300; setTimeout(() => ctx.rerender && ctx.rerender(), 2350);
      setTimeout(() => { if (v.last.pid !== me) sfx.tick(); else buzz(30); }, 2000);
    }
  }
  const holding = Date.now() < S.holdUntil && !v.finished;
  const p = v.players[me];
  const act = (a) => () => { if (S.busy) return; S.busy = true; sfx.flip(); buzz(15); ctx.act(a).catch(() => {}).then(() => { S.busy = false; }); };

  let status, sub = '';
  if (v.finished) { const w = v.results[0]; status = w.id === me ? 'You retired richest!' : `${name(w.id)} wins`; sub = 'Final fortunes'; }
  else if (holding) { status = `${name(S.spun.pid)} spun a ${S.spun.spin}`; }
  else if (mine) { status = { spin: 'Your turn', fork: 'Choose your road', career: 'Pick your career', house: 'Pick your house', offer: 'Your choice', invest: 'Pick a lucky number', target: 'Who to take to court?' }[v.phase] || 'Your turn'; sub = v.phase === 'spin' ? 'Flick or tap the wheel' : ''; }
  else { status = `${name(v.current)}'s turn`; sub = 'Watch the TV'; }

  const main = [];
  if (v.finished) {
    main.push(el('div', { class: 'lpp-vs' }, v.results.map((r, i) => el('div', { class: `lpp-rank${r.win ? ' win' : ''}` }, el('span', {}, i + 1), el('span', { class: 'swatch', style: { background: color(r.id) } }), name(r.id) + (r.id === me ? ' (you)' : ''), el('span', { class: 'sc' }, r.label)))));
    main.push(el('div', { class: 'lpp-scroll' }, tallyTable(v, v.results.map(r => r.id), name, color, me)));
    main.push(el('button', { class: 'btn wide lpp-big', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'lifepath', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'));
    main.push(el('button', { class: 'btn ghost wide lpp-big', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
  } else if (holding || (mine && v.phase === 'spin') || !mine) {
    const canSpin = mine && v.phase === 'spin' && !holding;
    const wheelBox = el('div', { class: 'lpp-spin' }, S.wheel.node);
    if (canSpin) {
      let down = false;
      S.wheel.node.onpointerdown = (e) => { down = true; };
      S.wheel.node.onpointerup = (e) => { if (!down) return; down = false; if (S.busy) return; S.busy = true; S.wheel.kick(); sfx.rattle(); buzz([20, 30, 20]); ctx.act({ type: 'spin' }).catch(() => {}).then(() => { S.busy = false; }); };
      S.wheel.node.onpointercancel = () => { down = false; };
      wheelBox.append(el('button', { class: 'btn lpp-big', onclick: (e) => { if (S.busy) return; S.busy = true; S.wheel.kick(); sfx.rattle(); buzz([20, 30, 20]); ctx.act({ type: 'spin' }).catch(() => {}).then(() => { S.busy = false; }); } }, 'SPIN'));
    } else { S.wheel.node.onpointerdown = null; S.wheel.node.onpointerup = null; }
    main.push(wheelBox);
    if (!mine && !holding && v.card) main.push(el('div', { class: 'lpp-note' }, el('h3', {}, v.card.title), el('p', {}, `${name(v.card.pid)}: ${v.card.text}`)));
  } else {
    // my decision
    if (v.card) main.push(el('div', { class: 'lpp-note' }, el('h3', {}, v.card.title), el('p', {}, v.card.text)));
    if (v.phase === 'fork') (v.opts[p.pos] || []).forEach((o, i) => main.push(el('button', { class: 'lp-card', onclick: act({ type: 'fork', i }) }, el('div', { class: 'nm' }, o.label), el('div', { class: 'sub' }, o.desc))));
    else if (v.phase === 'career') v.pend.cards.forEach((c, i) => main.push(careerCard({ ...c, deg: v.pend.deg }, act({ type: 'pick', i }))));
    else if (v.phase === 'house') {
      v.pend.cards.forEach((h, i) => main.push(houseCard(h, act({ type: 'pick', i }))));
      main.push(el('button', { class: 'btn ghost lpp-big', onclick: act({ type: 'skip' }) }, 'Keep renting'));
    } else if (v.phase === 'offer') {
      main.push(el('button', { class: 'btn lpp-big', onclick: act({ type: 'accept' }) }, 'Yes, do it'), el('button', { class: 'btn ghost lpp-big', onclick: act({ type: 'decline' }) }, 'No thanks'));
    } else if (v.phase === 'invest') {
      main.push(el('div', { class: 'lpp-nums' }, Array.from({ length: 10 }, (_, i) => el('button', { class: 'btn', onclick: act({ type: 'number', n: i + 1 }) }, String(i + 1)))));
      main.push(el('button', { class: 'btn ghost lpp-big', onclick: act({ type: 'skip' }) }, 'Keep my money'));
    } else if (v.phase === 'target') {
      v.order.filter(id => id !== me).forEach(id => main.push(el('button', { class: 'lp-card', onclick: act({ type: 'target', id }) }, el('div', { class: 'nm' }, name(id)), el('div', { class: 'sub' }, `Cash ${money(v.players[id].cash)}`))));
    }
  }

  const C = v.constants;
  const panel = el('div', { class: 'lpp-me' },
    el('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } }, pegs(color(me), p.kids, p.partner, p.mem), el('span', { style: { fontWeight: 700, fontSize: '15px', color: 'var(--mint)' } }, p.retired ? `Retired #${p.rank}` : p.college ? 'Student path' : 'Career path')),
    el('div', { class: 'cash' }, money(p.cash)),
    el('div', { class: 'row' }, el('span', { class: 'muted' }, 'Career'), el('b', {}, p.career ? `${p.career.name} (${money(p.career.salary + p.career.bonus)})` : 'None yet')),
    el('div', { class: 'row' }, el('span', { class: 'muted' }, 'House'), el('b', {}, p.house ? `${p.house.name} (sells ${money(p.house.sale)})` : 'None')),
    el('div', { class: 'row' }, el('span', { class: 'muted' }, 'Family'), el('b', {}, `${p.partner ? 'Partner, ' : ''}${p.kids} kid${p.kids === 1 ? '' : 's'}, ${p.mem} memor${p.mem === 1 ? 'y' : 'ies'}`)),
    el('div', { class: 'row' }, el('span', { class: 'muted' }, 'Loans'), el('b', { class: p.loans ? 'debt' : '' }, p.loans ? `${p.loans} (owe ${money(p.loans * C.due)} at the end)` : 'None')),
    p.insured || p.invest ? el('div', { class: 'row' }, el('span', { class: 'muted' }, 'Extras'), el('b', {}, [p.insured ? 'Storm Cover' : '', p.invest ? `Lucky number ${p.invest}` : ''].filter(Boolean).join(', '))) : null,
    mine && !holding && !v.finished ? el('div', { class: 'lpp-loans' },
      el('button', { class: 'btn ghost', disabled: p.loans >= 6, onclick: act({ type: 'loan' }) }, `Take loan +${money(C.loan)}`),
      el('button', { class: 'btn ghost', disabled: !p.loans || p.cash < C.loan, onclick: act({ type: 'repay' }) }, `Repay -${money(C.loan)}`)) : null);

  put(app,
    el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Life Path'), el('span', { class: 'muted', style: { fontSize: '13px' } }, mine && !holding ? 'Your move' : v.finished ? 'Game over' : 'Waiting')),
    el('div', {}, el('div', { class: 'lpp-status' }, status), el('div', { class: 'lpp-sub' }, sub)),
    el('div', { class: 'lpp-main' }, main),
    panel);
}
