$ErrorActionPreference = "Stop"

$rootDir = Split-Path -Parent $PSScriptRoot
Set-Location $rootDir

if (-not $IsWindows) {
  throw "This packaging script must be run on Windows."
}

Write-Host "Building DevPit Windows installer (.exe via NSIS)..."
pnpm tauri build --bundles nsis @args

Write-Host ""
Write-Host "Artifacts:"
Write-Host "  $rootDir\src-tauri\target\release\bundle\nsis"
