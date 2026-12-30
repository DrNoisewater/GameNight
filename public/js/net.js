// Tiny client for the Game Night server: one SSE stream in, JSON POSTs out.
// The browser retries a dropped stream by itself, but gives up for good after some errors (a proxy hiccup, a 5xx
// while the server restarts), and a phone that slept or changed network can be left holding a dead connection
// that never errors. So: reopen a closed stream with backoff, reopen when the page comes back into view or the
// network returns, and treat 40 s without anything (the server pings every 15 s) as a dead line.
export function connect(url, onMessage, onStatus) {
  let es, dead = false, heard = Date.now(), backoff = 1500, retryTimer = null;
  function open() {
    clearTimeout(retryTimer); retryTimer = null;
    try { es && es.close(); } catch (_) {}
    heard = Date.now();
    es = new EventSource(url);
    es.onopen = () => { heard = Date.now(); backoff = 1500; onStatus && onStatus(true); };
    es.onerror = () => {
      onStatus && onStatus(false);
      if (!dead && es.readyState === 2 && !retryTimer) { retryTimer = setTimeout(open, backoff); backoff = Math.min(15000, backoff * 1.7); }
    };
    es.addEventListener('ping', () => { heard = Date.now(); });
    es.onmessage = (e) => {
      heard = Date.now();
      const msg = JSON.parse(e.data);
      if (msg.type === 'gone') { es.close(); dead = true; }
      onMessage(msg);
    };
  }
  const revive = () => { if (!dead && (es.readyState === 2 || Date.now() - heard > 40000)) open(); };
  const watchdog = setInterval(() => { if (dead) return clearInterval(watchdog); revive(); }, 10000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') revive(); });
  window.addEventListener('online', () => { if (!dead) open(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) revive(); });
  open();
  return { close() { dead = true; clearInterval(watchdog); es.close(); }, get dead() { return dead; } };
}

// ---- Live lane (real-time games) ----
// liveSender(url, extra) returns send(data): fire-and-forget, newest wins (one request in flight, the latest
// message waits behind it), so a slow network never builds a queue of stale positions.
export function liveSender(url, extra) {
  let busy = false, next = null;
  const go = (data) => {
    busy = true;
    const echo = !!(data && data.__echo), body = { ...extra(), data: echo ? data.d : data, echo };
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true })
      .catch(() => {}).finally(() => { busy = false; if (next) { const d = next; next = null; go(d); } });
  };
  // opts.echo: the server also passes it straight to the other phones (so the TV never has to forward it).
  return (data, opts) => { const d = opts && opts.echo ? { __echo: true, d: data } : data; if (busy) next = d; else go(d); };
}
// One listener per key (a renderer re-registers on every render without piling up listeners).
const liveFns = new Map();
export function onLive(key, fn) { if (fn) liveFns.set(key, fn); else liveFns.delete(key); }
export function emitLive(msg) { for (const fn of liveFns.values()) { try { fn(msg.data, msg); } catch (e) { console.error(e); } } }

export async function post(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

// Listeners go through one shared function that looks up the newest handler, so morph() can keep an element and
// still give it this update's onclick.
function dispatch(e) { const f = this.__on && this.__on[e.type]; if (f) return f.call(this, e); }
// On the old TV styles go through setProperty, the only way its compatibility layer can translate new CSS (shim.js).
const cssName = (k) => k === 'cssFloat' ? 'float' : k.replace(/^webkit/, '-webkit').replace(/[A-Z]/g, c => '-' + c.toLowerCase());
export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sv == null) continue; if (sk.startsWith('--')) n.style.setProperty(sk, sv); else if (window.GN_LEGACY && sk !== 'gap' && sk !== 'inset') n.style.setProperty(cssName(sk), String(sv)); else n.style[sk] = sv; } }
    else if (k.startsWith('on')) { const t = k.slice(2).toLowerCase(); (n.__on || (n.__on = {}))[t] = v; n.addEventListener(t, dispatch); }
    else if (k === 'html') n.innerHTML = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) n.append(k.nodeType ? k : document.createTextNode(String(k)));
  if (attrs['data-ends'] && !n.firstChild) countdown(n); // never blank until the next tick
  return n;
}

