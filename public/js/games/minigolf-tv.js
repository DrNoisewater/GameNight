// Mini Golf — TV: a full-screen 3D course (golf/stage.js) with a light HUD floating over it.
import { el, put, sfx } from '../net.js';
import { RAD, clamp, golfTerm, shotWords } from '../golf/hud.js';

// The final results card sits to one side, so the course stays in view.
export const resultsBehind = true;

const GLASS = 'background: rgba(14,24,19,.8); border: 1px solid rgba(230,184,92,.38); border-radius: 18px; box-shadow: 0 10px 28px rgba(0,0,0,.35);';
const css = `
#golf3d { position: fixed; inset: 0; z-index: 0; overflow: hidden; background: radial-gradient(ellipse at 50% 40%, #24503c, #0c1b14 75%); }
body.golf-full #frame { z-index: 1; }
body.golf-full #stage { background: transparent; padding: 0; border-radius: 0; }
body.golf-full #table { background: transparent; border-radius: 0; box-shadow: none; }
body.golf-full #table::before { display: none; }
body.golf-full #game { padding: 0; pointer-events: none; }
.mgt-panel { position: absolute; ${GLASS} color: var(--cream); }
.mgt-hole { left: 40px; bottom: 40px; padding: 18px 26px; max-width: 480px; }
.mgt-hole h2 { font-family: var(--serif); font-size: 38px; margin: 4px 0 6px; line-height: 1.1; }
.mgt-hole .sub { font-size: 22px; color: var(--mint); }
.mgt-players { right: 40px; bottom: 40px; padding: 12px; width: 400px; display: flex; flex-direction: column; gap: 6px; }
.mgt-p, .mgt-phead { display: grid; grid-template-columns: 20px minmax(0, 1fr) 64px 64px; align-items: center; column-gap: 12px; padding: 8px 12px; border-radius: 12px; border: 2px solid transparent; }
.mgt-phead { padding-top: 0; padding-bottom: 0; font-size: 20px; color: var(--mint); text-align: right; }
.mgt-p.on { border-color: var(--gold); background: rgba(230,184,92,.16); }
.mgt-p i { width: 20px; height: 20px; border-radius: 50%; }
.mgt-p .n { font-size: 24px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mgt-p .v { font-family: var(--serif); font-size: 28px; font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; }
.mgt-p .v.t { color: var(--gold); }
.mgt-turn { left: 50%; bottom: 40px; transform: translateX(-50%); width: 520px; padding: 14px 24px 18px; text-align: center; }
.mgt-who { font-family: var(--serif); font-size: 30px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 12px; white-space: nowrap; overflow: hidden; }
.mgt-who i { width: 20px; height: 20px; border-radius: 50%; flex-shrink: 0; }
/* The bar is always full; a dark cover slides off it. (The old LG browser never repaints something that starts out zero wide.) */
.mgt-bar { height: 14px; border-radius: 8px; background: linear-gradient(90deg, #4cc476, #e6b85c 55%, #e04834); margin-top: 10px; overflow: hidden; }
.mgt-bar b { display: block; height: 100%; width: 101%; background: #08130e; }
.mgt-keys { font-size: 20px; color: var(--mint); margin-top: 8px; }
.mgt-intro, .mgt-banner { position: absolute; left: 50%; transform: translate(-50%, 24px); opacity: 0; transition: opacity .35s var(--ease), transform .35s var(--ease); ${GLASS} color: var(--cream); text-align: center; }
.mgt-intro.show, .mgt-banner.show { opacity: 1; transform: translate(-50%, 0); }
.mgt-intro { top: 290px; width: 760px; padding: 30px 40px; }
.mgt-intro h1 { font-family: var(--serif); font-size: 66px; margin: 6px 0; line-height: 1.05; }
.mgt-intro .par { font-size: 30px; font-weight: 700; color: var(--gold); }
.mgt-intro .hint { font-size: 24px; color: var(--mint); margin-top: 10px; line-height: 1.4; }
.mgt-banner { top: 200px; min-width: 420px; max-width: 1000px; padding: 20px 50px; }
.mgt-banner h2 { font-family: var(--serif); font-size: 62px; margin: 0; color: var(--gold); line-height: 1.1; white-space: nowrap; }
.mgt-banner div { font-size: 24px; margin-top: 4px; }
.mgt-card { left: 50%; top: 50%; transform: translate(-50%, -50%); padding: 26px 30px; text-align: center; }
.mgt-card h2 { font-family: var(--serif); font-size: 42px; margin: 4px 0 16px; }
.mgt-card table { border-collapse: collapse; margin: 0 auto; font-variant-numeric: tabular-nums; }
.mgt-card th, .mgt-card td { font-size: 24px; padding: 8px 0; min-width: 56px; text-align: center; border-bottom: 1px solid rgba(246,238,220,.16); }
.mgt-card th { color: var(--mint); font-weight: 600; font-size: 20px; }
.mgt-card td:first-child, .mgt-card th:first-child { text-align: left; min-width: 210px; max-width: 210px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding-left: 8px; }
.mgt-card td.tot, .mgt-card th.tot { min-width: 90px; color: var(--gold); font-weight: 800; }
.mgt-card td.now, .mgt-card th.now { background: rgba(230,184,92,.2); }
.mgt-card td.under { color: #7fe0a0; font-weight: 800; }
.mgt-card td i { display: inline-block; width: 18px; height: 18px; border-radius: 50%; margin-right: 10px; }
.mgt-card .next { font-size: 22px; color: var(--mint); margin-top: 16px; }
.mgt-msg { left: 50%; top: 50%; transform: translateX(-50%); padding: 14px 26px; white-space: nowrap; font-size: 24px; text-align: center; }
`;

