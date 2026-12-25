// Shared bits for the family race games (Pop Race, Sweet Trail, Ladders & Slides, Orchard Harvest).
// SVG is built as markup strings (old-TV friendly); pawns are moved by a small timeline helper.
import { el, put, morph, helpBox, sfx } from '../net.js';

export const COLORS = ['#ef476f', '#2a9df4', '#2fbf71', '#ffb703'];
export const DARK = ['#a3203f', '#14609f', '#16743f', '#b37a00'];
export const COLOR_NAMES = ['Cherry', 'Sky', 'Leaf', 'Sunny'];
export const colorOf = (v, id) => COLORS[Math.max(0, v.order.indexOf(id))];
export const nameOf = (ctx, id) => ctx.players.get(id)?.name || '?';

export const CSS = `
.kb-tv { display: flex; gap: 28px; height: 100%; align-items: center; }
.kb-boardbox { width: 820px; height: 820px; flex-shrink: 0; position: relative; }
.kb-boardbox > svg, .kb-boardbox > div > svg { width: 100%; height: 100%; display: block; }
.kb-side { flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: column; gap: 12px; justify-content: center; }
.kb-title { font-family: var(--serif); font-size: 26px; font-weight: 800; color: var(--gold); }
.kb-status { font-family: var(--serif); font-size: 42px; font-weight: 800; line-height: 46px; height: 92px; display: flex; flex-direction: column; justify-content: flex-end; overflow: hidden; }
.kb-sub { font-size: 20px; line-height: 25px; height: 50px; overflow: hidden; color: var(--mint); }
.kb-top, .kb-rest { display: flex; flex-direction: column; gap: 12px; flex-shrink: 0; }
.kb-cards { display: flex; flex-direction: column; gap: 8px; }
.kb-p { display: flex; align-items: center; gap: 12px; background: var(--panel); border: 3px solid transparent; border-radius: 18px; padding: 8px 16px; }
.kb-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.kb-p .dot { width: 46px; height: 46px; border-radius: 50%; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
.kb-p > div { min-width: 0; }
.kb-p .nm { font-weight: 800; font-size: 22px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kb-p .sb { font-size: 15px; color: var(--mint); } .kb-p.on .sb { color: var(--ink-soft); }
.kb-p .big { margin-left: auto; font-family: var(--serif); font-size: 34px; font-weight: 800; font-variant-numeric: tabular-nums; }
.kb-tvvis { display: flex; align-items: center; gap: 18px; }
.kb-act { display: flex; gap: 12px; align-items: center; min-height: 74px; }
.kb-act .btn { font-size: 26px; padding: 16px 34px; border-radius: 20px; }
.kb-hint { font-size: 17px; color: var(--mint); }
.kb-pawn { transition: transform .3s ease-in-out; }
.kb-pawn.slow { transition: transform .7s ease-in-out; }
.kb-pawn.zip { transition: transform .45s cubic-bezier(.5,0,.3,1); }
.kb-pawn.fly { transition: transform .5s cubic-bezier(.3,0,.5,1); }
.kb-pawn-in.hop { animation: kbhop .32s ease-out; }
@keyframes kbhop { 45% { transform: translateY(-20px) scale(1.08, .92); } 100% { transform: none; } }
.kb-boardbox > svg, .kb-boardbox > div > svg { border-radius: 43px; box-shadow: 0 14px 24px rgba(0,0,0,.4); }
.kb-banner { position: absolute; left: 50%; top: 22px; transform: translateX(-50%); z-index: 5; max-width: 90%; text-align: center; font-family: var(--serif); font-weight: 800; font-size: 40px; line-height: 1.1; color: #fff; padding: 12px 30px; border-radius: 999px; background: var(--deep); border: 4px solid #fff6dc; box-shadow: 0 10px 0 rgba(0,0,0,.3); animation: kbban .5s cubic-bezier(.3,1.5,.5,1) both; pointer-events: none; }
.kb-banner.good { background: #1f7a4b; } .kb-banner.bad { background: #b3361f; } .kb-banner.gold { background: #b87a0c; }
.kb-banner.out { animation: kbbanout .4s ease-in both; }
@keyframes kbban { from { opacity: 0; transform: translateX(-50%) translateY(-30px) scale(.6); } to { opacity: 1; transform: translateX(-50%); } }
@keyframes kbbanout { to { opacity: 0; transform: translateX(-50%) translateY(-20px) scale(.8); } }
.kb-pban { text-align: center; font-family: var(--serif); font-weight: 800; font-size: 26px; padding: 10px 16px; border-radius: 20px; color: #fff; background: var(--deep); border: 3px solid rgba(255,255,255,.7); animation: kbpban .45s cubic-bezier(.3,1.5,.5,1) both; }
.kb-pban.good { background: #1f7a4b; } .kb-pban.bad { background: #b3361f; } .kb-pban.gold { background: #b87a0c; }
@keyframes kbpban { from { opacity: 0; transform: scale(.6); } to { opacity: 1; transform: none; } }
.kb-pawn.me .kb-pawn-in { animation: kbbob .9s ease-in-out infinite alternate; }
@keyframes kbbob { to { transform: translateY(-6px); } }
.kb-late { animation: kbfade .35s ease-out both; animation-delay: var(--kb-d, 0s); }
@keyframes kbfade { from { opacity: 0; transform: scale(.7); } to { opacity: 1; transform: none; } }
.kb-pulse { animation: kbpulse 1.1s ease-in-out infinite; }
@keyframes kbpulse { 50% { transform: scale(1.03); } }
/* phone: one screen; the picture takes whatever height is left */
.kb-pstatus { font-family: var(--serif); font-size: 25px; font-weight: 800; text-align: center; line-height: 29px; height: 58px; display: flex; flex-direction: column; justify-content: center; overflow: hidden; }
.kb-psub { font-size: 14px; color: var(--mint); text-align: center; height: 36px; line-height: 18px; overflow: hidden; }
.kb-head, .kb-extra { flex-shrink: 0; }
.kb-vis { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; flex: 1 1 0; min-height: 0; max-height: 620px; }
.kb-fit { flex: 1 1 0; min-height: 0; width: 100%; max-height: 440px; position: relative; }
.kb-fit > * { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }
.kb-vis .kb-pban { position: absolute; left: 6px; right: 6px; top: 30%; z-index: 4; }
.kb-bigbtn { display: block; flex-shrink: 0; width: 100%; max-width: 520px; margin: 0 auto 6px; min-height: 68px; border: none; border-radius: 30px; font-family: var(--serif); font-size: 32px; font-weight: 800; letter-spacing: .5px; color: #fff; text-shadow: 0 2px 0 rgba(0,0,0,.25); background: var(--kb-c, #ef476f); box-shadow: 0 8px 0 rgba(0,0,0,.28); transition: transform .08s; -webkit-tap-highlight-color: transparent; }
@media (min-height: 640px) { .kb-bigbtn { min-height: 92px; font-size: 36px; } }
.kb-bigbtn:active:not(:disabled) { transform: translateY(6px); box-shadow: 0 2px 0 rgba(0,0,0,.28); }
.kb-bigbtn:disabled { background: rgba(255,255,255,.08); color: rgba(241,239,232,.45); text-shadow: none; box-shadow: inset 0 0 0 2px rgba(255,255,255,.12); }
.kb-choices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; flex-shrink: 0; margin-bottom: 4px; }
.kb-choice { display: flex; align-items: center; gap: 8px; min-width: 0; min-height: 60px; width: 100%; border: none; border-radius: 20px; padding: 4px 10px; font-size: 16px; font-weight: 800; text-align: left; color: var(--ink); background: var(--cream); box-shadow: 0 5px 0 rgba(0,0,0,.28); }
.kb-choice:active { transform: translateY(4px); box-shadow: 0 1px 0 rgba(0,0,0,.28); }
.kb-choice > span { min-width: 0; }
.kb-choice small { display: block; font-size: 13px; line-height: 16px; font-weight: 600; color: var(--ink-soft); }
.kb-mini { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; flex-shrink: 0; }
.kb-mini span { min-width: 0; overflow: hidden; white-space: nowrap; box-sizing: border-box; display: flex; align-items: center; background: var(--panel); border-radius: 999px; padding: 4px 10px 4px 6px; font-weight: 700; font-size: 14px; line-height: 20px; border: 2px solid transparent; }
.kb-mini span.on { border-color: var(--gold); }
.kb-mini i { width: 18px; height: 18px; border-radius: 50%; flex-shrink: 0; margin-right: 6px; }
.kb-mini b { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.kb-mini em { margin-left: auto; padding-left: 6px; flex-shrink: 0; font-variant-numeric: tabular-nums; font-style: normal; color: var(--mint); font-weight: 600; font-size: 13px; }
`;
export function ensureCss(id, extra) {
  if (!document.getElementById(id)) document.head.append(el('style', { id }, CSS + (extra || '')));
}

