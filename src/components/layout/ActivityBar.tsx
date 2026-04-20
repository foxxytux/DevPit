import React from "react";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/store/uiStore";
import type { ViewId } from "@/types";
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
  History,
  ChevronLeft,
  ChevronRight,
  Zap,
} from "lucide-react";

const NAV_ITEMS: { id: ViewId; label: string; icon: React.ReactNode; shortcut?: string }[] = [
  { id: "editor", label: "Editor", icon: <Code2 size={15} />, shortcut: "1" },
  { id: "terminal", label: "Terminal", icon: <Terminal size={15} />, shortcut: "2" },
  { id: "ssh", label: "SSH", icon: <Server size={15} />, shortcut: "3" },
  { id: "files", label: "Files", icon: <FolderOpen size={15} />, shortcut: "4" },
  { id: "docker", label: "Docker", icon: <Container size={15} />, shortcut: "5" },
  { id: "systemd", label: "Systemd", icon: <Settings2 size={15} />, shortcut: "6" },
  { id: "logs", label: "Logs", icon: <ScrollText size={15} />, shortcut: "7" },
  { id: "metrics", label: "Metrics", icon: <Activity size={15} />, shortcut: "8" },
  { id: "pipelines", label: "Automation", icon: <GitBranch size={15} />, shortcut: "9" },
  { id: "audit", label: "Audit", icon: <History size={15} /> },
];

export default function ActivityBar() {
  const { activeView, setActiveView, sidebarCollapsed, toggleSidebar } = useUIStore();

  return (
    <div className="flex h-full w-[clamp(3.5rem,4vw,4.25rem)] shrink-0 flex-col border-r border-[var(--vp-border)] bg-[var(--vp-sidebar)] shadow-[inset_-1px_0_0_rgba(255,255,255,0.03)]">
      <div className="flex h-[clamp(3rem,4.5vw,3.5rem)] items-center justify-center border-b border-[var(--vp-border)]">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[rgba(255,255,255,0.08)] bg-[linear-gradient(180deg,#66d9ef_0%,#4fb8cb_100%)] text-[#1e1f1c] shadow-[0_10px_24px_rgba(102,217,239,0.25)]">
          <Zap size={15} strokeWidth={2.4} />
        </div>
      </div>

      <nav className="mt-2 flex flex-1 flex-col gap-1 overflow-y-auto px-2 pb-2">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            title={item.shortcut ? `${item.label} (Ctrl+${item.shortcut})` : item.label}
            onClick={() => setActiveView(item.id)}
            className={cn(
              "group relative flex h-10 w-full items-center justify-center rounded-xl border border-transparent text-[var(--vp-text-muted)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[rgba(255,255,255,0.04)] hover:bg-[var(--vp-surface-elevated)] hover:text-[var(--vp-text-primary)]",
              activeView === item.id && "border-[rgba(102,217,239,0.35)] bg-[var(--vp-surface-elevated)] text-[var(--vp-accent)] shadow-[inset_0_0_0_1px_rgba(102,217,239,0.22)]"
            )}
          >
            {activeView === item.id && (
              <span className="absolute left-[-8px] top-2.5 h-5 w-1 rounded-r-full bg-[var(--vp-accent)]" />
            )}
            {item.icon}
          </button>
        ))}
      </nav>

      <div className="flex flex-col items-center gap-2 px-2 pb-3">
        <button
          onClick={toggleSidebar}
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[var(--vp-text-muted)] transition-colors hover:border-[rgba(255,255,255,0.04)] hover:bg-[var(--vp-surface-elevated)] hover:text-[var(--vp-text-primary)]"
        >
          {sidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>
    </div>
  );
}