const fresh = () => ({
  host: null, hud: null, stage: null, failed: false, view: null, ctx: null, sig: {},
  key: '', aim: 0, p: 0, top: false, sent: false, live: null,
  keys: { left: false, right: false, shift: false }, charge: null, raf: 0, lastFrame: 0, turnTime: 0,
  banneredSeq: null, bannerTimer: null, sounded: {},
});
let S = fresh();
const padState = new Map(); // gamepad index -> what was held on the last poll

// ---- Setup and teardown -----------------------------------------------------
function mount(root) {
  if (S.hud && S.hud.root.parentNode === root) return;
  if (!document.getElementById('mg-tv-css')) document.head.append(el('style', { id: 'mg-tv-css' }, css));
  document.body.classList.add('golf-full');
  const h = {
    hole: el('div', { class: 'mgt-panel mgt-hole' }),
    players: el('div', { class: 'mgt-panel mgt-players' }),
    who: el('div', { class: 'mgt-who' }),
    bar: el('b'),
    keys: el('div', { class: 'mgt-keys' }),
    intro: el('div', { class: 'mgt-intro' }),
    banner: el('div', { class: 'mgt-banner' }, el('h2'), el('div')),
    card: el('div', { class: 'mgt-panel mgt-card', hidden: true }),
    msg: el('div', { class: 'mgt-panel mgt-msg', }, 'Setting up the course…'),
  };
  h.turn = el('div', { class: 'mgt-panel mgt-turn' }, h.who, el('div', { class: 'mgt-bar' }, h.bar), h.keys);
  h.root = el('div', { class: 'mgt' }, h.hole, h.players, h.turn, h.intro, h.banner, h.card, h.msg);
  S.hud = h; S.sig = {};
  root.replaceChildren(h.root);
  if (!S.host) {
    S.host = el('div', { id: 'golf3d' });
    document.body.prepend(S.host);
    loadStage(S);
    addEventListener('keyup', onKeyUp);
    addEventListener('blur', releaseAll);
  }
}

async function loadStage(mine) {
  try {
    const { createStage } = await import('../golf/stage.js');
    const stage = await createStage(mine.host);
    if (S !== mine) return stage.dispose(); // left while loading
    mine.stage = stage;
    stage.on = onBall;
    pushStage();
  } catch (e) {
    console.error('Mini Golf 3D failed to start', e);
    mine.failed = /WebGL|3D/.test(e.message) ? e.message : 'The 3D course could not be loaded. Check the connection and refresh this page.';
    showMsg();
  }
}

