// Tiny client for the Game Night server: one SSE stream in, JSON POSTs out.
export function connect(url, onMessage, onStatus) {
  let es, dead = false;
  function open() {
    es = new EventSource(url);
    es.onopen = () => onStatus && onStatus(true);
    es.onerror = () => { onStatus && onStatus(false); };
    es.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.type === 'gone') { es.close(); dead = true; }
      onMessage(msg);
    };
  }
  open();
  return { close() { dead = true; es.close(); }, get dead() { return dead; } };
}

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
  for (const k of kids.flat()) if (k != null && k !== false) n.append(k.nodeType ? k : document.createTextNode(String(k)));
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
function ac() { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); return ctx; }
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
  // Mini golf.
  putt(k = 0.5) { noise(0.025, 'bandpass', 2600, 0.5 + k * 0.6, 4); tone(420 + k * 120, 0.07, 0.12 + k * 0.14, 'triangle'); },
  knock(k = 0.5) { tone(150 + k * 110, 0.09, 0.05 + k * 0.25, 'sine', 90); noise(0.02, 'lowpass', 1200, 0.1 + k * 0.35, 3); },
  iron(k = 0.5) { [523, 1327, 2113].forEach((f, i) => tone(f, 0.5 - i * 0.12, (0.05 + k * 0.1) / (i + 1), 'square')); },
  ghost() { tone(330, 0.9, 0.08, 'sine', 620, 0.25); tone(337, 0.9, 0.06, 'sine', 600, 0.3); noise(0.8, 'bandpass', 900, 0.1, 0.5); },
  cup() {
    [0, 0.06, 0.11, 0.15].forEach((dt, i) => tone(700 - i * 60, 0.05, 0.2 - i * 0.03, 'triangle', null, 0.005, dt));
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 0.13, 'triangle', null, 0.02, 0.3 + i * 0.09));
  },
  lip() { tone(1900, 0.04, 0.08, 'triangle'); },
  tick() {
    try {
      const a = ac(), o = a.createOscillator(), g = a.createGain(), now = a.currentTime;
      o.frequency.value = 880; g.gain.setValueAtTime(0.06, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      o.connect(g).connect(a.destination); o.start(now); o.stop(now + 0.07);
    } catch (_) {}
  },
};
// One decaying note (optionally sliding in pitch), and one burst of filtered noise.
function tone(freq, len, vol, type = 'sine', slideTo = null, attack = 0.005, delay = 0) {
  try {
    const a = ac(), t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + len + 0.05);
  } catch (_) {}
}
function noise(len, filter, freq, vol, decay) {
  try {
    const a = ac(), buf = a.createBuffer(1, Math.ceil(a.sampleRate * len), a.sampleRate), d = buf.getChannelData(0);
    for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / d.length, decay);
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = buf; f.type = filter; f.frequency.value = freq; g.gain.value = vol;
    src.connect(f).connect(g).connect(a.destination); src.start();
  } catch (_) {}
}
export function unlockAudio() { try { ac().resume(); } catch (_) {} }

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
export function put(node, ...kids) { node.replaceChildren(...kids.flat().filter(k => k != null && k !== false)); }
