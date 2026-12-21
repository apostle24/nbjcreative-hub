"use client";

import type { BusinessWorkspaceOption } from "@/lib/business/workspaces";
import { ACTIVE_BUSINESS_WORKSPACE_KEY } from "@/lib/business/workspaces";

type Props = {
  workspaces: BusinessWorkspaceOption[];
  value: string;
  onChange: (workspaceId: string) => void;
};

export default function BusinessWorkspaceSwitcher({ workspaces, value, onChange }: Props) {
  if (workspaces.length < 2) return null;

  function change(workspaceId: string) {
    window.localStorage.setItem(ACTIVE_BUSINESS_WORKSPACE_KEY, workspaceId);
    onChange(workspaceId);
  }

  return (
    <label className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-teal-100 bg-white/95 p-3 text-sm text-slate-700 shadow-sm">
      <span className="font-bold">Active business workspace</span>
      <select
        aria-label="Active business workspace"
        value={value}
        onChange={event => change(event.target.value)}
        className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-900"
      >
        {workspaces.map(workspace => (
          <option key={workspace.id} value={workspace.id}>
            {workspace.business_name} · {workspace.role}
          </option>
        ))}
      </select>
    </label>
  );
}
