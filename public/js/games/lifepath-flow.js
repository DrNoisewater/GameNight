// Life Path — a small playback queue shared by the TV and the phones.
// Every server view that carries something to see (a new spin, a new event card, the end) is queued and
// played in order: spin -> move -> card. Views that arrive mid-animation wait their turn instead of skipping ahead.
// Times match games/lifepath.js (PACE): the server holds computer players for the same length.
export const SPIN_MS = 3000, STEP_MS = 330, MOVE_PAD = 500;

export function createFlow(hooks) {
  const f = { q: [], item: null, done: null, latest: null, stage: 'idle', t0: 0, dur: 0, key: null, seq: 0, cseq: 0, fin: false, timer: 0, timers: [] };
  const cardOf = (v) => (v.card ? v.card.seq : null);
  f.later = (ms, fn) => { const t = setTimeout(() => { try { fn(); } catch (_) { /* ignore */ } }, ms); f.timers.push(t); return t; };
  f.clear = () => { clearTimeout(f.timer); f.timers.forEach(clearTimeout); f.timers = []; };
  f.reset = (v) => {
    f.clear(); f.q = []; f.item = null; f.stage = 'idle'; f.done = v; f.latest = v;
    f.key = v.order.join(); f.seq = v.seq | 0; f.cseq = cardOf(v) || 0; f.fin = !!v.finished;
    hooks.reset && hooks.reset(v);
  };
  f.busy = () => !!f.item;
  // the view whose numbers (cash, kids...) should be on screen right now
  f.data = () => (f.stage === 'card' || f.stage === 'end' ? f.item.v : f.item ? f.done : f.latest);
  f.elapsed = () => Date.now() - f.t0;
  const plan = (item) => {
    const v = item.v, L = v.last, st = [];
    if (item.newSeq && L && !L.cont) st.push(['spin', SPIN_MS]);
    if (item.newSeq && L) st.push(['move', Math.max(0, (L.path.length - 1)) * STEP_MS + MOVE_PAD]);
    if (item.newCard) st.push(['card', v.card.hold || 3600]);
    else if (item.newSeq) st.push(['card', 500]);
    if (item.newFin) st.push(['end', 600]);
    if (!st.length) st.push(['card', 300]);
    return st;
  };
  const enter = (item, i) => {
    const [stage, dur] = item.stages[i];
    f.stage = stage; f.t0 = Date.now(); f.dur = dur; f.si = i;
    hooks.enter && hooks.enter(stage, item, f);
    hooks.render && hooks.render(f);
    f.timer = setTimeout(() => {
      if (i + 1 < item.stages.length) enter(item, i + 1);
      else { f.done = item.v; f.item = null; f.stage = 'idle'; pump(); }
    }, dur);
  };
  function pump() {
    if (f.item) return;
    const item = f.q.shift();
    if (!item) { hooks.idle && hooks.idle(f); hooks.render && hooks.render(f); return; }
    item.stages = plan(item); f.item = item;
    enter(item, 0);
  }
  f.feed = (v) => {
    const key = v.order.join();
    if (f.key !== key || v.seq < f.seq) { f.reset(v); hooks.render && hooks.render(f); return false; }
    f.latest = v;
    const newSeq = (v.seq | 0) !== f.seq, c = cardOf(v), newCard = c != null && c !== f.cseq, newFin = !!v.finished && !f.fin;
    f.seq = v.seq | 0; if (c != null) f.cseq = c; f.fin = f.fin || !!v.finished;
    if (newSeq || newCard || newFin) { f.q.push({ v, newSeq, newCard, newFin }); pump(); }
    return true;
  };
  return f;
}
