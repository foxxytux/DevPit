#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "This packaging script must be run on macOS." >&2
  exit 1
fi

cd "$ROOT_DIR"

if [[ "$(uname -m)" != "arm64" ]]; then
  echo "Warning: building Apple Silicon artifacts from a non-arm64 host may require extra toolchain setup." >&2
fi

echo "Building DevPit macOS arm64 bundles..."
pnpm tauri build --target aarch64-apple-darwin --bundles app,dmg "$@"

echo
echo "Artifacts:"
echo "  $ROOT_DIR/src-tauri/target/aarch64-apple-darwin/release/bundle"
