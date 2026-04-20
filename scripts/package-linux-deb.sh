#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ "$(uname -s)" != "Linux" ]]; then
  echo "This packaging script must be run on Linux." >&2
  exit 1
fi

cd "$ROOT_DIR"

echo "Building DevPit .deb bundle..."
pnpm tauri build --bundles deb "$@"

echo
echo "Artifacts:"
echo "  $ROOT_DIR/src-tauri/target/release/bundle/deb"
