"use client";

import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  RefreshCw,
  Unlink,
} from "lucide-react";
import React, { useEffect, useRef, useState } from "react";

interface ProfileUser {
  id: string;
  name: string;
  email: string;
  timezone: string;
  telegramConnected: boolean;
  telegramUsername: string | null;
  telegramConnectCode: string | null;
  telegramConnectCodeExpiresAt: string | null;
  telegramConnectedAt: string | null;
}

const COMMON_TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Asia/Dubai",
  "Asia/Riyadh",
  "Africa/Addis_Ababa",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

export default function ProfilePage() {
  const [user, setUser] = useState<ProfileUser | null>(null);
  const [name, setName] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [tgMsg, setTgMsg] = useState("");
  const [botUsername, setBotUsername] = useState<string | null>(null);
  const [botConfigured, setBotConfigured] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [tgLoading, setTgLoading] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const autoCheckingRef = useRef(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyCommand = async (code: string) => {
    try {
      await navigator.clipboard?.writeText(`/start ${code}`);
      setCopiedCode(true);
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedCode(false);
      }, 2500);
    } catch {
      setErrorMsg("Unable to copy to clipboard.");
    }
  };

  const connectCode = user?.telegramConnectCode ?? null;
  const connectExpiresAt = user?.telegramConnectCodeExpiresAt ?? null;
  const isTgConnected = Boolean(user?.telegramConnected);

  useEffect(() => {
    if (isTgConnected || !connectCode || botConfigured === false) {
      return;
    }

    let cancelled = false;

    const verifyQuietly = async () => {
      if (cancelled || autoCheckingRef.current) return;
      if (
        connectExpiresAt &&
        new Date(connectExpiresAt).getTime() <= Date.now()
      ) {
        return;
      }

      autoCheckingRef.current = true;
      try {
        const res = await fetch("/api/profile/telegram", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "check_connection" }),
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled) return;
        if (data.connected && data.user) {
          setUser(data.user);
          setTgMsg("Telegram connected successfully!");
        }
      } catch {
        // Ignore transient network errors during background polling
      } finally {
        autoCheckingRef.current = false;
      }
    };

    const onFocusOrVisible = () => {
      if (
        document.visibilityState === undefined ||
        document.visibilityState === "visible"
      ) {
        void verifyQuietly();
      }
    };

    const intervalId = window.setInterval(() => {
      void verifyQuietly();
    }, 3000);

    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, [isTgConnected, connectCode, connectExpiresAt, botConfigured]);

  useEffect(() => {
    let active = true;
    fetch("/api/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setUser(data.user);
        setName(data.user.name);
        setTimezone(data.user.timezone || "UTC");
        if (typeof data.botConfigured === "boolean") {
          setBotConfigured(data.botConfigured);
        }
        if (data.botUsername) {
          setBotUsername(data.botUsername);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, timezone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to update profile");
      } else {
        setUser(data.user);
        setStatusMsg("Profile updated.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to change password");
      } else {
        setCurrentPassword("");
        setNewPassword("");
        setStatusMsg("Password updated successfully.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTelegramAction = async (
    action: "generate_code" | "check_connection" | "disconnect"
  ) => {
    setTgMsg("");
    setErrorMsg("");
    setTgLoading(true);
    try {
      const res = await fetch("/api/profile/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Telegram request failed");
      } else {
        if (data.user) setUser(data.user);
        if (typeof data.botConfigured === "boolean") {
          setBotConfigured(data.botConfigured);
        }
        if (data.botUsername) setBotUsername(data.botUsername);
        if (action === "check_connection") {
          setTgMsg(
            data.connected
              ? "Telegram connected successfully!"
              : data.error || "Not linked yet."
          );
        } else if (action === "disconnect") {
          setTgMsg("Telegram disconnected.");
        }
      }
    } finally {
      setTgLoading(false);
    }
  };

  const browserTz =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : "UTC";
  const tzOptions = Array.from(
    new Set([timezone, browserTz, ...COMMON_TIMEZONES].filter(Boolean))
  );

  if (!user) {
    return <p className="text-sm text-ink-muted">Loading profile...</p>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Profile & Notifications</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Manage your account details, timezone, password, and Telegram alert connection.
        </p>
      </div>

      {statusMsg && (
        <div
          role="status"
          className="rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success"
        >
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {errorMsg}
        </div>
      )}

      {/* Account info */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold text-ink">Account Information</h2>
        <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="profile-email" className="block text-sm font-medium text-ink">
              Email
            </label>
            <input
              id="profile-email"
              type="email"
              disabled
              value={user.email}
              className="w-full rounded-lg border border-border bg-surface-muted/50 px-3 py-2 text-sm text-ink-muted"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-name" className="block text-sm font-medium text-ink">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-tz" className="block text-sm font-medium text-ink">
              Timezone
            </label>
            <select
              id="profile-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
            >
              {tzOptions.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
            <p className="text-xs text-ink-muted">
              Used for due-today, overdue filters, and daily follow-up reminders.
            </p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
          >
            Save profile
          </button>
        </form>
      </section>

      {/* Password */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold text-ink">Change Password</h2>
        <form onSubmit={handleChangePassword} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="cur-pw" className="block text-sm font-medium text-ink">
              Current Password
            </label>
            <input
              id="cur-pw"
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="new-pw" className="block text-sm font-medium text-ink">
              New Password
            </label>
            <input
              id="new-pw"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl border border-border bg-surface-muted px-4 py-2 text-sm font-semibold text-ink hover:bg-border/40 disabled:opacity-60 cursor-pointer"
          >
            Update password
          </button>
        </form>
      </section>

      {/* Telegram */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
              <MessageCircle className="h-5 w-5 text-brand" aria-hidden="true" />
              Telegram Notifications
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Connect Telegram to receive follow-up reminders and invitation alerts directly.
            </p>
          </div>
          {user.telegramConnected && (
            <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-3 py-1 text-xs font-semibold text-success">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Connected
            </span>
          )}
        </div>

        {tgMsg && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-border bg-surface-muted/60 px-3.5 py-2.5 text-sm text-ink"
          >
            {tgMsg}
          </div>
        )}

        {user.telegramConnected ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-canvas p-4">
            <div className="text-sm">
              <p className="font-medium text-ink">
                Linked account:{" "}
                {user.telegramUsername ? `@${user.telegramUsername}` : "Telegram user"}
              </p>
              {user.telegramConnectedAt && (
                <p className="text-xs text-ink-muted">
                  Connected on {new Date(user.telegramConnectedAt).toLocaleString()}
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={tgLoading}
              onClick={() => handleTelegramAction("disconnect")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-danger/40 px-3 py-1.5 text-sm font-medium text-danger hover:bg-danger/10 cursor-pointer"
            >
              <Unlink className="h-4 w-4" aria-hidden="true" />
              Disconnect
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={tgLoading}
                onClick={() => handleTelegramAction("generate_code")}
                className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
              >
                {user.telegramConnectCode ? "Regenerate Connect Code" : "Generate Connect Code"}
              </button>

              {user.telegramConnectCode && (
                <button
                  type="button"
                  disabled={tgLoading}
                  onClick={() => handleTelegramAction("check_connection")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Verify Connection
                </button>
              )}
            </div>

            {user.telegramConnectCode && (
              <div className="rounded-xl border border-border bg-canvas p-4 text-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-ink-muted">
                    Click to open{" "}
                    {botUsername ? (
                      <span className="font-semibold text-ink">@{botUsername}</span>
                    ) : (
                      "your Yope CRM Telegram bot"
                    )}{" "}
                    or send this command manually:
                  </p>
                  {botUsername && (
                    <a
                      href={`https://t.me/${botUsername}?start=${encodeURIComponent(
                        user.telegramConnectCode
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-brand-ink hover:bg-brand-hover"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      Connect in Telegram
                    </a>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 font-mono text-sm font-semibold text-brand">
                  <span>/start {user.telegramConnectCode}</span>
                  <button
                    type="button"
                    onClick={() => handleCopyCommand(user.telegramConnectCode!)}
                    className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-sans font-medium transition-colors cursor-pointer ${
                      copiedCode
                        ? "bg-success/15 text-success"
                        : "text-ink-muted hover:bg-surface-muted hover:text-ink"
                    }`}
                  >
                    {copiedCode ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                {botConfigured !== false && (
                  <p className="flex items-center gap-2 text-xs text-ink-muted">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin text-brand" aria-hidden="true" />
                    Checking automatically for your Telegram confirmation…
                  </p>
                )}
                {botConfigured === false && (
                  <p className="text-xs text-warning">
                    Note: TELEGRAM_BOT_TOKEN is not set in server environment variables yet; in-app notifications will still work.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
