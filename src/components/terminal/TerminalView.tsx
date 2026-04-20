import React, { useEffect, useRef, useMemo } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { invoke } from "@tauri-apps/api/core";
import { cn } from "@/lib/utils";
import { Terminal as TermIcon, Plus, X, Server } from "lucide-react";
import { useSSHStore } from "@/store/sshStore";
import { useTerminalStore, type TerminalSession } from "@/store/terminalStore";
import { backend } from "@/lib/backend";

const XTERM_THEME = {
  background: "#0a0c0e",
  foreground: "#cdd6f0",
  cursor: "#3b82f6",
  cursorAccent: "#0a0c0e",
  selectionBackground: "#1c3a5e88",
  black: "#1e2530",     brightBlack: "#4a5568",
  red: "#ef4444",       brightRed: "#f87171",
  green: "#22c55e",     brightGreen: "#4ade80",
  yellow: "#eab308",    brightYellow: "#fbbf24",
  blue: "#3b82f6",      brightBlue: "#60a5fa",
  magenta: "#a855f7",   brightMagenta: "#c084fc",
  cyan: "#06b6d4",      brightCyan: "#22d3ee",
  white: "#cdd6f0",     brightWhite: "#f1f5f9",
};

// One xterm pane per session — mounted once, hidden when inactive
function XTermPane({ session, isActive }: { session: TerminalSession; isActive: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const { renameSession } = useTerminalStore();

  useEffect(() => {
    if (!containerRef.current) return;

    const term = new Terminal({
      theme: XTERM_THEME,
      fontFamily: '"JetBrains Mono","Fira Code","Cascadia Code","SF Mono",Consolas,monospace',
      fontSize: 13,
      lineHeight: 1.5,
      cursorBlink: true,
      cursorStyle: "bar",
      allowProposedApi: true,
      scrollback: 5000,
      convertEol: true,
    });

    const fitAddon = new FitAddon();
    const linksAddon = new WebLinksAddon();
    term.loadAddon(fitAddon);
    term.loadAddon(linksAddon);
    term.open(containerRef.current);

    requestAnimationFrame(() => {
      try { fitAddon.fit(); } catch {}
    });

    termRef.current = term;
    fitAddonRef.current = fitAddon;

    // Pipe user input → PTY
    term.onData((data) => {
      void invoke("pty_write", {
        id: session.id,
        data: Array.from(new TextEncoder().encode(data)),
      });
    });

    // Propagate resize → PTY
    term.onResize(({ rows, cols }) => {
      void invoke("pty_resize", { id: session.id, rows, cols });
    });

    // Create PTY session in Rust
    const createPty = async () => {
      try {
        if (session.type === "ssh" && session.host) {
          await backend.ptyCreate(session.id, {
            isSsh: true,
            sshUser: session.host.user,
            sshHostAddr: session.host.host,
            sshPort: session.host.port,
            sshKey: session.host.identityFile ?? null,
            rows: term.rows,
            cols: term.cols,
          });
        } else {
          await backend.ptyCreate(session.id, {
            isSsh: false,
            cwd: session.cwd ?? null,
            rows: term.rows,
            cols: term.cols,
          });
        }
      } catch (err) {
        term.write(`\x1b[31mFailed to start PTY: ${err}\x1b[0m\r\n`);
      }
    };

    void createPty();

    // Receive PTY output
    let unlistenData: (() => void) | null = null;
    let unlistenExit: (() => void) | null = null;

    backend.listenPtyData(session.id, (data) => {
      term.write(data);
    }).then((fn) => { unlistenData = fn; });

    backend.listenPtyExit(session.id, () => {
      term.write("\r\n\x1b[2m[process exited — press any key to close]\x1b[0m\r\n");
    }).then((fn) => { unlistenExit = fn; });

    return () => {
      unlistenData?.();
      unlistenExit?.();
      void invoke("pty_close", { id: session.id });
      term.dispose();
      termRef.current = null;
      fitAddonRef.current = null;
    };
  }, [session.id]);

  // Re-fit on tab activation
  useEffect(() => {
    if (isActive) {
      requestAnimationFrame(() => {
        try { fitAddonRef.current?.fit(); } catch {}
        termRef.current?.focus();
      });
    }
  }, [isActive]);

  // Re-fit on window resize
  useEffect(() => {
    const handler = () => {
      if (isActive) try { fitAddonRef.current?.fit(); } catch {}
    };
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, [isActive]);

  return (
    <div
      ref={containerRef}
      style={{
        position: "absolute", inset: 0,
        visibility: isActive ? "visible" : "hidden",
        pointerEvents: isActive ? "auto" : "none",
      }}
    />
  );
}

export default function TerminalView() {
  const { hosts, activeHostId, loadHosts, isLoaded } = useSSHStore();
  const { sessions, activeId, createSSHSession, closeSession, setActiveSession } = useTerminalStore();
  const favoriteHosts = useMemo(() => hosts.filter((h) => h.isFavorite), [hosts]);
  const activeHost = hosts.find((host) => host.id === activeHostId) ?? null;

  useEffect(() => {
    if (!isLoaded) void loadHosts();
  }, [isLoaded, loadHosts]);

  return (
    <div className="flex h-full bg-[#0d0f12]">
      {/* Session sidebar */}
      <div className="flex flex-col w-52 border-r border-[#1e2530] shrink-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-[#1e2530]">
          <span className="text-[10px] font-semibold text-[#4a5568] uppercase tracking-wider">Sessions</span>
          <button onClick={() => activeHost && createSSHSession(activeHost)} disabled={!activeHost} className="text-[#4a5568] hover:text-[#3b82f6] transition-colors disabled:opacity-40" title="New SSH terminal">
            <Plus size={12} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-1">
          {sessions.map((sess) => (
            <div key={sess.id} onClick={() => setActiveSession(sess.id)}
              className={cn("flex items-center gap-2 px-3 py-2 cursor-pointer transition-colors group", activeId === sess.id ? "bg-[#1a1e24]" : "hover:bg-[#131619]")}>
              <TermIcon size={11} className="text-[#22c55e]" />
              <span className={cn("text-[11px] flex-1 truncate", activeId === sess.id ? "text-[#cdd6f0]" : "text-[#4a5568]")}>{sess.title}</span>
              <button onClick={(e) => { e.stopPropagation(); closeSession(sess.id); }}
                className="opacity-0 group-hover:opacity-100 text-[#4a5568] hover:text-[#ef4444] transition-all">
                <X size={10} />
              </button>
            </div>
          ))}
        </div>

        {/* SSH quick-connect */}
        <div className="border-t border-[#1e2530]">
          <div className="px-3 py-2 text-[10px] text-[#4a5568] uppercase tracking-wider font-semibold">SSH Hosts</div>
          <div className="overflow-y-auto max-h-52 pb-2">
            {favoriteHosts.length === 0
              ? <p className="px-3 text-[11px] text-[#4a5568]">Add and star hosts in SSH Manager to open SSH terminals.</p>
              : favoriteHosts.map((host) => (
                  <div key={host.id} onClick={() => createSSHSession(host)}
                    className="flex items-center gap-2 px-3 py-1.5 cursor-pointer hover:bg-[#131619] transition-colors">
                    <Server size={10} className="text-[#4a5568] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] text-[#cdd6f0] truncate">{host.label}</div>
                      <div className="text-[10px] text-[#4a5568] font-mono truncate">{host.user}@{host.host}</div>
                    </div>
                  </div>
                ))}
          </div>
        </div>
      </div>

      {/* Terminal area */}
      <div className="flex flex-col flex-1 min-w-0">
        {/* Tab bar */}
        <div className="flex items-center h-8 border-b border-[#1e2530] bg-[#0a0c0f] px-2 shrink-0 overflow-x-auto">
          {sessions.map((sess) => (
            <div key={sess.id} onClick={() => setActiveSession(sess.id)}
              className={cn("flex items-center gap-1.5 px-3 h-full text-[11px] cursor-pointer border-r border-[#1e2530] whitespace-nowrap group transition-colors", activeId === sess.id ? "bg-[#0d0f12] text-[#cdd6f0]" : "text-[#4a5568] hover:text-[#7a8ba8]")}>
              <TermIcon size={10} className={sess.type === "ssh" ? "text-[#22c55e]" : "text-[#4a5568]"} />
              {sess.title}
              <button onClick={(e) => { e.stopPropagation(); closeSession(sess.id); }}
                className="opacity-0 group-hover:opacity-100 hover:text-[#ef4444] transition-all ml-1">
                <X size={9} />
              </button>
            </div>
          ))}
          <button onClick={() => activeHost && createSSHSession(activeHost)} disabled={!activeHost} className="ml-auto flex items-center justify-center w-6 h-6 rounded text-[#4a5568] hover:text-[#cdd6f0] hover:bg-[#1a1e24] transition-colors disabled:opacity-40">
            <Plus size={11} />
          </button>
        </div>

        {/* Pane container */}
        <div className="flex-1 relative overflow-hidden bg-[#0a0c0e]">
          {sessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-[#4a5568]">
              <TermIcon size={32} className="text-[#2d3748]" />
              <p className="text-[12px]">{hosts.length === 0 ? "Add an SSH host to start a terminal." : "Open an SSH host from the sidebar to start a terminal."}</p>
            </div>
          ) : (
            sessions.map((sess) => (
              <XTermPane key={sess.id} session={sess} isActive={sess.id === activeId} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