export function svgNode(markup) {
  const d = document.createElement('div');
  d.innerHTML = markup;
  return d.firstElementChild;
}

// ---- pawn --------------------------------------------------------------------
// Origin is the middle of the pawn's base.
export function pawnBody(color, dark, scale = 1, num) {
  return `<g transform="scale(${scale})"><ellipse cx="3" cy="3" rx="23" ry="8" fill="rgba(0,0,0,.35)"/>
<ellipse cx="0" cy="-1" rx="20" ry="8" fill="${dark}" stroke="${dark}" stroke-width="2"/>
<path d="M-18 -1C-18-11-10-21-6-29H6C10-21 18-11 18-1Z" fill="${color}" stroke="${dark}" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M-12 -3C-12-11-7-18-4-26" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".38"/>
<ellipse cx="0" cy="-1" rx="18" ry="6" fill="none" stroke="#fff" stroke-width="2" opacity=".35"/>
<circle cx="0" cy="-40" r="15.5" fill="${color}" stroke="${dark}" stroke-width="3.5"/>
<ellipse cx="-6" cy="-47" rx="6" ry="4" fill="#fff" opacity=".55"/>
<circle cx="-5.5" cy="-39" r="2.6" fill="#2b1b12"/><circle cx="5.5" cy="-39" r="2.6" fill="#2b1b12"/>
<circle cx="-4.7" cy="-39.9" r=".9" fill="#fff"/><circle cx="6.3" cy="-39.9" r=".9" fill="#fff"/>
<path d="M-5 -32Q0 -27.500 5 -32" fill="none" stroke="#2b1b12" stroke-width="2.200" stroke-linecap="round"/>
${num ? `<text x="0" y="-9" text-anchor="middle" font-size="15" font-weight="800" fill="#fff" stroke="${dark}" stroke-width=".6">${num}</text>` : ''}</g>`;
}
export function pawnG(key, color, dark, x, y, o = {}) {
  return `<g class="kb-pawn${o.cls ? ' ' + o.cls : ''}" data-k="${key}" style="transform:translate(${x}px,${y}px)"><g class="kb-pawn-in">${pawnBody(color, dark, o.scale || 1, o.num)}</g></g>`;
}
export function miniPawn(color, dark) {
  return `<svg viewBox="-24 -56 48 64" width="32" height="42">${pawnBody(color, dark)}</svg>`;
}

