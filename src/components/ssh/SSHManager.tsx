import React, { useEffect, useMemo, useState } from "react";
import { useSSHStore } from "@/store/sshStore";
import { useTerminalStore } from "@/store/terminalStore";
import { useUIStore } from "@/store/uiStore";
import { cn, timeAgo } from "@/lib/utils";
import { Server, Star, StarOff, Plus, Search, Terminal, ChevronRight, ChevronDown, Folder, Copy, X, Trash2, Globe, Shield, HardDrive } from "lucide-react";
import type { SSHHost } from "@/types";

export default function SSHManager() {
  const {
    hosts,
    activeHostId,
    searchQuery,
    setSearch,
    toggleFavorite,
    removeHost,
    addHost,
    getGroups,
    getFilteredHosts,
    loadHosts,
    isLoaded,
    setActiveHost,
  } = useSSHStore();
  const { createSSHSession } = useTerminalStore();
  const { setActiveView } = useUIStore();
  const [showAddForm, setShowAddForm] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set(["__favorites__", "__ungrouped__", "__all__"]));

  useEffect(() => {
    if (!isLoaded) void loadHosts();
  }, [isLoaded, loadHosts]);

  const groups = getGroups();
  const filtered = getFilteredHosts();
  const selectedHost = hosts.find((host) => host.id === activeHostId) ?? null;
  const favorites = filtered.filter((h) => h.isFavorite);
  const ungrouped = filtered.filter((h) => !h.group);
  const grouped = useMemo(() => groups.reduce((acc, g) => {
    acc[g] = filtered.filter((h) => h.group === g);
    return acc;
  }, {} as Record<string, SSHHost[]>), [groups, filtered]);

  const toggleGroup = (group: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      next.has(group) ? next.delete(group) : next.add(group);
      return next;
    });
  };

  return (
    <div className="flex h-full bg-[#0d0f12]">
      <div className="flex flex-col w-72 border-r border-[#1e2530] shrink-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-[#1e2530]">
          <span className="text-[11px] font-semibold text-[#4a5568] uppercase tracking-wider">SSH Connections</span>
          <button onClick={() => setShowAddForm(true)} className="flex items-center gap-1 text-[11px] text-[#3b82f6] hover:text-[#60a5fa] transition-colors">
            <Plus size={12} /> New
          </button>
        </div>

        <div className="px-2 py-2 border-b border-[#1e2530]">
          <div className="flex items-center gap-2 bg-[#131619] border border-[#1e2530] rounded px-2 py-1.5">
            <Search size={11} className="text-[#4a5568] shrink-0" />
            <input value={searchQuery} onChange={(e) => setSearch(e.target.value)} placeholder="Search by label, host, or user" className="flex-1 bg-transparent border-none text-[12px] text-[#cdd6f0] outline-none placeholder:text-[#4a5568]" />
            {searchQuery && <button onClick={() => setSearch("")} className="text-[#4a5568] hover:text-[#cdd6f0]"><X size={10} /></button>}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-1">
          {ungrouped.length > 0 && (
            <GroupSection name="Ungrouped" count={ungrouped.length} expanded={expandedGroups.has("__ungrouped__")} onToggle={() => toggleGroup("__ungrouped__")}>
              {ungrouped.map((host) => (
                <HostItem key={host.id} host={host} isSelected={selectedHost?.id === host.id} onSelect={() => setActiveHost(host.id)} onFavorite={() => void toggleFavorite(host.id)} />
              ))}
            </GroupSection>
          )}

          {favorites.length > 0 && (
            <GroupSection name="Favorites" count={favorites.length} expanded={expandedGroups.has("__favorites__")} onToggle={() => toggleGroup("__favorites__")}>
              {favorites.map((host) => (
                <HostItem key={host.id} host={host} isSelected={selectedHost?.id === host.id} onSelect={() => setActiveHost(host.id)} onFavorite={() => void toggleFavorite(host.id)} />
              ))}
            </GroupSection>
          )}

          {groups.map((group) => {
            const list = grouped[group] ?? [];
            if (list.length === 0) return null;
            return (
              <GroupSection key={group} name={group} count={list.length} expanded={expandedGroups.has(group)} onToggle={() => toggleGroup(group)}>
                {list.map((host) => (
                  <HostItem key={host.id} host={host} isSelected={selectedHost?.id === host.id} onSelect={() => setActiveHost(host.id)} onFavorite={() => void toggleFavorite(host.id)} />
                ))}
              </GroupSection>
            );
          })}

          {filtered.length === 0 && !showAddForm && (
            <div className="p-4 text-[12px] text-[#4a5568]">No hosts match the current view. Add one or clear the search to see everything again.</div>
          )}
        </div>

        <div className="px-3 py-2 border-t border-[#1e2530] text-[10px] text-[#4a5568]">{filtered.length} of {hosts.length} hosts</div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {showAddForm ? (
          <AddHostForm onClose={() => setShowAddForm(false)} onAdd={async (host) => { await addHost(host); setShowAddForm(false); }} />
        ) : selectedHost ? (
          <HostDetail host={selectedHost} onFavorite={() => void toggleFavorite(selectedHost.id)} onDelete={async () => { await removeHost(selectedHost.id); }} onConnect={() => { createSSHSession(selectedHost); setActiveView("terminal"); }} />
        ) : (
          <EmptyState onNew={() => setShowAddForm(true)} />
        )}
      </div>
    </div>
  );
}

