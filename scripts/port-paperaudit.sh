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
cp "$SRC"/paperaudit.markup.html "$SRC"/paperaudit.css "$SRC"/paperaudit.js "$TOOL/"
cp -r "$SRC/ui" "$SRC/engine" "$TOOL/"
cp "$SRC/vendor/qrcode.mjs" "$TOOL/vendor/"
cp "$SRC"/data/bundle.json "$SRC"/data/sample-paper.pdf "$SRC"/data/sample-id.json "$DATA/"
cp -r "$SRC/vendor/pdfjs" "$VENDOR/"
# House style: no text under 13px, printed report included.
sed -i 's/font-size: 12px/font-size: 13px/g' "$TOOL/paperaudit.css"
echo "PaperAudit copied from $SRC"