export function leave() {
  if (!S.host) return;
  S.ctx?.onLive('minigolf', null);
  removeEventListener('keyup', onKeyUp);
  removeEventListener('blur', releaseAll);
  cancelAnimationFrame(S.raf);
  clearTimeout(S.bannerTimer);
  try { S.stage?.dispose(); } catch (e) { console.error(e); }
  S.host.remove();
  S.hud?.root.remove();
  document.getElementById('mg-tv-css')?.remove();
  document.body.classList.remove('golf-full');
  padState.clear();
  S = fresh();
}

// One small notice in the middle: loading, or why the course can't be shown.
function showMsg() {
  if (!S.hud) return;
  const text = S.failed || (S.stage?.stats.ready ? '' : 'Setting up the course…');
  if (S.hud.msg.textContent !== text) put(S.hud.msg, text);
  S.hud.msg.hidden = !text;
}

function pushStage() {
  if (!S.stage || !S.view) return;
  S.stage.update(S.view, { players: S.ctx.players, now: S.ctx.now });
  if (S.live && canShoot(S.view)) S.stage.aim(S.live);
}

// ---- Sounds and results -------------------------------------------------------
function play(name, gap, ...args) {
  const now = performance.now();
  if (now - (S.sounded[name] || 0) < gap) return;
  S.sounded[name] = now;
  sfx.play(name, ...args);
}
function onBall(type, info) {
  const k = info?.k ?? 0.5;
  if (type === 'ready') return showMsg();
  if (type === 'error') { S.failed = info.message; return showMsg(); }
  if (type === 'putt') play('golfPutt', 100, k);
  else if (type === 'wall' || type === 'knock') play('golfKnock', 70, k);
  else if (type === 'bounce') play('golfKnock', 70, k * 0.5);
  else if (type === 'iron') play('golfIron', 150, k);
  else if (type === 'ghost') play('golfGhost', 500);
  else if (type === 'lip') play('golfLip', 120);
  else if (type === 'cup') { play('golfCup', 500); banner(); }
  else if (type === 'water') { play('splash', 300); banner('water'); }
  else if (type === 'out') { play('chime', 500, false); banner('out'); }
  else if (/^(rail|exit):/.test(type)) {
    if (/cannon/i.test(type)) play(type.startsWith('rail') ? 'golfKnock' : 'boom', 300, 0.6);
    else if (/ghost|crypt|portrait|mirror|chimney/i.test(type)) play('golfGhost', 500);
    else play('golfKnock', 120, 0.35);
  }
}

// Show how the current shot ended (once per shot).
function banner(result) {
  const v = S.view, shot = v?.shot, h = S.hud;
  if (!h || !shot || S.banneredSeq === shot.seq) return;
  const words = shotWords(result || shot.result, shot.strokes, v.hole.par, v.maxStrokes);
  if (!words) return;
  S.banneredSeq = shot.seq;
  const who = S.ctx.players.get(shot.by)?.name || '?';
  h.banner.firstChild.textContent = words;
  h.banner.lastChild.textContent = (result || shot.result) === 'cup' ? `${who} is in with ${shot.strokes}` : who;
  h.banner.classList.add('show');
  clearTimeout(S.bannerTimer);
  S.bannerTimer = setTimeout(() => h.banner.classList.remove('show'), 2600);
}

// ---- HUD ------------------------------------------------------------------------
// Rebuild a panel only when what it shows has changed.
function changed(name, value) {
  const s = JSON.stringify(value);
  if (S.sig[name] === s) return false;
  S.sig[name] = s; return true;
}
const canShoot = (v) => !v.finished && !!v.current && (v.phase === 'aim' || v.phase === 'intro');

function setBar(p) { if (S.hud) S.hud.bar.style.transform = `translateX(${(p * 100).toFixed(1)}%)`; }

