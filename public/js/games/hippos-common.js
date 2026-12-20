// Marble Munchers: shared bits (no three.js here).
export const CREATURE_COL = ['#6fbf73', '#c78ad9', '#e8944a', '#5aa9e6'];
export const colOf = (ctx, id, i) => ctx.players.get(id)?.color || CREATURE_COL[i % 4];
