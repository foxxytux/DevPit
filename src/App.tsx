import React, { useEffect, useState } from "react";
import {
  Code2,
  TerminalSquare,
  Server,
  FolderOpen,
  Container,
  Settings2,
  ScrollText,
  Activity,
  GitBranch,
  History,
  Command,
} from "lucide-react";
import { useUIStore } from "@/store/uiStore";
import { useEditorStore } from "@/store/editorStore";
import { useFileBrowserStore } from "@/store/fileBrowserStore";
import { useSSHStore } from "@/store/sshStore";
import ActivityBar from "@/components/layout/ActivityBar";
import RightSidebar from "@/components/layout/RightSidebar";
import CommandPalette from "@/components/CommandPalette";
import { backend } from "@/lib/backend";
import type { ViewId, WorkspaceState } from "@/types";

import EditorPane from "@/components/editor/EditorPane";
import TerminalView from "@/components/terminal/TerminalView";
import SSHManager from "@/components/ssh/SSHManager";
import FileBrowser from "@/components/files/FileBrowser";
import DockerManager from "@/components/docker/DockerManager";
import SystemdManager from "@/components/systemd/SystemdManager";
import LogsViewer from "@/components/logs/LogsViewer";
import MetricsPanel from "@/components/metrics/MetricsPanel";
import PipelinesPanel from "@/components/pipelines/PipelinesPanel";
import AuditPanel from "@/components/audit/AuditPanel";

const VIEW_META: Record<ViewId, { title: string; icon: React.ReactNode; shortcut?: string }> = {
  editor: { title: "Editor", icon: <Code2 size={13} />, shortcut: "Ctrl+1" },
  terminal: { title: "Terminal", icon: <TerminalSquare size={13} />, shortcut: "Ctrl+2" },
  ssh: { title: "SSH Manager", icon: <Server size={13} />, shortcut: "Ctrl+3" },
  files: { title: "File Browser", icon: <FolderOpen size={13} />, shortcut: "Ctrl+4" },
  docker: { title: "Docker", icon: <Container size={13} />, shortcut: "Ctrl+5" },
  systemd: { title: "Services", icon: <Settings2 size={13} />, shortcut: "Ctrl+6" },
  logs: { title: "Logs", icon: <ScrollText size={13} />, shortcut: "Ctrl+7" },
  metrics: { title: "Metrics", icon: <Activity size={13} />, shortcut: "Ctrl+8" },
  pipelines: { title: "Automation", icon: <GitBranch size={13} />, shortcut: "Ctrl+9" },
  audit: { title: "Audit History", icon: <History size={13} /> },
};

function ViewPanel() {
  const { activeView } = useUIStore();
  switch (activeView) {
    case "editor": return <EditorPane />;
    case "terminal": return <TerminalView />;
    case "ssh": return <SSHManager />;
    case "files": return <FileBrowser />;
    case "docker": return <DockerManager />;
    case "systemd": return <SystemdManager />;
    case "logs": return <LogsViewer />;
    case "metrics": return <MetricsPanel />;
    case "pipelines": return <PipelinesPanel />;
    case "audit": return <AuditPanel />;
    default: return <EditorPane />;
  }
}

function AnimatedViewPanel() {
  const { activeView } = useUIStore();

  return (
    <div key={activeView} className="panel-entrance h-full">
      <ViewPanel />
    </div>
  );
}

function PanelHeader() {
  const { activeView, setCommandPaletteOpen } = useUIStore();
  const meta = VIEW_META[activeView] ?? VIEW_META.editor;

  return (
    <div className="flex h-[clamp(2.25rem,3vw,2.5rem)] items-center justify-between gap-3 border-b border-[var(--vp-border)] bg-[var(--vp-titlebar)] px-[clamp(0.75rem,1vw,1rem)] shrink-0">
      <div className="flex min-w-0 items-center gap-2 text-[11px]">
        <span className="text-[var(--vp-text-muted)]">{meta.icon}</span>
        <span className="font-semibold text-[var(--vp-text-primary)] uppercase tracking-wider">{meta.title}</span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0 overflow-hidden">
        <button onClick={() => setCommandPaletteOpen(true)} className="toolbar-button h-6 px-2 text-[10px]" title="Command palette">
          <Command size={11} />
          Palette
        </button>
        {meta.shortcut ? <span className="text-[10px] text-[var(--vp-text-muted)]">{meta.shortcut}</span> : null}
      </div>
    </div>
  );
}

