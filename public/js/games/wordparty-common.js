// Small helpers shared by the Hangman / 20 Questions / Who's That? / Stack Words renderers.
import { el } from '../net.js';

// Run a re-render without dropping the caret or the keyboard from a text field marked data-keep="id".
export function withFocus(app, draw) {
  const a = document.activeElement;
  let id = null, s = 0, e = 0;
  if (a && a.dataset && a.dataset.keep && app.contains(a)) { id = a.dataset.keep; s = a.selectionStart; e = a.selectionEnd; }
  draw();
  if (id) {
    const n = app.querySelector('[data-keep="' + id + '"]');
    if (n) { n.focus(); try { n.setSelectionRange(s, e); } catch (_) { /* not a text field */ } }
  }
}

// A text input whose value lives in a state object (so it survives re-renders).
export function textInput(state, key, { placeholder = '', max = 60, keep = key, onEnter, upper = false, attrs = {} } = {}) {
  const n = el('input', {
    oninput: (e) => { state[key] = e.target.value; },
    onkeydown: (e) => { if (e.key === 'Enter' && onEnter) { e.preventDefault(); onEnter(); } },
    type: 'text', value: state[key] || '', placeholder, maxlength: String(max), 'data-keep': keep,
    autocomplete: 'off', autocorrect: 'off', autocapitalize: upper ? 'characters' : 'sentences', spellcheck: 'false', enterkeyhint: 'send', ...attrs,
  });
  n.value = state[key] || '';
  return n;
}

export function ensureStyle(id, css) { if (!document.getElementById(id)) document.head.append(el('style', { id }, css)); }

// Phone end-of-game block (results + play again), tagged for the game master.
export function phoneResults(v, ctx, gameId, extraTitle) {
  const P = ctx.players;
  const me = v.results.find(r => r.id === ctx.pid);
  return [
    el('div', {}, el('h1', {}, extraTitle || (me && me.win ? (v.results.filter(r => r.win).length > 1 ? "It's a tie!" : 'You won!') : 'Game over')), el('div', { class: 'sub' }, v.resultNote || '')),
    el('div', { class: 'panel' }, v.results.map((r, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
      el('span', { class: 'swatch', style: { background: P.get(r.id)?.color } }), el('span', {}, P.get(r.id)?.name || '?'),
      el('b', { style: { marginLeft: 'auto', fontFamily: 'var(--serif)', fontSize: '20px' } }, r.label || r.score)))),
    el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: gameId, seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
    el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'),
  ];
}

// Player chips with scores (TV and phone).
export function scoreChips(v, ctx, cls = 'wpc-chip') {
  const P = ctx.players;
  return v.order.map(id => el('span', { class: `${cls}${id === v.current ? ' on' : ''}` },
    el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '14px', height: '14px' } }),
    el('span', { class: 'nm' }, (P.get(id)?.name || '?').slice(0, 12)), el('b', {}, v.scores ? v.scores[id] : '')));
}
export const CHIP_CSS = `
.wpc-chip { display: inline-flex; align-items: center; gap: 7px; background: var(--panel); border: 2px solid transparent; border-radius: 999px; padding: 5px 12px 5px 9px; font-size: 14px; font-weight: 600; }
.wpc-chip b { font-family: var(--serif); font-size: 17px; }
.wpc-chip.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.wpc-row { display: flex; gap: 6px; flex-wrap: wrap; }
`;

// Typing screens (an .onescreen with class "typing"): while the iPhone keyboard is open, pin the screen to the part that
// can still be seen and add class "kb", so the question stays above the keyboard. Call after every draw.
export function fitKeyboard() {
  const root = document.querySelector('.onescreen.typing');
  if (!root) return;
  const vv = window.visualViewport, full = window.innerHeight;
  const seen = vv && vv.scale < 1.05 ? vv.height : full;
  const a = document.activeElement;
  const kb = !!a && a.tagName === 'INPUT' && root.contains(a) && (full - seen > 120 || seen < 420);
  root.classList.toggle('kb', kb);
  root.style.top = kb ? (vv ? Math.round(vv.offsetTop) : 0) + 'px' : '';
  root.style.height = kb ? Math.floor(seen) + 'px' : '';
}
if (typeof window !== 'undefined' && window.addEventListener) {
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', fitKeyboard); window.visualViewport.addEventListener('scroll', fitKeyboard); }
  document.addEventListener('focusin', () => setTimeout(fitKeyboard, 50));
  document.addEventListener('focusout', () => setTimeout(fitKeyboard, 50));
}
export const KB_CSS = `
.onescreen.typing.kb { position: fixed; left: 0; right: 0; margin: 0 auto; max-width: 700px; box-sizing: border-box; padding: 6px 16px; z-index: 30; overflow: hidden; background: var(--theme-base, #0d241b); }
.onescreen.kb .nokb { display: none !important; }
`;
