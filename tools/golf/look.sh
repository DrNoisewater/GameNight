#!/bin/sh
# Draft-build one hole and put its pictures on one sheet: tools/golf/look.sh <course> <hole> <outDir> [extra views...]
# The draft replaces the hole's files in public/golf: bake it again (build-all.sh) or `git checkout` them before committing.
# Always takes tee, over and cup; add cameras as x,y,z,lx,ly,lz (see shoot.js). Result: <outDir>/<hole>.png
cd "$(dirname "$0")/../.." || exit 1
c=$1; h=$2; d=$3; shift 3
rm -f "$d/$h"-*.png
python3 -W ignore tools/golf/build.py "$c" "$h" --draft 2>&1 | grep -E 'rror|!!|line |points'
node tools/golf/shoot.js "$c" "$h" "$d" tee over cup "$@" | grep -v '\.png'
python3 - "$d" "$h" <<'P'
import sys, glob
from PIL import Image
d, h = sys.argv[1:]; f = [f'{d}/{h}-{n}.png' for n in ('tee', 'over', 'cup')] + sorted(glob.glob(f'{d}/{h}-cam*.png'))
s = Image.new('RGB', (1280, 360 * ((len(f) + 1) // 2)))
for i, p in enumerate(f): s.paste(Image.open(p).convert('RGB').resize((640, 360)), (i % 2 * 640, i // 2 * 360))
s.save(f'{d}/{h}.png'); print(f'{d}/{h}.png')
P
