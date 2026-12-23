"use client";

import Link from "next/link";
import React, { useState } from "react";
import { AppNavbar } from "@/components/AppNavbar";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [devResetLink, setDevResetLink] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setDevResetLink("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Request failed");
      } else {
        setMessage(data.message);
        if (data.devResetLink) setDevResetLink(data.devResetLink);
      }
    } catch {
      setError("Unable to reach server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <AppNavbar />
      <div className="mx-auto max-w-md px-4 py-14">
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-bold text-ink">Reset your password</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Enter your account email to receive a password reset link.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger"
            >
              {error}
            </div>
          )}

          {message && (
            <div
              role="status"
              className="mt-4 rounded-lg border border-success/30 bg-success/10 px-3.5 py-2.5 text-sm text-success"
            >
              <p>{message}</p>
              {devResetLink && (
                <p className="mt-2 break-all text-xs">
                  Dev reset link:{" "}
                  <Link href={devResetLink} className="underline font-semibold">
                    {devResetLink}
                  </Link>
                </p>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="email" className="block text-sm font-medium text-ink">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
            >
              {loading ? "Sending..." : "Send reset link"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-ink-muted">
            <Link href="/login" className="font-semibold text-brand hover:underline">
              Back to Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
