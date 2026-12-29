// Small bits shared by the Mini Golf TV and phone screens.
export const RAD = Math.PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// What a hole score is called.
export function golfTerm(strokes, par) {
  if (strokes === 1) return 'Hole in one!';
  const d = strokes - par;
  if (d <= -2) return 'Eagle';
  if (d === -1) return 'Birdie';
  if (d === 0) return 'Par';
  if (d === 1) return 'Bogey';
  if (d === 2) return 'Double bogey';
  return `+${d}`;
}

// The words for a shot that has finished, or '' when the ball simply came to rest.
export function shotWords(result, strokes, par, max) {
  if (result === 'cup') return golfTerm(strokes, par);
  const lost = result === 'water' || result === 'out';
  if (strokes >= max) return `Picked up at ${max}`;
  return lost ? (result === 'water' ? 'Splash! +1 stroke' : 'Out of bounds! +1 stroke') : '';
}
