"use client";

import { Check, Copy, Mail, Plus, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { Pagination } from "@/components/Pagination";
import { PermissionMatrix } from "@/components/PermissionMatrix";
import type { PaginationMeta } from "@/lib/pagination";
import type { IProjectPermissions } from "@/lib/types";

interface ProjectOption {
  id: string;
  name: string;
  permissions: IProjectPermissions;
}

interface SentInvitation {
  id: string;
  projectName: string;
  invitedMethod: "link" | "direct";
  email: string | null;
  token: string;
  status: string;
  expiresAt: string;
  acceptedByName: string | null;
}

interface ReceivedInvitation {
  id: string;
  projectName: string;
  projectDescription: string;
  invitedByName: string;
  invitedByEmail: string;
  token: string;
  expiresAt: string;
}

const DEFAULT_PERMS: IProjectPermissions = {
  project: { view: true, edit: false, delete: false },
  client: { view: true, edit: true, delete: false },
  followupLog: { view: true, edit: true, delete: false },
};

export default function InvitationsPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [sent, setSent] = useState<SentInvitation[]>([]);
  const [sentPage, setSentPage] = useState(1);
  const [sentLimit, setSentLimit] = useState(10);
  const [sentPagination, setSentPagination] = useState<PaginationMeta | null>(
    null
  );
  const [received, setReceived] = useState<ReceivedInvitation[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [method, setMethod] = useState<"link" | "direct">("link");
  const [email, setEmail] = useState("");
  const [permissions, setPermissions] =
    useState<IProjectPermissions>(DEFAULT_PERMS);
  const [createdToken, setCreatedToken] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [err, setErr] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    const [invRes, projRes] = await Promise.all([
      fetch(`/api/invitations?page=${sentPage}&limit=${sentLimit}`),
      fetch("/api/projects"),
    ]);

    if (invRes.ok) {
      const invData = await invRes.json();
      setSent(invData.sent || []);
      setSentPagination(invData.sentPagination || null);
      setReceived(invData.received || []);
    }

    if (projRes.ok) {
      const projData = await projRes.json();
      const editable = [
        ...(projData.ownedProjects || []),
        ...(projData.invitedProjects || []),
      ].filter((p: ProjectOption) => p.permissions?.project?.edit);
      setProjects(editable);
      if (editable.length > 0 && !selectedProjectId) {
        setSelectedProjectId(editable[0].id);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`/api/invitations?page=${sentPage}&limit=${sentLimit}`),
      fetch("/api/projects"),
    ]).then(async ([invRes, projRes]) => {
      if (!active) return;
      if (invRes.ok) {
        const invData = await invRes.json();
        setSent(invData.sent || []);
        setSentPagination(invData.sentPagination || null);
        setReceived(invData.received || []);
      }
      if (projRes.ok) {
        const projData = await projRes.json();
        const editable = [
          ...(projData.ownedProjects || []),
          ...(projData.invitedProjects || []),
        ].filter((p: ProjectOption) => p.permissions?.project?.edit);
        setProjects(editable);
        if (editable.length > 0) {
          setSelectedProjectId((prev) => prev || editable[0].id);
        }
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [sentPage, sentLimit]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setCreatedToken("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: selectedProjectId,
          invitedMethod: method,
          email: method === "direct" ? email : undefined,
          permissions,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Could not create invitation");
      } else {
        setCreatedToken(data.invitation.token);
        setEmail("");
        await loadAll();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleAccept = async (token: string) => {
    const res = await fetch("/api/invitations/accept", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const data = await res.json();
    if (res.ok) {
      router.push(`/projects/${data.projectId}/clients`);
    } else {
      setErr(data.error || "Could not accept invitation");
    }
  };

  const handleAction = async (id: string, action: "revoke" | "decline") => {
    await fetch(`/api/invitations/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    await loadAll();
  };

  const copyLink = (id: string, token: string) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    navigator.clipboard?.writeText(
      `${origin}/invitations/accept?invitation_token=${token}`
    );
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 2000);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
          <Mail className="h-6 w-6 text-brand" aria-hidden="true" />
          Invitations
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Invite teammates to your projects or accept pending invitations sent to you.
        </p>
      </div>

      {err && (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {err}
        </div>
      )}

      {/* Received invitations */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ink">
          Received Invitations ({received.length})
        </h2>
        {received.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-6 text-sm text-ink-muted">
            No pending invitations for your email right now.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {received.map((inv) => (
              <div
                key={inv.id}
                className="rounded-2xl border border-brand/40 bg-surface p-5 space-y-3"
              >
                <div>
                  <h3 className="font-semibold text-ink">{inv.projectName}</h3>
                  {inv.projectDescription && (
                    <p className="mt-1 text-xs text-ink-muted">
                      {inv.projectDescription}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-ink-muted">
                    Invited by {inv.invitedByName} ({inv.invitedByEmail})
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleAccept(inv.token)}
                    className="rounded-lg bg-brand px-3.5 py-1.5 text-xs font-semibold text-brand-ink hover:bg-brand-hover cursor-pointer"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction(inv.id, "decline")}
                    className="rounded-lg border border-border px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <Pagination
          pagination={sentPagination}
          onPageChange={(nextPage) => setSentPage(nextPage)}
          onLimitChange={(nextLimit) => {
            setSentLimit(nextLimit);
            setSentPage(1);
          }}
          pageSizeOptions={[10, 25, 50]}
          itemLabel="invitations"
        />
      </section>

      {/* Create invitation */}
      <section className="rounded-2xl border border-border bg-surface p-6 space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
          <Plus className="h-5 w-5 text-brand" aria-hidden="true" />
          Create Invitation
        </h2>

        {projects.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Create a project first (or have project edit permissions) to invite collaborators.
          </p>
        ) : (
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="inv-proj" className="block text-sm font-medium text-ink">
                  Project
                </label>
                <select
                  id="inv-proj"
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <span className="block text-sm font-medium text-ink">Method</span>
                <div className="flex gap-4 pt-2 text-sm">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="inv-method"
                      checked={method === "link"}
                      onChange={() => setMethod("link")}
                      className="accent-brand"
                    />
                    Link
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="inv-method"
                      checked={method === "direct"}
                      onChange={() => setMethod("direct")}
                      className="accent-brand"
                    />
                    Direct Email
                  </label>
                </div>
              </div>
            </div>

            {method === "direct" && (
              <div className="space-y-1.5">
                <label htmlFor="inv-target-email" className="block text-sm font-medium text-ink">
                  Email Address <span className="text-danger">*</span>
                </label>
                <input
                  id="inv-target-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teammate@company.com"
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-sm font-medium text-ink">Permissions</p>
              <PermissionMatrix value={permissions} onChange={setPermissions} />
            </div>

            {createdToken && (
              <div className="rounded-xl border border-success/40 bg-success/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-success">
                  Invitation created! Link ready to share.
                </span>
                <button
                  type="button"
                  onClick={() => copyLink("new", createdToken)}
                  className="inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-1.5 font-semibold text-brand-ink cursor-pointer"
                >
                  {copiedId === "new" ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedId === "new" ? "Copied" : "Copy Invite Link"}
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Creating..." : "Create Invitation"}
            </button>
          </form>
        )}
      </section>

      {/* Sent invitations */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-ink">
          Sent Invitations ({sentPagination?.total ?? sent.length})
        </h2>
        {loading ? (
          <p className="text-sm text-ink-muted">Loading...</p>
        ) : sent.length === 0 ? (
          <p className="text-sm text-ink-muted">No invitations sent yet.</p>
        ) : (
          <div className="space-y-2.5">
            {sent.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-ink">
                    {inv.projectName}{" "}
                    <span className="text-xs text-ink-muted">
                      ({inv.invitedMethod === "direct" ? inv.email : "Link invite"})
                    </span>
                  </p>
                  <p className="text-xs text-ink-muted">
                    Status:{" "}
                    <span className="font-semibold capitalize">{inv.status}</span>
                    {inv.acceptedByName ? ` · Accepted by ${inv.acceptedByName}` : ""}
                  </p>
                </div>

                {inv.status === "pending" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyLink(inv.id, inv.token)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
                    >
                      {copiedId === inv.id ? (
                        <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {copiedId === inv.id ? "Copied" : "Copy link"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(inv.id, "revoke")}
                      className="inline-flex items-center gap-1 rounded-lg border border-danger/30 px-2.5 py-1 text-xs font-medium text-danger hover:bg-danger/10 cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Revoke
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <Pagination
          pagination={sentPagination}
          onPageChange={(nextPage) => setSentPage(nextPage)}
          onLimitChange={(nextLimit) => {
            setSentLimit(nextLimit);
            setSentPage(1);
          }}
          pageSizeOptions={[10, 25, 50]}
          itemLabel="invitations"
        />
      </section>
    </div>
  );
}
