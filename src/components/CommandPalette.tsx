import React, { useEffect, useRef, useState } from "react";
import { useUIStore } from "@/store/uiStore";
import { useEditorStore } from "@/store/editorStore";
import { cn } from "@/lib/utils";
import {
  Code2,
  Terminal,
  Server,
  FolderOpen,
  Container,
  Settings2,
  ScrollText,
  Activity,
  GitBranch,
  Search,
  ArrowRight,
  File,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from "lucide-react";

interface CommandItem {
  id: string;
  label: string;
  description?: string;
  icon: React.ReactNode;
  shortcut?: string;
  action: () => void;
  category: string;
}

export default function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setActiveView,
    increaseZoom,
    decreaseZoom,
    resetZoom,
    rightSidebarOpen,
    toggleRightSidebar,
    toggleRightSidebarExplorer,
    toggleRightSidebarTerminal,
    toggleEditorDiagnostics,
  } = useUIStore();
  const { openTab } = useEditorStore();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const COMMANDS: CommandItem[] = [
    { id: "view-editor", label: "View: Editor", description: "Open the Monaco editor workspace", icon: <Code2 size={13} />, shortcut: "Ctrl+1", category: "Navigate", action: () => { setActiveView("editor"); setCommandPaletteOpen(false); } },
    { id: "view-terminal", label: "View: Terminal", description: "Open full shell sessions", icon: <Terminal size={13} />, shortcut: "Ctrl+2", category: "Navigate", action: () => { setActiveView("terminal"); setCommandPaletteOpen(false); } },
    { id: "view-ssh", label: "View: SSH Manager", description: "Manage saved hosts and identities", icon: <Server size={13} />, shortcut: "Ctrl+3", category: "Navigate", action: () => { setActiveView("ssh"); setCommandPaletteOpen(false); } },
    { id: "view-files", label: "View: File Browser", description: "Browse local and remote files", icon: <FolderOpen size={13} />, shortcut: "Ctrl+4", category: "Navigate", action: () => { setActiveView("files"); setCommandPaletteOpen(false); } },
    { id: "view-docker", label: "View: Docker Manager", description: "Inspect containers and images", icon: <Container size={13} />, shortcut: "Ctrl+5", category: "Navigate", action: () => { setActiveView("docker"); setCommandPaletteOpen(false); } },
    { id: "view-systemd", label: "View: Systemd Services", description: "Inspect and control services", icon: <Settings2 size={13} />, shortcut: "Ctrl+6", category: "Navigate", action: () => { setActiveView("systemd"); setCommandPaletteOpen(false); } },
    { id: "view-logs", label: "View: Logs Viewer", description: "Show live journal output", icon: <ScrollText size={13} />, shortcut: "Ctrl+7", category: "Navigate", action: () => { setActiveView("logs"); setCommandPaletteOpen(false); } },
    { id: "view-metrics", label: "View: Metrics", description: "Show live host metrics", icon: <Activity size={13} />, shortcut: "Ctrl+8", category: "Navigate", action: () => { setActiveView("metrics"); setCommandPaletteOpen(false); } },
    { id: "view-pipelines", label: "View: Automation", description: "Inspect connected CI providers", icon: <GitBranch size={13} />, shortcut: "Ctrl+9", category: "Navigate", action: () => { setActiveView("pipelines"); setCommandPaletteOpen(false); } },
    { id: "file-new", label: "File: New Untitled File", description: "Create a new scratch editor tab", icon: <File size={13} />, shortcut: "Ctrl+N", category: "Editor", action: () => { openTab({ name: "untitled", content: "", path: null }); setActiveView("editor"); setCommandPaletteOpen(false); } },
    { id: "sidebar-toggle", label: rightSidebarOpen ? "Window: Hide Right Sidebar" : "Window: Show Right Sidebar", description: "Toggle the local explorer and terminal sidebar", icon: <Terminal size={13} />, category: "Window", action: () => { toggleRightSidebar(); setCommandPaletteOpen(false); } },
    { id: "sidebar-explorer-toggle", label: "Window: Toggle Sidebar Explorer", description: "Collapse or expand the local file explorer", icon: <FolderOpen size={13} />, category: "Window", action: () => { toggleRightSidebarExplorer(); setCommandPaletteOpen(false); } },
    { id: "sidebar-terminal-toggle", label: "Window: Toggle Sidebar Terminal", description: "Collapse or expand the local terminal", icon: <Terminal size={13} />, category: "Window", action: () => { toggleRightSidebarTerminal(); setCommandPaletteOpen(false); } },
    { id: "diagnostics-toggle", label: "Window: Toggle Diagnostics Bar", description: "Show or hide the editor diagnostics bar", icon: <ScrollText size={13} />, category: "Window", action: () => { toggleEditorDiagnostics(); setCommandPaletteOpen(false); } },
    { id: "zoom-in", label: "Window: Zoom In", description: "Increase the persistent app zoom level", icon: <ZoomIn size={13} />, shortcut: "Ctrl+=", category: "Window", action: () => { increaseZoom(); setCommandPaletteOpen(false); } },
    { id: "zoom-out", label: "Window: Zoom Out", description: "Decrease the persistent app zoom level", icon: <ZoomOut size={13} />, shortcut: "Ctrl+-", category: "Window", action: () => { decreaseZoom(); setCommandPaletteOpen(false); } },
    { id: "zoom-reset", label: "Window: Reset Zoom", description: "Return the app zoom to 100%", icon: <RotateCcw size={13} />, shortcut: "Ctrl+0", category: "Window", action: () => { resetZoom(); setCommandPaletteOpen(false); } },
  ];

  const filtered = query
    ? COMMANDS.filter((command) =>
        [command.label, command.description ?? "", command.category].some((field) =>
          field.toLowerCase().includes(query.toLowerCase())
        )
      )
    : COMMANDS;

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [commandPaletteOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((index) => Math.min(index + 1, filtered.length - 1));
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((index) => Math.max(index - 1, 0));
    }
    if (e.key === "Enter") {
      filtered[selectedIndex]?.action();
    }
    if (e.key === "Escape") {
      setCommandPaletteOpen(false);
    }
  };

  if (!commandPaletteOpen) return null;

  const grouped = filtered.reduce((acc, command) => {
    if (!acc[command.category]) acc[command.category] = [];
    acc[command.category].push(command);
    return acc;
  }, {} as Record<string, CommandItem[]>);

  let flatIndex = 0;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh]" onClick={() => setCommandPaletteOpen(false)}>
      <div className="absolute inset-0 bg-black/65 backdrop-blur-md" />

      <div
        className="relative w-[620px] overflow-hidden rounded-2xl border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] shadow-[0_30px_80px_rgba(0,0,0,0.45)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-[var(--vp-border)] px-4 py-4">
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--vp-border)] bg-[var(--vp-surface-elevated)] text-[var(--vp-accent)]">
              <Search size={15} />
            </div>
            <div>
              <div className="text-[13px] font-semibold text-[var(--vp-text-primary)]">Command Palette</div>
              <div className="text-[11px] text-[var(--vp-text-muted)]">Search navigation, window actions, and workspace shortcuts.</div>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] px-3 py-2.5">
            <Search size={14} className="shrink-0 text-[var(--vp-text-muted)]" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Type a command or setting..."
              className="flex-1 border-none bg-transparent p-0 text-[13px] text-[var(--vp-text-primary)] outline-none placeholder:text-[var(--vp-text-muted)]"
            />
            <kbd className="rounded-md border border-[var(--vp-border)] bg-[var(--vp-surface-elevated)] px-1.5 py-0.5 text-[10px] text-[var(--vp-text-muted)]">ESC</kbd>
          </div>
        </div>

        <div className="max-h-[420px] overflow-y-auto py-2">
          {Object.entries(grouped).map(([category, commands]) => (
            <div key={category} className="px-2 pb-2">
              {!query && (
                <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--vp-text-muted)]">
                  {category}
                </div>
              )}
              {commands.map((command) => {
                const isSelected = flatIndex === selectedIndex;
                const currentIndex = flatIndex++;
                return (
                  <div
                    key={command.id}
                    className={cn(
                      "mb-1 flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors",
                      isSelected
                        ? "border-[rgba(47,111,235,0.3)] bg-[rgba(47,111,235,0.16)]"
                        : "border-transparent hover:border-[rgba(255,255,255,0.04)] hover:bg-[var(--vp-surface-elevated)]"
                    )}
                    onClick={command.action}
                    onMouseEnter={() => setSelectedIndex(currentIndex)}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--vp-border)] bg-[var(--vp-bg)] text-[var(--vp-text-secondary)]">
                      {command.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] font-medium text-[var(--vp-text-primary)]">{command.label}</div>
                      {command.description && (
                        <div className="truncate text-[11px] text-[var(--vp-text-muted)]">{command.description}</div>
                      )}
                    </div>
                    {command.shortcut && (
                      <kbd className="rounded-md border border-[var(--vp-border)] bg-[var(--vp-surface-elevated)] px-1.5 py-0.5 text-[10px] text-[var(--vp-text-muted)]">
                        {command.shortcut}
                      </kbd>
                    )}
                    {isSelected && <ArrowRight size={12} className="text-[var(--vp-accent)]" />}
                  </div>
                );
              })}
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="px-4 py-8 text-center text-[12px] text-[var(--vp-text-muted)]">
              No commands match “{query}”
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
