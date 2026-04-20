import { create } from "zustand";
import { backend } from "@/lib/backend";
import type { DevOpsAuditEntry, DevOpsWorkspace } from "@/types";

const EMPTY_WORKSPACE: DevOpsWorkspace = {
  notes: "",
  auditLog: [],
};

function generateId() {
  return Math.random().toString(36).slice(2, 10);
}

function truncate(value: string, max = 600) {
  if (value.length <= max) return value;
  return `${value.slice(0, max)}…`;
}

function isLegacyDevOpsEntry(entry: DevOpsAuditEntry) {
  const legacyKinds = new Set(["codex", "note"]);
  const legacyTerms = /\b(terraform|ansible|kubernetes|codex|notes?)\b/i;
  return legacyKinds.has(entry.kind) || legacyTerms.test(entry.title) || legacyTerms.test(entry.detail);
}

interface OpsStoreState {
  notes: string;
  auditLog: DevOpsAuditEntry[];
  hydrated: boolean;
  loading: boolean;
  load: () => Promise<void>;
  setNotes: (notes: string) => Promise<void>;
  appendAudit: (entry: Omit<DevOpsAuditEntry, "id" | "createdAt">) => Promise<void>;
  clearAudit: () => Promise<void>;
}

export const useOpsStore = create<OpsStoreState>((set, get) => ({
  notes: EMPTY_WORKSPACE.notes,
  auditLog: EMPTY_WORKSPACE.auditLog,
  hydrated: false,
  loading: false,

  load: async () => {
    if (get().loading) return;
    set({ loading: true });
    try {
      const saved = await backend.loadDevOpsWorkspace();
      const workspace = saved ?? EMPTY_WORKSPACE;
      const cleanedAuditLog = workspace.auditLog.filter((entry) => !isLegacyDevOpsEntry(entry));
      set({
        notes: workspace.notes,
        auditLog: cleanedAuditLog,
        hydrated: true,
        loading: false,
      });
      if (cleanedAuditLog.length !== workspace.auditLog.length) {
        await backend.saveDevOpsWorkspace({
          notes: workspace.notes,
          auditLog: cleanedAuditLog,
        });
      }
    } catch {
      set({
        notes: EMPTY_WORKSPACE.notes,
        auditLog: EMPTY_WORKSPACE.auditLog,
        hydrated: true,
        loading: false,
      });
    }
  },

  setNotes: async (notes: string) => {
    const next = { notes: notes.trimEnd(), auditLog: get().auditLog };
    set({ notes: next.notes });
    await backend.saveDevOpsWorkspace(next);
  },

  appendAudit: async (entry) => {
    const nextEntry: DevOpsAuditEntry = {
      id: generateId(),
      createdAt: new Date().toISOString(),
      ...entry,
      detail: truncate(entry.detail),
    };
    const nextAudit = [nextEntry, ...get().auditLog].slice(0, 250);
    set({ auditLog: nextAudit });
    await backend.saveDevOpsWorkspace({
      notes: get().notes,
      auditLog: nextAudit,
    });
  },

  clearAudit: async () => {
    set({ auditLog: [] });
    await backend.saveDevOpsWorkspace({
      notes: get().notes,
      auditLog: [],
    });
  },
}));
