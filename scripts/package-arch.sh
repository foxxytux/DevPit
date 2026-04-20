#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PACKAGE_DIR="$ROOT_DIR/packaging/arch"
APP_NAME="devpit"

if [[ "$(uname -s)" != "Linux" ]]; then
  echo "This packaging script must be run on Linux." >&2
  exit 1
fi

if ! command -v makepkg >/dev/null 2>&1; then
  echo "makepkg is required to build the Arch package." >&2
  exit 1
fi

cd "$ROOT_DIR"

VERSION="$(node -p "require('./package.json').version")"
ARCH="$(uname -m)"

echo "Building DevPit AppImage for Arch packaging..."
pnpm tauri build --bundles appimage "$@"

APPIMAGE_PATH="$(find "$ROOT_DIR/src-tauri/target/release/bundle/appimage" -maxdepth 1 -type f -name '*.AppImage' | sort | tail -n 1)"
if [[ -z "$APPIMAGE_PATH" ]]; then
  echo "Unable to find the generated AppImage artifact." >&2
  exit 1
fi

mkdir -p "$PACKAGE_DIR"

APPIMAGE_FILE="${APP_NAME}-${VERSION}-${ARCH}.AppImage"
cp "$APPIMAGE_PATH" "$PACKAGE_DIR/$APPIMAGE_FILE"
cp "$ROOT_DIR/src-tauri/icons/128x128.png" "$PACKAGE_DIR/${APP_NAME}.png"

cat > "$PACKAGE_DIR/${APP_NAME}.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=DevPit
Comment=DevOps cockpit desktop app
Exec=${APP_NAME}
Icon=${APP_NAME}
Terminal=false
Categories=Development;Utility;
EOF

cat > "$PACKAGE_DIR/${APP_NAME}-launcher.sh" <<EOF
#!/usr/bin/env bash
exec /opt/${APP_NAME}/${APP_NAME}.AppImage "\$@"
EOF
chmod 755 "$PACKAGE_DIR/${APP_NAME}-launcher.sh"

cat > "$PACKAGE_DIR/PKGBUILD" <<EOF
pkgname=${APP_NAME}
pkgver=${VERSION}
pkgrel=1
pkgdesc="DevOps cockpit desktop app"
arch=('${ARCH}')
license=('MIT')
depends=('fuse2')
source=(
  '${APPIMAGE_FILE}'
  '${APP_NAME}.desktop'
  '${APP_NAME}.png'
  '${APP_NAME}-launcher.sh'
)
sha256sums=('SKIP' 'SKIP' 'SKIP' 'SKIP')

package() {
  install -Dm755 "\${srcdir}/${APPIMAGE_FILE}" "\${pkgdir}/opt/${APP_NAME}/${APP_NAME}.AppImage"
  install -Dm755 "\${srcdir}/${APP_NAME}-launcher.sh" "\${pkgdir}/usr/bin/${APP_NAME}"
  install -Dm644 "\${srcdir}/${APP_NAME}.desktop" "\${pkgdir}/usr/share/applications/${APP_NAME}.desktop"
  install -Dm644 "\${srcdir}/${APP_NAME}.png" "\${pkgdir}/usr/share/pixmaps/${APP_NAME}.png"
}
EOF

echo "Building pacman package..."
(
  cd "$PACKAGE_DIR"
  makepkg -f
)

echo
echo "Artifacts:"
echo "  $PACKAGE_DIR"
