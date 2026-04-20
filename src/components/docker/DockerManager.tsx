import React, { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { backend } from "@/lib/backend";
import { useSSHStore } from "@/store/sshStore";
import type { DockerContainer, DockerImage } from "@/types";
import { Container, Play, Square, RotateCcw, Search, RefreshCw, Layers, X, Server, Plus, Trash2, Hammer } from "lucide-react";

const STATUS_CONFIG = {
  running: { label: "running", dot: "bg-[#22c55e]", text: "text-[#22c55e]" },
  stopped: { label: "stopped", dot: "bg-[#4a5568]", text: "text-[#4a5568]" },
  paused: { label: "paused", dot: "bg-[#eab308]", text: "text-[#eab308]" },
  restarting: { label: "restarting", dot: "bg-[#f97316]", text: "text-[#f97316]" },
  exited: { label: "exited", dot: "bg-[#4a5568]", text: "text-[#4a5568]" },
};

export default function DockerManager() {
  const { hosts, activeHostId } = useSSHStore();
  const activeHost = hosts.find((host) => host.id === activeHostId) ?? null;
  const [containers, setContainers] = useState<DockerContainer[]>([]);
  const [images, setImages] = useState<DockerImage[]>([]);
  const [activeTab, setActiveTab] = useState<"containers" | "images">("containers");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<DockerContainer | null>(null);
  const [logs, setLogs] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showBuildForm, setShowBuildForm] = useState(false);
  const [showRunForm, setShowRunForm] = useState(false);
  const [buildForm, setBuildForm] = useState({ contextPath: "", dockerfilePath: "", tag: "", buildArgs: "" });
  const [runForm, setRunForm] = useState({ image: "", name: "", ports: "", envVars: "", extraArgs: "", command: "" });

  const refresh = async () => {
    if (!activeHost) {
      setContainers([]);
      setImages([]);
      setSelected(null);
      setLogs("");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [nextContainers, nextImages] = await Promise.all([
        backend.listDockerContainers(activeHost),
        backend.listDockerImages(activeHost).catch(() => []),
      ]);
      setContainers(nextContainers);
      setImages(nextImages);
      if (selected) {
        const nextSelected = nextContainers.find((container) => container.id === selected.id) ?? null;
        setSelected(nextSelected);
        if (nextSelected) {
          setLogs(await backend.dockerLogs(nextSelected.id, 200, activeHost).catch(() => ""));
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void refresh(); }, [activeHostId]);

  const filtered = containers.filter((c) => !search || c.name.toLowerCase().includes(search.toLowerCase()) || c.image.toLowerCase().includes(search.toLowerCase()));

  const handleAction = async (container: DockerContainer, action: "start" | "stop" | "restart") => {
    await backend.dockerAction(container.id, action, activeHost);
    await refresh();
  };

  const handleRemoveContainer = async (container: DockerContainer) => {
    await backend.dockerRemoveContainer(container.id, activeHost);
    if (selected?.id === container.id) {
      setSelected(null);
      setLogs("");
    }
    await refresh();
  };

  const handleRemoveImage = async (image: DockerImage) => {
    await backend.dockerRemoveImage(image.id, activeHost);
    await refresh();
  };

  const openDetail = async (container: DockerContainer) => {
    setSelected(container);
    setLogs(await backend.dockerLogs(container.id, 200, activeHost).catch((err) => String(err)));
  };

  const handleBuildImage = async () => {
    await backend.dockerBuildImage(buildForm, activeHost);
    setShowBuildForm(false);
    setBuildForm({ contextPath: "", dockerfilePath: "", tag: "", buildArgs: "" });
    setActiveTab("images");
    await refresh();
  };

  const handleRunContainer = async () => {
    await backend.dockerRunContainer(runForm, activeHost);
    setShowRunForm(false);
    setRunForm({ image: "", name: "", ports: "", envVars: "", extraArgs: "", command: "" });
    setActiveTab("containers");
    await refresh();
  };

  if (!activeHost) {
    return <EmptyState message="Select an SSH host in SSH Manager to inspect Docker remotely." retry={() => undefined} />;
  }

  if (error) {
    return <EmptyState message={error} retry={refresh} />;
  }

  return (
    <div className="flex flex-col h-full bg-[#0d0f12]">
      <div className="flex items-center gap-4 px-4 py-2.5 border-b border-[#1e2530] shrink-0">
        <div className="flex items-center gap-2">
          {(["containers", "images"] as const).map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)} className={cn("pill-tab capitalize", activeTab === tab ? "bg-[#1a1e24] text-[#cdd6f0]" : "text-[#4a5568] hover:text-[#7a8ba8]")}>{tab}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowBuildForm(true)} className="flex items-center gap-1 px-2 py-1 rounded text-[11px] text-[#cdd6f0] bg-[#1a1e24] border border-[#1e2530] hover:bg-[#242a34]">
            <Hammer size={11} /> Build
          </button>
          <button onClick={() => { setRunForm((state) => ({ ...state, image: selected?.image ?? state.image })); setShowRunForm(true); }} className="flex items-center gap-1 px-2 py-1 rounded text-[11px] text-[#cdd6f0] bg-[#1a1e24] border border-[#1e2530] hover:bg-[#242a34]">
            <Plus size={11} /> Run
          </button>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-[#1e2530] bg-[#131619] px-2 py-1 text-[10px] text-[#7a8ba8]">
          <Server size={10} className="text-[#3b82f6]" />
          {activeHost ? `${activeHost.label} (${activeHost.host})` : "localhost"}
        </div>
        <div className="flex items-center gap-1 bg-[#131619] border border-[#1e2530] rounded px-2 py-1 ml-auto">
          <Search size={10} className="text-[#4a5568]" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter..." className="bg-transparent border-none text-[11px] w-32 outline-none placeholder:text-[#4a5568]" />
        </div>
        <button onClick={() => void refresh()} className="flex items-center justify-center w-6 h-6 rounded text-[#4a5568] hover:text-[#cdd6f0] hover:bg-[#1a1e24] transition-colors"><RefreshCw size={12} /></button>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="p-4 text-[12px] text-[#4a5568]">Loading…</div>
          ) : activeTab === "containers" ? (
            <table className="data-table">
              <thead><tr><th>Name</th><th>Image</th><th>Status</th><th>Ports</th><th>Created</th><th></th></tr></thead>
              <tbody>
                {filtered.map((c) => {
                  const cfg = STATUS_CONFIG[c.status] ?? STATUS_CONFIG.stopped;
                  return (
                    <tr key={c.id} className={cn("cursor-pointer", selected?.id === c.id && "selected")} onClick={() => void openDetail(c)}>
                      <td><div className="flex items-center gap-2"><Container size={12} className="text-[#4a5568]" /><span className="font-mono text-[11px] text-[#cdd6f0]">{c.name}</span></div></td>
                      <td><span className="font-mono text-[11px] text-[#7a8ba8]">{c.image}</span></td>
                      <td><span className={cn("flex items-center gap-1.5 text-[11px]", cfg.text)}><span className={cn("w-1.5 h-1.5 rounded-full", cfg.dot)} />{cfg.label}</span></td>
                      <td><span className="font-mono text-[10px] text-[#4a5568]">{c.ports || "—"}</span></td>
                      <td><span className="text-[11px] text-[#4a5568]">{c.created}</span></td>
                      <td>
                        <div className="flex items-center gap-0.5">
                          {c.status === "running" ? (
                            <>
                              <button onClick={(e) => { e.stopPropagation(); void handleAction(c, "stop"); }} className="p-1 rounded hover:bg-[#242a34] text-[#4a5568] hover:text-[#ef4444]"><Square size={11} /></button>
                              <button onClick={(e) => { e.stopPropagation(); void handleAction(c, "restart"); }} className="p-1 rounded hover:bg-[#242a34] text-[#4a5568] hover:text-[#eab308]"><RotateCcw size={11} /></button>
                            </>
                          ) : <button onClick={(e) => { e.stopPropagation(); void handleAction(c, "start"); }} className="p-1 rounded hover:bg-[#242a34] text-[#4a5568] hover:text-[#22c55e]"><Play size={11} /></button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="data-table">
              <thead><tr><th>Repository</th><th>Tag</th><th>Created</th></tr></thead>
              <tbody>{images.map((img) => <tr key={img.id}><td><div className="flex items-center gap-2"><Layers size={12} className="text-[#4a5568]" /><span className="font-mono text-[11px] text-[#cdd6f0]">{img.repository}</span></div></td><td><span className="font-mono text-[11px] text-[#7a8ba8]">{img.tag}</span></td><td><span className="text-[11px] text-[#4a5568]">{img.created}</span></td><td><button onClick={() => void handleRemoveImage(img)} className="p-1 rounded hover:bg-[#242a34] text-[#4a5568] hover:text-[#ef4444]"><Trash2 size={11} /></button></td></tr>)}</tbody>
            </table>
          )}
        </div>

        {selected && (
          <div className="w-96 border-l border-[#1e2530] flex flex-col bg-[#0d0f12] shrink-0">
            <div className="flex items-center justify-between px-3 py-2 border-b border-[#1e2530]"><div className="flex items-center gap-2"><Container size={13} className="text-[#3b82f6]" /><span className="text-[12px] font-medium text-[#cdd6f0]">{selected.name}</span></div><div className="flex items-center gap-1"><button onClick={() => { setRunForm((state) => ({ ...state, image: selected.image })); setShowRunForm(true); }} className="p-1 rounded hover:bg-[#242a34] text-[#4a5568] hover:text-[#22c55e]"><Play size={11} /></button><button onClick={() => void handleRemoveContainer(selected)} className="p-1 rounded hover:bg-[#242a34] text-[#4a5568] hover:text-[#ef4444]"><Trash2 size={11} /></button><button onClick={() => setSelected(null)} className="text-[#4a5568] hover:text-[#cdd6f0]"><X size={13} /></button></div></div>
            <div className="p-3 border-b border-[#1e2530] space-y-2">
              <div className="text-[11px] text-[#4a5568]">Image: <span className="font-mono text-[#7a8ba8]">{selected.image}</span></div>
              <div className="text-[11px] text-[#4a5568]">Ports: <span className="font-mono text-[#7a8ba8]">{selected.ports || "—"}</span></div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 font-mono text-[10px] text-[#7a8ba8] whitespace-pre-wrap">{logs || "No logs available."}</div>
          </div>
        )}
      </div>

      {showBuildForm && (
        <Modal title="Build image" onClose={() => setShowBuildForm(false)}>
          <Field label="Context path" value={buildForm.contextPath} onChange={(value) => setBuildForm((state) => ({ ...state, contextPath: value }))} placeholder="/srv/app" />
          <Field label="Dockerfile path" value={buildForm.dockerfilePath} onChange={(value) => setBuildForm((state) => ({ ...state, dockerfilePath: value }))} placeholder="Dockerfile" />
          <Field label="Image tag" value={buildForm.tag} onChange={(value) => setBuildForm((state) => ({ ...state, tag: value }))} placeholder="myapp:latest" />
          <Field label="Extra build args" value={buildForm.buildArgs} onChange={(value) => setBuildForm((state) => ({ ...state, buildArgs: value }))} placeholder="--build-arg NODE_ENV=production" />
          <div className="flex gap-2 pt-2">
            <button onClick={() => void handleBuildImage()} className="button-primary flex-1" disabled={!buildForm.contextPath.trim() || !buildForm.tag.trim()}>Build image</button>
            <button onClick={() => setShowBuildForm(false)} className="button-secondary">Cancel</button>
          </div>
        </Modal>
      )}

      {showRunForm && (
        <Modal title="Run container" onClose={() => setShowRunForm(false)}>
          <Field label="Image" value={runForm.image} onChange={(value) => setRunForm((state) => ({ ...state, image: value }))} placeholder="nginx:latest" />
          <Field label="Container name" value={runForm.name} onChange={(value) => setRunForm((state) => ({ ...state, name: value }))} placeholder="web" />
          <Field label="Ports" value={runForm.ports} onChange={(value) => setRunForm((state) => ({ ...state, ports: value }))} placeholder="8080:80 8443:443" />
          <Field label="Env vars" value={runForm.envVars} onChange={(value) => setRunForm((state) => ({ ...state, envVars: value }))} placeholder="NODE_ENV=production API_KEY=secret" />
          <Field label="Extra args" value={runForm.extraArgs} onChange={(value) => setRunForm((state) => ({ ...state, extraArgs: value }))} placeholder="--restart unless-stopped -v /srv:/app" />
          <Field label="Command" value={runForm.command} onChange={(value) => setRunForm((state) => ({ ...state, command: value }))} placeholder="npm start" />
          <div className="flex gap-2 pt-2">
            <button onClick={() => void handleRunContainer()} className="button-primary flex-1" disabled={!runForm.image.trim()}>Run container</button>
            <button onClick={() => setShowRunForm(false)} className="button-secondary">Cancel</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-[520px] rounded-xl border border-[#1e2530] bg-[#131619] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[14px] font-semibold text-[#cdd6f0]">{title}</h3>
          <button onClick={onClose} className="text-[#4a5568] hover:text-[#cdd6f0]"><X size={14} /></button>
        </div>
        <div className="space-y-3">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <div>
      <label className="mb-1 block text-[11px] text-[#4a5568]">{label}</label>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full" />
    </div>
  );
}

function EmptyState({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center p-8">
      <div className="w-16 h-16 rounded-2xl bg-[#131619] flex items-center justify-center mb-4"><Container size={28} className="text-[#2d3748]" /></div>
      <h3 className="text-[14px] font-medium text-[#4a5568] mb-1">Docker data unavailable</h3>
      <p className="text-[12px] text-[#2d3748] mb-4 max-w-xl">{message}</p>
      <button onClick={retry} className="px-4 py-2 bg-[#1a1e24] hover:bg-[#242a34] text-[#7a8ba8] rounded text-[12px] border border-[#1e2530]">Retry</button>
    </div>
  );
}
