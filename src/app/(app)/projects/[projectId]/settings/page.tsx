"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Plus,
  Save,
  Trash2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { ModalDialog } from "@/components/ModalDialog";
import { PermissionMatrix } from "@/components/PermissionMatrix";
import {
  CLIENT_FIELD_TYPES,
  type ClientFieldType,
  type IClientFieldGroup,
  type IClientFieldSchema,
  type IProjectPermissions,
} from "@/lib/types";

interface StageItem {
  id?: string;
  label: string;
  description: string;
  color: string;
  order: number;
  isFinal: boolean;
}

interface FieldDraft extends IClientFieldSchema {
  optionsText?: string;
}

function withOptionsText(fields: IClientFieldSchema[]): FieldDraft[] {
  return fields.map((f) => ({
    ...f,
    optionsText: (f.options ?? []).join(", "),
  }));
}

interface MemberItem {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: "owner" | "member";
  permissions: IProjectPermissions;
}

interface PendingInvite {
  id: string;
  invitedMethod: string;
  email: string | null;
  token: string;
  expiresAt: string;
}

export default function ProjectSettingsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"active" | "archived">("active");
  const [funnel, setFunnel] = useState<StageItem[]>([]);
  const [fieldGroups, setFieldGroups] = useState<IClientFieldGroup[]>([]);
  const [schemaFields, setSchemaFields] = useState<FieldDraft[]>([]);
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [pendingInvites, setPendingInvites] = useState<PendingInvite[]>([]);
  const [permissions, setPermissions] = useState<IProjectPermissions | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/projects/${projectId}`)
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          setErr("Unable to load project settings.");
          setLoading(false);
          return;
        }
        const data = await res.json();
        const p = data.project;
        setName(p.name);
        setDescription(p.description || "");
        setStatus(p.status);
        setFunnel(p.funnel || []);
        setFieldGroups(p.clientInformationGroups || []);
        setSchemaFields(withOptionsText(p.clientInformationSchema || []));
        setPermissions(p.permissions);
        setMembers(data.members || []);
        setPendingInvites(data.pendingInvitations || []);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId]);

  const canEdit = Boolean(permissions?.project?.edit);
  const canDelete = Boolean(permissions?.project?.delete);

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    setSaving(true);
    try {
      const normalizedFunnel = funnel.map((s, idx) => ({
        ...s,
        order: idx + 1,
      }));
      const normalizedGroups = fieldGroups.map((g, idx) => ({
        key: g.key,
        label: g.label,
        order: idx,
      }));
      const validGroupKeys = new Set(normalizedGroups.map((g) => g.key));
      const orderedFields: FieldDraft[] = [
        ...normalizedGroups.flatMap((g) =>
          schemaFields.filter((f) => f.group === g.key)
        ),
        ...schemaFields.filter(
          (f) => !f.group || !validGroupKeys.has(f.group)
        ),
      ];
      const normalizedFields = orderedFields.map((f, idx) => {
        const rawOptions =
          f.optionsText !== undefined
            ? f.optionsText
                .split(",")
                .map((o) => o.trim())
                .filter(Boolean)
            : f.options ?? [];
        const { optionsText: _ignored, ...rest } = f;
        void _ignored;
        return {
          ...rest,
          group: f.group && validGroupKeys.has(f.group) ? f.group : "",
          options: rawOptions,
          order: idx,
        };
      });
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          status,
          funnel: normalizedFunnel,
          clientInformationGroups: normalizedGroups,
          clientInformationSchema: normalizedFields,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Failed to save settings");
      } else {
        setFunnel(data.project.funnel);
        setFieldGroups(data.project.clientInformationGroups || []);
        setSchemaFields(withOptionsText(data.project.clientInformationSchema));
        setMsg("Project settings saved.");
      }
    } finally {
      setSaving(false);
    }
  };

  const addStage = () => {
    setFunnel((prev) => [
      ...prev,
      {
        label: `Stage ${prev.length + 1}`,
        description: "",
        color: "#ea580c",
        order: prev.length + 1,
        isFinal: false,
      },
    ]);
  };

  const moveStage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= funnel.length) return;
    const copy = [...funnel];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setFunnel(copy);
  };

  const addGroup = () => {
    setFieldGroups((prev) => [
      ...prev,
      {
        key: `grp_${Date.now().toString(36)}_${prev.length + 1}`,
        label: `Group ${prev.length + 1}`,
        order: prev.length,
      },
    ]);
  };

  const moveGroup = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= fieldGroups.length) return;
    const copy = [...fieldGroups];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setFieldGroups(copy);
  };

  const removeGroup = (groupKey: string) => {
    setFieldGroups((prev) => prev.filter((g) => g.key !== groupKey));
    setSchemaFields((prev) =>
      prev.map((f) => (f.group === groupKey ? { ...f, group: "" } : f))
    );
  };

  const addField = (groupKey = "") => {
    setSchemaFields((prev) => [
      ...prev,
      {
        key: `field_${Date.now().toString(36)}_${prev.length + 1}`,
        label: `Custom Field ${prev.length + 1}`,
        type: "string",
        group: groupKey,
        isRequired: false,
        options: [],
        optionsText: "",
        order: prev.length,
        showInList: false,
      },
    ]);
  };

  const updateFieldByKey = (
    fieldKey: string,
    updater: (f: FieldDraft) => FieldDraft
  ) => {
    setSchemaFields((prev) =>
      prev.map((f) => (f.key === fieldKey ? updater(f) : f))
    );
  };

  const removeFieldByKey = (fieldKey: string) => {
    setSchemaFields((prev) => prev.filter((f) => f.key !== fieldKey));
  };

  const moveFieldInGroup = (
    fieldKey: string,
    groupKey: string,
    dir: -1 | 1
  ) => {
    setSchemaFields((prev) => {
      const validGroupKeys = new Set(fieldGroups.map((g) => g.key));
      const matchesGroup = (f: FieldDraft) =>
        groupKey
          ? f.group === groupKey
          : !f.group || !validGroupKeys.has(f.group);

      const indices: number[] = [];
      prev.forEach((f, idx) => {
        if (matchesGroup(f)) indices.push(idx);
      });

      const pos = indices.findIndex((i) => prev[i].key === fieldKey);
      const targetPos = pos + dir;
      if (pos === -1 || targetPos < 0 || targetPos >= indices.length) {
        return prev;
      }

      const copy = [...prev];
      const idxA = indices[pos];
      const idxB = indices[targetPos];
      [copy[idxA], copy[idxB]] = [copy[idxB], copy[idxA]];
      return copy;
    });
  };

  const updateMemberPerms = async (
    memberId: string,
    nextPerms: IProjectPermissions
  ) => {
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, permissions: nextPerms } : m))
    );
    await fetch(`/api/projects/${projectId}/members/${memberId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ permissions: nextPerms }),
    });
  };

  const removeMember = async (memberId: string) => {
    const res = await fetch(`/api/projects/${projectId}/members/${memberId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
    }
  };

  const revokeInvite = async (invitationId: string) => {
    const res = await fetch(`/api/invitations/${invitationId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "revoke" }),
    });
    if (res.ok) {
      setPendingInvites((prev) => prev.filter((i) => i.id !== invitationId));
    }
  };

  const handleDeleteProject = async () => {
    const res = await fetch(`/api/projects/${projectId}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/projects");
    }
  };

  const validGroupKeys = new Set(fieldGroups.map((g) => g.key));
  const ungroupedFields = schemaFields.filter(
    (f) => !f.group || !validGroupKeys.has(f.group)
  );

  const renderFieldCard = (
    field: FieldDraft,
    idxInGroup: number,
    totalInGroup: number,
    groupKey: string
  ) => (
    <div
      key={field.key}
      className="space-y-3 rounded-xl border border-border bg-surface p-4"
    >
      <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
        <div className="sm:col-span-3 space-y-1">
          <label className="text-xs font-medium text-ink-muted">
            Field Label
          </label>
          <input
            type="text"
            required
            disabled={!canEdit}
            value={field.label}
            onChange={(e) =>
              updateFieldByKey(field.key, (f) => ({
                ...f,
                label: e.target.value,
              }))
            }
            className="w-full rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-sm text-ink"
          />
        </div>

        <div className="sm:col-span-2 space-y-1">
          <label className="text-xs font-medium text-ink-muted">Type</label>
          <select
            disabled={!canEdit}
            value={field.type}
            onChange={(e) =>
              updateFieldByKey(field.key, (f) => ({
                ...f,
                type: e.target.value as ClientFieldType,
              }))
            }
            className="w-full rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-sm text-ink"
          >
            {CLIENT_FIELD_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        {fieldGroups.length > 0 && (
          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs font-medium text-ink-muted">Group</label>
            <select
              disabled={!canEdit}
              value={
                field.group && validGroupKeys.has(field.group)
                  ? field.group
                  : ""
              }
              onChange={(e) =>
                updateFieldByKey(field.key, (f) => ({
                  ...f,
                  group: e.target.value,
                }))
              }
              className="w-full rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-sm text-ink"
            >
              <option value="">Ungrouped</option>
              {fieldGroups.map((g) => (
                <option key={g.key} value={g.key}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div
          className={`flex flex-wrap items-center gap-3 pb-1 ${
            fieldGroups.length > 0 ? "sm:col-span-3" : "sm:col-span-5"
          }`}
        >
          <label className="inline-flex items-center gap-1.5 text-xs text-ink cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={field.isRequired}
              onChange={(e) =>
                updateFieldByKey(field.key, (f) => ({
                  ...f,
                  isRequired: e.target.checked,
                }))
              }
              className="accent-brand"
            />
            Required
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs text-ink cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={field.showInList}
              onChange={(e) =>
                updateFieldByKey(field.key, (f) => ({
                  ...f,
                  showInList: e.target.checked,
                }))
              }
              className="accent-brand"
            />
            Show in list
          </label>
        </div>

        {canEdit && (
          <div className="flex items-center justify-end gap-1 sm:col-span-2">
            <button
              type="button"
              onClick={() => moveFieldInGroup(field.key, groupKey, -1)}
              disabled={idxInGroup === 0}
              aria-label="Move field up"
              className="rounded p-1.5 text-ink-muted hover:bg-surface-muted disabled:opacity-30 cursor-pointer"
            >
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => moveFieldInGroup(field.key, groupKey, 1)}
              disabled={idxInGroup === totalInGroup - 1}
              aria-label="Move field down"
              className="rounded p-1.5 text-ink-muted hover:bg-surface-muted disabled:opacity-30 cursor-pointer"
            >
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => removeFieldByKey(field.key)}
              aria-label="Remove custom field"
              className="rounded p-1.5 text-danger hover:bg-danger/10 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {field.type === "enum" && (
        <div className="space-y-1">
          <label className="text-xs font-medium text-ink-muted">
            Options (comma-separated)
          </label>
          <input
            type="text"
            disabled={!canEdit}
            value={field.optionsText ?? (field.options ?? []).join(", ")}
            onChange={(e) => {
              const raw = e.target.value;
              updateFieldByKey(field.key, (f) => ({
                ...f,
                optionsText: raw,
                options: raw
                  .split(",")
                  .map((o) => o.trim())
                  .filter(Boolean),
              }));
            }}
            placeholder="Option A, Option B, Option C"
            className="w-full rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-sm text-ink"
          />
        </div>
      )}

      {(field.type === "number" ||
        field.type === "string" ||
        field.type === "text") && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-ink-muted">
              {field.type === "number" ? "Min Value" : "Min Length"}
            </label>
            <input
              type="number"
              disabled={!canEdit}
              value={field.min ?? ""}
              onChange={(e) =>
                updateFieldByKey(field.key, (f) => ({
                  ...f,
                  min: e.target.value === "" ? null : Number(e.target.value),
                }))
              }
              className="w-full rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-xs text-ink"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-ink-muted">
              {field.type === "number" ? "Max Value" : "Max Length"}
            </label>
            <input
              type="number"
              disabled={!canEdit}
              value={field.max ?? ""}
              onChange={(e) =>
                updateFieldByKey(field.key, (f) => ({
                  ...f,
                  max: e.target.value === "" ? null : Number(e.target.value),
                }))
              }
              className="w-full rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-xs text-ink"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-ink-muted">
              Default Value
            </label>
            <input
              type="text"
              disabled={!canEdit}
              value={String(field.defaultValue ?? "")}
              onChange={(e) =>
                updateFieldByKey(field.key, (f) => ({
                  ...f,
                  defaultValue: e.target.value,
                }))
              }
              className="w-full rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-xs text-ink"
            />
          </div>
        </div>
      )}
    </div>
  );

  if (loading) {
    return <p className="text-sm text-ink-muted">Loading project settings...</p>;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href={`/projects/${projectId}/clients`}
            className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Clients
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-ink">Project Settings</h1>
        </div>

        {canDelete && (
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-danger/40 px-3.5 py-2 text-sm font-medium text-danger hover:bg-danger/10 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete Project
          </button>
        )}
      </div>

      {msg && (
        <div
          role="status"
          className="rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success"
        >
          {msg}
        </div>
      )}
      {err && (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {err}
        </div>
      )}

      <form onSubmit={handleSaveProject} className="space-y-8">
        {/* General */}
        <section className="rounded-2xl border border-border bg-surface p-6 space-y-4">
          <h2 className="text-lg font-semibold text-ink">General</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="s-name" className="block text-sm font-medium text-ink">
                Project Name
              </label>
              <input
                id="s-name"
                type="text"
                required
                disabled={!canEdit}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="s-status" className="block text-sm font-medium text-ink">
                Status
              </label>
              <select
                id="s-status"
                disabled={!canEdit}
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as "active" | "archived")
                }
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
              >
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="s-desc" className="block text-sm font-medium text-ink">
              Description
            </label>
            <textarea
              id="s-desc"
              rows={2}
              disabled={!canEdit}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>
        </section>

        {/* Funnel Builder */}
        <section className="rounded-2xl border border-border bg-surface p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-ink">Funnel Stages</h2>
              <p className="text-xs text-ink-muted">
                Stages preserve their IDs on rename/reorder. Final stages are excluded from overdue reminders by default.
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={addStage}
                className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Stage
              </button>
            )}
          </div>

          <div className="space-y-3">
            {funnel.map((stage, idx) => (
              <div
                key={stage.id || `new-${idx}`}
                className="grid gap-3 rounded-xl border border-border bg-canvas p-3 sm:grid-cols-12 sm:items-center"
              >
                <div className="sm:col-span-4">
                  <input
                    type="text"
                    required
                    disabled={!canEdit}
                    aria-label={`Stage ${idx + 1} label`}
                    value={stage.label}
                    onChange={(e) =>
                      setFunnel((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, label: e.target.value } : s
                        )
                      )
                    }
                    className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm text-ink"
                  />
                </div>

                <div className="sm:col-span-4">
                  <input
                    type="text"
                    disabled={!canEdit}
                    placeholder="Description"
                    aria-label={`Stage ${idx + 1} description`}
                    value={stage.description}
                    onChange={(e) =>
                      setFunnel((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, description: e.target.value } : s
                        )
                      )
                    }
                    className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm text-ink"
                  />
                </div>

                <div className="flex items-center gap-2 sm:col-span-2">
                  <input
                    type="color"
                    disabled={!canEdit}
                    aria-label={`Stage ${idx + 1} color`}
                    value={stage.color || "#ea580c"}
                    onChange={(e) =>
                      setFunnel((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, color: e.target.value } : s
                        )
                      )
                    }
                    className="h-8 w-8 rounded border border-border bg-surface cursor-pointer"
                  />
                  <label className="inline-flex items-center gap-1.5 text-xs text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={stage.isFinal}
                      onChange={(e) =>
                        setFunnel((prev) =>
                          prev.map((s, i) =>
                            i === idx ? { ...s, isFinal: e.target.checked } : s
                          )
                        )
                      }
                      className="accent-brand"
                    />
                    Final
                  </label>
                </div>

                {canEdit && (
                  <div className="flex items-center justify-end gap-1 sm:col-span-2">
                    <button
                      type="button"
                      onClick={() => moveStage(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move stage up"
                      className="rounded p-1.5 text-ink-muted hover:bg-surface-muted disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveStage(idx, 1)}
                      disabled={idx === funnel.length - 1}
                      aria-label="Move stage down"
                      className="rounded p-1.5 text-ink-muted hover:bg-surface-muted disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFunnel((prev) => prev.filter((_, i) => i !== idx))
                      }
                      disabled={funnel.length <= 1}
                      aria-label="Remove stage"
                      className="rounded p-1.5 text-danger hover:bg-danger/10 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Client Information Schema Builder */}
        <section className="rounded-2xl border border-border bg-surface p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-ink">
                Custom Client Information Fields
              </h2>
              <p className="text-xs text-ink-muted">
                Organize fields into groups (rendered as labeled fieldsets on client forms) and reorder groups or fields.
              </p>
            </div>
            {canEdit && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={addGroup}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Group
                </button>
                <button
                  type="button"
                  onClick={() => addField("")}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Field
                </button>
              </div>
            )}
          </div>

          {fieldGroups.length === 0 && schemaFields.length === 0 ? (
            <p className="text-sm text-ink-muted">
              No custom fields yet. Click &ldquo;Add Group&rdquo; or &ldquo;Add Field&rdquo; to collect company, phone, budget, or other client details.
            </p>
          ) : (
            <div className="space-y-4">
              {fieldGroups.map((grp, gIdx) => {
                const grpFields = schemaFields.filter(
                  (f) => f.group === grp.key
                );
                return (
                  <div
                    key={grp.key}
                    className="space-y-3 rounded-xl border border-border bg-canvas p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                      <div className="flex-1 min-w-44">
                        <label className="sr-only">Group label</label>
                        <input
                          type="text"
                          required
                          disabled={!canEdit}
                          aria-label={`Group ${gIdx + 1} label`}
                          placeholder="Group label (e.g. Contact Information)"
                          value={grp.label}
                          onChange={(e) =>
                            setFieldGroups((prev) =>
                              prev.map((g, i) =>
                                i === gIdx ? { ...g, label: e.target.value } : g
                              )
                            )
                          }
                          className="w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-semibold text-ink"
                        />
                      </div>

                      {canEdit && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => addField(grp.key)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            Add Field
                          </button>
                          <button
                            type="button"
                            onClick={() => moveGroup(gIdx, -1)}
                            disabled={gIdx === 0}
                            aria-label="Move group up"
                            className="rounded p-1.5 text-ink-muted hover:bg-surface-muted disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveGroup(gIdx, 1)}
                            disabled={gIdx === fieldGroups.length - 1}
                            aria-label="Move group down"
                            className="rounded p-1.5 text-ink-muted hover:bg-surface-muted disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeGroup(grp.key)}
                            aria-label="Remove group"
                            className="rounded p-1.5 text-danger hover:bg-danger/10 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>

                    {grpFields.length === 0 ? (
                      <p className="text-xs text-ink-muted">
                        No fields in this group yet. Click &ldquo;Add Field&rdquo; above.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {grpFields.map((field, fIdx) =>
                          renderFieldCard(
                            field,
                            fIdx,
                            grpFields.length,
                            grp.key
                          )
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {ungroupedFields.length > 0 && (
                <div
                  className={
                    fieldGroups.length > 0
                      ? "space-y-3 rounded-xl border border-dashed border-border bg-canvas/60 p-4"
                      : "space-y-3"
                  }
                >
                  {fieldGroups.length > 0 && (
                    <div className="flex items-center justify-between border-b border-border pb-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                        Ungrouped Fields
                      </span>
                    </div>
                  )}
                  <div className="space-y-3">
                    {ungroupedFields.map((field, fIdx) =>
                      renderFieldCard(
                        field,
                        fIdx,
                        ungroupedFields.length,
                        ""
                      )
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {canEdit && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        )}
      </form>

      {/* Team Members */}
      <section className="rounded-2xl border border-border bg-surface p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
            <Users className="h-5 w-5 text-brand" aria-hidden="true" />
            Project Members ({members.length})
          </h2>
          <Link
            href="/invitations"
            className="text-xs font-semibold text-brand hover:underline"
          >
            Manage Invitations
          </Link>
        </div>

        <div className="space-y-4">
          {members.map((m) => (
            <div
              key={m.id}
              className="rounded-xl border border-border bg-canvas p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium text-ink">{m.name}</p>
                  <p className="text-xs text-ink-muted">{m.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium capitalize text-ink">
                    {m.role}
                  </span>
                  {canEdit && m.role !== "owner" && (
                    <button
                      type="button"
                      onClick={() => removeMember(m.id)}
                      className="rounded-lg border border-danger/40 px-2.5 py-1 text-xs font-medium text-danger hover:bg-danger/10 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {m.role !== "owner" && (
                <PermissionMatrix
                  value={m.permissions}
                  disabled={!canEdit}
                  onChange={(next) => updateMemberPerms(m.id, next)}
                />
              )}
            </div>
          ))}
        </div>

        {pendingInvites.length > 0 && (
          <div className="pt-4 border-t border-border space-y-2">
            <h3 className="text-sm font-semibold text-ink">
              Pending Invitations ({pendingInvites.length})
            </h3>
            {pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs"
              >
                <span>
                  {inv.invitedMethod === "direct"
                    ? `Direct: ${inv.email}`
                    : "Shareable Link"}
                </span>
                <button
                  type="button"
                  onClick={() => revokeInvite(inv.id)}
                  className="font-medium text-danger hover:underline cursor-pointer"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <ModalDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete this project?"
      >
        <p className="text-sm text-ink-muted">
          This will archive and hide <strong>{name}</strong> and its clients from all members.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={() => setDeleteOpen(false)}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDeleteProject}
            className="rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-white hover:opacity-90 cursor-pointer"
          >
            Delete Project
          </button>
        </div>
      </ModalDialog>
    </div>
  );
}
