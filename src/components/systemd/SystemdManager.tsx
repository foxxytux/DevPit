import React, { useEffect, useMemo, useState } from "react";
import { backend } from "@/lib/backend";
import { useSSHStore } from "@/store/sshStore";
import { cn } from "@/lib/utils";
import { Settings2, Play, Square, RotateCcw, Search, RefreshCw, AlertTriangle, Server } from "lucide-react";
import type { SystemdService, ServiceStatus } from "@/types";

const STATUS_CONFIG: Record<ServiceStatus, { label: string; dot: string; text: string }> = {
  active: { label: "active", dot: "bg-[#22c55e]", text: "text-[#22c55e]" },
  inactive: { label: "inactive", dot: "bg-[#4a5568]", text: "text-[#4a5568]" },
  failed: { label: "failed", dot: "bg-[#ef4444]", text: "text-[#ef4444]" },
  activating: { label: "activating", dot: "bg-[#eab308]", text: "text-[#eab308]" },
  deactivating: { label: "deactivating", dot: "bg-[#f97316]", text: "text-[#f97316]" },
  unknown: { label: "unknown", dot: "bg-[#4a5568]", text: "text-[#4a5568]" },
};

export default function SystemdManager() {
  const { hosts, activeHostId } = useSSHStore();
  const activeHost = hosts.find((host) => host.id === activeHostId) ?? null;
  const [services, setServices] = useState<SystemdService[]>([]);
  const [filter, setFilter] = useState<"all" | "active" | "failed" | "inactive">("all");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    if (!activeHost) {
      setServices([]);
      return;
    }
    setError(null);
    try {
      setServices(await backend.listSystemdServices(activeHost));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  useEffect(() => { void refresh(); }, [activeHostId]);

  if (!activeHost) {
    return <EmptyState message="Select an SSH host in SSH Manager to inspect systemd remotely." retry={() => undefined} />;
  }

  const filtered = useMemo(() => services.filter((service) => {
    const matchesFilter = filter === "all" || service.status === filter;
    const matchesSearch = !search || service.name.toLowerCase().includes(search.toLowerCase()) || service.description.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  }), [services, filter, search]);

  const counts = {
    all: services.length,
    active: services.filter((s) => s.status === "active").length,
    failed: services.filter((s) => s.status === "failed").length,
    inactive: services.filter((s) => s.status === "inactive").length,
  };

  const handleAction = async (service: SystemdService, action: "start" | "stop" | "restart") => {
    await backend.systemdAction(service.name, action, activeHost);
    await refresh();
  };

  if (error) {
    return <EmptyState message={error} retry={refresh} />;
  }

  return (
    <div className="flex flex-col h-full bg-[#0d0f12]">
      <div className="flex items-center gap-4 px-4 py-2.5 border-b border-[#1e2530] shrink-0">
        <div className="flex items-center gap-0.5">
          {(["all", "active", "failed", "inactive"] as const).map((value) => (
            <button key={value} onClick={() => setFilter(value)} className={cn("pill-tab capitalize", filter === value ? "bg-[#1a1e24] text-[#cdd6f0]" : "text-[#4a5568] hover:text-[#7a8ba8]")}>{value}<span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] bg-[#131619] text-[#4a5568]">{counts[value]}</span></button>
          ))}
        </div>
        {counts.failed > 0 && <div className="flex items-center gap-1.5 text-[11px] text-[#ef4444]"><AlertTriangle size={11} />{counts.failed} failed</div>}
        <div className="flex items-center gap-1 rounded-full border border-[#1e2530] bg-[#131619] px-2 py-1 text-[10px] text-[#7a8ba8]">
          <Server size={10} className="text-[#3b82f6]" />
          {activeHost ? `${activeHost.label} (${activeHost.host})` : "localhost"}
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <div className="flex items-center gap-1 bg-[#131619] border border-[#1e2530] rounded px-2 py-1"><Search size={10} className="text-[#4a5568]" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter services..." className="bg-transparent border-none text-[11px] w-40 outline-none placeholder:text-[#4a5568]" /></div>
          <button onClick={() => void refresh()} className="flex items-center justify-center w-6 h-6 rounded text-[#4a5568] hover:text-[#cdd6f0] hover:bg-[#1a1e24]"><RefreshCw size={12} /></button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        <table className="data-table">
          <thead><tr><th>Service</th><th>Description</th><th>Status</th><th>Sub-state</th><th>Load</th><th></th></tr></thead>
          <tbody>
            {filtered.map((service) => {
              const cfg = STATUS_CONFIG[service.status] ?? STATUS_CONFIG.unknown;
              return (
                <tr key={service.name}>
                  <td><div className="flex items-center gap-2"><Settings2 size={11} className="text-[#4a5568]" /><span className="font-mono text-[11px] text-[#cdd6f0]">{service.name}</span></div></td>
                  <td><span className="text-[11px] text-[#7a8ba8]">{service.description}</span></td>
                  <td><span className={cn("flex items-center gap-1.5 text-[11px]", cfg.text)}><span className={cn("w-1.5 h-1.5 rounded-full", cfg.dot)} />{cfg.label}</span></td>
                  <td><span className="text-[11px] font-mono text-[#4a5568]">{service.subState}</span></td>
                  <td><span className="badge text-[10px] bg-[#1a1e24] text-[#4a5568]">{service.loadState}</span></td>
                  <td>
                    <div className="flex items-center gap-0.5">
                      {service.status === "active" ? (
                        <>
                          <button onClick={() => void handleAction(service, "stop")} className="p-1 rounded hover:bg-[#242a34] text-[#4a5568] hover:text-[#ef4444]"><Square size={11} /></button>
                          <button onClick={() => void handleAction(service, "restart")} className="p-1 rounded hover:bg-[#242a34] text-[#4a5568] hover:text-[#eab308]"><RotateCcw size={11} /></button>
                        </>
                      ) : <button onClick={() => void handleAction(service, "start")} className="p-1 rounded hover:bg-[#242a34] text-[#4a5568] hover:text-[#22c55e]"><Play size={11} /></button>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function EmptyState({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center p-8">
      <div className="w-16 h-16 rounded-2xl bg-[#131619] flex items-center justify-center mb-4"><Settings2 size={28} className="text-[#2d3748]" /></div>
      <h3 className="text-[14px] font-medium text-[#4a5568] mb-1">systemd data unavailable</h3>
      <p className="text-[12px] text-[#2d3748] mb-4 max-w-xl">{message}</p>
      <button onClick={retry} className="px-4 py-2 bg-[#1a1e24] hover:bg-[#242a34] text-[#7a8ba8] rounded text-[12px] border border-[#1e2530]">Retry</button>
    </div>
  );
}
