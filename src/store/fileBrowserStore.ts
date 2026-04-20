import { create } from "zustand";
import type { FileBrowserState } from "@/types";

interface FileBrowserStore extends FileBrowserState {
  isHydrated: boolean;
  hydrate: (state: Partial<FileBrowserState>) => void;
  setMode: (mode: FileBrowserState["mode"]) => void;
  setLocalCwd: (path: string) => void;
  setRemoteHostId: (id: string | null) => void;
  setRemoteCwd: (path: string) => void;
}

export const useFileBrowserStore = create<FileBrowserStore>((set) => ({
  mode: "local",
  localCwd: "/",
  remoteHostId: null,
  remoteCwd: "/",
  isHydrated: false,

  hydrate: (state) => set({
    mode: state.mode ?? "local",
    localCwd: state.localCwd ?? "/",
    remoteHostId: state.remoteHostId ?? null,
    remoteCwd: state.remoteCwd ?? "/",
    isHydrated: true,
  }),
  setMode: (mode) => set({ mode }),
  setLocalCwd: (localCwd) => set({ localCwd }),
  setRemoteHostId: (remoteHostId) => set({ remoteHostId }),
  setRemoteCwd: (remoteCwd) => set({ remoteCwd }),
}));
