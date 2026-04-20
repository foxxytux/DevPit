import React from "react";
import { Network, Plus } from "lucide-react";

export default function InfraPanel() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center p-8 bg-[#0d0f12]">
      <div className="w-16 h-16 rounded-2xl bg-[#131619] flex items-center justify-center mb-4">
        <Network size={28} className="text-[#2d3748]" />
      </div>
      <h3 className="text-[14px] font-medium text-[#4a5568] mb-1">No infrastructure provider configured</h3>
      <p className="text-[12px] text-[#2d3748] max-w-xl mb-4">
        DevPit no longer shows fake VM or cluster data. Add a real Proxmox, Kubernetes, or cloud integration next.
      </p>
      <button className="flex items-center gap-2 px-4 py-2 bg-[#1a1e24] text-[#7a8ba8] rounded text-[12px] border border-[#1e2530] cursor-default">
        <Plus size={13} /> Provider setup next
      </button>
    </div>
  );
}