// ---- timeline: move things on the board after the view arrives -------------
let timers = [];
export function cancelTimeline() { timers.forEach(clearTimeout); timers = []; }
export function at(ms, fn) { timers.push(setTimeout(() => { try { fn(); } catch (_) {} }, ms)); }
// Move a pawn (by data-k) to x,y; cls picks the transition style (''|'slow'|'zip'|'fly').
export function movePawn(root, key, x, y, { hop = true, cls = '' } = {}) {
  const g = root.querySelector(`[data-k="${key}"]`);
  if (!g) return;
  g.classList.remove('slow', 'zip', 'fly'); if (cls) g.classList.add(cls);
  g.style.transform = `translate(${x}px,${y}px)`;
  if (hop) {
    const inn = g.firstElementChild;
    inn.classList.remove('hop'); g.getBoundingClientRect(); inn.classList.add('hop');
  }
}
// Walk a pawn along points starting at `start` ms; returns the end time.
export function walkPawn(root, key, pts, start, stepMs = 330, soundEvery = true) {
  pts.forEach((p, i) => at(start + i * stepMs, () => { movePawn(root, key, p[0], p[1]); if (soundEvery) sfx.tick(); }));
  return start + pts.length * stepMs;
}

// ---- spinner ------------------------------------------------------------------
const SPIN = {};
export const spinState = SPIN;
// segs: [{fill, label, labelColor, icon}] icon = svg markup centred on 0,0 (about 40 units). Returns {node, delay}
export function spinnerNode(id, segs, result, seq, fresh, size = 360) {
  const n = segs.length, R = 158, seg = 360 / n;
  const st = SPIN[id] || (SPIN[id] = { angle: 0, seq: null });
  let start = st.angle, end = st.angle;
  const animate = fresh && result != null && st.seq !== seq;
  if (result != null && (animate || st.seq == null)) {
    const center = (result + 0.5) * seg;
    const delta = ((-center - (st.angle % 360)) % 360 + 360) % 360;
    end = st.angle + delta + (animate ? 360 * 3 : 0);
    if (!animate) start = end;
  }
  st.angle = end; st.seq = seq;
  const pt = (a, r) => { const t = (a - 90) * Math.PI / 180; return [(Math.cos(t) * r).toFixed(1), (Math.sin(t) * r).toFixed(1)]; };
  let wedges = '';
  segs.forEach((s, i) => {
    const a0 = i * seg, a1 = (i + 1) * seg, p0 = pt(a0, R), p1 = pt(a1, R), mid = pt((a0 + a1) / 2, R * 0.66);
    wedges += `<path d="M0 0L${p0}A${R} ${R} 0 0 1 ${p1}Z" fill="${s.fill}" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>`;
    const rot = (a0 + a1) / 2;
    wedges += `<g transform="translate(${mid}) rotate(${rot})">${s.icon || ''}${s.label != null ? `<text x="0" y="${s.icon ? 34 : 14}" text-anchor="middle" font-size="${s.icon ? 17 : 46}" font-weight="800" fill="${s.labelColor || '#fff'}" stroke="rgba(0,0,0,.25)" stroke-width="${s.icon ? 0 : 1.2}">${s.label}</text>` : ''}</g>`;
  });
  let studs = '';
  for (let k = 0; k < 16; k++) { const [sx, sy] = pt(k * 22.5, 168); studs += `<circle cx="${sx}" cy="${sy}" r="4" fill="#fff6cf" stroke="#b87a0c" stroke-width="1.2"/>`; }
  const markup = `<svg viewBox="-190 -200 380 390" width="${size}" height="${size * 390 / 380}"><defs><radialGradient id="kbrim" cx="35%" cy="25%" r="90%"><stop offset="0" stop-color="#ffe9a6"/><stop offset=".55" stop-color="#f0b030"/><stop offset="1" stop-color="#a86a10"/></radialGradient><radialGradient id="kbgl" cx="50%" cy="50%" r="50%"><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient></defs>
<ellipse cx="4" cy="10" rx="180" ry="176" fill="rgba(0,0,0,.28)"/>
<circle r="180" fill="url(#kbrim)" stroke="#7a4a0f" stroke-width="3"/>
<circle r="158" fill="#fff"/>
<g class="kb-wheel" style="transform:rotate(${start}deg)">${wedges}</g>
<circle r="158" fill="url(#kbgl)"/>${studs}
<path d="M-110 -100A150 150 0 0 1 -30 -148" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="9" stroke-linecap="round"/>
<circle r="28" fill="url(#kbrim)" stroke="#7a4a0f" stroke-width="3"/><circle r="11" fill="#ef476f" stroke="#fff" stroke-width="3"/>
<path d="M-19 -198L19 -198L0 -154Z" fill="#ef476f" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg>`;
  const node = svgNode(markup);
  if (animate) {
    const w = node.querySelector('.kb-wheel');
    setTimeout(() => { w.style.transition = 'transform 1.7s cubic-bezier(.12,.6,.2,1)'; w.style.transform = `rotate(${end}deg)`; }, 40);
  }
  return { node, delay: animate ? 1800 : 0, animate };
}

