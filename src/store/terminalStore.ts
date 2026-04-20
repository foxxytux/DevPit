import { create } from "zustand";
import type { SSHHost } from "@/types";
import { backend } from "@/lib/backend";

export interface TerminalSession {
  id: string;
  title: string;
  type: "local" | "ssh";
  cwd?: string;
  host?: SSHHost;
}

interface TerminalStore {
  sessions: TerminalSession[];
  activeId: string | null;
  createLocalSession: () => Promise<string>;
  createSSHSession: (host: SSHHost) => string;
  closeSession: (id: string) => void;
  setActiveSession: (id: string) => void;
  renameSession: (id: string, title: string) => void;
}

export const useTerminalStore = create<TerminalStore>((set, get) => ({
  sessions: [],
  activeId: null,

  createLocalSession: async () => {
    const cwd = await backend.getHomeDir().catch(() => "/");
    const id = `pty-${Date.now()}`;
    set((s) => ({
      sessions: [...s.sessions, { id, title: `local`, type: "local", cwd }],
      activeId: id,
    }));
    return id;
  },

  createSSHSession: (host) => {
    const id = `pty-${Date.now()}`;
    set((s) => ({
      sessions: [...s.sessions, { id, title: host.label, type: "ssh", host }],
      activeId: id,
    }));
    return id;
  },

  closeSession: (id) => {
    // Actual PTY close happens in XTermPane cleanup
    set((s) => {
      const sessions = s.sessions.filter((sess) => sess.id !== id);
      return { sessions, activeId: s.activeId === id ? (sessions[0]?.id ?? null) : s.activeId };
    });
  },

  setActiveSession: (id) => set({ activeId: id }),

  renameSession: (id, title) =>
    set((s) => ({
      sessions: s.sessions.map((sess) => (sess.id === id ? { ...sess, title } : sess)),
    })),
}));