export default function App() {
  const { setCommandPaletteOpen, setActiveView } = useUIStore();
  const [appReady, setAppReady] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setAppReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey || e.metaKey;

      if (ctrl && e.shiftKey && e.key === "P") {
        e.preventDefault();
        setCommandPaletteOpen(true);
        return;
      }
      if (ctrl && e.key === "\\") {
        e.preventDefault();
        useEditorStore.getState().toggleSplitView();
        return;
      }
      if (ctrl && !e.shiftKey) {
        const viewMap: Record<string, ViewId> = {
          "1": "editor", "2": "terminal", "3": "ssh", "4": "files",
          "5": "docker", "6": "systemd", "7": "logs", "8": "metrics", "9": "pipelines",
        };
        if (viewMap[e.key]) {
          e.preventDefault();
          setActiveView(viewMap[e.key]);
          return;
        }
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [setActiveView, setCommandPaletteOpen]);

  useEffect(() => {
    let disposed = false;
    let saveTimer: number | null = null;
    let hydrationFinished = false;

    const editorStore = useEditorStore;
    const uiStore = useUIStore;
    const fileBrowserStore = useFileBrowserStore;
    const sshStore = useSSHStore;

    const snapshot = (): WorkspaceState => ({
      editor: {
        tabs: editorStore.getState().tabs,
        activeTabId: editorStore.getState().activeTabId,
        splitViewEnabled: editorStore.getState().splitViewEnabled,
        activePane: editorStore.getState().activePane,
        primaryPaneTabId: editorStore.getState().primaryPaneTabId,
        secondaryPaneTabId: editorStore.getState().secondaryPaneTabId,
        splitLayout: editorStore.getState().splitLayout,
      },
      ui: {
        activeView: uiStore.getState().activeView,
        activeHostId: sshStore.getState().activeHostId,
        sidebarWidth: uiStore.getState().sidebarWidth,
        bottomPanelHeight: uiStore.getState().bottomPanelHeight,
        bottomPanelOpen: uiStore.getState().bottomPanelOpen,
        bottomPanelTab: uiStore.getState().bottomPanelTab,
        sidebarCollapsed: uiStore.getState().sidebarCollapsed,
        rightSidebarOpen: uiStore.getState().rightSidebarOpen,
        rightSidebarExplorerOpen: uiStore.getState().rightSidebarExplorerOpen,
        rightSidebarTerminalOpen: uiStore.getState().rightSidebarTerminalOpen,
        rightSidebarWidth: uiStore.getState().rightSidebarWidth,
        rightSidebarExplorerHeight: uiStore.getState().rightSidebarExplorerHeight,
        editorDiagnosticsOpen: uiStore.getState().editorDiagnosticsOpen,
        zoomLevel: 1,
      },
      fileBrowser: {
        mode: fileBrowserStore.getState().mode,
        localCwd: fileBrowserStore.getState().localCwd,
        remoteHostId: fileBrowserStore.getState().remoteHostId,
        remoteCwd: fileBrowserStore.getState().remoteCwd,
      },
    });

    const queueSave = () => {
      if (!hydrationFinished || disposed) return;
      if (saveTimer !== null) window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => {
        void backend.saveWorkspaceState(snapshot()).catch((error) => {
          console.error("Failed to save workspace state", error);
        });
      }, 150);
    };

    const hydrate = async () => {
      try {
        const state = await backend.loadWorkspaceState();
        if (disposed) return;
        useEditorStore.getState().hydrate(state?.editor ?? { tabs: [], activeTabId: null, splitViewEnabled: false, activePane: "primary", primaryPaneTabId: null, secondaryPaneTabId: null, splitLayout: [50, 50] });
        useUIStore.getState().hydrate(state?.ui ?? {});
        useFileBrowserStore.getState().hydrate(state?.fileBrowser ?? {});
        useSSHStore.getState().hydrateActiveHost(state?.ui?.activeHostId ?? null);
      } catch (error) {
        console.error("Failed to load workspace state", error);
        if (disposed) return;
        useEditorStore.getState().hydrate({ tabs: [], activeTabId: null, splitViewEnabled: false, activePane: "primary", primaryPaneTabId: null, secondaryPaneTabId: null, splitLayout: [50, 50] });
        useUIStore.getState().hydrate({});
        useFileBrowserStore.getState().hydrate({});
        useSSHStore.getState().hydrateActiveHost(null);
      } finally {
        hydrationFinished = true;
      }
    };

    void hydrate();

    const unsubscribers = [
      editorStore.subscribe(queueSave),
      uiStore.subscribe(queueSave),
      fileBrowserStore.subscribe(queueSave),
      sshStore.subscribe(queueSave),
    ];

    return () => {
      disposed = true;
      if (saveTimer !== null) window.clearTimeout(saveTimer);
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, []);


  return (
    <div
      className="app-shell relative flex h-screen min-h-[100dvh] flex-col overflow-hidden bg-[var(--vp-bg)] text-[var(--vp-text-primary)]"
      data-app-ready={appReady}
    >
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <ActivityBar />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--vp-bg)]">
          <PanelHeader />
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="flex min-h-0 flex-1 overflow-hidden">
              <div className="min-w-0 flex-1 overflow-hidden">
                <AnimatedViewPanel />
              </div>
              <RightSidebar />
            </div>
          </div>
        </div>
      </div>
      <CommandPalette />
    </div>
  );
}
