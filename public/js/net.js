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
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...extra(), data }), keepalive: true })
      .catch(() => {}).finally(() => { busy = false; if (next) { const d = next; next = null; go(d); } });
  };
  return (data) => { if (busy) next = data; else go(data); };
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

export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sv == null) continue; if (sk.startsWith('--')) n.style.setProperty(sk, sv); else n.style[sk] = sv; } }
    else if (k.startsWith('on')) n.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') n.innerHTML = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) n.append(k.nodeType ? k : document.createTextNode(String(k)));
  return n;
}

// Draw a die face (pips) into an element.
const PIPS = { tl: [28, 28], tr: [72, 28], ml: [28, 50], c: [50, 50], mr: [72, 50], bl: [28, 72], br: [72, 72] };
const FACES = { 1: ['c'], 2: ['tl', 'br'], 3: ['tl', 'c', 'br'], 4: ['tl', 'tr', 'bl', 'br'], 5: ['tl', 'tr', 'c', 'bl', 'br'], 6: ['tl', 'tr', 'ml', 'mr', 'bl', 'br'] };
export function dieFace(value) {
  return FACES[value].map(k => el('span', { class: 'pip', style: { left: PIPS[k][0] + '%', top: PIPS[k][1] + '%' } }));
}

export function toast(message, ms = 2600) {
  let host = document.getElementById('toasts');
  if (!host) { host = el('div', { id: 'toasts' }); document.body.append(host); }
  const t = el('div', { class: 'toast' }, message);
  while (host.children.length >= 3) host.firstElementChild.remove();
  host.append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, ms);
}

// Small synthesized sounds (no audio files needed).
let ctx;
function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (_) { ctx = new AC(); }
  }
  // iOS suspends (or "interrupts") the context after a lock screen or call; wake it on use.
  if (ctx.state !== 'running') { try { ctx.resume(); } catch (_) {} }
  return ctx;
}
export const sfx = {
  rattle() {
    try {
      const a = ac(), now = a.currentTime;
      for (let i = 0; i < 9; i++) {
        const t = now + i * 0.045 + Math.random() * 0.02;
        const len = 0.03, buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = buf.getChannelData(0);
        for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / d.length, 3);
        const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
        src.buffer = buf; f.type = 'bandpass'; f.frequency.value = 1800 + Math.random() * 1600; g.gain.value = 0.5;
        src.connect(f).connect(g).connect(a.destination); src.start(t);
      }
    } catch (_) {}
  },
  chime(up = true) {
    try {
      const a = ac(), now = a.currentTime;
      [0, 0.09, 0.18].forEach((dt, i) => {
        const o = a.createOscillator(), g = a.createGain();
        o.type = 'triangle'; o.frequency.value = (up ? [523, 659, 784] : [392, 330, 262])[i];
        g.gain.setValueAtTime(0.0001, now + dt); g.gain.exponentialRampToValueAtTime(0.18, now + dt + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dt + 0.35);
        o.connect(g).connect(a.destination); o.start(now + dt); o.stop(now + dt + 0.4);
      });
    } catch (_) {}
  },
  boom() {
    try {
      const a = ac(), now = a.currentTime, len = 0.9;
      const buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = buf.getChannelData(0);
      for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / d.length, 2.2);
      const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      src.buffer = buf; f.type = 'lowpass'; f.frequency.setValueAtTime(900, now); f.frequency.exponentialRampToValueAtTime(80, now + len);
      g.gain.value = 0.9; src.connect(f).connect(g).connect(a.destination); src.start(now);
      const o = a.createOscillator(), og = a.createGain(); o.frequency.setValueAtTime(120, now); o.frequency.exponentialRampToValueAtTime(40, now + 0.5);
      og.gain.setValueAtTime(0.5, now); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.6); o.connect(og).connect(a.destination); o.start(now); o.stop(now + 0.6);
    } catch (_) {}
  },
  splash() {
    try {
      const a = ac(), now = a.currentTime, len = 0.7;
      const buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = buf.getChannelData(0);
      for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * Math.sin(Math.PI * j / d.length) * 0.6;
      const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      src.buffer = buf; f.type = 'bandpass'; f.frequency.setValueAtTime(2500, now); f.frequency.exponentialRampToValueAtTime(600, now + len); f.Q.value = 0.8;
      g.gain.value = 0.35; src.connect(f).connect(g).connect(a.destination); src.start(now);
    } catch (_) {}
  },
  flip() {
    try {
      const a = ac(), now = a.currentTime, len = 0.06;
      const buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = buf.getChannelData(0);
      for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / d.length, 4);
      const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      src.buffer = buf; f.type = 'highpass'; f.frequency.value = 1500; g.gain.value = 0.4;
      src.connect(f).connect(g).connect(a.destination); src.start(now);
    } catch (_) {}
  },
  tick() {
    try {
      const a = ac(), o = a.createOscillator(), g = a.createGain(), now = a.currentTime;
      o.frequency.value = 880; g.gain.setValueAtTime(0.06, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      o.connect(g).connect(a.destination); o.start(now); o.stop(now + 0.07);
    } catch (_) {}
  },
};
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
  const wake = () => { if (!ctx || ctx.state !== 'running') unlockAudio(); };
  ['touchend', 'pointerup', 'click', 'keydown'].forEach(t => document.addEventListener(t, wake, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx && ctx.state !== 'running') { try { ctx.resume(); } catch (_) {} } });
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
setInterval(() => {
  for (const n of document.querySelectorAll('[data-ends]')) {
    const left = Number(n.dataset.ends) - serverNow();
    const txt = n.dataset.fmt === 's' ? String(Math.max(0, Math.ceil(left / 1000))) : fmtTime(left);
    if (n.textContent !== txt) n.textContent = txt;
    n.classList.toggle('low', left < 20000);
  }
}, 250);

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

export function setupPanel(game, players, { navPrefix = 'su', compact = false, helpOpen = !compact } = {}) {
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
    rows.push(el('div', { class: 'su-label' }, game.maxPlayers === 1 ? 'Player' : `Who's playing · up to ${game.maxPlayers}`));
    rows.push(el('div', { class: 'su-seats' }, players.map(p => {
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

// Sidebar helpers shared by TV renderers.
export function helpBox(lines, title = 'How to play') {
  if (!lines?.length) return null;
  return el('div', { class: 'ibox' }, el('div', { class: 'h' }, title), el('ol', { class: 'ibox-list' }, lines.map(t => el('li', {}, t))));
}
export function statRow(items) {
  return el('div', { class: 'stats' }, items.filter(Boolean).map(([value, label]) => el('div', { class: 'stat' }, el('b', {}, String(value)), el('span', {}, label))));
}
