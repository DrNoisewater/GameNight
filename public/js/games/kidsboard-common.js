// Shared bits for the family race games (Pop Race, Sweet Trail, Ladders & Slides, Orchard Harvest).
// SVG is built as markup strings (old-TV friendly); pawns are moved by a small timeline helper.
import { el, put, helpBox, sfx } from '../net.js';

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
.kb-status { font-family: var(--serif); font-size: 44px; font-weight: 800; line-height: 1.05; }
.kb-sub { font-size: 20px; color: var(--mint); min-height: 26px; }
.kb-cards { display: flex; flex-direction: column; gap: 8px; }
.kb-p { display: flex; align-items: center; gap: 12px; background: var(--panel); border: 3px solid transparent; border-radius: 18px; padding: 8px 16px; }
.kb-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.kb-p .dot { width: 46px; height: 46px; border-radius: 50%; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
.kb-p .nm { font-weight: 800; font-size: 22px; }
.kb-p .sb { font-size: 15px; color: var(--mint); } .kb-p.on .sb { color: var(--ink-soft); }
.kb-p .big { margin-left: auto; font-family: var(--serif); font-size: 34px; font-weight: 800; font-variant-numeric: tabular-nums; }
.kb-tvvis { display: flex; align-items: center; gap: 18px; }
.kb-act { display: flex; gap: 12px; align-items: center; min-height: 74px; }
.kb-act .btn { font-size: 26px; padding: 16px 34px; border-radius: 20px; }
.kb-hint { font-size: 17px; color: var(--mint); }
.kb-pawn { transition: transform .17s linear; }
.kb-pawn.slow { transition: transform .7s ease-in-out; }
.kb-pawn.zip { transition: transform .45s cubic-bezier(.5,0,.3,1); }
.kb-pawn.fly { transition: transform .5s cubic-bezier(.3,0,.5,1); }
.kb-pawn-in.hop { animation: kbhop .2s ease-out; }
@keyframes kbhop { 40% { transform: translateY(-14px) scale(1.06, .94); } 100% { transform: none; } }
.kb-pawn.me .kb-pawn-in { animation: kbbob .9s ease-in-out infinite alternate; }
@keyframes kbbob { to { transform: translateY(-6px); } }
.kb-late { animation: kbfade .35s ease-out both; animation-delay: var(--kb-d, 0s); }
@keyframes kbfade { from { opacity: 0; transform: scale(.7); } to { opacity: 1; transform: none; } }
.kb-pulse { animation: kbpulse 1.1s ease-in-out infinite; }
@keyframes kbpulse { 50% { box-shadow: 0 0 0 10px rgba(255,255,255,.18), 0 8px 0 rgba(0,0,0,.25); } }
/* phone */
.kb-pstatus { font-family: var(--serif); font-size: 30px; font-weight: 800; text-align: center; line-height: 1.1; }
.kb-psub { font-size: 15px; color: var(--mint); text-align: center; min-height: 20px; }
.kb-vis { display: flex; align-items: center; justify-content: center; min-height: 150px; }
.kb-vis svg { max-width: 100%; }
.kb-bigbtn { display: block; width: 100%; min-height: 104px; border: none; border-radius: 30px; font-family: var(--serif); font-size: 36px; font-weight: 800; letter-spacing: .5px; color: #fff; text-shadow: 0 2px 0 rgba(0,0,0,.25); background: var(--kb-c, #ef476f); box-shadow: 0 8px 0 rgba(0,0,0,.28); transition: transform .08s, box-shadow .08s; -webkit-tap-highlight-color: transparent; }
.kb-bigbtn:active:not(:disabled) { transform: translateY(6px); box-shadow: 0 2px 0 rgba(0,0,0,.28); }
.kb-bigbtn:disabled { background: rgba(255,255,255,.08); color: rgba(241,239,232,.45); text-shadow: none; box-shadow: inset 0 0 0 2px rgba(255,255,255,.12); }
.kb-choices { display: flex; flex-direction: column; gap: 10px; }
.kb-choice { display: flex; align-items: center; gap: 12px; min-height: 64px; width: 100%; border: none; border-radius: 20px; padding: 8px 16px; font-size: 19px; font-weight: 800; text-align: left; color: var(--ink); background: var(--cream); box-shadow: 0 5px 0 rgba(0,0,0,.28); }
.kb-choice:active { transform: translateY(4px); box-shadow: 0 1px 0 rgba(0,0,0,.28); }
.kb-choice small { display: block; font-size: 14px; font-weight: 600; color: var(--ink-soft); }
.kb-mini { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
.kb-mini span { display: flex; align-items: center; gap: 8px; background: var(--panel); border-radius: 999px; padding: 6px 14px 6px 8px; font-weight: 700; font-size: 15px; border: 2px solid transparent; }
.kb-mini span.on { border-color: var(--gold); }
.kb-mini i { width: 20px; height: 20px; border-radius: 50%; display: inline-block; }
.kb-mini em { font-style: normal; color: var(--mint); font-weight: 600; }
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
  return `<g transform="scale(${scale})"><ellipse cx="0" cy="1" rx="19" ry="7" fill="rgba(0,0,0,.28)"/>
<path d="M-17 0C-17-10-9-20-6-28H6C9-20 17-10 17 0Z" fill="${color}" stroke="${dark}" stroke-width="3" stroke-linejoin="round"/>
<circle cx="0" cy="-38" r="14" fill="${color}" stroke="${dark}" stroke-width="3"/>
<ellipse cx="-5" cy="-44" rx="5" ry="3.5" fill="#fff" opacity=".45"/>
<circle cx="-5" cy="-37" r="2.2" fill="#2b1b12"/><circle cx="5" cy="-37" r="2.2" fill="#2b1b12"/>
<path d="M-5 -31Q0 -27 5 -31" fill="none" stroke="#2b1b12" stroke-width="2" stroke-linecap="round"/>
${num ? `<text x="0" y="-8" text-anchor="middle" font-size="15" font-weight="800" fill="#fff" stroke="${dark}" stroke-width=".6">${num}</text>` : ''}</g>`;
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
export function walkPawn(root, key, pts, start, stepMs = 210, soundEvery = true) {
  pts.forEach((p, i) => at(start + i * stepMs, () => { movePawn(root, key, p[0], p[1]); if (soundEvery) sfx.tick(); }));
  return start + pts.length * stepMs;
}

// ---- spinner ------------------------------------------------------------------
const SPIN = {};
export const spinState = SPIN;
// segs: [{fill, label, labelColor, icon}] icon = svg markup centred on 0,0 (about 40 units). Returns {node, delay}
export function spinnerNode(id, segs, result, seq, fresh, size = 360) {
  const n = segs.length, R = 160, seg = 360 / n;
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
  const markup = `<svg viewBox="-190 -200 380 390" width="${size}" height="${size * 390 / 380}">
<circle r="178" fill="#fff" stroke="rgba(0,0,0,.18)" stroke-width="4"/>
<g class="kb-wheel" style="transform:rotate(${start}deg)">${wedges}</g>
<circle r="26" fill="#fff" stroke="rgba(0,0,0,.2)" stroke-width="3"/><circle r="11" fill="#ffb703"/>
<path d="M-17 -196L17 -196L0 -158Z" fill="#ef476f" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg>`;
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
  put(root, el('div', { class: 'kb-tv' },
    el('div', { class: 'kb-boardbox' }, o.board),
    el('div', { class: 'kb-side' },
      el('div', { class: 'kb-title' }, o.title),
      el('div', {}, el('div', { class: 'kb-status' }, o.status), el('div', { class: 'kb-sub' }, o.sub || '')),
      o.visual ? el('div', { class: 'kb-tvvis' }, o.visual) : null,
      el('div', { class: 'kb-cards' }, cards),
      el('div', { class: 'kb-act' }, o.action),
      o.noHelp ? null : helpBox(ctx.help))));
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
  put(app,
    el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, o.title), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.order.includes(ctx.pid) ? '' : 'Watching')),
    el('div', {}, el('div', { class: 'kb-pstatus' }, o.status), el('div', { class: 'kb-psub' }, o.sub || '')),
    o.visual ? el('div', { class: 'kb-vis' }, o.visual) : null,
    o.button ? bigButton(v, ctx, o.button.label, o.button.enabled, o.button.onTap) : null,
    o.choices && o.choices.length ? el('div', { class: 'kb-choices' }, o.choices) : null,
    el('div', { class: 'kb-mini' }, (o.mini || []).map(m => el('span', { class: v.current === m.id ? 'on' : '' }, el('i', { style: { background: colorOf(v, m.id) } }), nameOf(ctx, m.id), m.text ? el('em', {}, m.text) : null))),
    ends);
}
export function act(ctx, move) { ctx.act(move).catch(() => {}); }
export const turnText = (v, ctx) => v.current === ctx.pid ? 'Your turn!' : `${nameOf(ctx, v.current)}'s turn`;
export { sfx };
