"use client";

import { useState } from "react";
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { LayoutDashboard, TableProperties } from "lucide-react";
import { cn } from "@/lib/utils";

const initialNodes = [
  { id: "1", position: { x: 100, y: 100 }, data: { label: "users (Table)" }, type: "input" },
  { id: "2", position: { x: 400, y: 100 }, data: { label: "datasets (Table)" } },
  { id: "3", position: { x: 400, y: 300 }, data: { label: "conversations (Table)" } },
  { id: "4", position: { x: 700, y: 100 }, data: { label: "columns_meta (Table)" }, type: "output" },
];

const initialEdges = [
  { id: "e1-2", source: "1", target: "2", label: "fk_owner_id", animated: true },
  { id: "e1-3", source: "1", target: "3", label: "fk_user_id", animated: true },
  { id: "e2-4", source: "2", target: "4", label: "fk_dataset_id", animated: true },
  { id: "e2-3", source: "2", target: "3", label: "fk_dataset_id", animated: true },
];

const tableData = [
  { id: "uuid-1", email: "alice@example.com", username: "alice", role: "admin", created_at: "2026-02-21 10:00:00" },
  { id: "uuid-2", email: "bob@example.com", username: "bob", role: "viewer", created_at: "2026-02-21 10:05:00" },
  { id: "uuid-3", email: "charlie@example.com", username: "charlie", role: "editor", created_at: "2026-02-21 10:15:00" },
  { id: "uuid-4", email: "diana@example.com", username: "diana", role: "viewer", created_at: "2026-02-21 10:30:00" },
  { id: "uuid-5", email: "eve@example.com", username: "eve", role: "admin", created_at: "2026-02-21 11:00:00" },
];

export function DataCanvas() {
  const [view, setView] = useState<string>("graph");
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  return (
    <div className="flex flex-col h-full bg-zinc-950">
      {/* Header / Tabs */}
      <div className="flex items-center px-4 h-12 border-b border-white/8 shrink-0 gap-4">
        <span className="font-mono text-sm font-semibold text-white">The Data Canvas</span>
        
        <div className="flex items-center ml-auto bg-white/5 rounded-md p-1 border border-white/10">
          <button
            onClick={() => setView("graph")}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded text-xs font-mono transition-colors",
              view === "graph" ? "bg-white/10 text-white" : "text-zinc-400 hover:text-zinc-200"
            )}
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            Visual Lineage
          </button>
          <button
            onClick={() => setView("table")}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded text-xs font-mono transition-colors",
              view === "table" ? "bg-white/10 text-white" : "text-zinc-400 hover:text-zinc-200"
            )}
          >
            <TableProperties className="h-3.5 w-3.5" />
            Table View
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 relative overflow-hidden">
        {view === "graph" ? (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            fitView
            className="bg-black/20"
            colorMode="dark"
          >
            <Controls className="!bg-zinc-900 !border-white/10 !fill-white" />
            <MiniMap nodeStrokeColor="#fff" nodeColor="#27272a" maskColor="rgba(0,0,0,0.5)" className="!bg-zinc-900 !border-white/10" />
            <Background gap={16} size={1} color="#3f3f46" />
          </ReactFlow>
        ) : (
          <div className="h-full overflow-auto">
            <table className="w-full text-left font-mono text-xs border-collapse">
              <thead className="sticky top-0 bg-zinc-900 z-10 border-b border-white/10 shadow-sm">
                <tr>
                  <th className="px-4 py-3 font-medium text-zinc-300">ID</th>
                  <th className="px-4 py-3 font-medium text-zinc-300">Email</th>
                  <th className="px-4 py-3 font-medium text-zinc-300">Username</th>
                  <th className="px-4 py-3 font-medium text-zinc-300">Role</th>
                  <th className="px-4 py-3 font-medium text-zinc-300">Created At</th>
                </tr>
              </thead>
              <tbody>
                {tableData.map((row, i) => (
                  <tr
                    key={row.id}
                    className={cn(
                      "border-b border-white/5 hover:bg-white/5 transition-colors",
                      i % 2 === 0 ? "bg-transparent" : "bg-white/[0.02]"
                    )}
                  >
                    <td className="px-4 py-2.5 text-zinc-400">{row.id}</td>
                    <td className="px-4 py-2.5 text-zinc-300">{row.email}</td>
                    <td className="px-4 py-2.5 text-zinc-300">{row.username}</td>
                    <td className="px-4 py-2.5 text-blue-400">{row.role}</td>
                    <td className="px-4 py-2.5 text-zinc-500">{row.created_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
