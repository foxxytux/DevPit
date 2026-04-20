import React, { useEffect, useMemo, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { invoke } from "@tauri-apps/api/core";
import { backend } from "@/lib/backend";
import { cn, formatBytes, languageFromPath } from "@/lib/utils";
import { useEditorStore } from "@/store/editorStore";
import { useFileBrowserStore } from "@/store/fileBrowserStore";
import { useUIStore } from "@/store/uiStore";
import type { FileEntry } from "@/types";
import {
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  File,
  Folder,
  FolderOpen,
  HardDrive,
  Home,
  RefreshCw,
  TerminalSquare,
} from "lucide-react";

const XTERM_THEME = {
  background: "#0d1117",
  foreground: "#e6edf3",
  cursor: "#2f81f7",
  cursorAccent: "#0d1117",
  selectionBackground: "#264f7888",
  black: "#1f2428", brightBlack: "#6e7681",
  red: "#f85149", brightRed: "#ff7b72",
  green: "#3fb950", brightGreen: "#56d364",
  yellow: "#d29922", brightYellow: "#e3b341",
  blue: "#58a6ff", brightBlue: "#79c0ff",
  magenta: "#bc8cff", brightMagenta: "#d2a8ff",
  cyan: "#39c5cf", brightCyan: "#56d4dd",
  white: "#e6edf3", brightWhite: "#f0f6fc",
};

function SidebarTerminal({ cwd, reloadToken }: { cwd: string; reloadToken: number }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const term = new Terminal({
      theme: XTERM_THEME,
      fontFamily: '"JetBrains Mono","Fira Code","Cascadia Code","SF Mono",Consolas,monospace',
      fontSize: 12,
      lineHeight: 1.45,
      cursorBlink: true,
      cursorStyle: "bar",
      allowProposedApi: true,
      scrollback: 4000,
      convertEol: true,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.loadAddon(new WebLinksAddon());
    term.open(containerRef.current);

    const sessionId = `sidebar-local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    requestAnimationFrame(() => {
      try {
        fitAddon.fit();
      } catch {}
      term.focus();
    });

    term.onData((data) => {
      void invoke("pty_write", {
        id: sessionId,
        data: Array.from(new TextEncoder().encode(data)),
      });
    });

    term.onResize(({ rows, cols }) => {
      void invoke("pty_resize", { id: sessionId, rows, cols });
    });

    void backend.ptyCreate(sessionId, {
      isSsh: false,
      cwd,
      rows: term.rows,
      cols: term.cols,
    }).catch((error) => {
      term.write(`\x1b[31mFailed to start local terminal: ${error}\x1b[0m\r\n`);
    });

    let unlistenData: (() => void) | null = null;
    let unlistenExit: (() => void) | null = null;

    backend.listenPtyData(sessionId, (data) => term.write(data)).then((fn) => {
      unlistenData = fn;
    });

    backend.listenPtyExit(sessionId, () => {
      term.write("\r\n\x1b[2m[terminal exited]\x1b[0m\r\n");
    }).then((fn) => {
      unlistenExit = fn;
    });

    const handleResize = () => {
      try {
        fitAddon.fit();
      } catch {}
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      unlistenData?.();
      unlistenExit?.();
      void invoke("pty_close", { id: sessionId });
      term.dispose();
    };
  }, [cwd, reloadToken]);

  return <div ref={containerRef} className="h-full w-full" />;
}

function ExplorerEntry({ entry, onOpen }: { entry: FileEntry; onOpen: (entry: FileEntry) => void }) {
  return (
    <button onClick={() => onOpen(entry)} className="group flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--vp-surface)]">
      {entry.is_dir ? (
        <Folder size={13} className="shrink-0 text-[#d29922]" />
      ) : (
        <File size={13} className="shrink-0 text-[var(--vp-text-muted)]" />
      )}
      <span className={cn("flex-1 truncate text-[12px]", entry.is_dir ? "text-[var(--vp-text-primary)]" : "text-[var(--vp-text-secondary)] group-hover:text-[var(--vp-text-primary)]")}>
        {entry.name}
      </span>
      {!entry.is_dir && entry.size > 0 && (
        <span className="opacity-0 text-[10px] text-[var(--vp-text-dim)] group-hover:opacity-100">
          {formatBytes(entry.size)}
        </span>
      )}
    </button>
  );
}

export default function RightSidebar() {
  const { openTab } = useEditorStore();
  const {
    setActiveView,
    rightSidebarOpen,
    rightSidebarExplorerOpen,
    rightSidebarTerminalOpen,
    rightSidebarWidth,
    rightSidebarExplorerHeight,
    toggleRightSidebar,
    toggleRightSidebarExplorer,
    toggleRightSidebarTerminal,
    setRightSidebarWidth,
    setRightSidebarExplorerHeight,
  } = useUIStore();
  const { localCwd: savedLocalCwd, setLocalCwd, isHydrated } = useFileBrowserStore();

  const [cwd, setCwd] = useState("/");
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [isResizingWidth, setIsResizingWidth] = useState(false);
  const [isResizingHeight, setIsResizingHeight] = useState(false);

  const displayCwd = useMemo(() => cwd || "/", [cwd]);

  useEffect(() => {
    if (!isHydrated) return;
    const initialize = async () => {
      const initialPath = savedLocalCwd && savedLocalCwd !== "/" ? savedLocalCwd : await backend.getHomeDir().catch(() => "/");
      await loadDirectory(initialPath);
    };
    void initialize();
  }, [isHydrated, savedLocalCwd]);

  useEffect(() => {
    if (!isResizingWidth && !isResizingHeight) return;

    const handleMouseMove = (event: MouseEvent) => {
      if (isResizingWidth) {
        setRightSidebarWidth(window.innerWidth - event.clientX - 42);
      }
      if (isResizingHeight) {
        const nextHeight = event.clientY - 64;
        setRightSidebarExplorerHeight(nextHeight);
      }
    };

    const stopResize = () => {
      setIsResizingWidth(false);
      setIsResizingHeight(false);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", stopResize);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", stopResize);
    };
  }, [isResizingHeight, isResizingWidth, setRightSidebarExplorerHeight, setRightSidebarWidth]);

  const loadDirectory = async (path: string) => {
    const normalized = path.trim() || "/";
    setLoading(true);
    setError(null);
    try {
      const nextEntries = await backend.listDirectory(normalized);
      setEntries(nextEntries);
      setCwd(normalized);
      setLocalCwd(normalized);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const openEntry = async (entry: FileEntry) => {
    if (entry.is_dir) {
      await loadDirectory(entry.path);
      setReloadToken((value) => value + 1);
      return;
    }

    try {
      const content = await backend.readFile(entry.path);
      openTab(
        {
          name: entry.name,
          path: entry.path,
          content,
          language: languageFromPath(entry.path),
        },
        { preserveActive: true, reuseUntitled: true },
      );
      setActiveView("editor");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const goUp = async () => {
    if (cwd === "/" || cwd === "") return;
    const parent = cwd.replace(/\/$/, "").split("/").slice(0, -1).join("/") || "/";
    await loadDirectory(parent);
    setReloadToken((value) => value + 1);
  };

  const refresh = async () => {
    await loadDirectory(cwd);
    setReloadToken((value) => value + 1);
  };

  const goHome = async () => {
    const home = await backend.getHomeDir().catch(() => "/");
    await loadDirectory(home);
    setReloadToken((value) => value + 1);
  };

  const bothSectionsOpen = rightSidebarExplorerOpen && rightSidebarTerminalOpen;

  return (
    <aside className="flex h-full shrink-0 border-l border-[var(--vp-border)] bg-[var(--vp-panel)]">
      {rightSidebarOpen && (
        <div className="sidebar-entrance flex h-full">
          <div
            className="w-1 cursor-col-resize bg-transparent transition-colors hover:bg-[var(--vp-accent-soft)]"
            onMouseDown={() => setIsResizingWidth(true)}
            title="Resize sidebar"
          />
          <div className="flex h-full flex-col overflow-hidden" style={{ width: rightSidebarWidth }}>
            <div className="flex h-8 items-center border-b border-[var(--vp-border)] bg-[var(--vp-titlebar)] px-3">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--vp-text-muted)]">
                Workspace
              </span>
            </div>

            <div className="flex min-h-0 flex-1 flex-col">
              {rightSidebarExplorerOpen && (
                <section
                  className="flex min-h-0 flex-col"
                  style={{ height: bothSectionsOpen ? rightSidebarExplorerHeight : "100%" }}
                >
                  <div className="flex items-center justify-between px-3 py-2">
                    <div className="flex items-center gap-2">
                      <FolderOpen size={12} className="text-[var(--vp-text-muted)]" />
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vp-text-muted)]">Local Explorer</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => void goHome()} className="toolbar-button h-5 px-1.5" title="Home"><Home size={11} /></button>
                      <button onClick={() => void goUp()} className="toolbar-button h-5 px-1.5" title="Up"><ArrowUp size={11} /></button>
                      <button onClick={() => void refresh()} className="toolbar-button h-5 px-1.5" title="Refresh"><RefreshCw size={11} /></button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 border-y border-[var(--vp-border-subtle)] px-3 py-1.5 text-[11px]">
                    <HardDrive size={11} className="shrink-0 text-[var(--vp-text-muted)]" />
                    <span className="flex-1 truncate font-mono text-[var(--vp-text-muted)]" title={displayCwd}>{displayCwd}</span>
                  </div>

                  <div className="min-h-0 flex-1 overflow-y-auto py-1">
                    {loading && <div className="px-3 py-4 text-[12px] text-[var(--vp-text-muted)]">Loading…</div>}
                    {error && <div className="px-3 py-4 text-[11px] text-[#f85149]">{error}</div>}
                    {!loading && !error && entries.map((entry) => (
                      <ExplorerEntry key={entry.path} entry={entry} onOpen={openEntry} />
                    ))}
                    {!loading && !error && entries.length === 0 && (
                      <div className="px-3 py-4 text-[12px] text-[var(--vp-text-muted)]">Folder is empty.</div>
                    )}
                  </div>
                </section>
              )}

              {bothSectionsOpen && (
                <div
                  className="h-1 cursor-row-resize bg-transparent transition-colors hover:bg-[var(--vp-accent-soft)]"
                  onMouseDown={() => setIsResizingHeight(true)}
                  title="Resize sections"
                />
              )}

              {rightSidebarTerminalOpen && (
                <section className="flex min-h-0 flex-1 flex-col border-t border-[var(--vp-border)]">
                  <div className="flex items-center justify-between px-3 py-2">
                    <div className="flex items-center gap-2">
                      <TerminalSquare size={12} className="text-[var(--vp-text-muted)]" />
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vp-text-muted)]">Local Terminal</span>
                    </div>
                    <button onClick={() => setReloadToken((value) => value + 1)} className="toolbar-button h-5 px-1.5" title="Restart terminal">
                      <RefreshCw size={11} />
                    </button>
                  </div>
                  <div className="border-y border-[var(--vp-border-subtle)] px-3 py-1.5 text-[11px] font-mono text-[var(--vp-text-muted)]">
                    {displayCwd}
                  </div>
                  <div className="min-h-0 flex-1 bg-[#0d1117]">
                    <SidebarTerminal cwd={displayCwd} reloadToken={reloadToken} />
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex h-full w-[clamp(2.75rem,3.4vw,3.25rem)] flex-col items-center gap-2 bg-[var(--vp-sidebar)] px-1 py-2">
        <button
          onClick={toggleRightSidebar}
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[var(--vp-text-muted)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--vp-surface-elevated)] hover:text-[var(--vp-text-primary)]",
            rightSidebarOpen && "bg-[var(--vp-surface-elevated)] text-[var(--vp-accent)]"
          )}
          title={rightSidebarOpen ? "Hide right sidebar" : "Show right sidebar"}
        >
          {rightSidebarOpen ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
        <button
          onClick={toggleRightSidebarExplorer}
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[var(--vp-text-muted)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--vp-surface-elevated)] hover:text-[var(--vp-text-primary)]",
            rightSidebarExplorerOpen && "bg-[var(--vp-surface-elevated)] text-[var(--vp-accent)]"
          )}
          title={rightSidebarExplorerOpen ? "Collapse explorer" : "Expand explorer"}
        >
          <FolderOpen size={14} />
        </button>
        <button
          onClick={toggleRightSidebarTerminal}
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[var(--vp-text-muted)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--vp-surface-elevated)] hover:text-[var(--vp-text-primary)]",
            rightSidebarTerminalOpen && "bg-[var(--vp-surface-elevated)] text-[var(--vp-accent)]"
          )}
          title={rightSidebarTerminalOpen ? "Collapse terminal" : "Expand terminal"}
        >
          <TerminalSquare size={14} />
        </button>
      </div>
    </aside>
  );
}
