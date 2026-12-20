// Twist & Tap: shared bits (no three.js here).
export const CMD_TEXT = { tap: 'Tap it!', swipe: 'Swipe it!', twist: 'Twist it!', shake: 'Shake it!' };
export const CMD_COL = { tap: '#e6b85c', swipe: '#5bb07a', twist: '#b27bd9', shake: '#e0664a' };
export const CMD_ICON = { tap: '●', swipe: '➜', twist: '⟳', shake: '≋' };
export const CMD_HOW = {
  tap: 'Touch the pad once',
  swipe: 'Slide a finger across the pad',
  twist: 'Draw a circle with one finger, or tilt the phone hard',
  shake: 'Shake the phone (or tap the pad 4 times fast)',
};

// Speaks a call on the TV. Faster as the game speeds up. Silently does nothing where speech is missing.
export function speak(text, rate = 1) {
  try {
    const s = window.speechSynthesis;
    if (!s) return;
    s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = Math.max(0.8, Math.min(1.8, rate)); u.pitch = 1.1; u.volume = 1;
    s.speak(u);
  } catch (_) { /* no speech: the big text on screen still works */ }
}
