import { create } from "zustand";
import type { SSHHost } from "@/types";
import { generateId } from "@/lib/utils";
import { backend } from "@/lib/backend";

interface SSHState {
  hosts: SSHHost[];
  activeHostId: string | null;
  searchQuery: string;
  selectedGroup: string | null;
  isLoaded: boolean;

  setHosts: (hosts: SSHHost[]) => void;
  hydrateActiveHost: (id: string | null) => void;
  loadHosts: () => Promise<void>;
  persistHosts: () => Promise<void>;
  addHost: (host: Omit<SSHHost, "id">) => Promise<SSHHost>;
  updateHost: (id: string, updates: Partial<SSHHost>) => Promise<void>;
  removeHost: (id: string) => Promise<void>;
  setActiveHost: (id: string | null) => void;
  setSearch: (q: string) => void;
  setGroup: (g: string | null) => void;
  toggleFavorite: (id: string) => Promise<void>;
  getGroups: () => string[];
  getFilteredHosts: () => SSHHost[];
}

export const useSSHStore = create<SSHState>((set, get) => ({
  hosts: [],
  activeHostId: null,
  searchQuery: "",
  selectedGroup: null,
  isLoaded: false,

  setHosts: (hosts) => set({ hosts, isLoaded: true }),
  hydrateActiveHost: (id) => set({ activeHostId: id }),

  loadHosts: async () => {
    const hosts = await backend.loadSSHHosts();
    set((state) => ({
      hosts,
      isLoaded: true,
      activeHostId: hosts.some((host) => host.id === state.activeHostId)
        ? state.activeHostId
        : hosts[0]?.id ?? null,
    }));
  },

  persistHosts: async () => {
    await backend.saveSSHHosts(get().hosts);
  },

  addHost: async (host) => {
    const created = { ...host, id: generateId() };
    const next = [...get().hosts, created];
    set({
      hosts: next,
      activeHostId: created.id,
      searchQuery: "",
      selectedGroup: null,
    });
    await backend.saveSSHHosts(next);
    return created;
  },

  updateHost: async (id, updates) => {
    const next = get().hosts.map((h) => (h.id === id ? { ...h, ...updates } : h));
    set({ hosts: next });
    await backend.saveSSHHosts(next);
  },

  removeHost: async (id) => {
    const next = get().hosts.filter((h) => h.id !== id);
    set((state) => ({
      hosts: next,
      activeHostId: state.activeHostId === id ? (next[0]?.id ?? null) : state.activeHostId,
    }));
    await backend.saveSSHHosts(next);
  },

  setActiveHost: (id) => set({ activeHostId: id }),
  setSearch: (q) => set({ searchQuery: q }),
  setGroup: (g) => set({ selectedGroup: g }),

  toggleFavorite: async (id) => {
    const next = get().hosts.map((h) => (h.id === id ? { ...h, isFavorite: !h.isFavorite } : h));
    set({ hosts: next });
    await backend.saveSSHHosts(next);
  },

  getGroups: () => {
    const groups = new Set(get().hosts.map((h) => h.group).filter(Boolean) as string[]);
    return Array.from(groups).sort();
  },

  getFilteredHosts: () => {
    const { hosts, searchQuery, selectedGroup } = get();
    return hosts.filter((h) => {
      const matchesSearch =
        !searchQuery ||
        h.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        h.host.toLowerCase().includes(searchQuery.toLowerCase()) ||
        h.user.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesGroup = !selectedGroup || h.group === selectedGroup;
      return matchesSearch && matchesGroup;
    });
  },
}));
