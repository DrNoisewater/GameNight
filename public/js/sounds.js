// Game Night sounds: small synthesized effects (no audio files), with a voice for every game.
//
// Games call the six classic names: sfx.tick(), flip(), rattle(), boom(), splash(), chime(up). What each one
// sounds like depends on the game being played: setSoundTheme(gameId) picks that game's voice from VOICES below,
// so a pool cue never sounds like dice, a chess piece knocks on wood and a quiz answer gets a game-show ding.
// Games can also play any sound by name: sfx.play('pocket'). The list of names is LIB.
let ctx, master, noiseBuf;
export const audioCtx = () => ctx; // undefined until the first sound or unlock
export function resetAudio() { try { ctx && ctx.close(); } catch (_) {} ctx = master = noiseBuf = undefined; }
export function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (_) { ctx = new AC(); }
    master = ctx.createGain(); master.gain.value = 0.9;
    let out = master;
    try { const c = ctx.createDynamicsCompressor(); c.threshold.value = -10; c.ratio.value = 4; master.connect(c); out = c; } catch (_) {}
    out.connect(ctx.destination);
  }
  // iOS suspends (or "interrupts") the context after a lock screen or call; wake it on use.
  if (ctx.state !== 'running') { try { ctx.resume(); } catch (_) {} }
  return ctx;
}

// ---- building blocks -------------------------------------------------------------------------------------------
// One shared second of white noise (making a new buffer per sound was slow on the TV).
function noiseSrc(a) {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = a.createBufferSource(); s.buffer = noiseBuf; return s;
}
// Envelope: quick attack, exponential decay to silence.
function env(a, t, peak, attack, dur, curve = 'exp') {
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  if (curve === 'exp') g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
  else g.gain.linearRampToValueAtTime(0.0001, t + attack + dur);
  return g;
}
// tone({f, f2, type, t, dur, gain, attack, detune})
function tone(a, o) {
  const t = o.t ?? a.currentTime, dur = o.dur ?? 0.2, osc = a.createOscillator();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(o.f, t);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide ?? dur));
  if (o.detune) osc.detune.value = o.detune;
  const g = env(a, t, o.gain ?? 0.2, o.attack ?? 0.004, dur, o.curve);
  let node = osc.connect(g);
  if (o.lp) { const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; node = node.connect(f); }
  node.connect(master);
  osc.start(t); osc.stop(t + (o.attack ?? 0.004) + dur + 0.05);
}
// hiss({t, dur, type, f, f2, q, gain, attack})
function hiss(a, o) {
  const t = o.t ?? a.currentTime, dur = o.dur ?? 0.1, src = noiseSrc(a), f = a.createBiquadFilter();
  f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 2000, t);
  if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
  f.Q.value = o.q ?? 1;
  const g = env(a, t, o.gain ?? 0.3, o.attack ?? 0.002, dur, o.curve);
  src.connect(f).connect(g).connect(master);
  const off = Math.random() * 1.5;
  src.start(t, off); src.stop(t + (o.attack ?? 0.002) + dur + 0.05);
}
const R = (lo, hi) => lo + Math.random() * (hi - lo);
const notes = (a, list, o = {}) => list.forEach((f, i) => tone(a, { type: 'triangle', dur: 0.35, gain: 0.16, ...o, f, t: a.currentTime + i * (o.step ?? 0.09) }));

