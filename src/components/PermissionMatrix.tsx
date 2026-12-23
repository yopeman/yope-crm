"use client";

import type { IProjectPermissions } from "@/lib/types";

interface PermissionMatrixProps {
  value: IProjectPermissions;
  onChange: (next: IProjectPermissions) => void;
  disabled?: boolean;
}

const RESOURCES: Array<{
  key: keyof IProjectPermissions;
  label: string;
}> = [
  { key: "project", label: "Project" },
  { key: "client", label: "Clients" },
  { key: "followupLog", label: "Follow-up Logs" },
];

const ACTIONS: Array<"view" | "edit" | "delete"> = ["view", "edit", "delete"];

export function PermissionMatrix({
  value,
  onChange,
  disabled = false,
}: PermissionMatrixProps) {
  const toggle = (
    resource: keyof IProjectPermissions,
    action: "view" | "edit" | "delete"
  ) => {
    const current = value[resource];
    const nextVal = !current[action];
    const updatedResource = { ...current, [action]: nextVal };

    // Enabling edit or delete implies view
    if ((action === "edit" || action === "delete") && nextVal) {
      updatedResource.view = true;
    }
    // Disabling view disables edit & delete
    if (action === "view" && !nextVal) {
      updatedResource.edit = false;
      updatedResource.delete = false;
    }

    onChange({
      ...value,
      [resource]: updatedResource,
    });
  };

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-left text-xs">
        <thead className="bg-surface-muted/60 text-ink-muted">
          <tr>
            <th className="px-3 py-2 font-medium">Area</th>
            {ACTIONS.map((act) => (
              <th key={act} className="px-3 py-2 text-center font-medium capitalize">
                {act}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {RESOURCES.map(({ key, label }) => (
            <tr key={key}>
              <td className="px-3 py-2 font-medium text-ink">{label}</td>
              {ACTIONS.map((act) => (
                <td key={act} className="px-3 py-2 text-center">
                  <input
                    type="checkbox"
                    aria-label={`${label} ${act}`}
                    disabled={disabled}
                    checked={Boolean(value[key]?.[act])}
                    onChange={() => toggle(key, act)}
                    className="h-4 w-4 accent-brand cursor-pointer disabled:cursor-not-allowed"
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