// ---- TV layout --------------------------------------------------------------------
// o: { title, board (Node), status, sub, cards: [{id, sub, big}], action (Node|null), pawnOf(id) }
export function tvLayout(root, v, ctx, o) {
  const cards = o.cards.map(c => el('div', { class: `kb-p${v.current === c.id ? ' on' : ''}` },
    el('span', { class: 'dot', html: miniPawn(colorOf(v, c.id), DARK[Math.max(0, v.order.indexOf(c.id))]) }),
    el('div', {}, el('div', { class: 'nm' }, nameOf(ctx, c.id)), el('div', { class: 'sb' }, c.sub || '')),
    c.big != null ? el('span', { class: 'big' }, c.big) : null));
  // The board and the little visual are swapped whole (renderers keep hold of their nodes); the rest is patched in place.
  const cls = 'kb-tv' + (o.cls ? ' ' + o.cls : '');
  let wrap = root.firstElementChild;
  if (!wrap || wrap.className !== cls) put(root, wrap = el('div', { class: cls }, el('div', { class: 'kb-boardbox' }),
    el('div', { class: 'kb-side' }, el('div', { class: 'kb-top' }), el('div', { class: 'kb-tvvis' }), el('div', { class: 'kb-rest' }))));
  const box = wrap.firstChild, [top, vis, rest] = wrap.lastChild.children;
  box.replaceChildren(o.board);
  morph(top, el('div', { class: 'kb-title' }, o.title),
    el('div', {}, el('div', { class: 'kb-status' }, o.status), el('div', { class: 'kb-sub' }, o.sub || '')));
  vis.replaceChildren(...[].concat(o.visual || []));
  vis.style.display = o.visual ? '' : 'none';
  morph(rest, el('div', { class: 'kb-cards' }, cards), el('div', { class: 'kb-act' }, o.action), o.noHelp ? null : helpBox(ctx.help));
}
export function tvButton(label, nav, onClick) {
  return el('button', { class: 'btn', 'data-nav': nav, onclick: onClick }, label);
}
export function tvTag(ctx, pid) {
  const k = ctx.players.get(pid)?.kind;
  return k === 'cpu' ? ' · computer' : k === 'local' ? ' · on this screen' : '';
}
export function cpuSetup(extra = []) {
  return {
    seatKinds: ['phone', 'keyboard', 'gamepad'], cpu: true,
    options: [
      { id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 3' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }] },
      ...extra,
    ],
  };
}

// ---- phone layout --------------------------------------------------------------------
// o: { title, status, sub, visual (Node), button: {label, onTap, enabled}, choices: Node[], mini: [{id, text}] }
const lock = { until: 0 };
export function bigButton(v, ctx, label, enabled, onTap) {
  const b = el('button', { class: `kb-bigbtn${enabled ? ' kb-pulse' : ''}`, style: { '--kb-c': colorOf(v, ctx.pid) }, disabled: !enabled, onclick: () => {
    if (Date.now() < lock.until) return;
    lock.until = Date.now() + 900;
    try { navigator.vibrate?.(30); } catch (_) {}
    onTap();
  } }, label);
  return b;
}
export function phoneLayout(app, v, ctx, o) {
  const ends = v.finished ? [
    el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: v.game, seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
    el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games')] : [];
  app.setAttribute('data-kbg', o.cls || '');
  const inner = [
    el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, o.title), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.order.includes(ctx.pid) ? '' : 'Watching')),
    el('div', { class: 'kb-head' }, el('div', { class: 'kb-pstatus' }, o.status), el('div', { class: 'kb-psub' }, o.sub || '')),
    v.finished ? null : el('div', { class: 'kb-vis' }, o.visual),
    o.extra ? el('div', { class: 'kb-extra' }, o.extra) : null,
    o.choices && o.choices.length ? el('div', { class: 'kb-choices' }, o.choices) : null,
    o.button && !(o.choices && o.choices.length) ? bigButton(v, ctx, o.button.label, o.button.enabled, o.button.onTap) : null,
    el('div', { class: 'kb-mini' }, (o.mini || []).map(m => el('span', { class: v.current === m.id ? 'on' : '' }, el('i', { style: { background: colorOf(v, m.id) } }), el('b', {}, nameOf(ctx, m.id)), m.text ? el('em', {}, m.text) : null)))];
  if (v.finished) put(app, inner, ends);
  else put(app, el('div', { class: 'onescreen' }, inner));
  ctx.shell?.(); // keeps the ? and menu buttons when we redraw on our own
}
export const fit = (node) => el('div', { class: 'kb-fit' }, node);
export function act(ctx, move) { ctx.act(move).catch(() => {}); }
export const turnText = (v, ctx) => v.current === ctx.pid ? 'Your turn!' : `${nameOf(ctx, v.current)}'s turn`;
export { sfx };


