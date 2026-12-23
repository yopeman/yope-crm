"use client";

import {
  ArrowRight,
  CalendarClock,
  FolderKanban,
  History,
  Plus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

interface ProjectSummary {
  id: string;
  name: string;
  description: string;
  status: string;
  isOwner: boolean;
  stageCount: number;
}

interface ClientSummary {
  id: string;
  projectId: string;
  projectName: string;
  name: string;
  stageLabel: string;
  stageColor: string;
  isFinalStage: boolean;
  lastContactDate: string | null;
  nextStep: string | null;
  nextFollowUpDate: string | null;
}

interface LogSummary {
  id: string;
  projectId: string;
  projectName: string;
  clientId: string;
  clientName: string;
  logDate: string;
  stageLabel: string;
  whatHappened: string;
  whatsNext: string;
  loggedByName: string;
}

interface DashboardData {
  ownedProjects: ProjectSummary[];
  invitedProjects: ProjectSummary[];
  clients: ClientSummary[];
  recentLogs: LogSummary[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="text-sm text-ink-muted">Loading dashboard...</p>;
  }

  if (!data) {
    return <p className="text-sm text-danger">Failed to load dashboard.</p>;
  }

  const allProjects = [...data.ownedProjects, ...data.invitedProjects];
  const nowStart = new Date();
  nowStart.setHours(0, 0, 0, 0);

  const overdueClients = data.clients.filter(
    (c) =>
      !c.isFinalStage &&
      c.nextFollowUpDate &&
      new Date(c.nextFollowUpDate) < nowStart
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Dashboard</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Overview of your projects, invited workspaces, upcoming client follow-ups, and recent activity.
          </p>
        </div>
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Manage Projects
        </Link>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-surface p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
            My Projects
          </p>
          <p className="mt-2 text-3xl font-bold text-ink">
            {data.ownedProjects.length}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
            Invited Projects
          </p>
          <p className="mt-2 text-3xl font-bold text-ink">
            {data.invitedProjects.length}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
            Active Clients Shown
          </p>
          <p className="mt-2 text-3xl font-bold text-ink">
            {data.clients.length}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
            Overdue Follow-ups
          </p>
          <p className="mt-2 text-3xl font-bold text-danger">
            {overdueClients.length}
          </p>
        </div>
      </div>

      {/* Projects section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
            <FolderKanban className="h-5 w-5 text-brand" aria-hidden="true" />
            Projects ({allProjects.length})
          </h2>
          <Link
            href="/projects"
            className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
          >
            View all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {allProjects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
            <p className="text-sm text-ink-muted">
              You don&apos;t have any projects yet. Create your first project to start tracking clients.
            </p>
            <Link
              href="/projects"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover"
            >
              Create Project
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {allProjects.slice(0, 6).map((p) => (
              <Link
                key={p.id}
                href={`/projects/${p.id}/clients`}
                className="group rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-brand"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-ink group-hover:text-brand">
                    {p.name}
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      p.isOwner
                        ? "bg-brand-soft text-brand"
                        : "bg-surface-muted text-ink-muted"
                    }`}
                  >
                    {p.isOwner ? "Owner" : "Invited"}
                  </span>
                </div>
                {p.description && (
                  <p className="mt-2 line-clamp-2 text-sm text-ink-muted">
                    {p.description}
                  </p>
                )}
                <p className="mt-4 text-xs text-ink-muted">
                  {p.stageCount} funnel stages
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Clients */}
        <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
            <Users className="h-5 w-5 text-brand" aria-hidden="true" />
            Upcoming & Active Clients
          </h2>

          {data.clients.length === 0 ? (
            <p className="text-sm text-ink-muted">
              No clients yet across your accessible projects.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {data.clients.slice(0, 8).map((c) => (
                <div
                  key={c.id}
                  className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/projects/${c.projectId}/clients/${c.id}/followup-logs`}
                      className="font-medium text-ink hover:text-brand hover:underline"
                    >
                      {c.name}
                    </Link>
                    <p className="text-xs text-ink-muted">
                      {c.projectName} ·{" "}
                      <span
                        className="font-medium"
                        style={{ color: c.stageColor }}
                      >
                        {c.stageLabel}
                      </span>
                    </p>
                    {c.nextStep && (
                      <p className="mt-1 truncate text-xs text-ink-muted">
                        Next: {c.nextStep}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right text-xs">
                    {c.nextFollowUpDate ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-surface-muted px-2 py-1 font-medium text-ink">
                        <CalendarClock className="h-3 w-3" aria-hidden="true" />
                        {new Date(c.nextFollowUpDate).toLocaleDateString()}
                      </span>
                    ) : (
                      <span className="text-ink-muted">No date</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Follow-up Logs */}
        <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
            <History className="h-5 w-5 text-brand" aria-hidden="true" />
            Recent Follow-up Logs
          </h2>

          {data.recentLogs.length === 0 ? (
            <p className="text-sm text-ink-muted">
              No follow-up logs recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {data.recentLogs.slice(0, 8).map((l) => (
                <div key={l.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                    <span>
                      <Link
                        href={`/projects/${l.projectId}/clients/${l.clientId}/followup-logs`}
                        className="font-semibold text-ink hover:text-brand hover:underline"
                      >
                        {l.clientName}
                      </Link>{" "}
                      ({l.projectName})
                    </span>
                    <span>{new Date(l.logDate).toLocaleDateString()}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-ink">
                    {l.whatHappened}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Stage: {l.stageLabel} · By {l.loggedByName}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
