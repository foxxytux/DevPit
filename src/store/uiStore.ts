import { create } from "zustand";
import type { BottomPanelTab, ViewId } from "@/types";

const MIN_ZOOM = 0.8;
const MAX_ZOOM = 1.8;
const ZOOM_STEP = 0.1;
const MIN_RIGHT_SIDEBAR_WIDTH = 280;
const MAX_RIGHT_SIDEBAR_WIDTH = 720;
const MIN_EXPLORER_HEIGHT = 180;

const getViewportWidthLimit = () => {
  if (typeof window === "undefined") return MAX_RIGHT_SIDEBAR_WIDTH;
  return Math.max(MIN_RIGHT_SIDEBAR_WIDTH, Math.round(window.innerWidth * 0.42));
};

const getViewportHeightLimit = () => {
  if (typeof window === "undefined") return Number.POSITIVE_INFINITY;
  return Math.max(MIN_EXPLORER_HEIGHT, Math.round((window.innerHeight - 140) * 0.7));
};

const clampZoom = (zoomLevel: number) =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(zoomLevel.toFixed(2))));

const clampRightSidebarWidth = (width: number) =>
  Math.min(MAX_RIGHT_SIDEBAR_WIDTH, getViewportWidthLimit(), Math.max(MIN_RIGHT_SIDEBAR_WIDTH, Math.round(width)));

const clampExplorerHeight = (height: number) =>
  Math.min(getViewportHeightLimit(), Math.max(MIN_EXPLORER_HEIGHT, Math.round(height)));

const VALID_VIEWS: ViewId[] = [
  "editor",
  "terminal",
  "ssh",
  "files",
  "docker",
  "systemd",
  "logs",
  "metrics",
  "pipelines",
  "audit",
];

function normalizeActiveView(view: unknown): ViewId {
  if (view === "devops") return "pipelines";
  if (typeof view === "string" && VALID_VIEWS.includes(view as ViewId)) {
    return view as ViewId;
  }
  return "editor";
}

interface UIState {
  activeView: ViewId;
  activeHostId: string | null;
  sidebarWidth: number;
  bottomPanelHeight: number;
  bottomPanelOpen: boolean;
  bottomPanelTab: BottomPanelTab;
  sidebarCollapsed: boolean;
  rightSidebarOpen: boolean;
  rightSidebarExplorerOpen: boolean;
  rightSidebarTerminalOpen: boolean;
  rightSidebarWidth: number;
  rightSidebarExplorerHeight: number;
  editorDiagnosticsOpen: boolean;
  commandPaletteOpen: boolean;
  zoomLevel: number;
  isHydrated: boolean;

  setActiveView: (view: ViewId) => void;
  setActiveHostId: (id: string | null) => void;
  setSidebarWidth: (w: number) => void;
  setBottomPanelHeight: (h: number) => void;
  setBottomPanelOpen: (open: boolean) => void;
  setBottomPanelTab: (tab: BottomPanelTab) => void;
  toggleSidebar: () => void;
  setRightSidebarOpen: (open: boolean) => void;
  toggleRightSidebar: () => void;
  toggleRightSidebarExplorer: () => void;
  toggleRightSidebarTerminal: () => void;
  setRightSidebarWidth: (width: number) => void;
  setRightSidebarExplorerHeight: (height: number) => void;
  toggleEditorDiagnostics: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  toggleBottomPanel: () => void;
  setZoomLevel: (zoomLevel: number) => void;
  increaseZoom: () => void;
  decreaseZoom: () => void;
  resetZoom: () => void;
  hydrate: (state: Partial<Pick<UIState, "activeView" | "activeHostId" | "sidebarWidth" | "bottomPanelHeight" | "bottomPanelOpen" | "bottomPanelTab" | "sidebarCollapsed" | "rightSidebarOpen" | "rightSidebarExplorerOpen" | "rightSidebarTerminalOpen" | "rightSidebarWidth" | "rightSidebarExplorerHeight" | "editorDiagnosticsOpen" | "zoomLevel">>) => void;
}

export const useUIStore = create<UIState>((set) => ({
  activeView: "editor",
  activeHostId: null,
  sidebarWidth: 240,
  bottomPanelHeight: 260,
  bottomPanelOpen: true,
  bottomPanelTab: "terminal",
  sidebarCollapsed: false,
  rightSidebarOpen: true,
  rightSidebarExplorerOpen: true,
  rightSidebarTerminalOpen: true,
  rightSidebarWidth: 360,
  rightSidebarExplorerHeight: 320,
  editorDiagnosticsOpen: true,
  commandPaletteOpen: false,
  zoomLevel: 1,
  isHydrated: false,

  setActiveView: (view) => set({ activeView: view }),
  setActiveHostId: (activeHostId) => set({ activeHostId }),
  setSidebarWidth: (w) => set({ sidebarWidth: w }),
  setBottomPanelHeight: (h) => set({ bottomPanelHeight: h }),
  setBottomPanelOpen: (open) => set({ bottomPanelOpen: open }),
  setBottomPanelTab: (tab) => set({ bottomPanelTab: tab }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setRightSidebarOpen: (open) => set({ rightSidebarOpen: open }),
  toggleRightSidebar: () => set((s) => ({ rightSidebarOpen: !s.rightSidebarOpen })),
  toggleRightSidebarExplorer: () => set((s) => ({ rightSidebarExplorerOpen: !s.rightSidebarExplorerOpen })),
  toggleRightSidebarTerminal: () => set((s) => ({ rightSidebarTerminalOpen: !s.rightSidebarTerminalOpen })),
  setRightSidebarWidth: (rightSidebarWidth) => set({ rightSidebarWidth: clampRightSidebarWidth(rightSidebarWidth) }),
  setRightSidebarExplorerHeight: (rightSidebarExplorerHeight) => set({ rightSidebarExplorerHeight: clampExplorerHeight(rightSidebarExplorerHeight) }),
  toggleEditorDiagnostics: () => set((s) => ({ editorDiagnosticsOpen: !s.editorDiagnosticsOpen })),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  toggleBottomPanel: () => set((s) => ({ bottomPanelOpen: !s.bottomPanelOpen })),
  setZoomLevel: (zoomLevel) => set({ zoomLevel: clampZoom(zoomLevel) }),
  increaseZoom: () => set((s) => ({ zoomLevel: clampZoom(s.zoomLevel + ZOOM_STEP) })),
  decreaseZoom: () => set((s) => ({ zoomLevel: clampZoom(s.zoomLevel - ZOOM_STEP) })),
  resetZoom: () => set({ zoomLevel: 1 }),
  hydrate: (state) => set({
    ...state,
    activeView: normalizeActiveView(state.activeView),
    activeHostId: state.activeHostId ?? null,
    bottomPanelTab: state.bottomPanelTab ?? "terminal",
    rightSidebarOpen: state.rightSidebarOpen ?? true,
    rightSidebarExplorerOpen: state.rightSidebarExplorerOpen ?? true,
    rightSidebarTerminalOpen: state.rightSidebarTerminalOpen ?? true,
    rightSidebarWidth: clampRightSidebarWidth(state.rightSidebarWidth ?? 360),
    rightSidebarExplorerHeight: clampExplorerHeight(state.rightSidebarExplorerHeight ?? 320),
    editorDiagnosticsOpen: state.editorDiagnosticsOpen ?? true,
    zoomLevel: clampZoom(state.zoomLevel ?? 1),
    isHydrated: true,
  }),
}));
