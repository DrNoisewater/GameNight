// Spin & Solve — shared board, wheel and spin animation for TV and phone.
import { el } from '../net.js';

export const CSS = `
.ss-board { display: grid; grid-template-columns: repeat(14, 1fr); gap: var(--ss-gap, 6px); padding: var(--ss-pad, 14px); background: #173b2c; border-radius: 18px; box-shadow: inset 0 0 0 4px rgba(230,184,92,.5), 0 12px 30px rgba(0,0,0,.35); }
.ss-cell { aspect-ratio: 3 / 4; border-radius: 5px; display: flex; align-items: center; justify-content: center; font-family: var(--serif); font-weight: 800; font-size: var(--ss-font, 40px); line-height: 1; }
.ss-cell.none { background: rgba(0,0,0,.18); }
.ss-cell.tile { background: var(--cream); color: var(--ink); box-shadow: inset 0 -3px 0 rgba(0,0,0,.12); }
.ss-cell.hid { background: #3f7f9a; box-shadow: inset 0 0 0 3px #2c6a84; }
.ss-cell.new { animation: ssflash 1.1s ease both; }
@keyframes ssflash { 0% { background: #fff6c8; transform: scale(1.1); } 60% { background: var(--gold); } 100% { background: var(--cream); transform: none; } }
.ss-cat { text-align: center; font-family: var(--serif); font-weight: 700; letter-spacing: 1px; }
.ss-wheelwrap { position: relative; }
.ss-wheel { width: 100%; height: 100%; display: block; will-change: transform; }
.ss-pointer { position: absolute; top: -6px; left: 50%; transform: translateX(-50%); width: 0; height: 0; border-left: var(--ss-pw, 16px) solid transparent; border-right: var(--ss-pw, 16px) solid transparent; border-top: calc(var(--ss-pw, 16px) * 1.8) solid var(--gold); filter: drop-shadow(0 3px 3px rgba(0,0,0,.45)); z-index: 2; }
.ss-used { display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; }
.ss-used span { width: var(--ss-uw, 30px); height: var(--ss-uw, 30px); border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; font-weight: 800; background: rgba(0,0,0,.22); color: var(--cream); }
.ss-used span.gone { background: rgba(0,0,0,.08); color: rgba(246,238,220,.25); text-decoration: line-through; }
.ss-used span.v { color: var(--gold); }
/* personality: game-show stage, framed glowing panels, marquee bulbs */
.ss-board { background: linear-gradient(#0d2a8c, #08195a); box-shadow: inset 0 0 0 4px #e6b85c, inset 0 0 0 7px #08195a, inset 0 0 0 9px rgba(255,236,160,.7), 0 12px 30px rgba(0,0,0,.45); background-image: radial-gradient(circle, #ffe9a0 0 3px, transparent 4px), linear-gradient(#0d2a8c, #08195a); background-size: 22px 22px, 100% 100%; background-position: 0 0, 0 0; }
.ss-cell.none { background: #061246; box-shadow: inset 0 0 0 1px rgba(255,255,255,.05); }
.ss-cell.tile { background: linear-gradient(#ffffff, #dfe6f5); color: #0b1f6e; border: 2px solid #e6b85c; box-shadow: 0 0 10px rgba(255,236,160,.45), inset 0 -3px 0 rgba(0,0,40,.15); font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; }
.ss-cell.hid { background: linear-gradient(#2fb6a8, #178a7e); border: 2px solid #e6b85c; box-shadow: inset 0 3px 0 rgba(255,255,255,.3), inset 0 -3px 0 rgba(0,0,0,.25); }
.ss-cat { background: #08195a; border: 2px solid #e6b85c; border-radius: 999px; padding: 4px 18px; color: #ffe9a0; text-transform: uppercase; }
.ss-used span { background: #0d2a8c; border: 1px solid rgba(230,184,92,.5); }
.ss-used span.gone { background: rgba(0,0,0,.2); border-color: transparent; }
`;

export const money = (n) => `$${Number(n || 0).toLocaleString('en-US')}`;
export const wedgeLabel = (w) => (w === 'BUST' ? 'Bust' : w === 'SKIP' ? 'Skip' : money(w));

// Remember which letters were on show, so newly revealed tiles can flash.
let shown = { key: null, used: [] };
export function boardNode(v) {
  const key = `${v.round}`;
  const before = shown.key === key ? shown.used : v.used;
  shown = { key, used: [...v.used] };
  const cells = [];
  for (const row of v.board) for (const ch of row) {
    if (ch === null) cells.push(el('div', { class: 'ss-cell none' }));
    else if (ch === '') cells.push(el('div', { class: 'ss-cell hid' }));
    else cells.push(el('div', { class: `ss-cell tile${/[A-Z]/.test(ch) && !before.includes(ch) ? ' new' : ''}` }, ch));
  }
  return el('div', { class: 'ss-board' }, cells);
}

export function usedNode(v) {
  return el('div', { class: 'ss-used' }, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(ch =>
    el('span', { class: `${v.used.includes(ch) ? 'gone' : ''}${'AEIOU'.includes(ch) ? ' v' : ''}` }, ch)));
}