function GroupSection({ name, count, expanded, onToggle, children }: React.PropsWithChildren<{ name: string; count: number; expanded: boolean; onToggle: () => void }>) {
  return (
    <div className="mb-0.5">
      <div className="flex items-center gap-1.5 px-3 py-1 cursor-pointer hover:bg-[#131619]" onClick={onToggle}>
        {expanded ? <ChevronDown size={10} className="text-[#4a5568]" /> : <ChevronRight size={10} className="text-[#4a5568]" />}
        <Folder size={10} className="text-[#4a5568]" />
        <span className="text-[10px] text-[#4a5568] font-semibold uppercase tracking-wider">{name}</span>
        <span className="ml-auto text-[10px] text-[#4a5568]">{count}</span>
      </div>
      {expanded && <div className="pl-1">{children}</div>}
    </div>
  );
}

function HostItem({ host, isSelected, onSelect, onFavorite }: { host: SSHHost; isSelected: boolean; onSelect: () => void; onFavorite: () => void }) {
  return (
    <div onClick={onSelect} className={cn("flex items-center gap-2 px-3 py-2 cursor-pointer transition-colors group", isSelected ? "bg-[#1c3a5e]" : "hover:bg-[#131619]")}>
      <div className="flex items-center justify-center w-6 h-6 rounded bg-[#1a1e24] text-[#4a5568] shrink-0"><Server size={11} /></div>
      <div className="flex-1 min-w-0">
        <div className="text-[12px] text-[#cdd6f0] truncate">{host.label}</div>
        <div className="text-[10px] text-[#4a5568] font-mono truncate">{host.user}@{host.host}:{host.port}</div>
      </div>
      <button onClick={(e) => { e.stopPropagation(); onFavorite(); }} className={cn("opacity-0 group-hover:opacity-100 transition-all", host.isFavorite && "opacity-100 text-[#eab308]") }>
        {host.isFavorite ? <Star size={11} className="fill-current" /> : <StarOff size={11} className="text-[#4a5568]" />}
      </button>
    </div>
  );
}

function HostDetail({ host, onFavorite, onDelete, onConnect }: { host: SSHHost; onFavorite: () => void; onDelete: () => void; onConnect: () => void }) {
  const command = `ssh ${host.identityFile ? `-i ${host.identityFile} ` : ""}-p ${host.port} ${host.user}@${host.host}`;
  return (
    <div className="p-6 max-w-2xl">
      <div className="flex items-start gap-4 mb-6">
        <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-[#1a1e24] text-[#3b82f6]"><Server size={22} /></div>
        <div className="flex-1">
          <div className="flex items-center gap-3"><h2 className="text-[16px] font-semibold text-[#cdd6f0]">{host.label}</h2>{host.isFavorite && <Star size={13} className="text-[#eab308] fill-current" />}</div>
          <p className="text-[12px] text-[#4a5568] font-mono mt-0.5">{host.user}@{host.host}:{host.port}</p>
          {host.lastConnected && <p className="text-[11px] text-[#4a5568] mt-1">Last connected {timeAgo(host.lastConnected)}</p>}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-6">
        <QuickStat icon={<Globe size={13} />} label="Endpoint" value={host.host} />
        <QuickStat icon={<Shield size={13} />} label="Auth" value={host.identityFile ? "SSH key" : "Agent / config"} />
        <QuickStat icon={<HardDrive size={13} />} label="Scope" value={host.group ?? "General"} />
      </div>

      <div className="flex gap-2 mb-6">
        <button onClick={onConnect} className="flex items-center gap-2 px-4 py-2 bg-[#3b82f6] hover:bg-[#2563eb] text-white rounded text-[12px] border border-[#2563eb]">
          <Terminal size={13} /> Open in Terminal view
        </button>
        <button onClick={() => navigator.clipboard.writeText(command)} className="flex items-center gap-2 px-4 py-2 bg-[#1a1e24] hover:bg-[#242a34] text-[#cdd6f0] rounded text-[12px] transition-colors border border-[#1e2530]">
          <Copy size={13} /> Copy SSH Command
        </button>
        <button onClick={onFavorite} className="flex items-center gap-2 px-3 py-2 bg-[#1a1e24] hover:bg-[#242a34] text-[#cdd6f0] rounded text-[12px] transition-colors border border-[#1e2530]">
          {host.isFavorite ? <StarOff size={13} /> : <Star size={13} />}
        </button>
        <button onClick={onDelete} className="flex items-center gap-2 px-3 py-2 bg-[#1a1e24] hover:bg-[#242a34] text-[#ef4444] rounded text-[12px] transition-colors border border-[#1e2530]">
          <Trash2 size={13} />
        </button>
      </div>

      <div className="bg-[#131619] border border-[#1e2530] rounded-lg overflow-hidden mb-4">
        <div className="px-4 py-2 border-b border-[#1e2530]"><span className="text-[11px] font-semibold text-[#4a5568] uppercase tracking-wider">Connection Details</span></div>
        {[
          { label: "Hostname", value: host.host },
          { label: "Port", value: String(host.port) },
          { label: "Username", value: host.user },
          { label: "Identity File", value: host.identityFile ?? "Use default SSH config / agent" },
          { label: "Group", value: host.group ?? "—" },
        ].map((row) => (
          <div key={row.label} className="flex items-center px-4 py-2.5 border-b border-[#161b22] last:border-0"><span className="text-[11px] text-[#4a5568] w-32">{row.label}</span><span className="text-[12px] text-[#cdd6f0] font-mono">{row.value}</span></div>
        ))}
      </div>

      <div className="bg-[#131619] border border-[#1e2530] rounded-lg p-4">
        <div className="text-[11px] text-[#4a5568] uppercase tracking-wider mb-2">Quick Connect</div>
        <div className="font-mono text-[12px] text-[#22c55e] bg-[#0d0f12] rounded px-3 py-2 select-all">{command}</div>
      </div>
    </div>
  );
}

function QuickStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[#1e2530] bg-[#131619] px-4 py-3">
      <div className="mb-2 flex items-center gap-2 text-[#4a5568]">
        {icon}
        <span className="text-[10px] font-semibold uppercase tracking-wider">{label}</span>
      </div>
      <div className="truncate text-[12px] font-mono text-[#cdd6f0]">{value}</div>
    </div>
  );
}

