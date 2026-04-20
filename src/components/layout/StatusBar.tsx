import React from "react";
import { useUIStore } from "@/store/uiStore";
import { useSSHStore } from "@/store/sshStore";
import { GitBranch } from "lucide-react";

export default function StatusBar() {
  const {
    bottomPanelOpen,
    setBottomPanelTab,
    setBottomPanelOpen,
  } = useUIStore();
  const { hosts, activeHostId } = useSSHStore();
  const activeHost = hosts.find((host) => host.id === activeHostId) ?? null;

  return (
    <div className="flex h-6 shrink-0 items-center border-t border-[var(--vp-border)] bg-[var(--vp-statusbar)] px-2 text-[10px] text-[var(--vp-statusbar-text)]">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="font-medium">DevPit</span>
        <button
          className="status-chip"
          onClick={() => {
            setBottomPanelTab("terminal");
            setBottomPanelOpen(!bottomPanelOpen);
          }}
        >
          <GitBranch size={10} /> workspace
        </button>
      </div>

      <div className="flex min-w-0 items-center gap-3">
        <span className="truncate text-[10px] text-[var(--vp-statusbar-text)]/85">
          {activeHost ? `${activeHost.label} → ${activeHost.host}` : "localhost"}
        </span>
        <span className="text-[10px] text-[var(--vp-statusbar-text)]/85">{hosts.length} hosts</span>
        <span className="text-[10px] text-[var(--vp-statusbar-text)]/85">UTF-8</span>
        <span className="text-[10px] text-[var(--vp-statusbar-text)]/85">Scale locked</span>
      </div>
    </div>
  );
}
