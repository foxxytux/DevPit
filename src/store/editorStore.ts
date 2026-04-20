import { create } from "zustand";
import type { EditorTab } from "@/types";
import { generateId, languageFromPath } from "@/lib/utils";

export type EditorPaneId = "primary" | "secondary";

interface EditorState {
  tabs: EditorTab[];
  activeTabId: string | null;
  splitViewEnabled: boolean;
  activePane: EditorPaneId;
  primaryPaneTabId: string | null;
  secondaryPaneTabId: string | null;
  splitLayout: [number, number];
  isHydrated: boolean;
  openTab: (tab: Partial<EditorTab> & { name: string }, options?: {
    preserveActive?: boolean;
    reuseUntitled?: boolean;
  }) => void;
  closeTab: (id: string) => void;
  setActiveTab: (id: string) => void;
  setActivePane: (pane: EditorPaneId) => void;
  setPaneTab: (pane: EditorPaneId, id: string | null) => void;
  setSplitLayout: (layout: [number, number]) => void;
  toggleSplitView: () => void;
  updateContent: (id: string, content: string) => void;
  updateTab: (id: string, updates: Partial<EditorTab>) => void;
  markSaved: (id: string) => void;
  hydrate: (state: {
    tabs: EditorTab[];
    activeTabId: string | null;
    splitViewEnabled?: boolean;
    activePane?: EditorPaneId;
    primaryPaneTabId?: string | null;
    secondaryPaneTabId?: string | null;
    splitLayout?: [number, number];
  }) => void;
}

function pickFallbackTabId(tabs: EditorTab[], removedIndex: number) {
  if (tabs.length === 0) return null;
  return tabs[Math.max(0, Math.min(removedIndex - 1, tabs.length - 1))]?.id ?? tabs[0]?.id ?? null;
}

function normalizePaneId(value: unknown): EditorPaneId {
  return value === "secondary" ? "secondary" : "primary";
}

function normalizeLayout(layout: [number, number]): [number, number] {
  const next: [number, number] = [
    Math.max(0, Math.min(100, layout[0] ?? 50)),
    Math.max(0, Math.min(100, layout[1] ?? 50)),
  ];
  const total = next[0] + next[1];
  if (total <= 0) return [50, 50];
  return [
    Math.round((next[0] / total) * 1000) / 10,
    Math.round((next[1] / total) * 1000) / 10,
  ];
}

function nowIso() {
  return new Date().toISOString();
}

function touchTab(tab: EditorTab, viewedAt = nowIso()): EditorTab {
  return {
    ...tab,
    lastViewedAt: viewedAt,
    accessCount: (tab.accessCount ?? 0) + 1,
  };
}

function isDisposableUntitledTab(tab: EditorTab | undefined | null) {
  if (!tab) return false;
  return tab.path === null && !tab.isDirty && tab.content.trim() === "";
}

