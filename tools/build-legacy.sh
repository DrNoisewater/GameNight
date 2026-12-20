#!/bin/sh
# Builds the old-browser (Chromium 68 / LG webOS 5) versions of the TV and phone pages.
# Output: public/js/legacy/tv.js and public/js/legacy/play.js (generated, not committed).
set -e
cd "$(dirname "$0")/.."
for page in tv play; do
  npx -y esbuild@0.24.2 "public/js/legacy/$page-entry.js" --bundle --format=iife --target=chrome68 --minify --legal-comments=none --log-level=warning --outfile="public/js/legacy/$page.js"
done