function drawHud(v, ctx) {
  const h = S.hud, P = ctx.players;
  const name = (id) => P.get(id)?.name || '?', color = (id) => P.get(id)?.color;
  const card = v.phase === 'card';
  h.hole.hidden = v.finished || card;
  h.players.hidden = v.finished || card;
  h.turn.hidden = v.finished || card;
  h.card.hidden = !card || v.finished;
  if (changed('hole', [v.hole.id, v.hole.at, v.course.id])) put(h.hole,
    el('div', { class: 'eyebrow' }, `Hole ${v.hole.at + 1} of ${v.hole.of} · ${v.course.name}`),
    el('h2', {}, v.hole.name),
    el('div', { class: 'sub' }, `Par ${v.hole.par}${v.course.area ? ` · ${v.course.area}` : ''}`));
  const rows = v.order.map(id => [id, name(id), color(id), v.balls[id]?.strokes ?? 0, v.totals[id].vsPar, id === v.current]);
  if (changed('players', rows)) put(h.players,
    el('div', { class: 'mgt-phead' }, el('span'), el('span'), el('span', {}, 'Hole'), el('span', {}, '±Par')),
    rows.map(([, n, c, strokes, vs, on]) => el('div', { class: `mgt-p${on ? ' on' : ''}` },
      el('i', { style: { background: c } }), el('span', { class: 'n' }, n), el('span', { class: 'v' }, strokes), el('span', { class: 'v t' }, vs))));
  const local = ctx.seats[v.current];
  if (changed('turn', [v.current, name(v.current), v.phase, local?.input])) {
    put(h.who, v.current ? [el('i', { style: { background: color(v.current) } }),
      v.phase === 'roll' ? 'Rolling…' : v.phase === 'intro' ? `${name(v.current)} tees off` : `${name(v.current)}’s turn`] : []);
    h.keys.textContent = !local || v.phase === 'roll' ? '' : local.input === 'keyboard'
      ? '◂ ▸ aim · hold Space, let go to putt · O overhead' : 'Stick to aim · hold A, let go to putt · Y overhead';
  }
  if (changed('intro', [v.phase === 'intro', v.hole.id, v.hole.at])) {
    if (v.phase === 'intro') put(h.intro,
      el('div', { class: 'eyebrow' }, `Hole ${v.hole.at + 1} of ${v.hole.of}`),
      el('h1', {}, v.hole.name),
      el('div', { class: 'par' }, `Par ${v.hole.par}`),
      v.hole.hint ? el('div', { class: 'hint' }, v.hole.hint) : null);
    h.intro.classList.toggle('show', v.phase === 'intro');
  }
  if (card && changed('card', [v.hole.at, rows, v.scores])) drawCard(v, ctx);
}

function drawCard(v, ctx) {
  const P = ctx.players, at = v.hole.at, par = v.pars.reduce((a, b) => a + b, 0);
  const col = (i, extra = '') => `${i === at ? 'now' : ''}${extra}`;
  const local = Object.keys(ctx.seats).some(id => v.order.includes(id));
  put(S.hud.card,
    el('div', { class: 'eyebrow' }, `${v.course.name} · Scorecard`),
    el('h2', {}, `${v.hole.name} complete`),
    el('table', {},
      el('tr', {}, el('th', {}, 'Hole'), v.nums.map((n, i) => el('th', { class: col(i) }, n)), el('th', { class: 'tot' }, 'Total'), el('th', { class: 'tot' }, '±Par')),
      el('tr', {}, el('th', {}, 'Par'), v.pars.map((p, i) => el('th', { class: col(i) }, p)), el('th', { class: 'tot' }, par), el('th', { class: 'tot' })),
      v.order.map(id => el('tr', {},
        el('td', {}, el('i', { style: { background: P.get(id)?.color } }), P.get(id)?.name || '?'),
        v.scores[id].map((s, i) => el('td', { class: col(i, s && s < v.pars[i] ? ' under' : ''), title: s ? golfTerm(s, v.pars[i]) : null }, s ?? '·')),
        el('td', { class: 'tot' }, v.totals[id].strokes), el('td', { class: 'tot' }, v.totals[id].vsPar)))),
    el('div', { class: 'next' }, at + 1 < v.hole.of ? 'Next hole in ' : 'Final results in ',
      el('span', { 'data-ends': v.wakeAt, 'data-fmt': 's' }, String(Math.max(0, Math.ceil((v.wakeAt - ctx.now()) / 1000)))),
      ` s · ${local ? 'press OK or tap Next on a phone' : 'or tap Next on a phone'}`));
}