// Draw a die face (pips) into an element.
const PIPS = { tl: [28, 28], tr: [72, 28], ml: [28, 50], c: [50, 50], mr: [72, 50], bl: [28, 72], br: [72, 72] };
const FACES = { 1: ['c'], 2: ['tl', 'br'], 3: ['tl', 'c', 'br'], 4: ['tl', 'tr', 'bl', 'br'], 5: ['tl', 'tr', 'c', 'bl', 'br'], 6: ['tl', 'tr', 'ml', 'mr', 'bl', 'br'] };
export function dieFace(value) {
  return FACES[value].map(k => el('span', { class: 'pip', style: { left: PIPS[k][0] + '%', top: PIPS[k][1] + '%' } }));
}

// Names that almost fit get slightly smaller letters instead of ending in "…". Runs after a screen is drawn and before it is
// painted. Only looks at text already set to be cut off with an ellipsis; reads everything first, then writes, so it costs one layout.
let fitQueued = false;
export function fitNames(root, smallest = 10) {
  if (fitQueued) return;
  fitQueued = true;
  Promise.resolve().then(() => {
    fitQueued = false;
    const jobs = [];
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let last = null;
    while (walk.nextNode()) {
      const n = walk.currentNode.parentElement;
      if (!n || n === last || !(n instanceof HTMLElement)) continue;
      last = n;
      const have = n.clientWidth, need = have ? n.scrollWidth : 0;
      if (need <= have) continue;
      const cs = getComputedStyle(n);
      if (cs.textOverflow !== 'ellipsis' || cs.whiteSpace !== 'nowrap') continue;
      const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight), size = parseFloat(cs.fontSize);
      jobs.push([n, Math.max(smallest, size * .7, Math.floor(size * (have - pad) / (need - pad) * 9.8) / 10), size]);
    }
    for (const [n, to, from] of jobs) if (to < from) n.style.fontSize = `${to}px`;
  });
}

export function toast(message, ms = 2600) {
  let host = document.getElementById('toasts');
  if (!host) { host = el('div', { id: 'toasts' }); document.body.append(host); }
  const t = el('div', { class: 'toast' }, message);
  host.replaceChildren(t); // one at a time, so they never pile up over the game
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, ms);
}