const COLORS = ['#d9573b', '#e6b85c', '#3b7dd9', '#5bb07a', '#9b6bd1', '#e07aa8', '#47b5c4', '#c98a4b'];
export function wheelNode(wedges, id) {
  const n = wedges.length, R = 100, step = 360 / n;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '-104 -104 208 208'); svg.setAttribute('class', 'ss-wheel'); svg.id = id;
  const pt = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return [r * Math.cos(a), r * Math.sin(a)]; };
  const mk = (tag, attrs) => { const e = document.createElementNS(ns, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  svg.append(mk('circle', { r: 103, fill: '#8a1c2a' }));
  svg.append(mk('circle', { r: 102, fill: 'none', stroke: '#ffe9a0', 'stroke-width': 3, 'stroke-dasharray': '1.2 6.4', 'stroke-linecap': 'round' }));
  wedges.forEach((w, i) => {
    const a0 = i * step - step / 2, a1 = a0 + step;
    const [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R);
    const fill = w === 'BUST' ? '#111' : w === 'SKIP' ? '#f6eedc' : w === 2500 ? '#c0c0c8' : COLORS[i % COLORS.length];
    svg.append(mk('path', { d: `M0 0L${x0} ${y0}A${R} ${R} 0 0 1 ${x1} ${y1}Z`, fill, stroke: '#2b2118', 'stroke-width': 0.8 }));
    const t = mk('text', { transform: `rotate(${i * step}) translate(0 -${R - 7}) rotate(90)`, 'text-anchor': 'start', 'dominant-baseline': 'central',
      fill: w === 'BUST' ? '#fff' : '#2b2118', 'font-size': w === 2500 ? 11 : 10, 'font-weight': 800, 'font-family': 'Inter, system-ui, sans-serif' });
    t.textContent = w === 'BUST' ? 'BUST' : w === 'SKIP' ? 'SKIP' : String(w);
    svg.append(t);
  });
  svg.append(mk('ellipse', { cx: -22, cy: -52, rx: 34, ry: 16, fill: '#fff', opacity: 0.16, transform: 'rotate(-30 -22 -52)' }));
  svg.append(mk('circle', { r: 16, fill: '#e6b85c', stroke: '#9c7426', 'stroke-width': 3 }));
  return svg;
}

// Rotation of the wheel at time t for a spin {from, to, at, ends}.
export function angleAt(spin, t) {
  if (!spin) return 0;
  const p = Math.min(1, Math.max(0, (t - spin.at) / (spin.ends - spin.at)));
  const e = 1 - Math.pow(1 - p, 3);
  return spin.from + (spin.to - spin.from) * e;
}

// Drive the wheel from the clock, looking it up by id each frame so re-renders don't interrupt it.
const loops = {};
export function animateWheel(id, spin, now, onTick) {
  const set = () => { const w = document.getElementById(id); if (w) w.style.transform = `rotate(${angleAt(spin, now())}deg)`; return w; };
  set();
  if (!spin || loops[id] === spin.seq || now() >= spin.ends) return;
  loops[id] = spin.seq;
  let lastSlot = Math.floor(angleAt(spin, now()) / 15);
  const frame = () => {
    if (loops[id] !== spin.seq) return;
    set();
    const slot = Math.floor(angleAt(spin, now()) / 15);
    if (slot !== lastSlot) { lastSlot = slot; onTick?.(); }
    if (now() < spin.ends) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// What just happened, as one or two lines for the TV and phones.
export function message(v, name, you) {
  const ev = v.lastEvent;
  const who = (id) => (id === you ? 'You' : name(id));
  if (v.phase === 'spinning') return [{ t: [el('b', {}, who(v.turnOf)), ' spun the wheel…'] }];
  if (!ev || ev.round !== v.round) return [{ t: [el('b', {}, who(v.turnOf)), v.turnOf === you ? ' start this round.' : ' starts this round.'] }];
  const s = { spun: () => ({ t: [el('b', {}, who(ev.by)), ` landed on ${money(ev.value)} — call a consonant!`] }),
    bust: () => ({ t: [el('b', {}, who(ev.by)), ' hit Bust and lost this round\'s cash!'], c: 'bad' }),
    skip: () => ({ t: [el('b', {}, who(ev.by)), ' landed on Skip.'], c: 'bad' }),
    letter: () => ev.n ? { t: [`${ev.n} × `, el('b', {}, ev.letter), ` — `, el('b', {}, who(ev.by)), ` earns ${money(ev.earned)}!`], c: 'big' } : { t: ['No ', el('b', {}, ev.letter), ` — sorry, ${who(ev.by)}.`], c: 'bad' },
    vowel: () => ev.n ? { t: [el('b', {}, who(ev.by)), ' bought an ', el('b', {}, ev.letter), ` — there ${ev.n === 1 ? 'is 1' : `are ${ev.n}`}.`] } : { t: [el('b', {}, who(ev.by)), ' bought an ', el('b', {}, ev.letter), ' — none there.'], c: 'bad' },
    wrong: () => ({ t: [el('b', {}, who(ev.by)), ` guessed “${ev.guess}” — not quite!`], c: 'bad' }),
    solved: () => ({ t: [el('b', {}, who(ev.by)), ev.how === 'solve' ? ' solved it' : ' revealed the last letter', ` and banks ${money(ev.won)}!`], c: 'big' }),
    round: () => ({ t: [`Round ${v.round}! `, el('b', {}, who(ev.by)), ' goes first.'] }) }[ev.kind];
  const out = [s ? s() : { t: '' }];
  if (v.phase === 'turn' && ev.kind !== 'round' && v.turnOf) out.push({ t: [el('b', {}, who(v.turnOf)), ' — spin, buy a vowel or solve.'] });
  return out;
}
