// Lets `node --test tests/` work on Node 22 (which treats a directory argument as a module path).
'use strict';
for (const f of require('fs').readdirSync(__dirname).filter(f => f.endsWith('.test.js')).sort()) require('./' + f);
