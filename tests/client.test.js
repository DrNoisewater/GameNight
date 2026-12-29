// Client modules: every named import must exist in the module it comes from.
// `node --check` can't see this, and one bad import leaves the whole TV or phone page blank.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'public', 'js');
const files = [
  ...fs.readdirSync(root).filter(f => f.endsWith('.js')).map(f => path.join(root, f)),
  ...fs.readdirSync(path.join(root, 'golf')).filter(f => f.endsWith('.js')).map(f => path.join(root, 'golf', f)),
  ...fs.readdirSync(path.join(root, 'games')).filter(f => f.endsWith('.js')).map(f => path.join(root, 'games', f)),
];

function exportsOf(src) {
  const names = new Set();
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function\*?|class)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  // export const A = 1, B = 2;  (every declarator on the line counts)
  for (const m of src.matchAll(/export\s+(?:const|let|var)\s+([^;\n]+)/g)) for (const d of m[1].matchAll(/(?:^|,)\s*([A-Za-z_$][\w$]*)\s*=/g)) names.add(d[1]);
  for (const m of src.matchAll(/export\s*\{([^}]*)\}/g)) for (const part of m[1].split(',')) if (part.trim()) names.add(part.trim().split(/\s+as\s+/).pop());
  return names;
}

test('client: every named import resolves to an export', () => {
  const exp = new Map(files.map(f => [f, exportsOf(fs.readFileSync(f, 'utf8'))]));
  const missing = [];
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*'([^']+)'/g)) {
      const target = path.resolve(path.dirname(f), m[2]);
      const names = m[1].split(',').map(x => x.trim().split(/\s+as\s+/)[0]).filter(Boolean);
      for (const n of names) if (!exp.get(target)?.has(n)) missing.push(`${path.relative(root, f)} imports ${n} from ${m[2]}`);
    }
  }
  assert.deepEqual(missing, []);
});