function AddHostForm({ onClose, onAdd }: { onClose: () => void; onAdd: (host: Omit<SSHHost, "id">) => Promise<unknown> }) {
  const [form, setForm] = useState({ label: "", host: "", port: "22", user: "", group: "", identityFile: "" });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.label.trim() || !form.host.trim() || !form.user.trim()) return;
    setSaving(true);
    try {
      await onAdd({
        label: form.label.trim(),
        host: form.host.trim(),
        port: parseInt(form.port, 10) || 22,
        user: form.user.trim(),
        group: form.group.trim() || undefined,
        identityFile: form.identityFile.trim() || undefined,
        isFavorite: false,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-lg">
      <div className="flex items-center justify-between mb-6"><h2 className="text-[14px] font-semibold text-[#cdd6f0]">Add SSH Host</h2><button onClick={onClose} className="text-[#4a5568] hover:text-[#cdd6f0] transition-colors"><X size={14} /></button></div>
      <form onSubmit={handleSubmit} className="space-y-3">
        {[
          { label: "Label", key: "label", placeholder: "prod-web-01" },
          { label: "Hostname / IP", key: "host", placeholder: "10.0.1.10" },
          { label: "Port", key: "port", placeholder: "22" },
          { label: "Username", key: "user", placeholder: "deploy" },
          { label: "Group", key: "group", placeholder: "Production (optional)" },
          { label: "Identity File", key: "identityFile", placeholder: "~/.ssh/id_ed25519 (optional)" },
        ].map((field) => (
          <div key={field.key}>
            <label className="block text-[11px] text-[#4a5568] mb-1">{field.label}</label>
            <input value={(form as Record<string, string>)[field.key]} onChange={(e) => setForm((s) => ({ ...s, [field.key]: e.target.value }))} placeholder={field.placeholder} className="w-full" />
          </div>
        ))}
        <div className="flex gap-2 pt-2">
          <button type="submit" disabled={saving} className="flex-1 px-4 py-2 bg-[#3b82f6] hover:bg-[#2563eb] text-white rounded text-[12px] font-medium transition-colors disabled:opacity-50">{saving ? "Saving…" : "Add Host"}</button>
          <button type="button" onClick={onClose} className="px-4 py-2 bg-[#1a1e24] hover:bg-[#242a34] text-[#cdd6f0] rounded text-[12px] transition-colors border border-[#1e2530]">Cancel</button>
        </div>
      </form>
    </div>
  );
}

function EmptyState({ onNew }: { onNew: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center p-8">
      <div className="w-16 h-16 rounded-2xl bg-[#131619] flex items-center justify-center mb-4"><Server size={28} className="text-[#2d3748]" /></div>
      <h3 className="text-[14px] font-medium text-[#4a5568] mb-1">No SSH hosts configured</h3>
      <p className="text-[12px] text-[#2d3748] mb-4 max-w-xs">Add a server once, then use it across terminal, Docker, logs, metrics, and systemd views.</p>
      <button onClick={onNew} className="flex items-center gap-2 px-4 py-2 bg-[#1a1e24] hover:bg-[#242a34] text-[#7a8ba8] rounded text-[12px] border border-[#1e2530] transition-colors"><Plus size={13} /> Add Host</button>
    </div>
  );
}