// ---- the library ------------------------------------------------------------------------------------------------
// Every entry is (audioContext, arg) => void. `arg` is whatever the game passed (chime passes `up`).
const LIB = {
  // interface
  tick: (a) => tone(a, { f: 880, dur: 0.05, gain: 0.06 }),
  blip: (a) => tone(a, { f: 660, f2: 990, type: 'square', dur: 0.05, gain: 0.04, lp: 3000 }),
  tap: (a) => { hiss(a, { f: 3200, q: 2, dur: 0.025, gain: 0.25 }); tone(a, { f: 1400, dur: 0.03, gain: 0.04 }); },
  clockTick: (a) => { hiss(a, { f: 4200, q: 8, dur: 0.02, gain: 0.35 }); tone(a, { f: 2100, dur: 0.02, gain: 0.03 }); },
  woodblock: (a) => { tone(a, { f: R(820, 900), dur: 0.07, gain: 0.22 }); tone(a, { f: 2400, dur: 0.02, gain: 0.05 }); },

  // dice
  diceWood: (a) => { for (let i = 0; i < 9; i++) hiss(a, { t: a.currentTime + i * 0.045 + Math.random() * 0.02, f: R(1800, 3400), q: 1.2, dur: 0.03, gain: 0.5 }); },
  diceCup: (a) => { // shaken in a leather cup, then spilled on the table
    const t = a.currentTime;
    for (let i = 0; i < 7; i++) hiss(a, { t: t + i * 0.06 + R(0, 0.02), type: 'lowpass', f: R(700, 1100), q: 2, dur: 0.05, gain: 0.45 });
    for (let i = 0; i < 6; i++) hiss(a, { t: t + 0.5 + i * 0.05 + R(0, 0.03), f: R(2200, 3800), q: 2, dur: 0.025, gain: 0.4 * (1 - i / 7) });
  },
  dicePlastic: (a) => { const t = a.currentTime; for (let i = 0; i < 7; i++) { const tt = t + i * 0.055 + R(0, 0.02); tone(a, { t: tt, f: R(1600, 2600), dur: 0.025, gain: 0.07 * (1 - i / 8) }); hiss(a, { t: tt, f: 5000, q: 3, dur: 0.015, gain: 0.2 }); } },
  popper: (a) => { tone(a, { f: 300, f2: 120, dur: 0.07, gain: 0.35 }); hiss(a, { f: 900, q: 1, dur: 0.05, gain: 0.3 }); setTimeout(() => LIB.dicePlastic(a), 90); },

  // billiards
  cue: (a) => { tone(a, { f: 1250, f2: 900, dur: 0.045, gain: 0.32 }); hiss(a, { f: 2600, q: 3, dur: 0.03, gain: 0.35 }); tone(a, { f: 180, dur: 0.06, gain: 0.12 }); },
  clack: (a, v = 1) => { const g = Math.min(1, 0.35 + v * 0.25); tone(a, { f: R(2900, 3400), dur: 0.035, gain: 0.22 * g }); tone(a, { f: R(5200, 6000), dur: 0.02, gain: 0.1 * g }); hiss(a, { f: 6000, q: 4, dur: 0.015, gain: 0.25 * g }); },
  rail: (a) => { tone(a, { f: 120, f2: 70, dur: 0.12, gain: 0.3 }); hiss(a, { type: 'lowpass', f: 500, dur: 0.06, gain: 0.3 }); },
  pocket: (a) => { const t = a.currentTime; tone(a, { f: 170, f2: 90, dur: 0.18, gain: 0.35 }); hiss(a, { type: 'lowpass', f: 700, dur: 0.12, gain: 0.3 }); for (let i = 0; i < 4; i++) tone(a, { t: t + 0.16 + i * 0.07 + R(0, 0.02), f: R(900, 1300), dur: 0.04, gain: 0.08 * (1 - i / 5) }); },

  // cards and chips
  flip: (a) => hiss(a, { type: 'highpass', f: 1500, dur: 0.06, gain: 0.4 }),
  cardSnap: (a) => { hiss(a, { f: 2600, q: 0.8, dur: 0.035, gain: 0.5 }); hiss(a, { type: 'lowpass', f: 400, dur: 0.03, gain: 0.25 }); },
  cardSlide: (a) => hiss(a, { f: 1200, f2: 3000, q: 0.7, attack: 0.03, dur: 0.12, gain: 0.25 }),
  shuffle: (a) => { const t = a.currentTime; for (let i = 0; i < 22; i++) hiss(a, { t: t + i * 0.022, f: R(2500, 4500), q: 2, dur: 0.012, gain: 0.25 + 0.15 * Math.sin(i / 3) }); },
  chips: (a) => { const t = a.currentTime; for (let i = 0; i < 4; i++) { tone(a, { t: t + i * 0.05 + R(0, 0.02), f: R(3800, 4600), dur: 0.05, gain: 0.07 }); hiss(a, { t: t + i * 0.05, f: 6500, q: 6, dur: 0.02, gain: 0.18 }); } },
  coin: (a) => { tone(a, { f: 1975, dur: 0.08, gain: 0.12, type: 'square', lp: 5000 }); tone(a, { t: a.currentTime + 0.08, f: 2637, dur: 0.3, gain: 0.12, type: 'square', lp: 5000 }); },
  register: (a) => { LIB.coin(a); hiss(a, { t: a.currentTime + 0.05, f: 3000, q: 1, dur: 0.12, gain: 0.25 }); tone(a, { t: a.currentTime + 0.2, f: 3520, dur: 0.6, gain: 0.08 }); },

  // pieces
  woodKnock: (a) => { tone(a, { f: R(300, 360), f2: 200, dur: 0.09, gain: 0.35 }); hiss(a, { type: 'lowpass', f: 1400, dur: 0.04, gain: 0.3 }); },
  checker: (a) => { tone(a, { f: R(520, 600), f2: 380, dur: 0.07, gain: 0.3 }); hiss(a, { f: 2000, q: 1.5, dur: 0.03, gain: 0.25 }); },
  marble: (a) => { tone(a, { f: R(3100, 3600), dur: 0.25, gain: 0.08 }); tone(a, { f: R(5000, 5600), dur: 0.12, gain: 0.04 }); hiss(a, { f: 7000, q: 5, dur: 0.01, gain: 0.2 }); },
  marbleRoll: (a) => { const t = a.currentTime; for (let i = 0; i < 5; i++) tone(a, { t: t + i * 0.07, f: R(2800, 3800), dur: 0.08, gain: 0.05 * (1 - i / 6) }); },
  tile: (a) => { tone(a, { f: R(1900, 2300), dur: 0.04, gain: 0.18 }); hiss(a, { f: 3500, q: 2, dur: 0.03, gain: 0.35 }); },
  tileShuffle: (a) => { const t = a.currentTime; for (let i = 0; i < 12; i++) { tone(a, { t: t + i * 0.05 + R(0, 0.03), f: R(1700, 2600), dur: 0.03, gain: 0.08 }); } },
  disc: (a) => { const t = a.currentTime; tone(a, { f: 700, f2: 500, dur: 0.06, gain: 0.2, type: 'triangle' }); for (let i = 0; i < 3; i++) tone(a, { t: t + 0.07 + i * 0.05, f: R(600, 800), dur: 0.04, gain: 0.12 / (i + 1), type: 'triangle' }); },
  pegHop: (a) => { tone(a, { f: 400, f2: 800, dur: 0.08, gain: 0.15, type: 'triangle' }); setTimeout(() => LIB.checker(a), 80); },
  pawnStep: (a) => tone(a, { f: R(440, 520), f2: R(620, 700), dur: 0.06, gain: 0.14, type: 'triangle' }),
  seeds: (a) => { const t = a.currentTime; for (let i = 0; i < 6; i++) { tone(a, { t: t + i * 0.08 + R(0, 0.02), f: R(2600, 3400), dur: 0.05, gain: 0.08 }); hiss(a, { t: t + i * 0.08, f: 4500, q: 4, dur: 0.02, gain: 0.15 }); } },

  // words and paper
  paper: (a) => hiss(a, { f: 2200, f2: 900, q: 0.6, attack: 0.02, dur: 0.12, gain: 0.25 }),
  pencil: (a) => { const t = a.currentTime; for (let i = 0; i < 6; i++) hiss(a, { t: t + i * 0.04, f: R(3000, 5000), q: 3, attack: 0.01, dur: 0.03, gain: 0.18 }); },
  chalk: (a) => hiss(a, { f: R(2600, 3200), q: 9, attack: 0.01, dur: 0.09, gain: 0.3 }),
  typewriter: (a) => { tone(a, { f: 160, dur: 0.03, gain: 0.25 }); hiss(a, { f: 3800, q: 2, dur: 0.02, gain: 0.45 }); },
  tileDrop: (a) => { tone(a, { f: R(700, 820), f2: 500, dur: 0.05, gain: 0.25, type: 'triangle' }); hiss(a, { type: 'lowpass', f: 1200, dur: 0.03, gain: 0.25 }); },

  // big moments
  // mini golf (the argument is how hard the ball is hit, 0 to 1)
  golfPutt: (a, k = 0.5) => { hiss(a, { f: 2600, q: 1.5, dur: 0.03, gain: 0.5 + k * 0.5 }); tone(a, { f: 420 + k * 120, type: 'triangle', dur: 0.07, gain: 0.12 + k * 0.14 }); },
  golfKnock: (a, k = 0.5) => { tone(a, { f: 150 + k * 110, f2: 90, dur: 0.09, gain: 0.05 + k * 0.25 }); hiss(a, { type: 'lowpass', f: 1200, dur: 0.02, gain: 0.1 + k * 0.35 }); },
  golfIron: (a, k = 0.5) => [523, 1327, 2113].forEach((f, i) => tone(a, { f, type: 'square', dur: 0.5 - i * 0.12, gain: (0.05 + k * 0.1) / (i + 1), lp: 5000 })),
  golfGhost: (a) => { tone(a, { f: 330, f2: 620, dur: 0.7, attack: 0.25, gain: 0.08 }); tone(a, { f: 337, f2: 600, dur: 0.65, attack: 0.3, gain: 0.06 }); hiss(a, { f: 900, q: 0.6, dur: 0.8, attack: 0.2, gain: 0.08, curve: 'lin' }); },
  golfCup: (a) => { [0, 0.06, 0.11, 0.15].forEach((d, i) => tone(a, { t: a.currentTime + d, f: 700 - i * 60, type: 'triangle', dur: 0.05, gain: 0.2 - i * 0.03 })); [523, 659, 784, 1047].forEach((f, i) => tone(a, { t: a.currentTime + 0.3 + i * 0.09, f, type: 'triangle', dur: 0.4, attack: 0.02, gain: 0.13 })); },
  golfLip: (a) => tone(a, { f: 1900, type: 'triangle', dur: 0.04, gain: 0.08 }),
  boom: (a) => { hiss(a, { type: 'lowpass', f: 900, f2: 80, dur: 0.9, gain: 0.9 }); tone(a, { f: 120, f2: 40, dur: 0.6, gain: 0.5 }); },
  thunder: (a) => { hiss(a, { type: 'lowpass', f: 400, f2: 60, attack: 0.08, dur: 1.6, gain: 0.8 }); tone(a, { f: 70, f2: 35, attack: 0.05, dur: 1.2, gain: 0.35 }); },
  explosion: (a) => { hiss(a, { type: 'lowpass', f: 2400, f2: 90, dur: 1.1, gain: 1 }); tone(a, { f: 90, f2: 30, dur: 0.8, gain: 0.6 }); },
  splash: (a) => hiss(a, { f: 2500, f2: 600, q: 0.8, attack: 0.15, dur: 0.55, gain: 0.35, curve: 'lin' }),
  plop: (a) => { tone(a, { f: 280, f2: 900, dur: 0.12, gain: 0.25 }); hiss(a, { f: 1500, f2: 400, dur: 0.25, gain: 0.15 }); },
  sonar: (a) => { tone(a, { f: 1320, dur: 0.9, gain: 0.15, attack: 0.005 }); tone(a, { t: a.currentTime + 0.25, f: 1320, dur: 0.6, gain: 0.04 }); },
  thunk: (a) => { tone(a, { f: 220, f2: 110, dur: 0.12, gain: 0.45 }); hiss(a, { f: 900, q: 1, dur: 0.05, gain: 0.4 }); tone(a, { f: 160, dur: 0.25, gain: 0.08, type: 'triangle' }); },
  whoosh: (a) => hiss(a, { f: 600, f2: 2600, q: 1.2, attack: 0.12, dur: 0.2, gain: 0.3, curve: 'lin' }),
  crash: (a) => { const t = a.currentTime; hiss(a, { type: 'lowpass', f: 1500, f2: 200, dur: 0.7, gain: 0.7 }); for (let i = 0; i < 8; i++) tone(a, { t: t + i * 0.06 + R(0, 0.04), f: R(250, 500), dur: 0.08, gain: 0.15, type: 'triangle' }); },
  crack: (a) => { hiss(a, { type: 'highpass', f: 2500, dur: 0.05, gain: 0.6 }); tone(a, { f: R(1800, 2400), f2: 900, dur: 0.12, gain: 0.12 }); },
  shatter: (a) => { const t = a.currentTime; hiss(a, { type: 'highpass', f: 3000, dur: 0.4, gain: 0.5 }); for (let i = 0; i < 7; i++) tone(a, { t: t + i * 0.035, f: R(3000, 6000), dur: 0.15, gain: 0.06 }); },
  pop: (a) => { tone(a, { f: 500, f2: 1400, dur: 0.05, gain: 0.3 }); hiss(a, { f: 2000, q: 2, dur: 0.02, gain: 0.3 }); },
  squish: (a) => { tone(a, { f: 180, f2: 90, dur: 0.25, gain: 0.25, type: 'sawtooth', lp: 600 }); hiss(a, { type: 'lowpass', f: 900, f2: 200, attack: 0.03, dur: 0.25, gain: 0.35 }); },
  splat: (a) => { hiss(a, { type: 'lowpass', f: 1800, f2: 150, dur: 0.35, gain: 0.8 }); tone(a, { f: 140, f2: 60, dur: 0.3, gain: 0.4, type: 'sawtooth', lp: 500 }); },
  boing: (a) => { tone(a, { f: 180, f2: 520, glide: 0.12, dur: 0.4, gain: 0.25, type: 'triangle' }); tone(a, { t: a.currentTime + 0.12, f: 520, f2: 260, dur: 0.3, gain: 0.1, type: 'triangle' }); },
  slideDown: (a) => tone(a, { f: 1400, f2: 300, dur: 0.7, gain: 0.14, type: 'sine', attack: 0.02 }),
  climbUp: (a) => notes(a, [392, 494, 587, 784], { step: 0.07, dur: 0.12, type: 'square', gain: 0.06, lp: 2500 }),
  snore: (a) => { tone(a, { f: 70, f2: 95, attack: 0.5, dur: 0.6, gain: 0.25, type: 'sawtooth', lp: 400, curve: 'lin' }); hiss(a, { type: 'lowpass', f: 600, attack: 0.5, dur: 0.6, gain: 0.25, curve: 'lin' }); },
  snap: (a) => { tone(a, { f: 160, f2: 60, dur: 0.12, gain: 0.5 }); hiss(a, { type: 'highpass', f: 2500, dur: 0.04, gain: 0.7 }); },
  spring: (a) => { for (let i = 0; i < 4; i++) tone(a, { t: a.currentTime + i * 0.06, f: 300 + i * 120, f2: 200 + i * 100, dur: 0.06, gain: 0.08, type: 'triangle' }); },
  chomp: (a) => { tone(a, { f: 200, f2: 120, dur: 0.07, gain: 0.35, type: 'square', lp: 1200 }); hiss(a, { type: 'lowpass', f: 1000, dur: 0.05, gain: 0.3 }); },
  creak: (a) => { tone(a, { f: 120, f2: 210, attack: 0.08, dur: 0.6, gain: 0.12, type: 'sawtooth', lp: 900, curve: 'lin' }); tone(a, { f: 123, f2: 190, attack: 0.08, dur: 0.6, gain: 0.08, type: 'sawtooth', lp: 1300, curve: 'lin' }); },
  steps: (a) => { const t = a.currentTime; for (let i = 0; i < 4; i++) { tone(a, { t: t + i * 0.22, f: 110, f2: 70, dur: 0.08, gain: 0.3 }); hiss(a, { t: t + i * 0.22, type: 'lowpass', f: 600, dur: 0.05, gain: 0.2 }); } },
  passage: (a) => { LIB.creak(a); const t = a.currentTime; hiss(a, { t: t + 0.3, f: 300, f2: 1200, q: 0.8, attack: 0.25, dur: 0.6, gain: 0.25, curve: 'lin' }); tone(a, { t: t + 0.2, f: 55, attack: 0.3, dur: 0.9, gain: 0.25 }); },
  spinner: (a) => { const t = a.currentTime; let d = 0; for (let i = 0; i < 16; i++) { d += 0.03 + i * i * 0.0016; hiss(a, { t: t + d, f: 3200, q: 6, dur: 0.012, gain: 0.45 }); tone(a, { t: t + d, f: 1700, dur: 0.02, gain: 0.04 }); } },
  ropeSnap: (a) => { hiss(a, { type: 'highpass', f: 1800, dur: 0.06, gain: 0.5 }); tone(a, { f: 600, f2: 150, dur: 0.18, gain: 0.12, type: 'triangle' }); },
  balloonPop: (a) => { hiss(a, { type: 'lowpass', f: 3000, f2: 300, dur: 0.25, gain: 1 }); tone(a, { f: 150, f2: 50, dur: 0.2, gain: 0.4 }); },
  foghorn: (a) => { tone(a, { f: 98, attack: 0.15, dur: 1.4, gain: 0.18, type: 'sawtooth', lp: 500, curve: 'lin' }); tone(a, { f: 98.6, attack: 0.15, dur: 1.4, gain: 0.12, type: 'square', lp: 400, curve: 'lin' }); },
  waves: (a) => hiss(a, { type: 'lowpass', f: 500, f2: 1400, attack: 0.6, dur: 1.2, gain: 0.3, curve: 'lin' }),
  wheelTick: (a) => { hiss(a, { f: 3000, q: 6, dur: 0.012, gain: 0.5 }); tone(a, { f: 1900, dur: 0.02, gain: 0.05 }); },
  buzzer: (a) => { tone(a, { f: 110, dur: 0.55, gain: 0.14, type: 'sawtooth', lp: 1500, curve: 'lin' }); tone(a, { f: 116, dur: 0.55, gain: 0.12, type: 'square', lp: 1200, curve: 'lin' }); },
  buzzIn: (a) => { tone(a, { f: 880, dur: 0.18, gain: 0.12, type: 'square', lp: 3000 }); tone(a, { f: 1320, dur: 0.18, gain: 0.06, type: 'square', lp: 3000 }); },
  ding: (a) => { tone(a, { f: 1568, dur: 1.2, gain: 0.16 }); tone(a, { f: 3136, dur: 0.6, gain: 0.05 }); tone(a, { f: 1572, dur: 1.2, gain: 0.08 }); },
  airhorn: (a) => { tone(a, { f: 440, dur: 0.6, gain: 0.12, type: 'sawtooth', lp: 2200, attack: 0.02, curve: 'lin' }); tone(a, { f: 554, dur: 0.6, gain: 0.1, type: 'sawtooth', lp: 2200, attack: 0.02, curve: 'lin' }); },
  puck: (a) => { tone(a, { f: R(900, 1100), dur: 0.03, gain: 0.3, type: 'triangle' }); hiss(a, { f: 2500, q: 2, dur: 0.02, gain: 0.3 }); },
  cupHit: (a) => { tone(a, { f: R(700, 800), f2: 500, dur: 0.15, gain: 0.2, type: 'triangle' }); tone(a, { f: 1500, dur: 0.06, gain: 0.05 }); },
  blockSlide: (a) => { hiss(a, { type: 'lowpass', f: 900, attack: 0.05, dur: 0.25, gain: 0.35, curve: 'lin' }); tone(a, { f: 230, dur: 0.2, gain: 0.08, type: 'triangle' }); },
  blockFall: (a) => { const t = a.currentTime; for (let i = 0; i < 10; i++) { tone(a, { t: t + i * 0.07 + R(0, 0.05), f: R(220, 420), f2: 150, dur: 0.1, gain: 0.2, type: 'triangle' }); hiss(a, { t: t + i * 0.07, type: 'lowpass', f: 1400, dur: 0.06, gain: 0.25 }); } },
  rustle: (a) => { const t = a.currentTime; for (let i = 0; i < 5; i++) hiss(a, { t: t + i * 0.05, f: R(1500, 4000), q: 1.5, attack: 0.02, dur: 0.06, gain: 0.15 }); },
  caw: (a) => { tone(a, { f: 700, f2: 450, dur: 0.25, gain: 0.12, type: 'sawtooth', lp: 1800 }); tone(a, { t: a.currentTime + 0.3, f: 680, f2: 420, dur: 0.25, gain: 0.1, type: 'sawtooth', lp: 1800 }); },
  bite: (a) => { tone(a, { f: 900, f2: 300, dur: 0.06, gain: 0.25, type: 'square', lp: 2500 }); hiss(a, { f: 3000, q: 1, dur: 0.04, gain: 0.3 }); },
  sparkle: (a) => notes(a, [2093, 2637, 3136, 4186], { step: 0.05, dur: 0.25, type: 'sine', gain: 0.05 }),
  gong: (a) => { tone(a, { f: 98, dur: 2.5, gain: 0.3 }); tone(a, { f: 196.5, dur: 2, gain: 0.12 }); tone(a, { f: 263, dur: 1.4, gain: 0.08 }); tone(a, { f: 411, dur: 1, gain: 0.05 }); },

  // "something good / turn changes" in many instruments (arg: up = true for good, false for bad)
  chime: (a, up = true) => notes(a, up ? [523, 659, 784] : [392, 330, 262], { dur: 0.35 }),
  bell: (a, up = true) => (up ? [523, 784, 1047] : [440, 349, 262]).forEach((f, i) => { const t = a.currentTime + i * 0.18; tone(a, { t, f, dur: 1.2, gain: 0.12 }); tone(a, { t, f: f * 2.76, dur: 0.5, gain: 0.03 }); }),
  organ: (a, up = true) => (up ? [[262, 330, 392], [349, 440, 523]] : [[294, 349, 440], [262, 311, 392]]).forEach((ch, i) => ch.forEach(f => { const t = a.currentTime + i * 0.38; tone(a, { t, f, dur: 0.55, gain: 0.05, type: 'sawtooth', lp: 1400, attack: 0.04, curve: 'lin' }); tone(a, { t, f: f / 2, dur: 0.55, gain: 0.05, attack: 0.04, curve: 'lin' }); })),
  marimba: (a, up = true) => notes(a, up ? [523, 659, 784, 1047] : [784, 659, 523, 392], { step: 0.08, dur: 0.22, type: 'sine', gain: 0.2 }),
  musicBox: (a, up = true) => notes(a, up ? [1047, 1319, 1568, 2093] : [1568, 1319, 1047, 784], { step: 0.11, dur: 0.6, type: 'sine', gain: 0.08 }),
  fanfare: (a, up = true) => up ? [[392, 0], [523, 0.12], [659, 0.24], [784, 0.36]].forEach(([f, d]) => tone(a, { t: a.currentTime + d, f, dur: d === 0.36 ? 0.7 : 0.14, gain: 0.08, type: 'sawtooth', lp: 2200, attack: 0.02 })) : LIB.trombone(a),
  trombone: (a) => [[392, 0], [370, 0.3], [349, 0.6], [330, 0.9]].forEach(([f, d], i) => tone(a, { t: a.currentTime + d, f, f2: i === 3 ? 300 : undefined, dur: i === 3 ? 0.8 : 0.28, gain: 0.08, type: 'sawtooth', lp: 1000, attack: 0.03 })),
  arcade: (a, up = true) => notes(a, up ? [523, 659, 784, 1047, 1319] : [659, 523, 415, 330], { step: 0.06, dur: 0.1, type: 'square', gain: 0.05, lp: 4000 }),
  harp: (a, up = true) => notes(a, up ? [392, 494, 587, 784, 988] : [784, 587, 494, 392], { step: 0.06, dur: 0.7, type: 'triangle', gain: 0.07 }),
  jazz: (a, up = true) => (up ? [[349, 440, 523, 659]] : [[330, 392, 466, 587]]).forEach(ch => ch.forEach((f, i) => tone(a, { t: a.currentTime + i * 0.03, f, dur: 0.9, gain: 0.05, type: 'triangle', lp: 1800 }))),
  steel: (a, up = true) => notes(a, up ? [587, 740, 880, 1175] : [880, 740, 587, 440], { step: 0.1, dur: 0.4, type: 'sine', gain: 0.12 }),
  ship: (a, up = true) => up ? [0, 0.2].forEach(d => tone(a, { t: a.currentTime + d, f: 1046, dur: 0.6, gain: 0.08, type: 'triangle' })) : tone(a, { f: 220, f2: 110, dur: 0.9, gain: 0.15, type: 'sawtooth', lp: 700 }),
  pluck: (a, up = true) => notes(a, up ? [330, 415, 494, 659] : [494, 415, 330, 247], { step: 0.07, dur: 0.3, type: 'sawtooth', gain: 0.05, lp: 1600 }),
  glass: (a, up = true) => notes(a, up ? [1319, 1760, 2093] : [1760, 1397, 1175], { step: 0.12, dur: 1, type: 'sine', gain: 0.06 }),
  koto: (a, up = true) => notes(a, up ? [440, 523, 587, 659, 880] : [880, 659, 587, 523, 440], { step: 0.09, dur: 0.5, type: 'triangle', gain: 0.08, lp: 2500 }),
  showDing: (a, up = true) => up ? LIB.ding(a) : LIB.buzzer(a),
};

