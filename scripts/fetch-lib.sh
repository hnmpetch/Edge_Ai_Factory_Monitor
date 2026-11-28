#!/bin/sh
# Puts the rig library (lib/mocking-machine from fxprime/mocking_machine) at
# ./vendor/mocking-machine, which package.json and the Docker build depend on.
#   - MACHINE_LIB_PATH=/path/to/mocking_machine/lib/mocking-machine  -> copy from a local checkout
#   - otherwise                                                      -> shallow-clone from GitHub
# Read-only on the source; the original repo is never modified.
set -eu
REPO_URL="${MACHINE_REPO_URL:-https://github.com/fxprime/mocking_machine.git}"
DEST="$(cd "$(dirname "$0")/.." && pwd)/vendor/mocking-machine"

if [ -n "${MACHINE_LIB_PATH:-}" ]; then
  SRC="$MACHINE_LIB_PATH"
  CLEANUP=""
else
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT
  git clone --quiet --depth 1 "$REPO_URL" "$TMP/repo"
  SRC="$TMP/repo/lib/mocking-machine"
fi

[ -f "$SRC/index.mjs" ] || { echo "Library not found at $SRC" >&2; exit 1; }
rm -rf "$DEST"
mkdir -p "$DEST"
cp "$SRC"/*.mjs "$SRC/package.json" "$DEST"/
echo "mocking-machine library ready at vendor/mocking-machine (from ${MACHINE_LIB_PATH:-$REPO_URL})"