export const useEditorStore = create<EditorState>((set, get) => ({
  tabs: [],
  activeTabId: null,
  splitViewEnabled: false,
  activePane: "primary",
  primaryPaneTabId: null,
  secondaryPaneTabId: null,
  splitLayout: [50, 50],
  isHydrated: false,
  openTab: (tab, options) => {
    const viewedAt = nowIso();
    const existing = get().tabs.find((candidate) => candidate.path === tab.path && tab.path !== null);
    if (existing) {
      const pane = get().splitViewEnabled ? get().activePane : "primary";
      set((state) => ({
        activeTabId: existing.id,
        activePane: pane,
        tabs: state.tabs.map((candidate) => candidate.id === existing.id ? touchTab(candidate, viewedAt) : candidate),
        primaryPaneTabId: pane === "primary" ? existing.id : state.primaryPaneTabId ?? existing.id,
        secondaryPaneTabId: pane === "secondary" ? existing.id : state.secondaryPaneTabId,
      }));
      return;
    }

    const id = generateId();
    const pane = get().splitViewEnabled ? get().activePane : "primary";
    const preserveActive = options?.preserveActive ?? false;
    const reuseUntitled = options?.reuseUntitled ?? false;
    set((state) => {
      const currentPaneTabId = pane === "primary" ? state.primaryPaneTabId : state.secondaryPaneTabId;
      const currentPaneTab = state.tabs.find((candidate) => candidate.id === currentPaneTabId);
      const canReuseCurrentPaneUntitled = reuseUntitled && isDisposableUntitledTab(currentPaneTab);
      const nextTab: EditorTab = {
        id: canReuseCurrentPaneUntitled ? currentPaneTab!.id : id,
        name: tab.name,
        path: tab.path ?? null,
        content: tab.content ?? "",
        language: tab.language ?? (tab.path ? languageFromPath(tab.path) : "plaintext"),
        isDirty: false,
        isRemote: tab.isRemote ?? false,
        remoteHost: tab.remoteHost,
        openedAt: canReuseCurrentPaneUntitled ? (currentPaneTab!.openedAt ?? viewedAt) : viewedAt,
        lastViewedAt: viewedAt,
        accessCount: canReuseCurrentPaneUntitled ? ((currentPaneTab!.accessCount ?? 0) + 1) : 1,
      };

      const tabs = canReuseCurrentPaneUntitled
        ? state.tabs.map((candidate) => candidate.id === currentPaneTab!.id ? nextTab : candidate)
        : [...state.tabs, nextTab];
      const nextActiveTabId = preserveActive ? state.activeTabId : nextTab.id;

      return {
        tabs,
        activeTabId: nextActiveTabId,
        activePane: preserveActive ? state.activePane : pane,
        primaryPaneTabId: pane === "primary"
          ? (preserveActive ? state.primaryPaneTabId ?? nextTab.id : nextTab.id)
          : state.primaryPaneTabId ?? nextTab.id,
        secondaryPaneTabId: pane === "secondary"
          ? (preserveActive ? state.secondaryPaneTabId ?? nextTab.id : nextTab.id)
          : state.secondaryPaneTabId,
      };
    });
  },
  closeTab: (id) => set((state) => {
    const removedIndex = state.tabs.findIndex((tab) => tab.id === id);
    if (removedIndex === -1) return state;

    const tabs = state.tabs.filter((tab) => tab.id !== id);
    const fallback = pickFallbackTabId(tabs, removedIndex);
    const primaryPaneTabId = state.primaryPaneTabId === id ? fallback : state.primaryPaneTabId;
    const secondaryPaneTabId = state.secondaryPaneTabId === id ? fallback : state.secondaryPaneTabId;
    const activePane = state.activePane === "secondary" && secondaryPaneTabId ? "secondary" : "primary";
    const activeTabId = activePane === "secondary" ? secondaryPaneTabId : primaryPaneTabId;

    return {
      tabs,
      activePane,
      activeTabId: activeTabId ?? fallback,
      primaryPaneTabId: primaryPaneTabId ?? fallback,
      secondaryPaneTabId: state.splitViewEnabled ? (secondaryPaneTabId ?? fallback) : null,
      splitLayout: state.splitLayout,
    };
  }),
  setActiveTab: (id) => {
    const pane = get().splitViewEnabled ? get().activePane : "primary";
    set((state) => ({
      activeTabId: id,
      activePane: pane,
      tabs: state.tabs.map((tab) => tab.id === id ? touchTab(tab) : tab),
      primaryPaneTabId: pane === "primary" ? id : state.primaryPaneTabId,
      secondaryPaneTabId: pane === "secondary" ? id : state.secondaryPaneTabId,
    }));
  },
  setActivePane: (pane) => {
    const state = get();
    const paneTabId = pane === "primary" ? state.primaryPaneTabId : state.secondaryPaneTabId;
    set({
      activePane: pane,
      activeTabId: paneTabId ?? state.activeTabId,
    });
  },
  setPaneTab: (pane, id) => set((state) => ({
    activePane: pane,
    activeTabId: id,
    tabs: state.tabs.map((tab) => tab.id === id ? touchTab(tab) : tab),
    primaryPaneTabId: pane === "primary" ? id : state.primaryPaneTabId,
    secondaryPaneTabId: pane === "secondary" ? id : state.secondaryPaneTabId,
  })),
  setSplitLayout: (splitLayout) => set({ splitLayout: normalizeLayout(splitLayout) }),
  toggleSplitView: () => set((state) => {
    const tabs = state.tabs;
    const primary = state.primaryPaneTabId ?? state.activeTabId ?? tabs[0]?.id ?? null;
    const secondaryFromTabs = tabs.find((tab) => tab.id !== primary)?.id ?? primary;

    if (state.splitViewEnabled) {
      return {
        splitViewEnabled: false,
        activePane: "primary",
        activeTabId: primary,
        primaryPaneTabId: primary,
        secondaryPaneTabId: null,
      };
    }

    return {
      splitViewEnabled: true,
      activePane: state.activePane,
      activeTabId: state.activePane === "secondary" ? (state.secondaryPaneTabId ?? secondaryFromTabs) : primary,
      primaryPaneTabId: primary,
      secondaryPaneTabId: secondaryFromTabs,
      splitLayout: state.splitLayout[0] + state.splitLayout[1] > 0 ? state.splitLayout : [50, 50],
    };
  }),
  updateContent: (id, content) => set((state) => ({ tabs: state.tabs.map((tab) => (tab.id === id ? { ...touchTab(tab), content, isDirty: true } : tab)) })),
  updateTab: (id, updates) => set((state) => ({ tabs: state.tabs.map((tab) => (tab.id === id ? { ...tab, ...updates } : tab)) })),
  markSaved: (id) => set((state) => ({ tabs: state.tabs.map((tab) => (tab.id === id ? { ...tab, isDirty: false } : tab)) })),
  hydrate: ({ tabs, activeTabId, splitViewEnabled = false, activePane = "primary", primaryPaneTabId, secondaryPaneTabId, splitLayout = [50, 50] }) => {
    const tabIds = new Set(tabs.map((tab) => tab.id));
    const firstTabId = tabs[0]?.id ?? null;
    const activeId = tabIds.has(activeTabId ?? "") ? activeTabId : firstTabId;
    const resolvedPane = splitViewEnabled && tabs.length > 0 ? normalizePaneId(activePane) : "primary";
    const normalizedPrimary = tabIds.has(primaryPaneTabId ?? "") ? primaryPaneTabId : activeId;
    const normalizedSecondary = splitViewEnabled
      ? (tabIds.has(secondaryPaneTabId ?? "") ? secondaryPaneTabId : tabs.find((tab) => tab.id !== normalizedPrimary)?.id ?? normalizedPrimary)
      : null;
    const resolvedActiveTabId = resolvedPane === "secondary" ? (normalizedSecondary ?? activeId) : (normalizedPrimary ?? activeId);

    set({
      tabs: tabs.map((tab, index) => ({
        ...tab,
        openedAt: tab.openedAt ?? tab.lastViewedAt ?? nowIso(),
        lastViewedAt: tab.lastViewedAt ?? tab.openedAt ?? nowIso(),
        accessCount: tab.accessCount ?? Math.max(1, tabs.length - index),
      })),
      activeTabId: resolvedActiveTabId,
      splitViewEnabled: splitViewEnabled && tabs.length > 0,
      activePane: resolvedPane,
      primaryPaneTabId: normalizedPrimary,
      secondaryPaneTabId: normalizedSecondary,
      splitLayout: normalizeLayout(splitLayout),
      isHydrated: true,
    });
  },
}));
