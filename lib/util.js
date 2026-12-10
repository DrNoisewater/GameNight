'use strict';
const crypto = require('crypto');
const BOT_NAMES = ['Ada', 'Turing', 'Babbage', 'Hopper', 'Lovelace', 'Boole', 'Knuth'];
const BOT_COLORS = ['#8a8f98', '#a7886a', '#7f9a8c', '#9a86a8'];
module.exports = {
  rand: (n) => crypto.randomInt(n),
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; },
  clone: (x) => JSON.parse(JSON.stringify(x)),
  makeBots(n, label = 'Computer') {
    return Array.from({ length: n }, (_, i) => ({
      id: `cpu${i + 1}`, name: n === 1 && label ? label : BOT_NAMES[i % BOT_NAMES.length], color: BOT_COLORS[i % BOT_COLORS.length], bot: true,
    }));
  },
  isBot: (id) => /^cpu\d+$/.test(id),
};
