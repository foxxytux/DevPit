# Packaging And Installation

This project uses Tauri's native bundling flow. In practice that means:

- Build Windows artifacts on Windows.
- Build macOS artifacts on macOS.
- Build Linux artifacts on Linux.
- The Arch package in this repo is produced from the Linux AppImage and then wrapped as a pacman package.

## Common Prerequisites

Install project dependencies first:

```bash
pnpm install
```

Frontend validation:

```bash
pnpm build
```

Rust tests:

```bash
pnpm test
```

## Windows

Build an `.exe` installer on Windows:

```powershell
pnpm package:windows
```

Artifacts:

```text
src-tauri/target/release/bundle/nsis/
```

Install:

1. Run the generated `.exe`.
2. Follow the NSIS installer prompts.
3. Launch `DevPit` from the Start menu.

## Debian And Ubuntu

Build a `.deb` package on Linux:

```bash
pnpm package:deb
```

Artifacts:

```text
src-tauri/target/release/bundle/deb/
```

Install:

```bash
sudo apt install ./src-tauri/target/release/bundle/deb/*.deb
```

If `apt` complains about missing dependencies, fix them with:

```bash
sudo apt -f install
```

## Arch Linux

Build a `.pkg.tar.zst` package on Arch or another `makepkg`-capable system:

```bash
pnpm package:arch
```

Artifacts:

```text
packaging/arch/*.pkg.tar.zst
```

Install:

```bash
sudo pacman -U packaging/arch/*.pkg.tar.zst
```

Notes:

- The script first builds the AppImage via Tauri.
- It then stages a `PKGBUILD` and wraps the AppImage into `/opt/devpit`.
- The launcher is installed as `/usr/bin/devpit`.

## macOS Apple Silicon

Build `.app` and `.dmg` bundles on an Apple Silicon Mac:

```bash
pnpm package:macos:arm64
```

Artifacts:

```text
src-tauri/target/aarch64-apple-darwin/release/bundle/
```

Install:

1. Open the generated `.dmg`.
2. Drag `DevPit.app` into `Applications`.
3. On first launch, if Gatekeeper warns about an unsigned local build, open it from Finder with `Open`.

## Direct Tauri Commands

If you want to bypass the helper scripts, the equivalent Tauri commands are:

```bash
pnpm tauri build --bundles deb
pnpm tauri build --bundles appimage
pnpm tauri build --target aarch64-apple-darwin --bundles app,dmg
```

On Windows:

```powershell
pnpm tauri build --bundles nsis
```
