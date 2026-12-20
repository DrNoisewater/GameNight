// Darts: board drawing shared by the TV texture and the phone's aiming board (no three.js here).
export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
export const RING = { bull: 6.35, outer: 15.9, tripleIn: 99, tripleOut: 107, doubleIn: 162, doubleOut: 170, board: 225 };
export const COL = { black: '#15130f', cream: '#e8dbb3', red: '#b4261d', green: '#1b6a3a', wire: '#cfd3d6' };

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Same scoring geometry as the server (games/darts.js), for the label under the reticle.
export function labelAt(x, y) {
  const r = Math.hypot(x, y);
  if (r <= RING.bull) return { label: 'Bull', pts: 50 };
  if (r <= RING.outer) return { label: '25', pts: 25 };
  if (r > RING.doubleOut) return { label: 'Miss', pts: 0 };
  const deg = ((90 - Math.atan2(y, x) * 180 / Math.PI) % 360 + 360) % 360;
  const n = ORDER[Math.floor((deg + 9) / 18) % 20];
  const m = r >= RING.doubleIn ? 2 : r >= RING.tripleIn && r <= RING.tripleOut ? 3 : 1;
  return { label: (m === 3 ? 'T' : m === 2 ? 'D' : '') + n, pts: n * m };
}

// Draws the board into a square canvas context of `size` px; the whole board (225 mm radius) fills it.
// fibre: sisal texture (short random fibres + mottling), wire: the metal spider, numbers: the number ring.
export function drawBoard(g, size, { numbers = true, fibre = true, wire = true } = {}) {
  const c = size / 2, k = c / RING.board, R = rng(41), deg = Math.PI / 180;
  g.save();
  g.fillStyle = '#0b0a08'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
  const wedge = (r0, r1, i, col) => {
    const a0 = (-90 - 9 + i * 18) * deg, a1 = a0 + 18 * deg;
    g.fillStyle = col; g.beginPath(); g.arc(c, c, r1 * k, a0, a1); g.arc(c, c, r0 * k, a1, a0, true); g.closePath(); g.fill();
  };
  for (let i = 0; i < 20; i++) {
    const even = i % 2 === 0;
    wedge(RING.outer, RING.tripleIn, i, even ? COL.black : COL.cream);
    wedge(RING.tripleIn, RING.tripleOut, i, even ? COL.red : COL.green);
    wedge(RING.tripleOut, RING.doubleIn, i, even ? COL.black : COL.cream);
    wedge(RING.doubleIn, RING.doubleOut, i, even ? COL.red : COL.green);
  }
  g.fillStyle = COL.green; g.beginPath(); g.arc(c, c, RING.outer * k, 0, 7); g.fill();
  g.fillStyle = COL.red; g.beginPath(); g.arc(c, c, RING.bull * k, 0, 7); g.fill();
  if (fibre) { // sisal: many short fibres in random directions, light and dark, plus soft mottling
    g.save(); g.beginPath(); g.arc(c, c, RING.board * k, 0, 7); g.clip();
    const n = Math.round(size * size / 38), len = Math.max(2, size / 260);
    g.lineWidth = Math.max(0.6, size / 1400); g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = R() * size, y = R() * size, a = R() * 6.283, l = len * (0.5 + R() * 1.6), t = R();
      g.strokeStyle = t < 0.45 ? 'rgba(255,248,225,.10)' : t < 0.9 ? 'rgba(0,0,0,.16)' : 'rgba(120,90,50,.14)';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    for (let i = 0; i < 120; i++) { const x = R() * size, y = R() * size, r = size * (0.01 + R() * 0.03), gr = g.createRadialGradient(x, y, 0, x, y, r); const lt = R() < 0.5; gr.addColorStop(0, lt ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.06)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    g.restore();
  }
  if (wire) {
    const lw = Math.max(1, size / 700), rings = [RING.outer, RING.tripleIn, RING.tripleOut, RING.doubleIn, RING.doubleOut];
    const stroke = (col, dx, dy) => {
      g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
      for (const r of rings) { g.moveTo(c + dx + r * k, c + dy); g.arc(c + dx, c + dy, r * k, 0, 7); }
      for (let i = 0; i < 20; i++) { const a = (-90 - 9 + i * 18) * deg; g.moveTo(c + dx + Math.cos(a) * RING.outer * k, c + dy + Math.sin(a) * RING.outer * k); g.lineTo(c + dx + Math.cos(a) * RING.doubleOut * k, c + dy + Math.sin(a) * RING.doubleOut * k); }
      g.moveTo(c + dx + RING.bull * k, c + dy); g.arc(c + dx, c + dy, RING.bull * k, 0, 7);
      g.stroke();
    };
    stroke('rgba(0,0,0,.55)', lw * 0.7, lw * 0.9);
    stroke(COL.wire, 0, 0);
    g.globalAlpha = 0.5; stroke('#ffffff', -lw * 0.25, -lw * 0.3); g.globalAlpha = 1;
  }
  if (numbers) {
    g.fillStyle = '#f3efe4'; g.font = `700 ${Math.round(size * 0.058)}px "Helvetica Neue", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    ORDER.forEach((n, i) => { const a = (-90 + i * 18) * deg, r = 197.5 * k; g.fillText(String(n), c + Math.cos(a) * r, c + Math.sin(a) * r + size * 0.003); });
    g.strokeStyle = COL.wire; g.lineWidth = Math.max(1, size / 600); g.beginPath(); g.arc(c, c, 225 * k - ringW(size), 0, 7); g.stroke();
  }
  const v = g.createRadialGradient(c, c, c * 0.55, c, c, c); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.28)');
  g.fillStyle = v; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
  g.restore();
}
const ringW = (size) => Math.max(1, size / 500);

// A bump / roughness companion for the TV (grey noise so sisal catches the light unevenly).
export function drawBoardBump(g, size) {
  const R = rng(5), c = size / 2;
  g.fillStyle = '#808080'; g.fillRect(0, 0, size, size);
  g.lineCap = 'round';
  for (let i = 0; i < size * size / 30; i++) { const x = R() * size, y = R() * size, a = R() * 6.283, l = 2 + R() * 4, v = Math.floor(70 + R() * 120); g.strokeStyle = `rgba(${v},${v},${v},.5)`; g.lineWidth = Math.max(0.8, size / 1100); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  // the wires sit proud of the board
  const k = c / RING.board; g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(1, size / 600);
  for (const r of [RING.outer, RING.tripleIn, RING.tripleOut, RING.doubleIn, RING.doubleOut]) { g.beginPath(); g.arc(c, c, r * k, 0, 7); g.stroke(); }
}

// A dart stuck in the board seen from the front (phone): a little four-vane flight in the player's colour.
export function drawStuck(g, x, y, r, color, hot = false) {
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(r * 0.25, r * 0.3, r * 0.95, 0, 7); g.fill();
  for (let i = 0; i < 4; i++) {
    g.save(); g.rotate(Math.PI / 4 + i * Math.PI / 2);
    g.fillStyle = color; g.globalAlpha = 0.92; g.beginPath(); g.moveTo(0, 0); g.lineTo(-r * 0.55, -r * 1.05); g.lineTo(r * 0.55, -r * 1.05); g.closePath(); g.fill();
    g.globalAlpha = 0.3; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-r * 0.15, -r * 1.0); g.lineTo(0, -r * 1.0); g.closePath(); g.fill();
    g.restore();
  }
  g.globalAlpha = 1; g.fillStyle = '#c8ccd0'; g.beginPath(); g.arc(0, 0, r * 0.3, 0, 7); g.fill();
  if (hot) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r * 1.35, 0, 7); g.stroke(); }
  g.restore();
}

export const scoreText = (v, id) => v.mode === 'clock' ? (v.scores[id] > 20 ? 'Bull' : `On ${v.scores[id]}`) : String(v.scores[id]);
export const modeName = (m) => m === 'clock' ? 'Around the Clock' : `${m} double-out`;
// What a player needs, in a few words.
export function needText(v, id) {
  if (v.mode === 'clock') return v.scores[id] > 20 ? 'You need the bull' : `You need ${v.scores[id]} (any ring)`;
  const h = v.hints?.[id], left = v.scores[id];
  return h ? `${left} left · finish: ${h}` : `${left} left · finish on a double`;
}
