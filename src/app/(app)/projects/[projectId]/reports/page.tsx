"use client";

import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Calendar,
  FileSpreadsheet,
  FileText,
  Users,
} from "lucide-react";
import Link from "next/link";
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import React, { Suspense, useCallback, useEffect, useState } from "react";
import { Pagination } from "@/components/Pagination";
import { exportReportToExcel, exportReportToPdf } from "@/lib/report-export";
import type { ProjectReportData, ReportPreset } from "@/lib/reports";

const PRESETS: Array<{ value: ReportPreset; label: string }> = [
  { value: "today", label: "Today" },
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "custom", label: "Custom" },
];

function ProjectReportsContent() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const rawPreset = searchParams.get("preset");
  const preset: ReportPreset =
    rawPreset === "today" ||
    rawPreset === "week" ||
    rawPreset === "month" ||
    rawPreset === "custom"
      ? rawPreset
      : "today";
  const fromParam = searchParams.get("from") || "";
  const toParam = searchParams.get("to") || "";
  const parsedPage = Number(searchParams.get("page"));
  const page =
    Number.isFinite(parsedPage) && parsedPage >= 1
      ? Math.floor(parsedPage)
      : 1;

  const [customFrom, setCustomFrom] = useState(fromParam);
  const [customTo, setCustomTo] = useState(toParam);
  const [limit, setLimit] = useState(15);
  const [report, setReport] = useState<ProjectReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState<"excel" | "pdf" | null>(null);

  const buildReportApiUrl = useCallback(
    (includeAll = false) => {
      const params = new URLSearchParams();
      params.set("preset", preset);
      if (preset === "custom") {
        if (fromParam) params.set("from", fromParam);
        if (toParam) params.set("to", toParam);
      }
      if (includeAll) {
        params.set("includeAll", "true");
      } else {
        params.set("page", String(page));
        params.set("limit", String(limit));
      }
      return `/api/projects/${projectId}/reports?${params.toString()}`;
    },
    [projectId, preset, fromParam, toParam, page, limit]
  );

  useEffect(() => {
    let active = true;
    fetch(buildReportApiUrl(false))
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Failed to load report");
          setReport(null);
        } else {
          setError("");
          setReport(data);
          if (preset !== "custom") {
            setCustomFrom(data.range.from);
            setCustomTo(data.range.to);
          }
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Unable to load report.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [buildReportApiUrl, preset]);

  const updateQuery = (
    nextPreset: ReportPreset,
    nextFrom?: string,
    nextTo?: string,
    nextPage = 1,
    mode: "push" | "replace" = "push"
  ) => {
    const params = new URLSearchParams();
    if (nextPreset !== "today") params.set("preset", nextPreset);
    if (nextPreset === "custom") {
      if (nextFrom) params.set("from", nextFrom);
      if (nextTo) params.set("to", nextTo);
    }
    if (nextPage > 1) params.set("page", String(nextPage));
    const qs = params.toString();
    const target = qs ? `${pathname}?${qs}` : pathname;
    setLoading(true);
    if (mode === "replace") {
      router.replace(target, { scroll: false });
    } else {
      router.push(target, { scroll: false });
    }
  };

  const handleApplyCustomRange = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!customFrom || !customTo) {
      setError("Please select both From and To dates.");
      return;
    }
    if (customFrom > customTo) {
      setError("'From' date cannot be after 'To' date.");
      return;
    }
    updateQuery("custom", customFrom, customTo, 1, "push");
  };

  const handleExport = async (type: "excel" | "pdf") => {
    setExporting(type);
    setError("");
    try {
      const res = await fetch(buildReportApiUrl(true));
      const fullData: ProjectReportData & { error?: string } = await res.json();
      if (!res.ok) {
        setError(fullData.error || "Failed to fetch full report for export.");
        return;
      }
      if (type === "excel") {
        await exportReportToExcel(fullData);
      } else {
        exportReportToPdf(fullData);
      }
    } catch {
      setError("Export failed. Please try again.");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href={`/projects/${projectId}/clients`}
            className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Clients
          </Link>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-ink">
            <BarChart3 className="h-6 w-6 text-brand" aria-hidden="true" />
            {report?.project.name
              ? `${report.project.name} — Activity Report`
              : "Project Activity Report"}
          </h1>
          {report && (
            <p className="mt-1 text-sm text-ink-muted">
              Showing activity for <strong>{report.range.label}</strong> (
              {report.timezone})
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading || !report || exporting !== null}
            onClick={() => handleExport("excel")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:bg-surface-muted disabled:opacity-50 cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-success" aria-hidden="true" />
            {exporting === "excel" ? "Exporting..." : "Export Excel"}
          </button>

          <button
            type="button"
            disabled={loading || !report || exporting !== null}
            onClick={() => handleExport("pdf")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-50 cursor-pointer"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            {exporting === "pdf" ? "Exporting..." : "Export PDF"}
          </button>
        </div>
      </div>

      {/* Period Filters */}
      <section className="rounded-2xl border border-border bg-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((p) => {
              const active = preset === p.value;
              return (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => {
                    if (p.value === "custom") {
                      const f = customFrom || report?.range.from || "";
                      const t = customTo || report?.range.to || "";
                      setCustomFrom(f);
                      setCustomTo(t);
                      updateQuery("custom", f, t, 1, "push");
                    } else {
                      updateQuery(p.value, undefined, undefined, 1, "push");
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    active
                      ? "bg-brand text-brand-ink"
                      : "border border-border bg-canvas text-ink-muted hover:text-ink"
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  {p.label}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={handleApplyCustomRange}
            className="flex flex-wrap items-center gap-2 text-xs"
          >
            <label className="text-ink-muted">
              From:{" "}
              <input
                type="date"
                required
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="ml-1 rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-ink"
              />
            </label>
            <label className="text-ink-muted">
              To:{" "}
              <input
                type="date"
                required
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="ml-1 rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-ink"
              />
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-muted px-3 py-1.5 font-semibold text-ink hover:bg-border/40 cursor-pointer"
            >
              Apply Range
            </button>
          </form>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-ink-muted">Loading report data...</p>
      ) : report ? (
        <>
          {/* KPI Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-border bg-surface p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                Follow-ups Logged
              </p>
              <p className="mt-2 text-3xl font-bold text-ink">
                {report.summary.totalFollowUps}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {report.summary.clientsContacted} unique client
                {report.summary.clientsContacted === 1 ? "" : "s"} contacted
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                New Clients Added
              </p>
              <p className="mt-2 text-3xl font-bold text-ink">
                {report.summary.newClientsAdded}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Total in project: {report.summary.totalClients}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                Stage Movements
              </p>
              <p className="mt-2 text-3xl font-bold text-brand">
                {report.summary.stageTransitions}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {report.summary.movedToFinalStage} moved to final stage
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                Follow-up Queue
              </p>
              <p className="mt-2 text-3xl font-bold text-danger">
                {report.summary.overdueFollowUps}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Overdue · {report.summary.dueTodayFollowUps} due today
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Funnel Breakdown */}
            <section className="rounded-2xl border border-border bg-surface p-5 space-y-3">
              <h2 className="text-base font-semibold text-ink">
                Funnel Breakdown
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border text-xs uppercase text-ink-muted">
                    <tr>
                      <th className="py-2 pr-3">Stage</th>
                      <th className="py-2 px-3 text-right">Current Clients</th>
                      <th className="py-2 pl-3 text-right">
                        Follow-ups (Period)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {report.funnelBreakdown.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 pr-3">
                          <span className="inline-flex items-center gap-2 font-medium text-ink">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: s.color }}
                              aria-hidden="true"
                            />
                            {s.label}
                            {s.isFinal && (
                              <span className="rounded bg-surface-muted px-1.5 py-0.5 text-[10px] text-ink-muted">
                                Final
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right text-ink-muted">
                          {s.currentClients}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-semibold text-ink">
                          {s.followUpsInPeriod}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Team Activity */}
            <section className="rounded-2xl border border-border bg-surface p-5 space-y-3">
              <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
                <Users className="h-4 w-4 text-brand" aria-hidden="true" />
                Team Activity ({report.teamActivity.length})
              </h2>

              {report.teamActivity.length === 0 ? (
                <p className="text-sm text-ink-muted">
                  No team follow-ups logged during this period.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border text-xs uppercase text-ink-muted">
                      <tr>
                        <th className="py-2 pr-3">Member</th>
                        <th className="py-2 px-3 text-right">Follow-ups</th>
                        <th className="py-2 px-3 text-right">Clients</th>
                        <th className="py-2 pl-3 text-right">Latest</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {report.teamActivity.map((m) => (
                        <tr key={m.userId}>
                          <td className="py-2.5 pr-3">
                            <p className="font-medium text-ink">{m.name}</p>
                            {m.email && (
                              <p className="text-xs text-ink-muted">
                                {m.email}
                              </p>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-ink">
                            {m.followUpsCount}
                          </td>
                          <td className="py-2.5 px-3 text-right text-ink-muted">
                            {m.clientsContactedCount}
                          </td>
                          <td className="py-2.5 pl-3 text-right text-xs text-ink-muted">
                            {new Date(m.latestActivityAt).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          {/* New Clients Added in Period */}
          {report.permissions.canViewClients && (
            <section className="rounded-2xl border border-border bg-surface p-5 space-y-3">
              <h2 className="text-base font-semibold text-ink">
                New Clients Added ({report.newClients.length})
              </h2>
              {report.newClients.length === 0 ? (
                <p className="text-sm text-ink-muted">
                  No new clients added in this period.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {report.newClients.map((c) => (
                    <Link
                      key={c.id}
                      href={`/projects/${projectId}/clients/${c.id}/followup-logs`}
                      className="rounded-xl border border-border bg-canvas p-3.5 hover:border-brand"
                    >
                      <p className="font-semibold text-ink">{c.name}</p>
                      <p className="mt-1 text-xs text-ink-muted">
                        Stage: {c.stageLabel} · Added{" "}
                        {new Date(c.createdAt).toLocaleDateString()}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Detailed Activity Logs */}
          {report.permissions.canViewLogs && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-ink">
                Follow-up Activity Logs ({report.logsPagination.total})
              </h2>

              {report.activityLogs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center text-sm text-ink-muted">
                  No follow-up activity recorded in this period.
                </div>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Follow-up activity logs"
                  className="table-wrapper rounded-2xl border border-border bg-surface"
                >
                  <table className="responsive-table w-full border-collapse text-left text-sm">
                    <thead className="border-b border-border bg-surface-muted/50 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                      <tr>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Client</th>
                        <th className="px-4 py-3">Stage</th>
                        <th className="px-4 py-3">What Happened</th>
                        <th className="px-4 py-3">What&apos;s Next</th>
                        <th className="px-4 py-3">Next Follow-up</th>
                        <th className="px-4 py-3">Logged By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {report.activityLogs.map((l) => (
                        <tr key={l.id} className="hover:bg-surface-muted/25">
                          <td
                            data-label="Date"
                            className="px-4 py-3 whitespace-nowrap text-ink-muted"
                          >
                            {new Date(l.logDate).toLocaleDateString()}
                          </td>
                          <td data-label="Client" className="px-4 py-3 font-medium">
                            <Link
                              href={`/projects/${projectId}/clients/${l.clientId}/followup-logs`}
                              className="text-ink hover:text-brand hover:underline"
                            >
                              {l.clientName}
                            </Link>
                          </td>
                          <td data-label="Stage" className="px-4 py-3">
                            {l.previousStageLabel &&
                            l.previousStageLabel !== l.stageLabel ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-ink">
                                {l.previousStageLabel}
                                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                <span style={{ color: l.stageColor }}>
                                  {l.stageLabel}
                                </span>
                              </span>
                            ) : (
                              <span
                                className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
                                style={{ backgroundColor: l.stageColor }}
                              >
                                {l.stageLabel}
                              </span>
                            )}
                          </td>
                          <td data-label="What Happened" className="px-4 py-3 text-ink">
                            {l.whatHappened || "—"}
                          </td>
                          <td data-label="What's Next" className="px-4 py-3 text-ink-muted">
                            {l.whatsNext || "—"}
                          </td>
                          <td
                            data-label="Next Follow-up"
                            className="px-4 py-3 whitespace-nowrap text-ink-muted"
                          >
                            {l.nextFollowUpDate
                              ? new Date(l.nextFollowUpDate).toLocaleDateString()
                              : "—"}
                          </td>
                          <td data-label="Logged By" className="px-4 py-3 text-ink-muted">
                            {l.loggedByName}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <Pagination
                pagination={report.logsPagination}
                onPageChange={(nextPage) =>
                  updateQuery(preset, fromParam, toParam, nextPage, "push")
                }
                onLimitChange={(nextLimit) => {
                  setLimit(nextLimit);
                  if (page !== 1) {
                    updateQuery(preset, fromParam, toParam, 1, "replace");
                  }
                }}
                itemLabel="activity logs"
              />
            </section>
          )}
        </>
      ) : null}
    </div>
  );
}

export default function ProjectReportsPage() {
  return (
    <Suspense
      fallback={<p className="text-sm text-ink-muted">Loading report...</p>}
    >
      <ProjectReportsContent />
    </Suspense>
  );
}
