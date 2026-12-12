// Shared bits for the family "suspense" games (icebreak, sleepydad, snotgame, mousetrap): roster with computer
// players, setup panel and the busy/wake timing every one of them uses.
'use strict';
const { makeBots, isBot } = require('./util');

function roster(seats, opts = {}, max = 4) {
  if (seats.length < 1 || seats.length > max) throw new Error(`This game is for 1 to ${max} players.`);
  const want = Math.max(0, Math.min(3, Number(opts.cpus) || 0));
  const n = Math.min(Math.max(want, 2 - seats.length), max - seats.length);
  const bots = makeBots(n, 'Computer');
  return { order: [...seats, ...bots.map(b => b.id)], bots };
}
const setup = (solo, multi) => ({
  seatKinds: ['phone'], cpu: true,
  options: [{ id: 'cpus', label: 'Computer players', default: '0', choices: [{ value: '0', label: 'None (one is added to a solo game)' }, { value: '1', label: '1 computer' }, { value: '2', label: '2 computers' }, { value: '3', label: '3 computers' }] }],
  notes: { solo, multi },
});
// After a move: the animation takes `busy` ms; if a computer is next, wake the server after that.
function pace(st, busy = 1400, botExtra = 700) {
  st.busyUntil = Date.now() + busy;
  st.wakeAt = !st.finished && isBot(st.order[st.turn]) ? Date.now() + busy + botExtra : null;
  return st;
}
const checkTurn = (st, pid) => {
  if (!st.order.includes(pid)) throw new Error("You're watching this game.");
  if (st.finished) throw new Error('The game is over.');
  if (st.order[st.turn] !== pid) throw new Error("It's not your turn.");
  if (Date.now() < st.busyUntil) throw new Error('Hold on: wait for the show to finish.');
};
// tick for games with computer players: `bot(st)` returns an action for the current computer player.
const makeTick = (game, bot) => (prev) => {
  if (prev.finished || !isBot(prev.order[prev.turn])) return { ...prev, wakeAt: null };
  return game().action({ ...prev, busyUntil: 0 }, prev.order[prev.turn], bot(prev));
};
const nextActive = (st, from, ok = () => true) => { for (let k = 1; k <= st.order.length; k++) { const t = (from + k) % st.order.length; if (ok(st.order[t])) return t; } return from; };
module.exports = { roster, setup, pace, checkTurn, makeTick, nextActive, isBot };