// ---- a voice per game: which library sound each of the six classic calls makes ---------------------------------
// tick = small move / focus, flip = card or piece moved, rattle = dice or shuffle, boom = big bad thing,
// splash = miss / near thing, chime = good thing (or bad with up = false).
const V = (tick, flip, rattle, boom, splash, chime) => ({ tick, flip, rattle, boom, splash, chime });
const VOICES = {
  default: V('tick', 'flip', 'diceWood', 'boom', 'splash', 'chime'),
  lobby: V('tick', 'flip', 'diceWood', 'boom', 'splash', 'marimba'),
  // billiards and pub games
  pool: V('clack', 'rail', 'pocket', 'pocket', 'rail', 'jazz'),
  minigolf: V('tick', 'golfPutt', 'golfKnock', 'boom', 'splash', 'marimba'),
  darts: V('chalk', 'thunk', 'chalk', 'thunk', 'whoosh', 'pluck'),
  cuppong: V('cupHit', 'cupHit', 'plop', 'splash', 'splash', 'airhorn'),
  airhockey: V('puck', 'puck', 'puck', 'airhorn', 'whoosh', 'arcade'),
  // dice
  yacht: V('woodblock', 'woodblock', 'diceCup', 'boom', 'splash', 'steel'),
  poprace: V('pop', 'pawnStep', 'popper', 'boing', 'splash', 'arcade'),
  // casino and cards
  poker: V('chips', 'cardSnap', 'shuffle', 'chips', 'cardSlide', 'jazz'),
  blackjack: V('chips', 'cardSnap', 'shuffle', 'trombone', 'cardSlide', 'fanfare'),
  hearts: V('tick', 'cardSnap', 'shuffle', 'boom', 'cardSlide', 'harp'),
  spades: V('tick', 'cardSnap', 'shuffle', 'boom', 'cardSlide', 'pluck'),
  euchre: V('woodblock', 'cardSnap', 'shuffle', 'boom', 'cardSlide', 'jazz'),
  ginrummy: V('tick', 'cardSlide', 'shuffle', 'boom', 'cardSlide', 'jazz'),
  tensteps: V('tick', 'cardSnap', 'shuffle', 'trombone', 'cardSlide', 'marimba'),
  crazyeights: V('blip', 'cardSnap', 'shuffle', 'boing', 'cardSlide', 'steel'),
  wildcards: V('blip', 'cardSnap', 'shuffle', 'boing', 'whoosh', 'arcade'),
  war: V('tick', 'cardSnap', 'shuffle', 'explosion', 'whoosh', 'fanfare'),
  cheat: V('tick', 'cardSlide', 'shuffle', 'buzzer', 'cardSlide', 'jazz'),
  gofish: V('tick', 'cardSnap', 'shuffle', 'splash', 'plop', 'steel'),
  spoons: V('tick', 'cardSnap', 'shuffle', 'crash', 'cardSlide', 'arcade'),
  solitaire: V('tick', 'cardSnap', 'shuffle', 'boom', 'cardSlide', 'harp'),
  landlord: V('tick', 'paper', 'dicePlastic', 'register', 'paper', 'register'),
  // board games
  chess: V('woodKnock', 'woodKnock', 'woodKnock', 'gong', 'woodKnock', 'organ'),
  checkers: V('checker', 'checker', 'checker', 'boom', 'checker', 'pluck'),
  chinesecheckers: V('marble', 'marble', 'marbleRoll', 'boom', 'marble', 'glass'),
  connectfour: V('blip', 'disc', 'disc', 'crash', 'disc', 'arcade'),
  mancala: V('seeds', 'seeds', 'seeds', 'boom', 'seeds', 'marimba'),
  dominoes: V('tile', 'tile', 'tileShuffle', 'boom', 'tile', 'steel'),
  mahjong: V('tile', 'tile', 'tileShuffle', 'gong', 'tile', 'koto'),
  mystery: V('clockTick', 'paper', 'diceWood', 'thunder', 'waves', 'organ'),
  conquest: V('tick', 'paper', 'diceWood', 'explosion', 'whoosh', 'fanfare'),
  seabattle: V('blip', 'sonar', 'sonar', 'explosion', 'splash', 'ship'),
  lifepath: V('tick', 'pawnStep', 'spinner', 'trombone', 'whoosh', 'fanfare'),
  ladders: V('pawnStep', 'pawnStep', 'spinner', 'slideDown', 'slideDown', 'climbUp'),
  sweettrail: V('pawnStep', 'pawnStep', 'cardSnap', 'boing', 'whoosh', 'musicBox'),
  pawnrush: V('pawnStep', 'cardSnap', 'shuffle', 'boing', 'whoosh', 'arcade'),
  orchard: V('pawnStep', 'rustle', 'spinner', 'caw', 'rustle', 'marimba'),
  // words and puzzles
  wordtiles: V('tileDrop', 'tileDrop', 'tileShuffle', 'boom', 'paper', 'marimba'),
  stackwords: V('tileDrop', 'tileDrop', 'tileShuffle', 'boom', 'paper', 'glass'),
  wordhunt: V('typewriter', 'typewriter', 'tileShuffle', 'boom', 'paper', 'pluck'),
  sudokurace: V('pencil', 'pencil', 'paper', 'boom', 'paper', 'glass'),
  hangman: V('blip', 'tileDrop', 'whoosh', 'balloonPop', 'ropeSnap', 'harp'),
  spinsolve: V('wheelTick', 'ding', 'spinner', 'buzzer', 'whoosh', 'showDing'),
  quizboard: V('blip', 'buzzIn', 'whoosh', 'buzzer', 'whoosh', 'showDing'),
  twentyq: V('blip', 'pop', 'whoosh', 'buzzer', 'whoosh', 'showDing'),
  // party
  doodle: V('pencil', 'pencil', 'paper', 'boom', 'pencil', 'marimba'),
  oddoneout: V('tick', 'paper', 'whoosh', 'buzzer', 'whoosh', 'jazz'),
  fibfinder: V('typewriter', 'paper', 'whoosh', 'trombone', 'whoosh', 'fanfare'),
  guessface: V('tick', 'flip', 'whoosh', 'buzzer', 'whoosh', 'showDing'),
  reflex: V('blip', 'blip', 'blip', 'buzzer', 'whoosh', 'arcade'),
  memory: V('tick', 'cardSnap', 'shuffle', 'boing', 'cardSlide', 'sparkle'),
  // action and kids
  hippos: V('marble', 'chomp', 'marbleRoll', 'boing', 'marble', 'arcade'),
  icebreak: V('crack', 'crack', 'crack', 'shatter', 'crack', 'glass'),
  mousetrap: V('tick', 'spring', 'dicePlastic', 'snap', 'whoosh', 'musicBox'),
  sleepydad: V('steps', 'creak', 'dicePlastic', 'snore', 'creak', 'musicBox'),
  snotgame: V('squish', 'squish', 'squish', 'splat', 'squish', 'boing'),
  stacktower: V('woodblock', 'blockSlide', 'blockSlide', 'blockFall', 'woodblock', 'marimba'),
};

let voice = VOICES.default;
export function setSoundTheme(id) { voice = VOICES[id] || VOICES.default; }

function play(name, arg) {
  const f = LIB[name];
  if (!f) return;
  try {
    const a = ac();
    // While the browser holds audio back its clock stands still: sounds queued now would all blare at once later.
    // So one is played late only if audio starts right away (the tap that unlocks a phone), else skipped.
    if (a.state !== 'running') { const t = Date.now(); const p = a.resume(); if (p && p.then) p.then(() => { if (Date.now() - t < 400) f(a, arg); }).catch(() => {}); return; }
    f(a, arg);
  } catch (e) { console.warn('sound', name, e.message); }
}
export const sfx = {
  play,
  tick: () => play(voice.tick),
  flip: () => play(voice.flip),
  rattle: () => play(voice.rattle),
  boom: () => play(voice.boom),
  splash: () => play(voice.splash),
  chime: (up = true) => play(voice.chime, up),
};
