import React, { useEffect, useMemo, useState } from "react";
import { useEditorStore } from "@/store/editorStore";
import { useSSHStore } from "@/store/sshStore";
import { useFileBrowserStore } from "@/store/fileBrowserStore";
import { cn, formatBytes, languageFromPath } from "@/lib/utils";
import { backend } from "@/lib/backend";
import type { FileEntry, SSHHost } from "@/types";
import { FolderOpen, Folder, File, ChevronRight, HardDrive, RefreshCw, ArrowUp, AlertCircle, Server, X } from "lucide-react";

function Entry({ entry, onOpen }: { entry: FileEntry; onOpen: (entry: FileEntry) => void }) {
  return (
    <div onClick={() => onOpen(entry)} className="flex items-center gap-2 px-3 py-1.5 cursor-pointer hover:bg-[#131619] group">
      {entry.is_dir
        ? <Folder size={13} className="text-[#eab308] shrink-0" />
        : <File size={13} className="text-[#4a5568] shrink-0" />}
      <span className={cn("text-[12px] truncate flex-1", entry.is_dir ? "text-[#cdd6f0]" : "text-[#7a8ba8] group-hover:text-[#cdd6f0]")}>{entry.name}</span>
      {!entry.is_dir && entry.size > 0 && <span className="text-[10px] text-[#2d3748] opacity-0 group-hover:opacity-100">{formatBytes(entry.size)}</span>}
    </div>
  );
}

