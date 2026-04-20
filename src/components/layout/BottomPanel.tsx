import React from "react";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/store/uiStore";
import { ArrowRight, TerminalSquare, ScrollText, X } from "lucide-react";

export default function BottomPanel() {
  const {
    bottomPanelOpen,
    bottomPanelHeight,
    bottomPanelTab,
    setBottomPanelTab,
    toggleBottomPanel,
    setActiveView,
  } = useUIStore();

  if (!bottomPanelOpen) return null;

  return (
    <div
      className="flex shrink-0 flex-col border-t border-[var(--vp-border)] bg-[var(--vp-panel)]"
      style={{ height: bottomPanelHeight }}
    >
      <div className="flex h-9 items-center border-b border-[var(--vp-border)] bg-[var(--vp-titlebar)] px-2 shrink-0">
        <div className="flex items-center gap-1">
          {([
            { id: "terminal", label: "terminal" },
            { id: "logs", label: "logs" },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setBottomPanelTab(tab.id)}
              className={cn(
                "pill-tab text-[11px] capitalize",
                bottomPanelTab === tab.id
                  ? "bg-[var(--vp-surface-elevated)] text-[var(--vp-text-primary)]"
                  : "text-[var(--vp-text-muted)] hover:text-[var(--vp-text-secondary)]"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="ml-auto">
          <button onClick={toggleBottomPanel} className="toolbar-button" title="Close bottom panel">
            <X size={11} />
          </button>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center overflow-auto p-6">
        {bottomPanelTab === "terminal" && (
          <PanelHint
            icon={<TerminalSquare size={18} />}
            title="Use the full Terminal view"
            body="DevPit keeps terminal sessions in the dedicated Terminal view now, so the bottom panel stays focused and clutter-free."
            ctaLabel="Open Terminal"
            onOpen={() => setActiveView("terminal")}
          />
        )}
        {bottomPanelTab === "logs" && (
          <PanelHint
            icon={<ScrollText size={18} />}
            title="Use the full Logs view"
            body="Journal browsing, filtering, and export are available in the dedicated Logs view instead of a mocked split output panel."
            ctaLabel="Open Logs"
            onOpen={() => setActiveView("logs")}
          />
        )}
      </div>
    </div>
  );
}

function PanelHint({
  icon,
  title,
  body,
  ctaLabel,
  onOpen,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  ctaLabel: string;
  onOpen: () => void;
}) {
  return (
    <div className="max-w-lg rounded-2xl border border-[var(--vp-border)] bg-[var(--vp-surface)] px-6 py-5 text-left shadow-[0_20px_40px_rgba(0,0,0,0.18)]">
      <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--vp-border)] bg-[var(--vp-surface-elevated)] text-[var(--vp-accent)]">
        {icon}
      </div>
      <div className="mb-2 text-[14px] font-semibold text-[var(--vp-text-primary)]">{title}</div>
      <div className="mb-4 text-[12px] leading-5 text-[var(--vp-text-muted)]">{body}</div>
      <button onClick={onOpen} className="inline-flex items-center gap-2 rounded-md border border-[var(--vp-border)] bg-[var(--vp-surface-elevated)] px-3 py-1.5 text-[12px] text-[var(--vp-text-primary)] transition-colors hover:border-[var(--vp-border-strong)]">
        {ctaLabel}
        <ArrowRight size={12} />
      </button>
    </div>
  );
}
