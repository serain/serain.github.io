#!/bin/sh
# Build a design riff: copy the site, overlay _riffs/shared and _riffs/<name>,
# and build with Jekyll in Docker. Output lands in $OUT/<name>/_site.
#   _riffs/build.sh <name> <outdir> [serve-port]
set -e
NAME=$1; OUT=$2; PORT=$3
ROOT=$(cd "$(dirname "$0")/.." && pwd)
DEST="$OUT/$NAME"
rm -rf "$DEST"; mkdir -p "$DEST"
rsync -a --exclude _riffs --exclude .jekyll-cache --exclude _site --exclude .git "$ROOT/" "$DEST/src/"
rm -f "$DEST/src/_layouts/layout.html" "$DEST/src/_layouts/page.html"
rsync -a "$ROOT/_riffs/shared/" "$DEST/src/"
# a riff can build on another: _riffs/<name>/.base holds the parent riff's
# name, and parents are applied first, recursively
apply() {
  if [ -f "$ROOT/_riffs/$1/.base" ]; then apply "$(cat "$ROOT/_riffs/$1/.base")"; fi
  rsync -a --exclude .base "$ROOT/_riffs/$1/" "$DEST/src/"
}
apply "$NAME"
printf -- '---\nlayout: default\n---\n{{ content }}\n' > "$DEST/src/_layouts/layout.html"
cp "$DEST/src/_layouts/layout.html" "$DEST/src/_layouts/page.html"
printf 'url: ""\nriff: %s\nriff_art: /images/art.%s\n' "$NAME" "$(ls "$DEST/src/images" | sed -n 's/^art\.//p' | head -1)" > "$DEST/src/_config.riff.yml"
rm -rf "$DEST/src/_plugins"
if [ -n "$PORT" ]; then
  docker rm -f "riff-$NAME" >/dev/null 2>&1 || true
  docker run -d --name "riff-$NAME" -e JEKYLL_ENV=production -p "$PORT:4000" -v "$DEST/src:/site" blog-jekyll \
    jekyll serve --host 0.0.0.0 --config _config.yml,_config.riff.yml --force_polling >/dev/null
else
  docker run --rm -v "$DEST/src:/site" blog-jekyll jekyll build --config _config.yml,_config.riff.yml
fi
