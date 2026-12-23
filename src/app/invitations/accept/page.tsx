"use client";

import { CheckCircle2, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useEffect, useState } from "react";
import { AppNavbar } from "@/components/AppNavbar";

interface InvitePreview {
  projectId: string;
  projectName: string;
  projectDescription: string;
  invitedByName: string;
  invitedByEmail: string;
  invitedMethod: "link" | "direct";
  email: string | null;
  status: string;
  expiresAt: string;
}

function AcceptInvitationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("invitation_token") || "";

  const [invite, setInvite] = useState<InvitePreview | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    async function load() {
      if (!token) {
        setError("Missing invitation token in URL.");
        setLoading(false);
        return;
      }

      const [invRes, profRes] = await Promise.all([
        fetch(`/api/invitations/accept?token=${encodeURIComponent(token)}`),
        fetch("/api/profile"),
      ]);

      if (profRes.ok) {
        const prof = await profRes.json();
        setUserName(prof.user?.name || null);
      }

      if (!invRes.ok) {
        const data = await invRes.json();
        setError(data.error || "Invitation not found.");
      } else {
        const data = await invRes.json();
        setInvite(data.invitation);
      }
      setLoading(false);
    }

    load();
  }, [token]);

  const handleAccept = async () => {
    setError("");
    setAccepting(true);
    try {
      const res = await fetch("/api/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to accept invitation.");
        setAccepting(false);
      } else {
        router.push(`/projects/${data.projectId}/clients`);
      }
    } catch {
      setError("Network error while accepting invitation.");
      setAccepting(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <AppNavbar userName={userName} />
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8 space-y-5">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <Mail className="h-5 w-5" aria-hidden="true" />
          </div>

          {loading ? (
            <p className="text-sm text-ink-muted">Checking invitation...</p>
          ) : error && !invite ? (
            <div className="space-y-4">
              <h1 className="text-xl font-bold text-ink">Invitation Unavailable</h1>
              <p className="text-sm text-danger">{error}</p>
              <Link
                href={userName ? "/dashboard" : "/"}
                className="inline-block rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-ink"
              >
                Go Home
              </Link>
            </div>
          ) : invite ? (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold text-ink">
                Join {invite.projectName}
              </h1>
              {invite.projectDescription && (
                <p className="text-sm text-ink-muted">
                  {invite.projectDescription}
                </p>
              )}
              <p className="text-xs text-ink-muted">
                Invited by <strong>{invite.invitedByName}</strong> (
                {invite.invitedByEmail})
              </p>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
                >
                  {error}
                </div>
              )}

              {invite.status !== "pending" ? (
                <div className="rounded-xl border border-border bg-canvas p-4 text-sm text-ink-muted">
                  This invitation is <strong>{invite.status}</strong>.
                  {invite.status === "accepted" && userName && (
                    <div className="mt-3">
                      <Link
                        href={`/projects/${invite.projectId}/clients`}
                        className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Open Project
                      </Link>
                    </div>
                  )}
                </div>
              ) : userName ? (
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    disabled={accepting}
                    onClick={handleAccept}
                    className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
                  >
                    {accepting ? "Joining..." : "Accept Invitation"}
                  </button>
                  <Link
                    href="/dashboard"
                    className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-muted"
                  >
                    Cancel
                  </Link>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-border bg-canvas p-4">
                  <p className="text-sm text-ink">
                    Sign in or create an account to accept this invitation.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/login?invitation_token=${encodeURIComponent(
                        token
                      )}`}
                      className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover"
                    >
                      Sign In
                    </Link>
                    <Link
                      href={`/register?invitation_token=${encodeURIComponent(
                        token
                      )}`}
                      className="rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-muted"
                    >
                      Create Account
                    </Link>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function AcceptInvitationPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-ink-muted">Loading...</div>}>
      <AcceptInvitationContent />
    </Suspense>
  );
}
