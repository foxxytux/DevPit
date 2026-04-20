import React, { useEffect, useState } from "react";
import { cn, formatBytes } from "@/lib/utils";
import { Cpu, MemoryStick, Activity, RefreshCw, Server } from "lucide-react";
import type { MetricPoint } from "@/types";
import { backend } from "@/lib/backend";
import { useSSHStore } from "@/store/sshStore";

function Sparkline({ data, color, height = 40 }: { data: MetricPoint[]; color: string; height?: number }) {
  if (data.length < 2) return null;
  const values = data.map((d) => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const w = 200;
  const h = height;
  const pts = data.map((d, i) => `${(i / (data.length - 1)) * w},${h - ((d.value - min) / range) * (h - 4) - 2}`);
  return <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="w-full" style={{ height }}><path d={`M${pts[0]} ${pts.slice(1).map((p) => `L${p}`).join(" ")}`} fill="none" stroke={color} strokeWidth="1.5" /></svg>;
}

function MetricCard({ title, value, unit, color, data, sub, icon }: { title: string; value: number; unit: string; color: string; data: MetricPoint[]; sub?: string; icon: React.ReactNode }) {
  const isHigh = value > 80;
  const isMed = value > 50;
  return (
    <div className="bg-[#131619] border border-[#1e2530] rounded-lg overflow-hidden">
      <div className="px-4 pt-4 pb-2">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2"><div className="text-[#4a5568]">{icon}</div><span className="text-[11px] text-[#4a5568] font-medium uppercase tracking-wider">{title}</span></div>
          <div className="text-right"><div className={cn("text-[22px] font-mono font-semibold leading-none", isHigh ? "text-[#ef4444]" : isMed ? "text-[#eab308]" : "text-[#cdd6f0]")}>{value.toFixed(1)}<span className="text-[13px] text-[#4a5568] ml-1">{unit}</span></div>{sub && <div className="text-[10px] text-[#4a5568] mt-1">{sub}</div>}</div>
        </div>
        <div className="h-1 bg-[#1a1e24] rounded-full overflow-hidden mb-3"><div className="h-full rounded-full" style={{ width: `${Math.min(100, value)}%`, background: isHigh ? "#ef4444" : isMed ? "#eab308" : color }} /></div>
      </div>
      <div className="px-2 pb-2"><Sparkline data={data} color={isHigh ? "#ef4444" : isMed ? "#eab308" : color} height={44} /></div>
    </div>
  );
}

export default function MetricsPanel() {
  const { hosts, activeHostId } = useSSHStore();
  const activeHost = hosts.find((host) => host.id === activeHostId) ?? null;
  const [metrics, setMetrics] = useState<any | null>(null);
  const [history, setHistory] = useState<{ cpu: MetricPoint[]; memory: MetricPoint[] }>({ cpu: [], memory: [] });
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    if (!activeHost) {
      setMetrics(null);
      setHistory({ cpu: [], memory: [] });
      return;
    }
    setError(null);
    try {
      const next = await backend.getSystemMetrics(activeHost);
      setMetrics(next);
      setHistory((prev) => ({
        cpu: [...prev.cpu.slice(-59), { time: Date.now(), value: next.cpu }],
        memory: [...prev.memory.slice(-59), { time: Date.now(), value: next.memory }],
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  useEffect(() => {
    void refresh();
    if (!activeHost) return;
    const id = window.setInterval(() => { void refresh(); }, 3000);
    return () => window.clearInterval(id);
  }, [activeHostId]);

  if (!activeHost) {
    return <div className="flex items-center justify-center h-full text-[#4a5568]">Select an SSH host in SSH Manager to view remote metrics.</div>;
  }

  if (error) {
    return <div className="flex items-center justify-center h-full text-[#4a5568]">{error}</div>;
  }
  if (!metrics) {
    return <div className="flex items-center justify-center h-full text-[#4a5568]">Loading metrics…</div>;
  }

  return (
    <div className="flex flex-col h-full bg-[#0d0f12] overflow-y-auto">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#1e2530] shrink-0">
        <div className="flex items-center gap-2">
          <Activity size={13} className="text-[#3b82f6]" />
          <span className="text-[12px] font-medium text-[#cdd6f0]">System Metrics</span>
          <span className="flex items-center gap-1 text-[10px] text-[#22c55e] ml-2"><span className="w-1.5 h-1.5 rounded-full bg-[#22c55e] animate-pulse-dot" />Live</span>
          <span className="flex items-center gap-1 rounded-full border border-[#1e2530] bg-[#131619] px-2 py-1 text-[10px] text-[#7a8ba8]">
            <Server size={10} className="text-[#3b82f6]" />
            {activeHost ? `${activeHost.label} (${activeHost.host})` : "localhost"}
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-[#4a5568]"><span className="font-mono">{metrics.hostname}</span><span>↑ {metrics.uptime}</span><button onClick={() => void refresh()} className="flex items-center gap-1 hover:text-[#cdd6f0]"><RefreshCw size={11} /></button></div>
      </div>

      <div className="p-4 space-y-4">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-2">
          <MetricCard title="CPU" value={metrics.cpu} unit="%" color="#3b82f6" data={history.cpu} sub={`Load: ${metrics.loadAvg[0].toFixed(2)} ${metrics.loadAvg[1].toFixed(2)} ${metrics.loadAvg[2].toFixed(2)}`} icon={<Cpu size={13} />} />
          <MetricCard title="Memory" value={metrics.memory} unit="%" color="#a855f7" data={history.memory} sub={`${formatBytes(metrics.memoryUsed * 1024 * 1024)} / ${formatBytes(metrics.memoryTotal * 1024 * 1024)}`} icon={<MemoryStick size={13} />} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-[#131619] border border-[#1e2530] rounded-lg p-4 space-y-2">
            <div className="text-[10px] text-[#4a5568] font-semibold uppercase tracking-wider mb-3">System</div>
            <Row label="Hostname" value={metrics.hostname} />
            <Row label="Uptime" value={metrics.uptime} />
            <Row label="Load Average" value={`${metrics.loadAvg[0].toFixed(2)} ${metrics.loadAvg[1].toFixed(2)} ${metrics.loadAvg[2].toFixed(2)}`} />
            <Row label="Memory Used" value={`${formatBytes(metrics.memoryUsed * 1024 * 1024)} / ${formatBytes(metrics.memoryTotal * 1024 * 1024)}`} />
            <Row label="Swap Used" value={`${metrics.swapUsed} MB / ${metrics.swapTotal} MB`} />
          </div>
          <div className="bg-[#131619] border border-[#1e2530] rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#1e2530]"><span className="text-[10px] text-[#4a5568] font-semibold uppercase tracking-wider">Top Processes</span></div>
            <table className="data-table">
              <thead><tr><th>Process</th><th>PID</th><th>CPU %</th><th>Memory</th><th>Status</th></tr></thead>
              <tbody>
                {metrics.topProcesses.map((proc: any) => (
                  <tr key={proc.pid}><td><span className="font-mono text-[11px] text-[#cdd6f0]">{proc.name}</span></td><td><span className="font-mono text-[11px] text-[#4a5568]">{proc.pid}</span></td><td><span className="font-mono text-[11px] text-[#7a8ba8]">{proc.cpu.toFixed(1)}%</span></td><td><span className="font-mono text-[11px] text-[#7a8ba8]">{formatBytes(proc.memory * 1024)}</span></td><td><span className="text-[11px] text-[#4a5568]">{proc.status}</span></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between py-2 border-b border-[#161b22] last:border-0"><span className="text-[11px] text-[#4a5568]">{label}</span><span className="text-[11px] font-mono text-[#cdd6f0]">{value}</span></div>;
}
