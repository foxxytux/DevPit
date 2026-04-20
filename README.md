# DevPit — DevOps Cockpit

> The IDE for infrastructure operators. Not a dashboard. A cockpit.

![License](https://img.shields.io/badge/license-MIT-blue)
![Tauri](https://img.shields.io/badge/Tauri-2-blue)
![React](https://img.shields.io/badge/React-18-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)

---

## What it is

DevPit is a desktop-first DevOps workspace built with Tauri + React. It brings together the fragmented tools an infrastructure engineer juggles daily: editor, terminal, SSH manager, Docker, systemd, logs, metrics, CI/CD pipelines, and VM infrastructure — into one keyboard-friendly cockpit.

Think: **VS Code for DevOps**, but purpose-built for operators.

---

## Stack

| Layer      | Tech                                            |
|------------|-------------------------------------------------|
| Desktop    | **Tauri 2** (Rust backend + WebView frontend)   |
| Frontend   | **React 18** + **TypeScript** + **Vite**        |
| State      | **Zustand** (lightweight, no boilerplate)       |
| Editor     | **Monaco Editor** (VS Code's engine)            |
| Styling    | **Tailwind CSS v4**                             |
| Icons      | **Lucide React**                                |

---

## Features (MVP)

| Module         | Status  | Description                                               |
|----------------|---------|-----------------------------------------------------------|
| Editor         | ✅ Done  | Monaco editor, tabs, syntax for YAML/JSON/Shell/Docker... |
| Terminal       | ✅ Done  | Local + SSH sessions, tab management, ANSI rendering      |
| SSH Manager    | ✅ Done  | Saved hosts, groups, favorites, quick connect             |
| File Browser   | ✅ Done  | Tree view, open files into editor, remote-ready           |
| Docker Manager | ✅ Done  | Container list, start/stop/restart, logs, inspect panel   |
| Systemd        | ✅ Done  | Service list, start/stop/restart, filter, search          |
| Logs Viewer    | ✅ Done  | Unified log stream, level + source filter, search         |
| Metrics        | ✅ Done  | Live CPU/RAM/network sparklines, top processes            |
| Pipelines      | ✅ Done  | Run history, stage/job inspection, re-run, log view       |
| Infrastructure | ✅ Done  | VM/LXC node list, resource bars, Proxmox-style layout     |

---

## Keyboard Shortcuts

| Shortcut         | Action                    |
|------------------|---------------------------|
| `Ctrl+Shift+P`   | Command Palette           |
| `Ctrl+\``        | Toggle terminal panel     |
| `Ctrl+Backslash` | Toggle split editor panes |
| `Ctrl+1`–`Ctrl+9`| Switch views              |
| `Ctrl+N`         | New file                  |
| `Ctrl+B`         | Toggle sidebar            |

---

## Project Structure

```
DevPit/
├── src/                        # React frontend
│   ├── App.tsx                 # Root layout + keybindings
│   ├── index.css               # Global styles + design tokens
│   ├── types/index.ts          # All TypeScript types
│   ├── lib/utils.ts            # Utility functions
│   ├── store/
│   │   ├── uiStore.ts          # UI state (active view, panels)
│   │   ├── editorStore.ts      # Editor tabs + content
│   │   ├── sshStore.ts         # SSH hosts + connections
│   └── components/
│       ├── layout/             # ActivityBar, StatusBar, BottomPanel
│       ├── editor/             # Monaco editor pane
│       ├── terminal/           # Terminal sessions view
│       ├── ssh/                # SSH manager + host detail
│       ├── files/              # File tree browser
│       ├── docker/             # Container management
│       ├── systemd/            # Service management
│       ├── logs/               # Log viewer
│       ├── metrics/            # Metrics + sparklines
│       ├── pipelines/          # CI/CD pipeline dashboard
│       ├── infrastructure/     # VM/container node list
│       └── CommandPalette.tsx  # Global command palette
├── src-tauri/                  # Rust backend
│   ├── src/
│   │   ├── main.rs
│   │   └── lib.rs              # Tauri commands (shell, fs, docker, systemd)
│   ├── tauri.conf.json
│   └── Cargo.toml
├── package.json
├── vite.config.ts
└── tsconfig.json
```

---

## Development

```bash
# Install dependencies
pnpm install

# Start dev server (hot reload)
pnpm tauri dev

# Build release binary
pnpm tauri build
```

Packaging and install instructions live in [docs/packaging.md](docs/packaging.md).

---

## Design Principles

- **Expert-first** — no handholding, no unnecessary confirmations
- **Keyboard-friendly** — every action has a keyboard path
- **Minimal** — no animations for their own sake, no padding bloat
- **Dark-first** — designed for terminal-centric dark environments
- **Modular** — each view is an isolated module with its own store

---

## Roadmap

A number of the original roadmap items have already shipped in the current build:

- [x] Real PTY terminal via Tauri + portable-pty
- [x] Live SSH sessions via the system `ssh` client
- [x] Real Docker container/image management
- [x] Real systemd service management via the system `systemctl` CLI
- [x] Real metrics via `sysinfo`
- [x] GitHub Actions, GitLab CI, and Jenkins pipeline integrations
- [x] Workspace save/load for layouts, open tabs, and file browser state
- [x] Split editor panes with dynamic resizable layouts

Still planned:

- [ ] Switch SSH sessions from the system `ssh` client to `ssh2-rs`
- [ ] Move systemd control to DBus integration
- [ ] Add a plugin system for custom views
- [ ] Proxmox API integration
- [ ] Kubernetes `kubectl` integration
- [ ] UFW / fail2ban management panels


---

## License

MIT
