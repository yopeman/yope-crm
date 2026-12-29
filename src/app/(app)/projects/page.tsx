"use client";

import {
  BarChart3,
  Check,
  Copy,
  FolderKanban,
  Plus,
  Settings,
  Share2,
  Users,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useState } from "react";
import { ModalDialog } from "@/components/ModalDialog";
import { Pagination } from "@/components/Pagination";
import { PermissionMatrix } from "@/components/PermissionMatrix";
import type { PaginationMeta } from "@/lib/pagination";
import type { IProjectPermissions } from "@/lib/types";

interface ProjectItem {
  id: string;
  name: string;
  description: string;
  status: "active" | "archived";
  isOwner: boolean;
  permissions: IProjectPermissions;
  clientCount: number;
  stageCount: number;
  fieldCount: number;
}

const DEFAULT_INVITE_PERMS: IProjectPermissions = {
  project: { view: true, edit: false, delete: false },
  client: { view: true, edit: true, delete: false },
  followupLog: { view: true, edit: true, delete: false },
};

export default function ProjectsPage() {
  const [owned, setOwned] = useState<ProjectItem[]>([]);
  const [invited, setInvited] = useState<ProjectItem[]>([]);
  const [ownedPage, setOwnedPage] = useState(1);
  const [invitedPage, setInvitedPage] = useState(1);
  const [limit, setLimit] = useState(9);
  const [ownedPagination, setOwnedPagination] = useState<PaginationMeta | null>(
    null
  );
  const [invitedPagination, setInvitedPagination] =
    useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [createErr, setCreateErr] = useState("");
  const [creating, setCreating] = useState(false);

  const [inviteProject, setInviteProject] = useState<ProjectItem | null>(null);
  const [inviteMethod, setInviteMethod] = useState<"link" | "direct">("link");
  const [inviteEmail, setInviteEmail] = useState("");
  const [invitePerms, setInvitePerms] =
    useState<IProjectPermissions>(DEFAULT_INVITE_PERMS);
  const [generatedLink, setGeneratedLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [inviteErr, setInviteErr] = useState("");
  const [inviting, setInviting] = useState(false);

  const loadProjects = async () => {
    const res = await fetch(
      `/api/projects?ownedPage=${ownedPage}&invitedPage=${invitedPage}&limit=${limit}`
    );
    if (res.ok) {
      const data = await res.json();
      setOwned(data.ownedProjects || []);
      setInvited(data.invitedProjects || []);
      setOwnedPagination(data.ownedPagination || null);
      setInvitedPagination(data.invitedPagination || null);
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    fetch(
      `/api/projects?ownedPage=${ownedPage}&invitedPage=${invitedPage}&limit=${limit}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data) {
          setOwned(data.ownedProjects || []);
          setInvited(data.invitedProjects || []);
          setOwnedPagination(data.ownedPagination || null);
          setInvitedPagination(data.invitedPagination || null);
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ownedPage, invitedPage, limit]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr("");
    setCreating(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName, description: newDesc }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateErr(data.error || "Could not create project");
      } else {
        setNewName("");
        setNewDesc("");
        setCreateOpen(false);
        await loadProjects();
      }
    } finally {
      setCreating(false);
    }
  };

  const openInviteModal = (project: ProjectItem) => {
    setInviteProject(project);
    setInviteMethod("link");
    setInviteEmail("");
    setInvitePerms(DEFAULT_INVITE_PERMS);
    setGeneratedLink("");
    setInviteErr("");
    setCopied(false);
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteProject) return;
    setInviteErr("");
    setInviting(true);
    try {
      const res = await fetch("/api/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: inviteProject.id,
          invitedMethod: inviteMethod,
          email: inviteMethod === "direct" ? inviteEmail : undefined,
          permissions: invitePerms,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setInviteErr(data.error || "Could not create invitation");
      } else {
        const origin =
          typeof window !== "undefined" ? window.location.origin : "";
        setGeneratedLink(
          `${origin}/invitations/accept?invitation_token=${data.invitation.token}`
        );
      }
    } finally {
      setInviting(false);
    }
  };

  const renderCard = (p: ProjectItem) => (
    <div
      key={p.id}
      className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <Link
            href={`/projects/${p.id}/clients`}
            className="text-lg font-semibold text-ink hover:text-brand"
          >
            {p.name}
          </Link>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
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
        <div className="mt-4 flex flex-wrap gap-3 text-xs text-ink-muted">
          <span>{p.clientCount} clients</span>
          <span>·</span>
          <span>{p.stageCount} stages</span>
          <span>·</span>
          <span>{p.fieldCount} custom fields</span>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Link
          href={`/projects/${p.id}/clients`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-brand-ink hover:bg-brand-hover"
        >
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          Open Clients
        </Link>

        <Link
          href={`/projects/${p.id}/reports`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted"
        >
          <BarChart3 className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          Reports
        </Link>

        {p.permissions?.project?.edit && (
          <>
            <button
              type="button"
              onClick={() => openInviteModal(p)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              Share / Invite
            </button>
            <Link
              href={`/projects/${p.id}/settings`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted"
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              Settings
            </Link>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Projects</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Create projects with custom client fields and funnel stages, or collaborate on invited projects.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Project
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-ink-muted">Loading projects...</p>
      ) : (
        <>
          <section className="space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
              <FolderKanban className="h-5 w-5 text-brand" aria-hidden="true" />
              My Projects ({ownedPagination?.total ?? owned.length})
            </h2>
            {owned.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center text-sm text-ink-muted">
                No owned projects yet. Click &ldquo;New Project&rdquo; to get started.
              </div>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {owned.map(renderCard)}
                </div>
                <Pagination
                  pagination={ownedPagination}
                  onPageChange={(nextPage) => setOwnedPage(nextPage)}
                  onLimitChange={(nextLimit) => {
                    setLimit(nextLimit);
                    setOwnedPage(1);
                    setInvitedPage(1);
                  }}
                  pageSizeOptions={[6, 9, 18, 30]}
                  itemLabel="projects"
                />
              </>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-ink">
              Invited Projects ({invitedPagination?.total ?? invited.length})
            </h2>
            {invited.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center text-sm text-ink-muted">
                No invited projects yet.
              </div>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {invited.map(renderCard)}
                </div>
                <Pagination
                  pagination={invitedPagination}
                  onPageChange={(nextPage) => setInvitedPage(nextPage)}
                  itemLabel="projects"
                />
              </>
            )}
          </section>
        </>
      )}

      {/* Create Project Modal */}
      <ModalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Project"
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          {createErr && (
            <div
              role="alert"
              className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
            >
              {createErr}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="proj-name" className="block text-sm font-medium text-ink">
              Project Name <span className="text-danger">*</span>
            </label>
            <input
              id="proj-name"
              type="text"
              required
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Q1 Web Design Leads"
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="proj-desc" className="block text-sm font-medium text-ink">
              Description
            </label>
            <textarea
              id="proj-desc"
              rows={3}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Short summary of this CRM project..."
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>

          <p className="text-xs text-ink-muted">
            Starter funnel stages (New Lead, Contacted, Proposal Sent, Won, Lost) are added automatically and can be customized anytime in Settings.
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
            >
              {creating ? "Creating..." : "Create Project"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Quick Share / Invite Modal */}
      <ModalDialog
        open={Boolean(inviteProject)}
        onClose={() => setInviteProject(null)}
        title={`Invite to ${inviteProject?.name || "Project"}`}
      >
        <form onSubmit={handleCreateInvite} className="space-y-4">
          {inviteErr && (
            <div
              role="alert"
              className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
            >
              {inviteErr}
            </div>
          )}

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-ink">
              Invitation Method
            </legend>
            <div className="flex gap-4 text-sm">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="method"
                  checked={inviteMethod === "link"}
                  onChange={() => setInviteMethod("link")}
                  className="accent-brand"
                />
                Generate invite link
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="method"
                  checked={inviteMethod === "direct"}
                  onChange={() => setInviteMethod("direct")}
                  className="accent-brand"
                />
                Direct by email
              </label>
            </div>
          </fieldset>

          {inviteMethod === "direct" && (
            <div className="space-y-1.5">
              <label htmlFor="inv-email" className="block text-sm font-medium text-ink">
                Collaborator Email <span className="text-danger">*</span>
              </label>
              <input
                id="inv-email"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="teammate@company.com"
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-sm font-medium text-ink">Permissions</p>
            <PermissionMatrix value={invitePerms} onChange={setInvitePerms} />
          </div>

          {generatedLink && (
            <div className="rounded-xl border border-success/40 bg-success/10 p-3 space-y-2">
              <p className="text-xs font-semibold text-success">
                Invitation created! Share this link:
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={generatedLink}
                  className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(generatedLink);
                    setCopied(true);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-brand-ink cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setInviteProject(null)}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={inviting}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
            >
              {inviting ? "Creating..." : "Create Invitation"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
