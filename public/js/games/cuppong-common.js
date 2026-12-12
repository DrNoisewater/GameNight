// Cup Pong: shared bits for the TV and the phone (no three.js here).
export const TEAM_COL = ['#d9573b', '#3b7dd9'];       // team 0 owns the red cups, team 1 the blue ones
export const TEAM_NAME = ['Red', 'Blue'];
export const X_HALF = 0.3, D_NEAR = 1.74, D_FAR = 2.32; // the part of the table the phone shows (metres)
export const CUP_R = 0.045;

// Top-down picture of the target triangle on a canvas context of w x h CSS px. Far end is at the top.
export function drawTarget(g, w, h, cups, aim, color, lastHit) {
  const px = (x) => (x + X_HALF) / (2 * X_HALF) * w, py = (d) => (1 - (d - D_NEAR) / (D_FAR - D_NEAR)) * h, k = w / (2 * X_HALF);
  g.clearRect(0, 0, w, h);
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#16463a'); bg.addColorStop(1, '#0d2f27');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1;
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, h * i / 6); g.lineTo(w, h * i / 6); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, h - 3, w, 3); g.fillRect(0, 0, w, 3);
  for (const c of cups) {
    const x = px(c.x), y = py(c.d), r = CUP_R * k;
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x + 2, y + 3, r, 0, 7); g.fill();
    g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = 'rgba(160,225,240,.8)'; g.beginPath(); g.arc(x, y, r * 0.72, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
  }
  if (lastHit) { g.strokeStyle = 'rgba(255,255,255,.6)'; g.setLineDash([4, 4]); g.beginPath(); g.arc(px(lastHit.x), py(lastHit.d), 6, 0, 7); g.stroke(); g.setLineDash([]); }
  if (aim) {
    const x = px(aim.x), y = py(aim.d);
    g.strokeStyle = '#f4b942'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 14, 0, 7); g.stroke();
    g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 22, y); g.lineTo(x + 22, y); g.moveTo(x, y - 22); g.lineTo(x, y + 22); g.stroke();
  }
}
// Canvas pixel -> table position.
export function pointToAim(px, py, w, h) {
  return { x: Math.round(((px / w) * 2 - 1) * X_HALF * 1000) / 1000, d: Math.round((D_NEAR + (1 - py / h) * (D_FAR - D_NEAR)) * 1000) / 1000 };
}
export const teamOf = (v, id) => v.teams[0].ids.includes(id) ? 0 : v.teams[1].ids.includes(id) ? 1 : -1;
