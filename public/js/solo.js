// Playing on your own, with no TV: the phone (or computer) opens its own private table, and games whose board only exists
// on the TV show a small live copy of the TV page. Tap that picture to see it full size.
import { el, post } from './net.js';

// The table is worth seeing: board, course or the cards in the middle are not (all) on the phone page.
const PICTURE = new Set(['minigolf', 'landlord', 'lifepath', 'ladders', 'orchard', 'sweettrail', 'poprace', 'spinsolve', 'war', 'fibfinder']);
// The phone shows everything, but the TV page works out the physics: it runs along unseen.
const ENGINE = new Set(['airhockey', 'hippos']);

const KEY = 'gn.solo';
export const savedSolo = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
export const forgetSolo = () => localStorage.removeItem(KEY);

/** Opens a private table, or goes back to the one this device already has. Gives { code, tvToken, pid }. */
export async function openSolo(name) {
  const old = savedSolo();
  if (old) { try { await post(`/api/rooms/${old.code}/join`, { pid: old.pid }); return old; } catch { forgetSolo(); } }
  const { code, tvToken } = await post('/api/rooms', {}), { pid } = await post(`/api/rooms/${code}/join`, { name: name || 'Player', kind: 'phone', host: true });
  const table = { code, tvToken, pid };
  localStorage.setItem(KEY, JSON.stringify(table));
  return table;
}

let box = null, shown = null;
/** Show, hide or drop the table picture for the game being played (null = no game). */
export function tablePicture(table, game) {
  const mode = !table || !game ? null : PICTURE.has(game) ? 'pic' : ENGINE.has(game) ? 'engine' : null;
  if (mode === shown && (!mode || box.dataset.code === table.code)) return;
  box?.remove(); box = null; shown = mode;
  document.body.classList.toggle('solo-pic', mode === 'pic'); document.body.classList.remove('solo-big');
  if (mode) {
    const big = () => { const on = document.body.classList.toggle('solo-big'); btn.setAttribute('aria-label', on ? 'Make the table small again' : 'Make the table bigger'); };
    const btn = el('button', { type: 'button', 'aria-label': 'Make the table bigger', onclick: big });
    box = el('div', { class: `solo-tv ${mode}`, 'data-code': table.code },
      el('iframe', { src: `/tv.html#solo=${table.code}:${table.tvToken}`, title: 'The table', tabindex: '-1', allow: 'autoplay' }), mode === 'pic' ? btn : null);
    document.body.prepend(box);
  }
  if (mode) scrollTo(0, 0);
  dispatchEvent(new Event('resize')); // the space left for the controls has changed
}
/** How much of the window's height the picture takes away from the controls. */
export const pictureHeight = () => (shown === 'pic' && innerHeight >= innerWidth ? Math.round(box.getBoundingClientRect().height) : 0);
/** Phones may only start sound from a tap; the table's sounds come from the picture. */
export function unlockPicture() { try { box?.querySelector('iframe').contentWindow.gnUnlock?.(); } catch {} }

// Games say "Watch the TV". On your own there isn't one.
const reword = (n) => { const t = n.nodeValue; if (t && t.includes('the TV')) n.nodeValue = t.replace(/\bthe TV\b/g, 'the table'); };
export function noTvTalk(root) {
  const all = (n) => { if (n.nodeType === 3) return reword(n); const w = document.createTreeWalker(n, 4); while (w.nextNode()) reword(w.currentNode); };
  const eyes = new MutationObserver(ms => { for (const m of ms) if (m.type === 'characterData') reword(m.target); else m.addedNodes.forEach(all); });
  eyes.observe(root, { childList: true, characterData: true, subtree: true }); all(root);
  return () => eyes.disconnect();
}