export function render(root, v, ctx) {
  mount(root);
  ctx.onLive('minigolf', live);
  const was = S.view;
  S.view = v; S.ctx = ctx;
  const ball = v.current && v.balls[v.current];
  const key = canShoot(v) ? `${v.epoch}:${v.current}:${v.shot?.seq ?? 0}:${ball.strokes}` : '';
  if (key !== S.key) {
    S.key = key; S.aim = v.aim; S.p = 0; S.top = false; S.sent = false; S.charge = null; S.live = null;
    S.turnTime = performance.now();
    setBar(v.phase === 'roll' && v.shot ? v.shot.p : 0);
  }
  drawHud(v, ctx);
  pushStage();
  showMsg();
  // A shot the 3D view didn't announce (or with no 3D at all) still gets its banner when it settles.
  if (was?.phase === 'roll' && v.phase !== 'roll') banner();
  // Don't let an old banner cover the next hole.
  if (was && was.hole.at !== v.hole.at) S.hud.banner.classList.remove('show');
}

// Aim and power from a phone, many times a second. Only the player whose turn it is counts.
function live(m, msg) {
  const v = S.view, a = Number(m?.a), p = Number(m?.p);
  if (!v || msg.from !== v.current || !canShoot(v) || !Number.isFinite(a) || !Number.isFinite(p)) return;
  const d = { a, p: clamp(p, 0, 1), top: !!m.top };
  S.live = d;
  setBar(d.p);
  S.stage?.aim(d);
}

// ---- Players sitting at the TV --------------------------------------------------
const blocked = () => !!S.ctx?.blocked?.();
const localSeat = (test) => S.view?.order.find(id => S.ctx.seats[id] && test(S.ctx.seats[id]));

function showAim() {
  S.live = { a: S.aim, p: S.p, top: S.top };
  setBar(S.p);
  S.stage?.aim(S.live);
}
function releaseAll() {
  S.keys.left = S.keys.right = S.keys.shift = false;
  cancelCharge();
}
function cancelCharge() {
  if (!S.charge) return;
  S.charge = null; S.p = 0; showAim();
}
function startCharge(source) {
  if (S.charge || S.sent || !canShoot(S.view)) return;
  S.charge = { source, start: performance.now(), key: S.key };
  S.p = 0; loop();
}
function releaseCharge(source) {
  const c = S.charge;
  if (!c || c.source !== source) return;
  if (blocked() || c.key !== S.key || S.p <= 0.04) return cancelCharge();
  S.charge = null; S.sent = true;
  const mine = S;
  S.ctx.actAs(S.view.current, { type: 'putt', a: S.aim, p: S.p }).catch(() => { mine.sent = false; });
}
function toggleTop() { S.top = !S.top; showAim(); }
function turnAim(rate, dt) { if (rate && !S.sent && canShoot(S.view)) { S.aim += rate * dt; showAim(); } }
// Held keys and d-pad: start gently, then speed up.
const heldRate = (seconds) => Math.min(1.5, 0.25 + seconds * seconds * 1.1);

// Runs only while a key is held or the power meter is filling.
function loop() {
  if (S.raf) return;
  S.lastFrame = performance.now();
  let held = 0;
  const step = (now) => {
    S.raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - S.lastFrame) / 1000));
    S.lastFrame = now;
    if (blocked()) return releaseAll();
    const dir = (S.keys.right ? 1 : 0) - (S.keys.left ? 1 : 0);
    held = dir ? held + dt : 0;
    turnAim(dir * (S.keys.shift ? 0.1 : heldRate(held)), dt);
    if (S.charge?.source === 'kb') chargeStep(now);
    if (dir || S.charge?.source === 'kb') S.raf = requestAnimationFrame(step);
  };
  S.raf = requestAnimationFrame(step);
}
// Classic golf meter: fills in 1.6 s, then falls back, and again.
function chargeStep(now) {
  if (S.charge.key !== S.key) return cancelCharge();
  const u = (Math.max(0, now - S.charge.start) / 1600) % 2;
  S.p = u <= 1 ? u : 2 - u;
  showAim();
}

