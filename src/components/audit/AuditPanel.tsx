import React, { useEffect } from "react";
import { Clock3, Eraser, History } from "lucide-react";
import { useOpsStore } from "@/store/opsStore";
import { timeAgo } from "@/lib/utils";

function tone(status: "success" | "failed" | "info") {
  if (status === "success") return "bg-[#143d27] text-[#3fb950]";
  if (status === "failed") return "bg-[#4f1d1c] text-[#f85149]";
  return "bg-[var(--vp-surface-elevated)] text-[var(--vp-text-muted)]";
}

export default function AuditPanel() {
  const { auditLog, clearAudit, load, hydrated } = useOpsStore();

  useEffect(() => {
    if (!hydrated) void load();
  }, [hydrated, load]);

  return (
    <div className="h-full overflow-y-auto bg-[var(--vp-bg)] p-6">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold text-[var(--vp-text-primary)]">Audit History</h2>
          <p className="mt-1 text-[12px] text-[var(--vp-text-muted)]">Execution log for currently enabled app operations.</p>
        </div>
        <button onClick={() => void clearAudit()} className="button-secondary"><Eraser size={13} /> Clear</button>
      </div>

      <div className="rounded-xl border border-[var(--vp-border)] bg-[var(--vp-surface)] p-4">
        <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-[var(--vp-text-primary)]">
          <History size={14} />
          Entries ({auditLog.length})
        </div>
        <div className="space-y-3">
          {auditLog.length === 0 && (
            <div className="rounded-md border border-[var(--vp-border)] bg-[var(--vp-panel)] px-3 py-3 text-[12px] text-[var(--vp-text-muted)]">
              No audit entries yet.
            </div>
          )}
          {auditLog.map((entry) => (
            <div key={entry.id} className="rounded-md border border-[var(--vp-border)] bg-[var(--vp-panel)] p-3">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px]">
                <span className={`badge ${tone(entry.status)}`}>{entry.status}</span>
                <span className="badge bg-[var(--vp-surface-elevated)] text-[var(--vp-text-muted)]">{entry.kind}</span>
                <span className="inline-flex items-center gap-1 text-[var(--vp-text-muted)]"><Clock3 size={10} />{timeAgo(new Date(entry.createdAt))}</span>
              </div>
              <div className="mb-2 text-[12px] font-semibold text-[var(--vp-text-primary)]">{entry.title}</div>
              <pre className="max-h-48 overflow-auto rounded-md bg-[#0d1117] p-3 text-[11px] text-[var(--vp-text-secondary)] whitespace-pre-wrap">
                {entry.detail}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
