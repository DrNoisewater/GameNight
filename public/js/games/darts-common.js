// Darts: board drawing shared by the TV texture and the phone's aiming board (no three.js here).
export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
export const RING = { bull: 6.35, outer: 15.9, tripleIn: 99, tripleOut: 107, doubleIn: 162, doubleOut: 170, board: 225 };

// Draws the board into a square canvas context of `size` px; the whole board (225 mm radius) fills it.
export function drawBoard(g, size, { numbers = true } = {}) {
  const c = size / 2, k = c / RING.board;
  g.fillStyle = '#151515'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
  const wedge = (r0, r1, i, col) => {
    const a0 = (-90 - 9 + i * 18) * Math.PI / 180, a1 = a0 + 18 * Math.PI / 180;
    g.fillStyle = col; g.beginPath(); g.arc(c, c, r1 * k, a0, a1); g.arc(c, c, r0 * k, a1, a0, true); g.closePath(); g.fill();
  };
  for (let i = 0; i < 20; i++) {
    const even = i % 2 === 0;
    wedge(RING.outer, RING.doubleOut, i, even ? '#1b1b1b' : '#efe3c4');
    wedge(RING.tripleIn, RING.tripleOut, i, even ? '#c8372d' : '#2f8a4c');
    wedge(RING.doubleIn, RING.doubleOut, i, even ? '#c8372d' : '#2f8a4c');
  }
  g.strokeStyle = 'rgba(200,200,200,.55)'; g.lineWidth = Math.max(1, size / 600);
  for (const r of [RING.outer, RING.tripleIn, RING.tripleOut, RING.doubleIn, RING.doubleOut]) { g.beginPath(); g.arc(c, c, r * k, 0, 7); g.stroke(); }
  for (let i = 0; i < 20; i++) { const a = (-90 - 9 + i * 18) * Math.PI / 180; g.beginPath(); g.moveTo(c + Math.cos(a) * RING.outer * k, c + Math.sin(a) * RING.outer * k); g.lineTo(c + Math.cos(a) * RING.doubleOut * k, c + Math.sin(a) * RING.doubleOut * k); g.stroke(); }
  g.fillStyle = '#2f8a4c'; g.beginPath(); g.arc(c, c, RING.outer * k, 0, 7); g.fill();
  g.fillStyle = '#c8372d'; g.beginPath(); g.arc(c, c, RING.bull * k, 0, 7); g.fill();
  if (numbers) {
    g.fillStyle = '#f1efe8'; g.font = `bold ${Math.round(size * 0.055)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    ORDER.forEach((n, i) => { const a = (-90 + i * 18) * Math.PI / 180, r = 198 * k; g.fillText(String(n), c + Math.cos(a) * r, c + Math.sin(a) * r); });
  }
}

export const scoreText = (v, id) => v.mode === 'clock' ? (v.scores[id] > 20 ? 'Bull' : `On ${v.scores[id]}`) : String(v.scores[id]);
export const modeName = (m) => m === 'clock' ? 'Around the Clock' : `${m} double-out`;
