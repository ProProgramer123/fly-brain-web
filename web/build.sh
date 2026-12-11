#!/usr/bin/env bash
# Vercel build: homepage + the open-source Fly Brain web app (github.com/Lulzx/fly-brain, MIT) under /app/,
# with the Apple-style skin injected into every page.
set -euo pipefail
COMMIT=ba0b4f815c00e81a2ef1f36165df2b1891e5e39c # same pin as desktop/scripts/build-model.mjs
ROOT=$(pwd)
UP="$ROOT/.upstream"
rm -rf "$UP" dist
git init -q "$UP"
git -C "$UP" config core.autocrlf false
git -C "$UP" fetch -q --depth 1 https://github.com/Lulzx/fly-brain "$COMMIT"
git -C "$UP" checkout -q FETCH_HEAD
(cd "$UP" && npm ci --no-audit --no-fund && BASE_PATH=/app/ npx vite build)
mkdir -p dist/app
cp index.html dist/
cp -r "$UP/dist/." dist/app/
cp web/apple-app.css web/apple-app.js dist/app/
find dist/app -name '*.html' -print0 | while IFS= read -r -d '' f; do
  sed -i 's#</head>#<link rel="stylesheet" href="/app/apple-app.css">\n<script defer src="/app/apple-app.js"></script>\n</head>#' "$f"
  grep -q apple-app.css "$f" || { echo "skin not injected into $f" >&2; exit 1; }
done
echo "Built $(du -sh dist | cut -f1) into dist/"
