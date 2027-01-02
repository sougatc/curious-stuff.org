#!/usr/bin/env bash
# Copies a PaperAudit build into this site. Usage: bash scripts/port-paperaudit.sh <path to the PaperAudit app folder>
# The engine files are copied unchanged, because their hash is part of every result ID. Change the tool at its source, then re-run this.
set -euo pipefail
SRC="${1:?give the PaperAudit app folder}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
for f in paperaudit.markup.html paperaudit.css paperaudit.js ui engine vendor/qrcode.mjs vendor/pdfjs/pdf.min.mjs vendor/pdfjs/pdf.worker.min.mjs data/bundle.json data/sample-paper.pdf data/sample-id.json; do
  [ -e "$SRC/$f" ] || { echo "missing in the build: $f" >&2; exit 1; }
done
TOOL="$ROOT/src/tools/paperaudit"; DATA="$ROOT/public/data/paperaudit"; VENDOR="$ROOT/public/vendor/paperaudit"
rm -rf "$TOOL" "$DATA" "$VENDOR"
mkdir -p "$TOOL/vendor" "$DATA" "$VENDOR"
cp "$SRC"/paperaudit.markup.html "$SRC"/*.css "$SRC"/*.js "$TOOL/"
rm -f "$TOOL"/standalone.*
for d in ui engine journal ocr; do [ ! -d "$SRC/$d" ] || cp -r "$SRC/$d" "$TOOL/"; done
cp "$SRC/vendor/qrcode.mjs" "$TOOL/vendor/"
# Only data files and the invented sample paper: never another PDF that happens to sit in the build folder.
cp "$SRC"/data/*.json "$SRC"/data/sample-paper.pdf "$DATA/"
cp -r "$SRC/vendor/pdfjs" "$VENDOR/"
[ ! -d "$SRC/vendor/ocr" ] || cp -r "$SRC/vendor/ocr" "$VENDOR/"
# Cloudflare refuses a static file over 25 MiB.
[ -z "$(find "$VENDOR" "$DATA" -size +25M)" ] || { echo "a file is over 25 MiB" >&2; exit 1; }
# House style: no text under 13px, printed report included.
find "$TOOL" -name '*.css' -exec sed -i 's/font-size: 12px/font-size: 13px/g' {} +
echo "PaperAudit copied from $SRC"
