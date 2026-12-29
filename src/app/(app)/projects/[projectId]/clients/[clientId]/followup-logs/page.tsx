"use client";

import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Edit3,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import { ModalDialog } from "@/components/ModalDialog";
import { Pagination } from "@/components/Pagination";
import { groupClientFields } from "@/lib/client-field-groups";
import type { PaginationMeta } from "@/lib/pagination";
import type {
  IClientFieldGroup,
  IClientFieldSchema,
  IProjectPermissions,
} from "@/lib/types";

interface StageOption {
  id: string;
  label: string;
  color: string;
  isFinal: boolean;
}

interface LogEntry {
  id: string;
  logDate: string;
  previousStageLabel: string | null;
  stageId: string;
  stageLabel: string;
  stageColor: string;
  whatsPlan: string;
  whatHappened: string;
  whatsNext: string;
  nextFollowUpDate: string | null;
  loggedByName: string;
}

interface ClientDetail {
  id: string;
  name: string;
  information: Record<string, unknown>;
  currentStageId: string;
  stageLabel: string;
  stageColor: string;
  lastContactDate: string | null;
  nextStep: string | null;
  nextFollowUpDate: string | null;
}

export default function ClientFollowUpLogsPage() {
  const { projectId, clientId } = useParams<{
    projectId: string;
    clientId: string;
  }>();

  const [projectName, setProjectName] = useState("");
  const [schemaGroups, setSchemaGroups] = useState<IClientFieldGroup[]>([]);
  const [schemaFields, setSchemaFields] = useState<IClientFieldSchema[]>([]);
  const [funnel, setFunnel] = useState<StageOption[]>([]);
  const [permissions, setPermissions] = useState<IProjectPermissions | null>(null);
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<LogEntry | null>(null);
  const [logDate, setLogDate] = useState("");
  const [stageId, setStageId] = useState("");
  const [whatsPlan, setWhatsPlan] = useState("");
  const [whatHappened, setWhatHappened] = useState("");
  const [whatsNext, setWhatsNext] = useState("");
  const [nextFollowUpDate, setNextFollowUpDate] = useState("");
  const [formErr, setFormErr] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteLog, setDeleteLog] = useState<LogEntry | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await fetch(
      `/api/projects/${projectId}/clients/${clientId}/followup-logs?page=${page}&limit=${limit}`
    );
    if (res.ok) {
      const data = await res.json();
      setProjectName(data.project.name);
      setSchemaGroups(data.project.clientInformationGroups || []);
      setSchemaFields(data.project.clientInformationSchema || []);
      setFunnel(data.project.funnel || []);
      setPermissions(data.permissions);
      setClient(data.client);
      setLogs(data.logs || []);
      setPagination(data.pagination || null);
    }
    setLoading(false);
  }, [projectId, clientId, page, limit]);

  useEffect(() => {
    let active = true;
    fetch(
      `/api/projects/${projectId}/clients/${clientId}/followup-logs?page=${page}&limit=${limit}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data) {
          setProjectName(data.project.name);
          setSchemaGroups(data.project.clientInformationGroups || []);
          setSchemaFields(data.project.clientInformationSchema || []);
          setFunnel(data.project.funnel || []);
          setPermissions(data.permissions);
          setClient(data.client);
          setLogs(data.logs || []);
          setPagination(data.pagination || null);
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId, clientId, page, limit]);

  const openCreateModal = () => {
    setEditingLog(null);
    setLogDate(new Date().toISOString().slice(0, 10));
    setStageId(client?.currentStageId || funnel[0]?.id || "");
    setWhatsPlan(client?.nextStep || "");
    setWhatHappened("");
    setWhatsNext("");
    setNextFollowUpDate("");
    setFormErr("");
    setModalOpen(true);
  };

  const openEditModal = (entry: LogEntry) => {
    setEditingLog(entry);
    setLogDate(entry.logDate.slice(0, 10));
    setStageId(entry.stageId);
    setWhatsPlan(entry.whatsPlan || "");
    setWhatHappened(entry.whatHappened || "");
    setWhatsNext(entry.whatsNext || "");
    setNextFollowUpDate(
      entry.nextFollowUpDate ? entry.nextFollowUpDate.slice(0, 10) : ""
    );
    setFormErr("");
    setModalOpen(true);
  };

  const selectedStage = funnel.find((s) => s.id === stageId);
  const isSelectedStageFinal = Boolean(selectedStage?.isFinal);

  const handleSaveLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr("");

    if (!isSelectedStageFinal) {
      if (!whatsNext.trim()) {
        setFormErr("What's Next? is required when the stage is not final.");
        return;
      }
      if (!nextFollowUpDate) {
        setFormErr("Next Follow-up Date is required when the stage is not final.");
        return;
      }
    }

    setSaving(true);

    try {
      const url = editingLog
        ? `/api/projects/${projectId}/clients/${clientId}/followup-logs/${editingLog.id}`
        : `/api/projects/${projectId}/clients/${clientId}/followup-logs`;
      const method = editingLog ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          logDate,
          stageId,
          whatsPlan,
          whatHappened,
          whatsNext: isSelectedStageFinal ? "" : whatsNext.trim(),
          nextFollowUpDate: isSelectedStageFinal ? null : nextFollowUpDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormErr(data.error || "Failed to save follow-up log");
      } else {
        setModalOpen(false);
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLog = async () => {
    if (!deleteLog) return;
    const res = await fetch(
      `/api/projects/${projectId}/clients/${clientId}/followup-logs/${deleteLog.id}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setDeleteLog(null);
      await loadData();
    }
  };

  if (loading) {
    return <p className="text-sm text-ink-muted">Loading follow-up history...</p>;
  }

  if (!client) {
    return <p className="text-sm text-danger">Client not found or inaccessible.</p>;
  }

  const canEditLog = Boolean(permissions?.followupLog?.edit);
  const canDeleteLog = Boolean(permissions?.followupLog?.delete);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href={`/projects/${projectId}/clients`}
            className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {projectName} Clients
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-ink">{client.name}</h1>
            <span
              className="rounded-full px-3 py-0.5 text-xs font-semibold text-white"
              style={{ backgroundColor: client.stageColor }}
            >
              {client.stageLabel}
            </span>
          </div>
        </div>

        {canEditLog && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Log Follow-up
          </button>
        )}
      </div>

      {/* Client summary & custom info */}
      <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-3 text-sm">
          <div>
            <p className="text-xs font-medium text-ink-muted">Last Contact</p>
            <p className="mt-1 font-medium text-ink">
              {client.lastContactDate
                ? new Date(client.lastContactDate).toLocaleDateString()
                : "Not contacted yet"}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-ink-muted">Next Follow-up</p>
            <p className="mt-1 font-medium text-ink">
              {client.nextFollowUpDate
                ? new Date(client.nextFollowUpDate).toLocaleDateString()
                : "Not scheduled"}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-ink-muted">Next Step</p>
            <p className="mt-1 font-medium text-ink">
              {client.nextStep || "—"}
            </p>
          </div>
        </div>

        {schemaFields.length > 0 && (
          <div className="space-y-4 border-t border-border pt-4 text-sm">
            {groupClientFields(schemaFields, schemaGroups).map((section) => (
              <fieldset
                key={section.key}
                className="rounded-xl border border-border bg-canvas/50 p-3.5"
              >
                <legend className="px-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  {section.label}
                </legend>
                <div className="grid gap-3 sm:grid-cols-3">
                  {section.fields.map((f) => {
                    const val = client.information?.[f.key];
                    return (
                      <div key={f.key}>
                        <p className="text-xs font-medium text-ink-muted">
                          {f.label}
                        </p>
                        <p className="mt-0.5 text-ink">
                          {val === undefined || val === null || val === ""
                            ? "—"
                            : typeof val === "boolean"
                            ? val
                              ? "Yes"
                              : "No"
                            : String(val)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
        )}

        <Pagination
          pagination={pagination}
          onPageChange={(nextPage) => setPage(nextPage)}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
          pageSizeOptions={[10, 20, 50]}
          itemLabel="logs"
        />
      </section>

      {/* Follow-up Timeline */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-ink">
          Follow-up History ({pagination?.total ?? logs.length})
        </h2>

        {logs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center text-sm text-ink-muted">
            No follow-up logs recorded for this client yet.
          </div>
        ) : (
          <div className="space-y-4">
            {logs.map((entry) => (
              <article
                key={entry.id}
                className="rounded-2xl border border-border bg-surface p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-ink">
                      {new Date(entry.logDate).toLocaleDateString()}
                    </span>
                    <span className="text-ink-muted">· by {entry.loggedByName}</span>
                    {entry.previousStageLabel &&
                    entry.previousStageLabel !== entry.stageLabel ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-0.5 font-medium text-ink">
                        {entry.previousStageLabel}
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        <span style={{ color: entry.stageColor }}>
                          {entry.stageLabel}
                        </span>
                      </span>
                    ) : (
                      <span
                        className="rounded-full px-2.5 py-0.5 font-medium text-white"
                        style={{ backgroundColor: entry.stageColor }}
                      >
                        {entry.stageLabel}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {canEditLog && (
                      <button
                        type="button"
                        onClick={() => openEditModal(entry)}
                        aria-label="Edit follow-up log"
                        className="rounded-lg border border-border p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                    {canDeleteLog && (
                      <button
                        type="button"
                        onClick={() => setDeleteLog(entry)}
                        aria-label="Delete follow-up log"
                        className="rounded-lg border border-danger/30 p-1.5 text-danger hover:bg-danger/10 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {entry.whatsPlan && (
                  <div className="text-sm">
                    <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                      Plan:{" "}
                    </span>
                    <span className="text-ink">{entry.whatsPlan}</span>
                  </div>
                )}

                <div className="text-sm">
                  <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    What Happened:{" "}
                  </span>
                  <p className="mt-1 whitespace-pre-wrap text-ink">
                    {entry.whatHappened}
                  </p>
                </div>

                {(entry.whatsNext || entry.nextFollowUpDate) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-canvas px-3.5 py-2.5 text-xs">
                    <span>
                      <strong className="text-ink-muted">Next: </strong>
                      <span className="text-ink">{entry.whatsNext || "—"}</span>
                    </span>
                    {entry.nextFollowUpDate && (
                      <span className="inline-flex items-center gap-1 font-semibold text-brand">
                        <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                        {new Date(entry.nextFollowUpDate).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}

        <Pagination
          pagination={pagination}
          onPageChange={(nextPage) => setPage(nextPage)}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
          pageSizeOptions={[10, 20, 50]}
          itemLabel="logs"
        />
      </section>

      {/* Log Modal */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingLog ? "Edit Follow-up Log" : "Log Follow-up"}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveLog} className="space-y-4">
          {formErr && (
            <div
              role="alert"
              className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
            >
              {formErr}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="l-date" className="block text-sm font-medium text-ink">
                Log Date <span className="text-danger">*</span>
              </label>
              <input
                id="l-date"
                type="date"
                required
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="l-stage" className="block text-sm font-medium text-ink">
                Stage After Follow-up <span className="text-danger">*</span>
              </label>
              <select
                id="l-stage"
                required
                value={stageId}
                onChange={(e) => setStageId(e.target.value)}
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink"
              >
                {funnel.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="l-plan" className="block text-sm font-medium text-ink">
              What&apos;s the Plan?
            </label>
            <input
              id="l-plan"
              type="text"
              value={whatsPlan}
              onChange={(e) => setWhatsPlan(e.target.value)}
              placeholder="Goal for this call or message..."
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="l-happened" className="block text-sm font-medium text-ink">
              What Happened? <span className="text-danger">*</span>
            </label>
            <textarea
              id="l-happened"
              rows={3}
              required
              autoFocus
              value={whatHappened}
              onChange={(e) => setWhatHappened(e.target.value)}
              placeholder="Summary of the conversation or outcome..."
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink"
            />
          </div>

          {!isSelectedStageFinal && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="l-next" className="block text-sm font-medium text-ink">
                  What&apos;s Next? <span className="text-danger">*</span>
                </label>
                <input
                  id="l-next"
                  type="text"
                  required
                  value={whatsNext}
                  onChange={(e) => setWhatsNext(e.target.value)}
                  placeholder="Next action step..."
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="l-next-date" className="block text-sm font-medium text-ink">
                  Next Follow-up Date <span className="text-danger">*</span>
                </label>
                <input
                  id="l-next-date"
                  type="date"
                  required
                  value={nextFollowUpDate}
                  onChange={(e) => setNextFollowUpDate(e.target.value)}
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
            >
              {saving ? "Saving..." : "Save Log"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Delete Confirmation */}
      <ModalDialog
        open={Boolean(deleteLog)}
        onClose={() => setDeleteLog(null)}
        title="Delete follow-up log?"
      >
        <p className="text-sm text-ink-muted">
          Deleting this log will recalculate the client&apos;s latest stage and next follow-up date from remaining logs.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={() => setDeleteLog(null)}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDeleteLog}
            className="rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-white hover:opacity-90 cursor-pointer"
          >
            Delete Log
          </button>
        </div>
      </ModalDialog>
    </div>
  );
}