export function canSteer(view, seats, source) {
  const fits = (seat) => !!seat && (source === 'kb' ? seat.input === 'keyboard' : seat.pad === source);
  if (view.phase === 'card') return view.order.some(id => fits(seats[id]));
  return fits(seats[view.current]);
}

export function onKey(e, view, ctx) {
  S.view = view; S.ctx = ctx;
  S.keys.shift = e.shiftKey;
  const ok = e.key === ' ' || e.key === 'Enter';
  const kb = (s) => s.input === 'keyboard';
  if (view.finished) return false;
  if (view.phase === 'intro' || view.phase === 'card') {
    const id = localSeat(kb);
    if (ok && id) { if (!e.repeat) ctx.actAs(id, { type: 'next' }).catch(() => {}); return true; }
    if (view.phase === 'card') return false;
  }
  if (!ctx.seats[view.current] || !kb(ctx.seats[view.current]) || !canShoot(view)) return false;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { S.keys[e.key === 'ArrowLeft' ? 'left' : 'right'] = true; loop(); return true; }
  if (ok) { if (!e.repeat) { startCharge('kb'); loop(); } return true; }
  if (e.key === 'o' || e.key === 'O') { if (!e.repeat) toggleTop(); return true; }
  return e.key === 'ArrowUp' || e.key === 'ArrowDown';
}
function onKeyUp(e) {
  if (e.key === 'Shift') S.keys.shift = false;
  else if (e.key === 'ArrowLeft') S.keys.left = false;
  else if (e.key === 'ArrowRight') S.keys.right = false;
  else if (e.key === ' ' || e.key === 'Enter') releaseCharge('kb');
}

// Called for every gamepad on every poll. Returns true when the pad is busy playing golf.
export function onPad(gp, view, ctx) {
  S.view = view; S.ctx = ctx;
  const b = (i) => !!gp.buttons[i]?.pressed;
  const now = performance.now(), source = `pad${gp.index}`;
  const cur = { a: b(0), back: b(1), y: b(3), t: now, held: 0 };
  // The first sighting counts as "already held", so the press that started the game does nothing.
  const prev = padState.get(gp.index) || cur;
  padState.set(gp.index, cur);
  const down = (k) => cur[k] && !prev[k];
  if (blocked() || view.finished) { if (S.charge?.source === source) cancelCharge(); return false; }
  const mineSeat = (s) => s.pad === gp.index;
  if (view.phase === 'intro' || view.phase === 'card') {
    const id = localSeat(mineSeat);
    if (id && down('a')) { ctx.actAs(id, { type: 'next' }).catch(() => {}); return true; }
    if (view.phase === 'card') return !!id;
  }
  const seat = ctx.seats[view.current];
  if (!seat || !mineSeat(seat) || !canShoot(view)) return view.phase === 'roll' && !!localSeat(mineSeat);
  const dt = Math.min(0.05, (now - prev.t) / 1000);
  const x = gp.axes[0] || 0, dir = (b(15) ? 1 : 0) - (b(14) ? 1 : 0);
  cur.held = dir ? prev.held + dt : 0;
  if (dir) turnAim(dir * heldRate(cur.held), dt);
  else if (Math.abs(x) > 0.15) turnAim(Math.sign(x) * Math.pow((Math.min(1, Math.abs(x)) - 0.15) / 0.85, 2) * 100 * RAD, dt);
  if (down('y')) toggleTop();
  if (down('back') && S.charge?.source === source) cancelCharge();
  if (down('a')) startCharge(source);
  if (S.charge?.source === source) { if (cur.a) chargeStep(now); else releaseCharge(source); }
  S.p = clamp(S.p, 0, 1);
  return true;
}
