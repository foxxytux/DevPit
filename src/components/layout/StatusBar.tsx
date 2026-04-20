import React from "react";
import { useUIStore } from "@/store/uiStore";
import { useSSHStore } from "@/store/sshStore";
import { GitBranch, ZoomIn } from "lucide-react";

export default function StatusBar() {
  const {
    bottomPanelOpen,
    setBottomPanelTab,
    setBottomPanelOpen,
    zoomLevel,
    increaseZoom,
    decreaseZoom,
    resetZoom,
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
        <div className="inline-flex items-center overflow-hidden rounded border border-white/15 bg-black/10">
          <button onClick={decreaseZoom} className="status-zoom-button" title="Zoom out">−</button>
          <button onClick={resetZoom} className="status-zoom-button min-w-[58px] justify-center" title="Reset zoom">
            <ZoomIn size={10} /> {Math.round(zoomLevel * 100)}%
          </button>
          <button onClick={increaseZoom} className="status-zoom-button" title="Zoom in">+</button>
        </div>
      </div>
    </div>
  );
}
