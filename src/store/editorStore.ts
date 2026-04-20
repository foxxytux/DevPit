import { create } from "zustand";
import type { EditorTab } from "@/types";
import { generateId, languageFromPath } from "@/lib/utils";

interface EditorState {
  tabs: EditorTab[];
  activeTabId: string | null;
  isHydrated: boolean;
  openTab: (tab: Partial<EditorTab> & { name: string }) => void;
  closeTab: (id: string) => void;
  setActiveTab: (id: string) => void;
  updateContent: (id: string, content: string) => void;
  updateTab: (id: string, updates: Partial<EditorTab>) => void;
  markSaved: (id: string) => void;
  hydrate: (state: { tabs: EditorTab[]; activeTabId: string | null }) => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  tabs: [],
  activeTabId: null,
  isHydrated: false,
  openTab: (tab) => {
    const existing = get().tabs.find((t) => t.path === tab.path && tab.path !== null);
    if (existing) return set({ activeTabId: existing.id });
    const id = generateId();
    set((s) => ({
      tabs: [...s.tabs, {
        id,
        name: tab.name,
        path: tab.path ?? null,
        content: tab.content ?? "",
        language: tab.language ?? (tab.path ? languageFromPath(tab.path) : "plaintext"),
        isDirty: false,
        isRemote: tab.isRemote ?? false,
        remoteHost: tab.remoteHost,
      }],
      activeTabId: id,
    }));
  },
  closeTab: (id) => set((s) => {
    const tabs = s.tabs.filter((t) => t.id !== id);
    return { tabs, activeTabId: s.activeTabId === id ? (tabs[tabs.length - 1]?.id ?? null) : s.activeTabId };
  }),
  setActiveTab: (id) => set({ activeTabId: id }),
  updateContent: (id, content) => set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, content, isDirty: true } : t)) })),
  updateTab: (id, updates) => set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, ...updates } : t)) })),
  markSaved: (id) => set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, isDirty: false } : t)) })),
  hydrate: ({ tabs, activeTabId }) =>
    set({
      tabs,
      activeTabId: tabs.some((tab) => tab.id === activeTabId) ? activeTabId : (tabs[0]?.id ?? null),
      isHydrated: true,
    }),
}));
