#!/bin/sh
set -eu

# node_modules lives in a named volume, so a rebuild of the image does not
# refresh it when dependencies change. Re-run npm ci whenever the lockfile
# hash no longer matches what was installed into the volume.
LOCK_HASH="$(sha256sum package-lock.json | awk '{print $1}')"
MARKER="node_modules/.ci-hash"

if [ ! -d node_modules ] || [ ! -f "$MARKER" ] || [ "$(cat "$MARKER" 2>/dev/null || true)" != "$LOCK_HASH" ]; then
  npm ci --no-audit --no-fund
  printf '%s\n' "$LOCK_HASH" > "$MARKER"
fi

npm run build
exec npm run dev -- --host 0.0.0.0
