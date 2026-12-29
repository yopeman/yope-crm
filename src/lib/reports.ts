import { getDateKeyInTimezone } from "@/lib/reminders";
import type { PaginationMeta } from "@/lib/pagination";

export type ReportPreset = "today" | "week" | "month" | "custom";

export interface ReportDateRange {
  preset: ReportPreset;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  label: string;
}

function addDaysToKey(dateKey: string, delta: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function resolveReportDateRange(
  presetInput: string | null | undefined,
  fromInput: string | null | undefined,
  toInput: string | null | undefined,
  timeZone = "UTC",
  now = new Date()
): { range?: ReportDateRange; error?: string } {
  const todayKey = getDateKeyInTimezone(now, timeZone);
  const preset: ReportPreset =
    presetInput === "today" ||
    presetInput === "week" ||
    presetInput === "month" ||
    presetInput === "custom"
      ? presetInput
      : "today";

  if (preset === "today") {
    return {
      range: {
        preset: "today",
        from: todayKey,
        to: todayKey,
        label: `Today (${todayKey})`,
      },
    };
  }

  if (preset === "week") {
    const [y, m, d] = todayKey.split("-").map(Number);
    const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
    const diffFromMonday = utcDay === 0 ? 6 : utcDay - 1;
    const from = addDaysToKey(todayKey, -diffFromMonday);
    const to = addDaysToKey(from, 6);
    return {
      range: {
        preset: "week",
        from,
        to,
        label: `This Week (${from} to ${to})`,
      },
    };
  }

  if (preset === "month") {
    const [y, m] = todayKey.split("-").map(Number);
    const from = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-01`;
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const to = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    return {
      range: {
        preset: "month",
        from,
        to,
        label: `This Month (${from} to ${to})`,
      },
    };
  }

  // custom
  const from = (fromInput || "").trim() || todayKey;
  const to = (toInput || "").trim() || from;
  if (!DATE_KEY_RE.test(from) || !DATE_KEY_RE.test(to)) {
    return { error: "Custom dates must be in YYYY-MM-DD format" };
  }
  if (from > to) {
    return { error: "'From' date cannot be after 'To' date" };
  }

  return {
    range: {
      preset: "custom",
      from,
      to,
      label: `Custom (${from} to ${to})`,
    },
  };
}

export function isDateInReportRange(
  date: Date | string | null | undefined,
  fromKey: string,
  toKey: string,
  timeZone = "UTC"
): boolean {
  if (!date) return false;
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return false;
  const key = getDateKeyInTimezone(d, timeZone);
  return key >= fromKey && key <= toKey;
}

export interface ProjectReportData {
  project: {
    id: string;
    name: string;
    description: string;
    status: string;
  };
  range: ReportDateRange;
  timezone: string;
  permissions: {
    canViewClients: boolean;
    canViewLogs: boolean;
  };
  summary: {
    totalClients: number;
    totalFollowUps: number;
    clientsContacted: number;
    newClientsAdded: number;
    stageTransitions: number;
    movedToFinalStage: number;
    overdueFollowUps: number;
    dueTodayFollowUps: number;
  };
  funnelBreakdown: Array<{
    id: string;
    label: string;
    color: string;
    isFinal: boolean;
    currentClients: number;
    followUpsInPeriod: number;
  }>;
  teamActivity: Array<{
    userId: string;
    name: string;
    email: string;
    followUpsCount: number;
    clientsContactedCount: number;
    latestActivityAt: string;
  }>;
  newClients: Array<{
    id: string;
    name: string;
    stageLabel: string;
    createdAt: string;
    nextFollowUpDate: string | null;
  }>;
  activityLogs: Array<{
    id: string;
    clientId: string;
    clientName: string;
    logDate: string;
    previousStageLabel: string | null;
    stageLabel: string;
    stageColor: string;
    whatsPlan: string;
    whatHappened: string;
    whatsNext: string;
    nextFollowUpDate: string | null;
    loggedByName: string;
    loggedByEmail: string;
  }>;
  logsPagination: PaginationMeta;
}
