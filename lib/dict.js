// Shared English word list (SCOWL via hunspell en_US, see data/LICENSE-SCOWL.txt).
'use strict';
const fs = require('fs');
const path = require('path');

let words = null, prefixes = null;
function load() {
  if (words) return;
  const list = fs.readFileSync(path.join(__dirname, '..', 'data', 'words.txt'), 'utf8').split('\n').filter(Boolean);
  words = new Set(list);
  prefixes = new Set();
  for (const w of list) for (let i = 1; i < w.length; i++) prefixes.add(w.slice(0, i));
}
module.exports = {
  has(w) { load(); return words.has(String(w).toLowerCase()); },
  isPrefix(p) { load(); return prefixes.has(p) || words.has(p); },
  get size() { load(); return words.size; },
};