// Sounds live in sounds.js: every game has its own voice (setSoundTheme picks it).
import { sfx, ac, audioCtx, resetAudio, setSoundTheme } from './sounds.js';
export { sfx, setSoundTheme, audioCtx };
export function startAudio() { try { return ac(); } catch (_) { return null; } }
// iPhones only start Web Audio from inside a tap, and only if something is played right then.
// They also mute it with the ring/silent switch unless the page asks for "playback" audio.
// So: on every tap until audio is running, resume the context and play one silent sample.
export function unlockAudio() {
  try {
    if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback';
  } catch (_) {}
  try {
    const a = ac();
    const src = a.createBufferSource();
    src.buffer = a.createBuffer(1, 1, 22050);
    src.connect(a.destination);
    src.start(0);
    if (a.state !== 'running') a.resume();
  } catch (_) {}
}
if (typeof document !== 'undefined') {
  // After a lock screen or a call an iPhone can say "running" while its clock stands still and nothing plays:
  // a clock that hasn't moved between two taps a second apart means that audio is dead, so start a new one.
  let clock = null;
  const wake = () => {
    const ctx = audioCtx(), now = Date.now();
    if (ctx && ctx.state === 'running') {
      if (clock && clock.ctx === ctx && now - clock.at > 1000 && ctx.currentTime === clock.t) { resetAudio(); unlockAudio(); }
      if (!clock || clock.ctx !== ctx || now - clock.at > 1000) clock = { ctx, at: now, t: ctx.currentTime };
      return;
    }
    unlockAudio();
  };
  ['touchend', 'pointerup', 'click', 'keydown'].forEach(t => document.addEventListener(t, wake, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { const ctx = audioCtx(); if (!document.hidden && ctx && ctx.state !== 'running') { try { ctx.resume(); } catch (_) {} } });
}

// ---- Server clock + countdowns ---------------------------------------------
let clockOffset = 0;
export function syncClock(serverNow) { if (serverNow) clockOffset = serverNow - Date.now(); }
export function serverNow() { return Date.now() + clockOffset; }
export function fmtTime(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
// Any element with data-ends="<server ms>" shows a live m:ss countdown.
function countdown(n) {
  const left = Number(n.dataset.ends) - serverNow();
  const txt = n.dataset.fmt === 's' ? String(Math.max(0, Math.ceil(left / 1000))) : fmtTime(left);
  if (n.textContent !== txt) n.textContent = txt;
  const low = left < 20000; if (n.classList.contains('low') !== low) n.classList.toggle('low', low);
}
setInterval(() => { for (const n of document.querySelectorAll('[data-ends]')) countdown(n); }, 250);

// Players map that also includes a game's computer players.
export function playerMap(room, view) {
  const m = new Map(room.players.map(p => [p.id, p]));
  for (const b of (view && view.bots) || []) m.set(b.id, { ...b, kind: 'cpu', connected: true });
  return m;
}

// ---- Game setup panel (shared by TV and phones) ----------------------------
// Returns { node, getChoice } for a game's seat picker + options.
// "How to play" block: a toggle button plus the game's help lines (hidden when the game has none).
export function helpBlock(help, { open, onToggle, navKey } = {}) {
  if (!Array.isArray(help) || !help.length) return null;
  return el('div', { class: `help${open ? ' open' : ''}` },
    el('button', { class: 'help-toggle', type: 'button', 'data-nav': navKey, 'aria-expanded': open ? 'true' : 'false', onclick: onToggle },
      el('span', { class: 'help-q', 'aria-hidden': 'true' }, '?'), 'How to play', el('span', { class: 'help-caret', 'aria-hidden': 'true' }, open ? '▴' : '▾')),
    open ? el('ol', { class: 'help-list' }, help.map(h => el('li', {}, h))) : null);
}

export function setupPanel(game, players, { navPrefix = 'su', compact = false, helpOpen = !compact, solo = false } = {}) {
  const setup = game.setup || {};
  const kinds = setup.seatKinds || ['phone', 'keyboard', 'gamepad'];
  const kindOf = p => p.kind === 'phone' ? 'phone' : p.input;
  const allowed = players.filter(p => kinds.includes(kindOf(p)));
  const seats = new Set(allowed.slice(0, game.maxPlayers).map(p => p.id));
  const opts = {};
  for (const o of setup.options || []) opts[o.id] = o.default;
  const node = el('div', { class: `su${compact ? ' compact' : ''}` });
  let showHelp = helpOpen;
  function draw() {
    const rows = [];
    rows.push(helpBlock(game.help, { open: showHelp, navKey: `${navPrefix}:help`, onToggle: () => { showHelp = !showHelp; draw(); } }));
    if (!solo) rows.push(el('div', { class: 'su-label' }, game.maxPlayers === 1 ? 'Player' : `Who's playing · up to ${game.maxPlayers}`));
    if (!solo) rows.push(el('div', { class: 'su-seats' }, players.map(p => {
      const ok = kinds.includes(kindOf(p));
      const on = seats.has(p.id);
      return el('button', {
        class: `su-seat${on ? ' on' : ''}`, disabled: !ok, 'data-nav': ok ? `${navPrefix}:seat:${p.id}` : null,
        'aria-pressed': on ? 'true' : 'false',
        onclick: () => { if (on) seats.delete(p.id); else seats.add(p.id); draw(); },
      }, el('span', { class: 'swatch', style: { background: p.color } }), p.name,
        !ok ? el('small', {}, kindOf(p) === 'gamepad' ? 'needs a phone' : 'needs own screen') : null);
    })));
    for (const o of setup.options || []) {
      if (o.showIf?.maxSeats != null && seats.size > o.showIf.maxSeats) continue;
      if (Object.entries(o.showIf?.is || {}).some(([k, want]) => !want.includes(opts[k]))) continue; // only with certain answers to another option
      rows.push(el('div', { class: 'su-label' }, o.label));
      rows.push(el('div', { class: 'su-opts' }, o.choices.map(c => el('button', {
        class: `su-opt${opts[o.id] === c.value ? ' on' : ''}`, 'data-nav': `${navPrefix}:opt:${o.id}:${c.value}`,
        'aria-pressed': opts[o.id] === c.value ? 'true' : 'false',
        onclick: () => { opts[o.id] = c.value; draw(); },
      }, c.label))));
    }
    const note = setup.notes ? (seats.size <= 1 ? setup.notes.solo : setup.notes.multi) : setup.note;
    if (note) rows.push(el('div', { class: 'su-note' }, note));
    node.replaceChildren(...rows.filter(Boolean));
  }
  draw();
  return { node, getChoice: () => ({ seats: [...seats], options: { ...opts } }), redraw: draw };
}

// replaceChildren that skips null/false entries (so conditionals can be inlined).
// Paint game pieces in each player's own colour: sets page-wide CSS variables such as --c4-side-r.
export function paintSides(prefix, seats, players) {
  const root = document.documentElement.style;
  for (const [side, id] of Object.entries(seats || {})) {
    const c = players.get(id)?.color;
    if (c) root.setProperty(`--${prefix}-${side}`, c); else root.removeProperty(`--${prefix}-${side}`);
  }
}
export function put(node, ...kids) { node.replaceChildren(...kids.flat(Infinity).filter(k => k != null && k !== false)); }

// Like put(), but keeps every element that is still the same and only changes what differs. Much less work for a slow
// TV, entrance animations don't start over on every update, and phones keep their scroll position and typed text.
// Rules for a renderer that uses it: after the call, find elements with querySelector instead of holding on to ones
// it just made (the old one may have been kept), and give an element a new data-k when it must be a fresh one (for
// instance a die that should tumble again: 'data-k': v.rollId). Elements the renderer keeps itself are fine too.
export function morph(node, ...kids) {
  const touched = [];
  patchKids(node, kids.flat(Infinity).filter(k => k != null && k !== false).map(k => k.nodeType ? k : document.createTextNode(String(k))), touched);
  if (touched.length && window.GN_RELAYOUT) window.GN_RELAYOUT(touched);
}
function patchKids(old, news, touched) {
  for (let i = 0; i < news.length; i++) {
    const o = old.childNodes[i], n = news[i];
    if (!o) old.append(n); else if (o !== n) patchNode(o, n, touched);
  }
  while (old.childNodes.length > news.length) old.lastChild.remove();
}
const bare = (c) => (c || '').split(/\s+/).filter(x => x && x !== 'nav-focus').join(' ');
function patchNode(o, n, touched) {
  if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) { o.replaceWith(n); return; }
  if (o.nodeType !== 1) { if (o.data !== n.data) o.data = n.data; return; }
  const key = o.getAttribute('data-k') !== n.getAttribute('data-k') || (o.id || '') !== (n.id || '');
  if (key || /^(canvas|video|audio|iframe)$/i.test(o.nodeName)) { o.replaceWith(n); return; }
  const clock = o.hasAttribute('data-ends') && n.hasAttribute('data-ends');
  let moved = false;
  for (const a of [...n.attributes]) {
    if (a.name === 'style') continue;
    if (a.name === 'class') {
      const want = bare(a.value) + (clock && o.classList.contains('low') && !n.classList.contains('low') && o.getAttribute('data-ends') === n.getAttribute('data-ends') ? ' low' : '');
      if (bare(o.getAttribute('class')) !== want) { o.setAttribute('class', want); moved = true; }
    } else if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
  }
  for (const a of [...o.attributes]) if (a.name !== 'style' && !n.hasAttribute(a.name)) { if (a.name === 'class' && !bare(a.value)) continue; o.removeAttribute(a.name); if (a.name === 'class') moved = true; }
  // The style the renderer asked for last time is remembered, because the old-TV layer adds its own margins to it.
  const st = n.getAttribute('style') || '';
  if ((o.__st === undefined ? o.getAttribute('style') || '' : o.__st) !== st) moved = true;
  if (moved && (window.GN_RELAYOUT || (o.getAttribute('style') || '') !== st)) {
    if (st) o.setAttribute('style', st); else o.removeAttribute('style');
    delete o.__lg; delete o.__lgAr;
  }
  o.__st = st;
  if (moved) touched.push(o);
  if (n.__on || o.__on) {
    for (const t in n.__on) if (!o.__on || !(t in o.__on)) o.addEventListener(t, dispatch);
    o.__on = { ...(o.__on || {}) }; for (const t in o.__on) if (!n.__on || !n.__on[t]) o.__on[t] = null;
    Object.assign(o.__on, n.__on);
  }
  if (o.nodeName === 'INPUT' || o.nodeName === 'TEXTAREA') { if (document.activeElement !== o && n.value !== o.value && n.hasAttribute('value')) o.value = n.value; return; }
  if (clock) { countdown(o); return; }
  patchKids(o, [...n.childNodes], touched);
}

// Sidebar helpers shared by TV renderers.
export function helpBox(lines, title = 'How to play') {
  if (!lines?.length) return null;
  return el('div', { class: 'ibox' }, el('div', { class: 'h' }, title), el('ol', { class: 'ibox-list' }, lines.map(t => el('li', {}, t))));
}
export function statRow(items) {
  return el('div', { class: 'stats' }, items.filter(Boolean).map(([value, label]) => el('div', { class: 'stat' }, el('b', {}, String(value)), el('span', {}, label))));
}
