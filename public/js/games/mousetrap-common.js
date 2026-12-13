// Cheese Chase: shared drawing bits (no three.js). The track is an oval of 24 spaces; the TV lays it out in 3D, the
// phones draw the same oval flat.
export const N = 24, WHEEL = 12;
export const TILE_COL = { plain: '#e8dfc6', cheese: '#f6d453', build: '#5b8def', trap: '#e5484d', wheel: '#f6d453' };
export const PART_LABEL = { crank: 'Crank', boot: 'Boot', bucket: 'Bucket', ball: 'Ball', slide: 'Slide', cage: 'Cage' };
// What the TV says while each part of the chain reaction plays.
export const CHAIN_LINES = ['The crank turns…', 'The boot swings!', 'The bucket tips…', 'The ball rolls down the slide…', 'The cage drops!'];

// Draws a space's icon into a square (x, y = centre, s = size) on a 2D canvas.
export function drawTile(g, type, x, y, s, { bg = true } = {}) {
  const u = s / 128, X = (px) => x + (px - 64) * u, Y = (py) => y + (py - 64) * u;
  if (bg) { g.fillStyle = TILE_COL[type] || TILE_COL.plain; g.fillRect(x - s / 2, y - s / 2, s, s); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = Math.max(1, 6 * u); g.strokeRect(x - s / 2 + 3 * u, y - s / 2 + 3 * u, s - 6 * u, s - 6 * u); }
  g.fillStyle = '#fff'; g.strokeStyle = '#fff';
  if (type === 'cheese') {
    g.fillStyle = '#b8860b'; g.beginPath(); g.moveTo(X(20), Y(90)); g.lineTo(X(108), Y(90)); g.lineTo(X(108), Y(50)); g.closePath(); g.fill();
    g.fillStyle = '#f6d453'; for (const [px, py] of [[80, 80], [55, 83], [94, 66]]) { g.beginPath(); g.arc(X(px), Y(py), 6 * u, 0, 7); g.fill(); }
  } else if (type === 'build') {
    g.lineWidth = 12 * u; g.beginPath(); g.arc(x, y, 26 * u, 0, 7); g.stroke();
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(x + Math.cos(a) * 26 * u, y + Math.sin(a) * 26 * u); g.lineTo(x + Math.cos(a) * 42 * u, y + Math.sin(a) * 42 * u); g.stroke(); }
  } else if (type === 'trap') {
    g.lineWidth = 10 * u; g.lineJoin = 'round'; g.beginPath(); g.moveTo(X(24), Y(90)); g.lineTo(X(44), Y(40)); g.lineTo(X(64), Y(90)); g.lineTo(X(84), Y(40)); g.lineTo(X(104), Y(90)); g.stroke();
  } else if (type === 'wheel') {
    g.fillStyle = '#b8860b'; g.beginPath(); g.arc(x, y, 50 * u, 0, 7); g.fill(); g.fillStyle = '#f6d453'; g.beginPath(); g.arc(x, y, 42 * u, 0, 7); g.fill();
    g.fillStyle = '#d9a62b'; for (const [px, py] of [[48, 50], [80, 70], [60, 86], [84, 44]]) { g.beginPath(); g.arc(X(px), Y(py), 8 * u, 0, 7); g.fill(); }
  }
}

// Pips of a die face (1..6) into a square canvas.
export function drawDie(g, n, x, y, s, fg = '#1a2a22', bg = '#f4efe2') {
  g.fillStyle = bg; g.fillRect(x - s / 2, y - s / 2, s, s);
  const o = s * 0.26, P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }[n] || [];
  g.fillStyle = n === 1 ? '#d6403a' : fg; for (const [a, b] of P) { g.beginPath(); g.arc(x + a * o, y + b * o, s * 0.085, 0, 7); g.fill(); }
}