function FileTree({ entries, cwd, loading, error, onOpen, onUp, onRefresh }: {
  entries: FileEntry[]; cwd: string; loading: boolean; error: string | null;
  onOpen: (e: FileEntry) => void; onUp: () => void; onRefresh: () => void;
}) {
  return (
    <>
      <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-[#1e2530] text-[11px]">
        <HardDrive size={11} className="text-[#4a5568] shrink-0" />
        <span className="text-[#4a5568] font-mono truncate flex-1" title={cwd}>{cwd}</span>
        <button onClick={onUp} className="text-[#4a5568] hover:text-[#cdd6f0] shrink-0"><ArrowUp size={11} /></button>
        <button onClick={onRefresh} className="text-[#4a5568] hover:text-[#cdd6f0] shrink-0"><RefreshCw size={11} /></button>
      </div>
      <div className="flex-1 overflow-y-auto py-1">
        {loading && <div className="px-3 py-4 text-[12px] text-[#4a5568]">Loading…</div>}
        {error && <div className="px-3 py-4 text-[11px] text-[#ef4444]">{error}</div>}
        {!loading && !error && entries.map((entry) => <Entry key={entry.path} entry={entry} onOpen={onOpen} />)}
      </div>
    </>
  );
}

export default function FileBrowser() {
  const { openTab } = useEditorStore();
  const { hosts, activeHostId, loadHosts, isLoaded, setActiveHost } = useSSHStore();
  const {
    remoteHostId,
    remoteCwd: savedRemoteCwd,
    setRemoteHostId,
    setRemoteCwd: persistRemoteCwd,
  } = useFileBrowserStore();

  // Remote state
  const [remoteHost, setRemoteHost] = useState<SSHHost | null>(null);
  const [remoteCwd, setRemoteCwd] = useState("/");
  const [remoteEntries, setRemoteEntries] = useState<FileEntry[]>([]);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [showHostPicker, setShowHostPicker] = useState(false);

  useEffect(() => {
    if (!isLoaded) void loadHosts();
  }, [isLoaded, loadHosts]);

  useEffect(() => {
    const chosenHostId = activeHostId ?? remoteHostId;
    if (!chosenHostId || hosts.length === 0) return;
    const host = hosts.find((candidate) => candidate.id === chosenHostId);
    if (!host) {
      setRemoteHostId(null);
      return;
    }
    setRemoteHost(host);
    void loadRemote(savedRemoteCwd || "/", host);
  }, [activeHostId, hosts, remoteHostId, savedRemoteCwd, setRemoteHostId]);

  const loadRemote = async (path: string, hostOverride?: SSHHost | null) => {
    const host = hostOverride ?? remoteHost;
    if (!host) return;
    setRemoteLoading(true);
    setRemoteError(null);
    try {
      const entries = await backend.listRemoteDirectory(host, path);
      setRemoteEntries(entries);
      setRemoteCwd(path);
      persistRemoteCwd(path);
    } catch (err) {
      setRemoteError(err instanceof Error ? err.message : String(err));
    } finally {
      setRemoteLoading(false);
    }
  };

  const openEntry = async (entry: FileEntry) => {
    if (entry.is_dir) {
      await loadRemote(entry.path);
      return;
    }
    try {
      const content = await backend.readFile(entry.path);
      openTab(
        { name: entry.name, path: entry.path, content, language: languageFromPath(entry.path) },
        { preserveActive: true, reuseUntitled: true },
      );
    } catch (err) {
      setRemoteError(err instanceof Error ? err.message : String(err));
    }
  };

  const goUp = (cwd: string, loadFn: (p: string) => void) => {
    if (cwd === "/" || cwd === "") return;
    const parent = cwd.replace(/\/$/, "").split("/").slice(0, -1).join("/") || "/";
    loadFn(parent);
  };

  const connectRemote = (host: SSHHost) => {
    setRemoteHost(host);
    setActiveHost(host.id);
    setRemoteHostId(host.id);
    setShowHostPicker(false);
    setRemoteCwd("/");
    void loadRemote("/", host);
  };

  return (
    <div className="flex h-full bg-[#0d0f12]">
      <div className="flex flex-col w-80 border-r border-[#1e2530] shrink-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-[#1e2530]">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#4a5568]">Remote Files</span>
          <button onClick={() => setShowHostPicker(true)}
            className="flex items-center gap-1 text-[11px] text-[#3b82f6] hover:text-[#60a5fa]">
            <Server size={11} /> {remoteHost ? remoteHost.label : "Connect"}
          </button>
        </div>

        {!remoteHost ? (
          <div className="flex flex-col items-center justify-center flex-1 gap-3 text-center px-4">
            <Server size={28} className="text-[#2d3748]" />
            <p className="text-[12px] text-[#4a5568]">Add or select an SSH host to browse files.</p>
            <button onClick={() => setShowHostPicker(true)}
              className="px-3 py-1.5 bg-[#1a1e24] border border-[#1e2530] text-[#7a8ba8] rounded text-[12px]">
              Pick host
            </button>
          </div>
        ) : (
          <FileTree
            entries={remoteEntries} cwd={`${remoteHost.label}:${remoteCwd}`}
            loading={remoteLoading} error={remoteError}
            onOpen={openEntry} onRefresh={() => void loadRemote(remoteCwd)}
            onUp={() => goUp(remoteCwd, loadRemote)}
          />
        )}
      </div>

      {/* Host picker modal */}
      {showHostPicker && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-[#131619] border border-[#1e2530] rounded-xl w-80 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#1e2530]">
              <span className="text-[13px] font-semibold text-[#cdd6f0]">Connect to host</span>
              <button onClick={() => setShowHostPicker(false)} className="text-[#4a5568] hover:text-[#cdd6f0]"><X size={14} /></button>
            </div>
            <div className="overflow-y-auto max-h-72">
              {hosts.length === 0
                ? <p className="px-4 py-6 text-[12px] text-[#4a5568]">No SSH hosts saved. Add them in the SSH view.</p>
                : hosts.map((host) => (
                    <div key={host.id} onClick={() => connectRemote(host)}
                      className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-[#1a1e24] border-b border-[#161b22] last:border-0">
                      <Server size={14} className="text-[#4a5568]" />
                      <div>
                        <div className="text-[12px] text-[#cdd6f0]">{host.label}</div>
                        <div className="text-[10px] font-mono text-[#4a5568]">{host.user}@{host.host}:{host.port}</div>
                      </div>
                    </div>
                  ))}
            </div>
          </div>
        </div>
      )}

      {/* Right hint */}
      <div className="flex-1 flex items-center justify-center bg-[#0d0f12]">
        <div className="text-center">
          <FolderOpen size={22} className="text-[#2d3748] mx-auto mb-2" />
          <p className="text-[12px] text-[#4a5568]">Select a remote file to open it in the editor.</p>
        </div>
      </div>
    </div>
  );
}
