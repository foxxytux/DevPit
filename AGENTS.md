# Repository Guidelines

## Project Structure & Module Organization
DevPit is a Tauri desktop app with a React frontend. Put UI code in `src/`, grouped by feature under `src/components/` (`editor/`, `terminal/`, `docker/`, `systemd/`, `pipelines/`). Shared state lives in `src/store/`, shared helpers in `src/lib/`, and shared types in `src/types/index.ts`. The Rust backend lives in `src-tauri/`; keep Tauri commands and system integrations in `src-tauri/src/lib.rs`. Static assets belong in `public/` or `src/assets/`.

## Build, Test, and Development Commands
Use `pnpm install` to sync JS dependencies. `pnpm dev` runs the Vite frontend only on port `1420`. `pnpm tauri dev` launches the desktop shell with live reload. `pnpm build` runs `tsc && vite build` for a production frontend bundle. `pnpm test` runs Rust unit tests via `cargo test --manifest-path src-tauri/Cargo.toml`. For release packaging, use `pnpm tauri build`.

## Coding Style & Naming Conventions
Follow the existing code style: TypeScript uses 2-space indentation, double quotes, and semicolons; Rust uses `rustfmt` defaults. Name React components in `PascalCase` (`DockerManager.tsx`), stores and utilities in `camelCase` (`dataStore.ts`, `backend.ts`), and keep feature folders singular and descriptive. Prefer the `@/` alias over long relative imports. Reuse centralized types before adding new inline object shapes.

## Testing Guidelines
Backend tests currently live beside Rust code in `src-tauri/src/lib.rs` and use standard `#[test]` functions. Add focused unit tests for parser, state, or command helpers when backend behavior changes. There is no frontend test runner configured yet, so UI changes must at least pass `pnpm build` and a manual `pnpm tauri dev` smoke check.

## Commit & Pull Request Guidelines
This checkout includes `.git`, so local history can be inspected when useful. For new work, follow the repository’s required Lore commit format: an intent-first subject line, a short rationale body, then trailers such as `Constraint:`, `Rejected:`, `Confidence:`, `Scope-risk:`, and `Tested:`. Keep pull requests small, describe user-visible impact, list verification performed, and include screenshots for layout or interaction changes.

## Wayland / Hyprland Notes
Avoid Tauri webview zoom or CSS-scale hacks for UI sizing on Wayland. They can desync pointer coordinates and break clicks/dragging under compositors like Hyprland. Prefer layout/density changes inside the app shell, and smoke-test interactive changes with `pnpm tauri dev` on the target desktop environment.

## Security & Configuration Tips
Do not commit secrets, tokens, or host-specific data. DevPit stores runtime config such as SSH hosts, integrations, and workspace state under `~/.config/devpit/`; treat those files as local-only data.
