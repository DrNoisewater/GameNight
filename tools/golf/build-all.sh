#!/bin/sh
# Final builds: tools/golf/build-all.sh [course] [holeId]   Rebuilds only what changed; add FORCE=1 to rebuild everything.
cd "$(dirname "$0")/../.." || exit 1
node -e '
  const G = require("./lib/golf"), fs = require("fs"), [c, h] = process.argv.slice(1), t = f => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };
  for (const k of G.COURSES) if (!c || k.id === c) for (const x of k.holes) if (!h || x.id === h) {
    const out = t(`public/golf/${k.id}/${x.id}.final`), src = Math.max(...[...[`lib/golf/courses/${k.id}.js`, `lib/golf/courses/${k.id}-back.js`].filter(f => fs.existsSync(f) && fs.readFileSync(f, "utf8").includes(`\x27${x.id}\x27`)), `tools/golf/kits/${x.kit || k.id}.py`, "tools/golf/kitlib.py", "tools/golf/build.py", "public/js/golf/physics.js"].map(t));
    if (process.env.FORCE || out < src) console.log(k.id, x.id);
  }' "$1" "$2" | while read -r c h; do
  python3 -W ignore tools/golf/build.py "$c" "$h" 2>&1 | grep -E '^\[|Error|error|!!' && touch "public/golf/$c/$h.final"
done
