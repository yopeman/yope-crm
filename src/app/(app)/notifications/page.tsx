"use client";

import { Bell, CheckCheck, ExternalLink, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Pagination } from "@/components/Pagination";
import type { PaginationMeta } from "@/lib/pagination";

interface NotificationItem {
  id: string;
  notificationCode: string;
  title: string;
  body: string;
  isRead: boolean;
  targetLink: string;
  telegramStatus: "pending" | "sent" | "failed" | "skipped";
  telegramFailReason: string | null;
  createdAt: string;
}

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");
  const [codeFilter, setCodeFilter] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncMsg, setSyncMsg] = useState("");

  const loadNotifications = async () => {
    setLoading(true);
    const params = new URLSearchParams({
      filter,
      page: String(page),
      limit: String(limit),
    });
    if (codeFilter) params.set("code", codeFilter);
    const res = await fetch(`/api/notifications?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
      setPagination(data.pagination || null);
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      filter,
      page: String(page),
      limit: String(limit),
    });
    if (codeFilter) params.set("code", codeFilter);
    fetch(`/api/notifications?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data) {
          setItems(data.notifications || []);
          setUnreadCount(data.unreadCount || 0);
          setPagination(data.pagination || null);
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filter, codeFilter, page, limit]);

  const markRead = async (ids?: string[]) => {
    const res = await fetch("/api/notifications/read", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ids ? { notificationIds: ids } : { all: true }),
    });
    if (res.ok) {
      await loadNotifications();
    }
  };

  const checkDueFollowUps = async () => {
    setSyncMsg("");
    const res = await fetch("/api/notifications/sync-reminders", {
      method: "POST",
    });
    const data = await res.json();
    if (res.ok) {
      setSyncMsg(
        `Reminder check complete: ${data.createdCount} new alert(s), ${data.skippedDuplicates} already sent today.`
      );
      await loadNotifications();
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
            <Bell className="h-6 w-6 text-brand" aria-hidden="true" />
            Notifications
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {unreadCount} unread notification{unreadCount === 1 ? "" : "s"}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={checkDueFollowUps}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Check Due Follow-ups
          </button>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markRead()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover cursor-pointer"
            >
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              Mark All Read
            </button>
          )}
        </div>
      </div>

      {syncMsg && (
        <div
          role="status"
          className="rounded-xl border border-border bg-surface px-4 py-2.5 text-sm text-ink"
        >
          {syncMsg}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3">
        <div className="flex items-center gap-1">
          {(["all", "unread", "read"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setFilter(tab);
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                filter === tab
                  ? "bg-brand text-brand-ink"
                  : "text-ink-muted hover:bg-surface-muted hover:text-ink"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by notification type"
          value={codeFilter}
          onChange={(e) => {
            setCodeFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs text-ink"
        >
          <option value="">All types</option>
          <option value="FOLLOWUP_DUE_TODAY">Due Today</option>
          <option value="FOLLOWUP_OVERDUE">Overdue</option>
          <option value="INVITATION_RECEIVED">Invitation Received</option>
          <option value="INVITATION_ACCEPTED">Invitation Accepted</option>
        </select>
      </div>

      {loading ? (
        <p className="text-sm text-ink-muted">Loading notifications...</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center text-sm text-ink-muted">
          No notifications match the selected filter.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 transition-colors ${
                n.isRead
                  ? "border-border bg-surface"
                  : "border-brand/50 bg-brand-soft/30"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-ink">{n.title}</h2>
                    {!n.isRead && (
                      <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-brand-ink">
                        NEW
                      </span>
                    )}
                    <span className="rounded bg-surface-muted px-2 py-0.5 text-[11px] text-ink-muted">
                      {n.notificationCode}
                    </span>
                  </div>
                  <p className="text-sm text-ink-muted">{n.body}</p>
                  <p className="text-xs text-ink-muted">
                    {new Date(n.createdAt).toLocaleString()} · Telegram:{" "}
                    <span className="font-medium">{n.telegramStatus}</span>
                    {n.telegramStatus === "failed" && n.telegramFailReason
                      ? ` (${n.telegramFailReason})`
                      : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {n.targetLink && (
                    <Link
                      href={n.targetLink}
                      onClick={() => {
                        if (!n.isRead) markRead([n.id]);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted"
                    >
                      Open
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  )}
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => markRead([n.id])}
                      className="rounded-lg bg-surface-muted px-3 py-1.5 text-xs font-medium text-ink hover:bg-border/40 cursor-pointer"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            </div>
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
        itemLabel="notifications"
      />
    </div>
  );
}
