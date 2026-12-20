// 20 Questions (computer guesses): the player thinks of something, the computer asks yes/no questions.
// Every bank item keeps a weight. Answers multiply weights by how likely that answer is for the item,
// so one careless answer slows the computer down but does not rule the right thing out.
'use strict';
const traits = require('./twentyq-traits');

// Extra questions only the computer asks: "is it in this group?" (answers come straight from the bank category).
const CAT_QS = {
  Animal: 'Is it a kind of animal?',
  Food: 'Is it a food or a drink?',
  'Around the house': 'Is it an everyday thing around the house?',
  'Out and about': 'Is it a place, or something you see out and about in town?',
  'Nature & space': 'Is it part of nature, the weather or space?',
  'Toys & fun': 'Is it a toy, a game or something for music or play?',
  'Clothes & things you wear': 'Is it clothing, or something you wear or carry?',
  'People & jobs': 'Is it a kind of person or a job?',
  'Machines & tools': 'Is it a machine, a gadget or a tool?',
  'Fantasy & stories': 'Is it a make-believe thing from stories?',
};

const QUESTIONS = [
  ...traits.TRAITS.map(t => ({ id: t.id, q: t.q })),
  ...Object.entries(CAT_QS).map(([cat, q]) => ({ id: 'cat:' + cat, q, cat })),
];
const QBY = Object.fromEntries(QUESTIONS.map(q => [q.id, q]));

// P(answer | item's value). Value 2 means "it depends".
const LIKE = {
  1: { yes: 0.9, no: 0.03, sometimes: 0.07 },
  0: { yes: 0.03, no: 0.9, sometimes: 0.07 },
  2: { yes: 0.35, no: 0.3, sometimes: 0.35 },
};
const ANSWERS = ['yes', 'no', 'sometimes'];

function valueOf(item, qid) {
  const q = QBY[qid];
  if (q.cat) return item.cat === q.cat ? 1 : 0;
  return traits.traitsOf(item)[qid];
}

// history: [{ q: questionId, ans }] and [{ guess: thing }] for wrong guesses.
function weights(pool, history) {
  const wrong = new Set(history.filter(h => h.guess).map(h => h.guess));
  return pool.map(item => {
    if (wrong.has(item.thing)) return 0;
    let w = 1;
    for (const h of history) {
      if (!h.q || !LIKE[1][h.ans]) continue;   // guesses and "not sure" tell us nothing about traits
      w *= LIKE[valueOf(item, h.q)][h.ans];
    }
    return w;
  });
}

const H = (ps) => ps.reduce((s, p) => (p > 0 ? s - p * Math.log2(p) : s), 0);

// Expected drop in uncertainty from asking question qid.
function gain(pool, w, total, qid) {
  const before = H(w.map(x => x / total));
  let after = 0;
  for (const a of ANSWERS) {
    let pa = 0;
    const post = w.map((x, i) => { const v = x * LIKE[valueOf(pool[i], qid)][a]; pa += v; return v; });
    if (pa <= 0) continue;
    after += (pa / total) * H(post.map(v => v / pa));
  }
  return before - after;
}

// Decide the next move: { kind: 'ask', id, text } or { kind: 'guess', thing, text }.
// used = questions spent so far (wrong guesses count), max = 20. rnd() picks among near-equal questions.
function nextMove(pool, history, used, max, rnd = Math.random) {
  const w = weights(pool, history);
  const total = w.reduce((a, b) => a + b, 0);
  const left = max - used;
  const ranked = pool.map((item, i) => ({ item, p: total ? w[i] / total : 0 })).filter(x => x.p > 0).sort((a, b) => b.p - a.p);
  const guess = () => {
    const top = ranked[0];
    if (!top) return null;
    return { kind: 'guess', thing: top.item.thing, cat: top.item.cat, text: `Is it ${article(top.item.thing)}?` };
  };
  if (left <= 0) return guess();   // the final guess after all 20
  const asked = new Set(history.filter(h => h.q).map(h => h.q));
  const opts = QUESTIONS.filter(q => !asked.has(q.id)).map(q => ({ q, g: total ? gain(pool, w, total, q.id) : 0 })).sort((a, b) => b.g - a.g);
  const best = opts[0];
  const p1 = ranked[0]?.p || 0;
  // Guess when one thing stands out, when questions stop helping, or when time is running out.
  const guessNow = !best || best.g < 0.15 || p1 >= 0.5 || (left <= 3 && p1 >= 0.2) || left <= 1;
  if (guessNow && ranked.length) return guess();
  if (!best) return null;
  // a little variety: pick at random among questions nearly as good as the best
  const near = opts.filter(o => o.g >= best.g * 0.92).slice(0, 3);
  const pick = near[Math.floor(rnd() * near.length)] || best;
  return { kind: 'ask', id: pick.q.id, text: pick.q.q };
}

function article(thing) {
  if (/^(planet |the )/i.test(thing)) return thing;
  const plural = /^(jeans|overalls|pajamas|sneakers|noodles|grapes|marbles|dominoes|scissors|sunglasses|roller skates|building blocks|confetti|rice|honey|jam|cheese|bread|toast|soup|cereal|popcorn|spaghetti|ice cream|chocolate|garlic|corn on the cob)$/i;
  if (plural.test(thing)) return thing;
  return (/^[aeiou]/i.test(thing) ? 'an ' : 'a ') + thing;
}

module.exports = { QUESTIONS, QBY, CAT_QS, nextMove, weights, valueOf, article };
