"use client";

import {
  ArrowLeft,
  BarChart3,
  CalendarClock,
  Edit3,
  History,
  Plus,
  Search,
  Settings,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import React, { Suspense, useCallback, useEffect, useState } from "react";
import { DynamicFieldInput } from "@/components/DynamicFieldInput";
import { ModalDialog } from "@/components/ModalDialog";
import { Pagination } from "@/components/Pagination";
import { groupClientFields } from "@/lib/client-field-groups";
import type { PaginationMeta } from "@/lib/pagination";
import type {
  IClientFieldGroup,
  IClientFieldSchema,
  IProjectPermissions,
} from "@/lib/types";

interface StageTab {
  id: string;
  label: string;
  color: string;
  order: number;
  isFinal: boolean;
  count: number;
}

interface ClientRow {
  id: string;
  name: string;
  information: Record<string, unknown>;
  currentStageId: string;
  stageLabel: string;
  stageColor: string;
  isFinalStage: boolean;
  lastContactDate: string | null;
  nextStep: string | null;
  nextFollowUpDate: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ProjectMeta {
  id: string;
  name: string;
  description: string;
  permissions: IProjectPermissions;
  clientInformationGroups: IClientFieldGroup[];
  clientInformationSchema: IClientFieldSchema[];
  funnel: StageTab[];
}

function ProjectClientsContent() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const stageId = searchParams.get("tab") ?? searchParams.get("stageId") ?? "";
  const parsedPage = Number(searchParams.get("page"));
  const page =
    Number.isFinite(parsedPage) && parsedPage >= 1
      ? Math.floor(parsedPage)
      : 1;

  const [project, setProject] = useState<ProjectMeta | null>(null);
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [quickFilter, setQuickFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("updatedAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [limit, setLimit] = useState(15);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);

  const updateUrlQuery = useCallback(
    (nextTab: string, nextPage: number, mode: "push" | "replace" = "push") => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("stageId");
      if (nextTab) {
        params.set("tab", nextTab);
      } else {
        params.delete("tab");
      }
      if (nextPage > 1) {
        params.set("page", String(nextPage));
      } else {
        params.delete("page");
      }
      const qs = params.toString();
      const target = qs ? `${pathname}?${qs}` : pathname;
      if (mode === "replace") {
        router.replace(target, { scroll: false });
      } else {
        router.push(target, { scroll: false });
      }
    },
    [pathname, router, searchParams]
  );

  const setTabQuery = useCallback(
    (nextTab: string) => updateUrlQuery(nextTab, 1, "push"),
    [updateUrlQuery]
  );

  const setPageQuery = useCallback(
    (nextPage: number, mode: "push" | "replace" = "push") =>
      updateUrlQuery(stageId, nextPage, mode),
    [stageId, updateUrlQuery]
  );

  // Modal state for Create / Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientRow | null>(null);
  const [formName, setFormName] = useState("");
  const [formStageId, setFormStageId] = useState("");
  const [formNextStep, setFormNextStep] = useState("");
  const [formNextDate, setFormNextDate] = useState("");
  const [formInfo, setFormInfo] = useState<Record<string, unknown>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ClientRow | null>(null);

  const buildClientsUrl = useCallback(() => {
    const params = new URLSearchParams();
    if (stageId) params.set("stageId", stageId);
    if (search.trim()) params.set("search", search.trim());
    if (quickFilter) params.set("quickFilter", quickFilter);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    params.set("sortBy", sortBy);
    params.set("sortDir", sortDir);
    params.set("page", String(page));
    params.set("limit", String(limit));
    return `/api/projects/${projectId}/clients?${params.toString()}`;
  }, [
    projectId,
    stageId,
    search,
    quickFilter,
    dateFrom,
    dateTo,
    sortBy,
    sortDir,
    page,
    limit,
  ]);

  const fetchClients = useCallback(async () => {
    setLoading(true);
    const res = await fetch(buildClientsUrl());
    if (res.ok) {
      const data = await res.json();
      setProject(data.project);
      setClients(data.clients || []);
      setTotalCount(data.totalCount || 0);
      setPagination(data.pagination || null);
    }
    setLoading(false);
  }, [buildClientsUrl]);

  useEffect(() => {
    let active = true;
    fetch(buildClientsUrl())
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data) {
          setProject(data.project);
          setClients(data.clients || []);
          setTotalCount(data.totalCount || 0);
          setPagination(data.pagination || null);
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [buildClientsUrl]);

  const openCreateModal = () => {
    if (!project) return;
    setEditingClient(null);
    setFormName("");
    setFormStageId(stageId || project.funnel[0]?.id || "");
    setFormNextStep("");
    setFormNextDate("");
    const defaults: Record<string, unknown> = {};
    for (const f of project.clientInformationSchema) {
      if (f.defaultValue !== undefined) defaults[f.key] = f.defaultValue;
    }
    setFormInfo(defaults);
    setFieldErrors({});
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (client: ClientRow) => {
    setEditingClient(client);
    setFormName(client.name);
    setFormStageId(client.currentStageId);
    setFormNextStep(client.nextStep || "");
    setFormNextDate(
      client.nextFollowUpDate ? client.nextFollowUpDate.slice(0, 10) : ""
    );
    setFormInfo({ ...(client.information || {}) });
    setFieldErrors({});
    setFormError("");
    setModalOpen(true);
  };

  const selectedClientStage = project?.funnel.find(
    (s) => s.id === formStageId
  );
  const isClientStageFinal = Boolean(selectedClientStage?.isFinal);

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});

    if (!isClientStageFinal) {
      if (!formNextStep.trim()) {
        setFormError("Next Step is required when the stage is not final.");
        return;
      }
      if (!formNextDate) {
        setFormError(
          "Next Follow-up Date is required when the stage is not final."
        );
        return;
      }
    }

    setSaving(true);

    try {
      const url = editingClient
        ? `/api/projects/${projectId}/clients/${editingClient.id}`
        : `/api/projects/${projectId}/clients`;
      const method = editingClient ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formName,
          currentStageId: formStageId,
          nextStep: isClientStageFinal ? null : formNextStep.trim() || null,
          nextFollowUpDate: isClientStageFinal ? null : formNextDate || null,
          information: formInfo,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Could not save client");
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
      } else {
        setModalOpen(false);
        await fetchClients();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClient = async () => {
    if (!deleteTarget) return;
    const res = await fetch(
      `/api/projects/${projectId}/clients/${deleteTarget.id}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setDeleteTarget(null);
      await fetchClients();
    }
  };

  const canEditClient = Boolean(project?.permissions?.client?.edit);
  const canDeleteClient = Boolean(project?.permissions?.client?.delete);
  const canEditProject = Boolean(project?.permissions?.project?.edit);
  const canViewLogs = Boolean(project?.permissions?.followupLog?.view);
  const listFields =
    project?.clientInformationSchema.filter((f) => f.showInList) || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/projects"
            className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            All Projects
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-ink">
            {project?.name || "Project Clients"}
          </h1>
          {project?.description && (
            <p className="mt-1 text-sm text-ink-muted">{project.description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/projects/${projectId}/reports`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:bg-surface-muted"
          >
            <BarChart3 className="h-4 w-4 text-brand" aria-hidden="true" />
            Reports
          </Link>
          {canEditProject && (
            <Link
              href={`/projects/${projectId}/settings`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:bg-surface-muted"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              Settings
            </Link>
          )}
          {canEditClient && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Client
            </button>
          )}
        </div>
      </div>

      {/* Stage Tabs */}
      {project && (
        <div
          role="tablist"
          aria-label="Filter clients by funnel stage"
          className="tabs-scroll gap-1 border-b border-border pb-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={stageId === ""}
            onClick={() => setTabQuery("")}
            className={`relative rounded-lg px-3.5 py-2 text-sm font-medium whitespace-nowrap cursor-pointer ${
              stageId === ""
                ? "text-brand bg-brand-soft"
                : "text-ink-muted hover:bg-surface-muted hover:text-ink"
            }`}
          >
            All ({totalCount})
          </button>
          {project.funnel.map((s) => {
            const active = stageId === s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTabQuery(s.id)}
                className={`relative inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium whitespace-nowrap cursor-pointer ${
                  active
                    ? "text-brand bg-brand-soft"
                    : "text-ink-muted hover:bg-surface-muted hover:text-ink"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: s.color }}
                  aria-hidden="true"
                />
                {s.label} ({s.count})
              </button>
            );
          })}
        </div>
      )}

      {/* Search, Quick Filters & Sort */}
      <search className="rounded-2xl border border-border bg-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-52">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search clients"
              placeholder="Search client name, next step, or details..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (page !== 1) setPageQuery(1, "replace");
              }}
              className="w-full rounded-lg border border-border bg-canvas py-2 pl-9 pr-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { value: "", label: "Any time" },
              { value: "overdue", label: "Overdue" },
              { value: "due_today", label: "Due today" },
              { value: "next_7_days", label: "Next 7 days" },
            ].map((q) => (
              <button
                key={q.value || "all"}
                type="button"
                onClick={() => {
                  setQuickFilter(q.value);
                  if (page !== 1) setPageQuery(1, "replace");
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  quickFilter === q.value
                    ? "bg-brand text-brand-ink"
                    : "border border-border bg-canvas text-ink-muted hover:text-ink"
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-ink-muted">
              Follow-up from:{" "}
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  if (page !== 1) setPageQuery(1, "replace");
                }}
                className="ml-1 rounded-lg border border-border bg-canvas px-2 py-1 text-ink"
              />
            </label>
            <label className="text-ink-muted">
              to:{" "}
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  if (page !== 1) setPageQuery(1, "replace");
                }}
                className="ml-1 rounded-lg border border-border bg-canvas px-2 py-1 text-ink"
              />
            </label>
            {(dateFrom || dateTo || quickFilter || search) && (
              <button
                type="button"
                onClick={() => {
                  setDateFrom("");
                  setDateTo("");
                  setQuickFilter("");
                  setSearch("");
                  if (page !== 1) setPageQuery(1, "replace");
                }}
                className="font-medium text-brand hover:underline cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="sort-by" className="text-ink-muted">
              Sort by:
            </label>
            <select
              id="sort-by"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                if (page !== 1) setPageQuery(1, "replace");
              }}
              className="rounded-lg border border-border bg-canvas px-2.5 py-1 text-ink"
            >
              <option value="updatedAt">Updated at</option>
              <option value="createdAt">Created at</option>
              <option value="name">Name</option>
              <option value="stageOrder">Stage order</option>
            </select>
            <select
              aria-label="Sort direction"
              value={sortDir}
              onChange={(e) => {
                setSortDir(e.target.value as "asc" | "desc");
                if (page !== 1) setPageQuery(1, "replace");
              }}
              className="rounded-lg border border-border bg-canvas px-2.5 py-1 text-ink"
            >
              <option value="desc">DESC</option>
              <option value="asc">ASC</option>
            </select>
          </div>
        </div>
      </search>

      {/* Client Table */}
      {loading ? (
        <p className="text-sm text-ink-muted">Loading clients...</p>
      ) : clients.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center text-sm text-ink-muted">
          No clients found for the current filters.
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label="Clients list"
          className="table-wrapper rounded-2xl border border-border bg-surface"
        >
          <table className="responsive-table w-full border-collapse text-left text-sm">
            <thead className="border-b border-border bg-surface-muted/50 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Last Contact</th>
                <th className="px-4 py-3">Next Action</th>
                <th className="px-4 py-3">Next Follow-up</th>
                {listFields.map((f) => (
                  <th key={f.key} className="px-4 py-3">
                    {f.label}
                  </th>
                ))}
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {clients.map((c) => {
                const nextActionPreview = c.nextStep
                  ? c.nextStep.length > 42
                    ? `${c.nextStep.slice(0, 42)}…`
                    : c.nextStep
                  : "—";
                return (
                  <tr key={c.id} className="hover:bg-surface-muted/25">
                    <td data-label="Name" className="px-4 py-3 font-semibold text-ink">
                      {canViewLogs ? (
                        <Link
                          href={`/projects/${projectId}/clients/${c.id}/followup-logs`}
                          className="hover:text-brand hover:underline"
                        >
                          {c.name}
                        </Link>
                      ) : (
                        c.name
                      )}
                    </td>
                    <td data-label="Stage" className="px-4 py-3">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
                        style={{ backgroundColor: c.stageColor }}
                      >
                        {c.stageLabel}
                      </span>
                    </td>
                    <td data-label="Last Contact" className="px-4 py-3 text-ink-muted">
                      {c.lastContactDate
                        ? new Date(c.lastContactDate).toLocaleDateString()
                        : "—"}
                    </td>
                    <td
                      data-label="Next Action"
                      title={c.nextStep || undefined}
                      className="px-4 py-3 text-ink"
                    >
                      {nextActionPreview}
                    </td>
                    <td data-label="Next Follow-up" className="px-4 py-3">
                      {c.nextFollowUpDate ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-ink">
                          <CalendarClock className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                          {new Date(c.nextFollowUpDate).toLocaleDateString()}
                        </span>
                      ) : (
                        <span className="text-ink-muted">—</span>
                      )}
                    </td>
                    {listFields.map((f) => {
                      const val = c.information?.[f.key];
                      return (
                        <td
                          key={f.key}
                          data-label={f.label}
                          className="px-4 py-3 text-ink-muted"
                        >
                          {val === undefined || val === null || val === ""
                            ? "—"
                            : typeof val === "boolean"
                            ? val
                              ? "Yes"
                              : "No"
                            : String(val)}
                        </td>
                      );
                    })}
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {canViewLogs && (
                          <Link
                            href={`/projects/${projectId}/clients/${c.id}/followup-logs`}
                            className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-muted"
                          >
                            <History className="h-3.5 w-3.5" aria-hidden="true" />
                            Logs
                          </Link>
                        )}
                        {canEditClient && (
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            aria-label={`Edit ${c.name}`}
                            className="rounded-lg border border-border p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                        {canDeleteClient && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(c)}
                            aria-label={`Delete ${c.name}`}
                            className="rounded-lg border border-danger/30 p-1.5 text-danger hover:bg-danger/10 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Pagination
        pagination={pagination}
        onPageChange={(nextPage) => setPageQuery(nextPage, "push")}
        onLimitChange={(nextLimit) => {
          setLimit(nextLimit);
          if (page !== 1) setPageQuery(1, "replace");
        }}
        itemLabel="clients"
      />

      {/* Create / Edit Client Modal */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingClient ? `Edit ${editingClient.name}` : "New Client"}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveClient} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
            >
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="c-name" className="block text-sm font-medium text-ink">
                Client Name <span className="text-danger">*</span>
              </label>
              <input
                id="c-name"
                type="text"
                required
                autoFocus
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="c-stage" className="block text-sm font-medium text-ink">
                Stage <span className="text-danger">*</span>
              </label>
              <select
                id="c-stage"
                required
                value={formStageId}
                onChange={(e) => setFormStageId(e.target.value)}
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
              >
                {project?.funnel.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!isClientStageFinal && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="c-next-step" className="block text-sm font-medium text-ink">
                  Next Step <span className="text-danger">*</span>
                </label>
                <input
                  id="c-next-step"
                  type="text"
                  required
                  value={formNextStep}
                  onChange={(e) => setFormNextStep(e.target.value)}
                  placeholder="e.g. Send revised proposal"
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="c-next-date" className="block text-sm font-medium text-ink">
                  Next Follow-up Date <span className="text-danger">*</span>
                </label>
                <input
                  id="c-next-date"
                  type="date"
                  required
                  value={formNextDate}
                  onChange={(e) => setFormNextDate(e.target.value)}
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
                />
              </div>
            </div>
          )}

          {project && project.clientInformationSchema.length > 0 && (
            <div className="border-t border-border pt-4 space-y-4">
              {groupClientFields(
                project.clientInformationSchema,
                project.clientInformationGroups || []
              ).map((section) => (
                <fieldset
                  key={section.key}
                  className="rounded-xl border border-border bg-canvas/50 p-4 space-y-3"
                >
                  <legend className="px-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    {section.label}
                  </legend>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {section.fields.map((field) => (
                      <div
                        key={field.key}
                        className={field.type === "text" ? "sm:col-span-2" : ""}
                      >
                        <DynamicFieldInput
                          field={field}
                          value={formInfo[field.key]}
                          onChange={(val) =>
                            setFormInfo((prev) => ({
                              ...prev,
                              [field.key]: val,
                            }))
                          }
                          error={fieldErrors[field.key]}
                        />
                      </div>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3">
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
              {saving ? "Saving..." : editingClient ? "Save Changes" : "Add Client"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Delete Confirmation Modal */}
      <ModalDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete this client?"
      >
        <p className="text-sm text-ink-muted">
          Are you sure you want to remove <strong>{deleteTarget?.name}</strong>?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={() => setDeleteTarget(null)}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDeleteClient}
            className="rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-white hover:opacity-90 cursor-pointer"
          >
            Delete Client
          </button>
        </div>
      </ModalDialog>
    </div>
  );
}

export default function ProjectClientsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-ink-muted">Loading clients...</p>}>
      <ProjectClientsContent />
    </Suspense>
  );
}