// ---- playback queue ----------------------------------------------------------------
// The TV/phone render() of a kids' board game hands every view to playQueue(). A view with a new `seq` is an event that
// must be shown from start to end: draw(view, shownBefore, true) returns how long (ms) the show lasts. Views that arrive
// meanwhile wait in line (they never cut the show short); views with nothing new just redraw once things are quiet.
const QS = {};
export function kbBusy(id) { const q = QS[id]; return !!(q && q.busy); }
export function playQueue(id, v, ctx, draw) {
  const q = QS[id] || (QS[id] = { items: [], busy: false, shown: null, latest: null, timer: 0, key: null });
  const key = v.order.join();
  if (q.key !== key || (q.shown && v.seq < q.shown.seq)) { clearTimeout(q.timer); cancelTimeline(); q.items = []; q.busy = false; q.shown = null; q.key = key; }
  q.latest = v;
  if (!q.shown) { q.shown = v; draw(v, null, false); return; }
  const tail = q.items.length ? q.items[q.items.length - 1] : q.shown;
  if (v.seq !== tail.seq) q.items.push(v);
  else if (!q.busy && !q.items.length) { q.shown = v; draw(v, null, false); return; }
  if (!q.busy) nextShow(q, draw);
}
function nextShow(q, draw) {
  const v = q.items.shift();
  if (!v) { q.busy = false; if (q.shown !== q.latest) { q.shown = q.latest; draw(q.latest, null, false); } else draw(q.shown, null, false); return; }
  q.busy = true;
  const before = q.shown; q.shown = v;
  const ms = draw(v, before, true) || 2500;
  q.timer = setTimeout(() => { q.busy = false; nextShow(q, draw); }, ms);
}
// A banner over the TV board (or a card on the phone) for a moment: "Ladder! 28 to 56".
export function banner(root, text, tone, startMs, lenMs) {
  at(startMs, () => {
    const box = root.querySelector('.kb-boardbox') || root.querySelector('.kb-vis') || root;
    const b = el('div', { class: (box.classList.contains('kb-boardbox') ? 'kb-banner ' : 'kb-pban ') + (tone || '') }, text);
    box.append(b);
    at(lenMs, () => { b.classList.add('out'); setTimeout(() => b.remove(), 420); });
  });
}
// Change the status/sub lines at given times (works on the TV and phone layouts).
export function narrate(root, list) {
  for (const [ms, status, sub] of list) at(ms, () => {
    const s = root.querySelector('.kb-status, .kb-pstatus'), u = root.querySelector('.kb-sub, .kb-psub');
    if (s && status != null) s.textContent = status;
    if (u && sub != null) u.textContent = sub;
  });
}
