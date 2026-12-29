import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { requireAuthUser } from "@/lib/http-helpers";
import { paginateArray, parsePaginationParams } from "@/lib/pagination";
import { handleApiError, requireProjectPermission } from "@/lib/permissions";
import { getDateKeyInTimezone } from "@/lib/reminders";
import { isDateInReportRange, resolveReportDateRange } from "@/lib/reports";
import { Client } from "@/models/Client";
import { FollowUpLog } from "@/models/FollowUpLog";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { projectId } = await context.params;
    await connectDB();

    const { project, permissions } = await requireProjectPermission(
      projectId,
      user._id.toString(),
      "project",
      "view"
    );

    const sp = req.nextUrl.searchParams;
    const tz = user.timezone || "UTC";
    const { range, error } = resolveReportDateRange(
      sp.get("preset"),
      sp.get("from"),
      sp.get("to"),
      tz
    );

    if (error || !range) {
      return NextResponse.json(
        { error: error || "Invalid date range" },
        { status: 400 }
      );
    }

    const includeAll = sp.get("includeAll") === "true";
    const { page, limit } = parsePaginationParams(sp, 15, 100);

    const canViewClients = Boolean(permissions.client?.view);
    const canViewLogs = Boolean(permissions.followupLog?.view);

    const [clients, logs] = await Promise.all([
      canViewClients
        ? Client.find({ project: project._id, deletedAt: null }).sort({
            createdAt: -1,
          })
        : Promise.resolve([]),
      canViewLogs
        ? FollowUpLog.find({ project: project._id, deletedAt: null })
            .populate("client", "name")
            .populate("loggedBy", "name email")
            .sort({ logDate: -1, createdAt: -1 })
        : Promise.resolve([]),
    ]);

    const sortedFunnel = [...project.funnel].sort((a, b) => a.order - b.order);
    const stageMap = new Map(sortedFunnel.map((s) => [s._id.toString(), s]));
    const todayKey = getDateKeyInTimezone(new Date(), tz);

    const logsInRange = logs.filter((l) =>
      isDateInReportRange(l.logDate, range.from, range.to, tz)
    );

    const newClientsInRange = clients.filter((c) =>
      isDateInReportRange(c.createdAt, range.from, range.to, tz)
    );

    let overdueFollowUps = 0;
    let dueTodayFollowUps = 0;
    const currentStageCounts = new Map<string, number>();

    for (const c of clients) {
      const sid = c.currentStageId.toString();
      currentStageCounts.set(sid, (currentStageCounts.get(sid) || 0) + 1);
      const stage = stageMap.get(sid);
      if (stage?.isFinal || !c.nextFollowUpDate) continue;
      const dueKey = getDateKeyInTimezone(c.nextFollowUpDate, tz);
      if (dueKey < todayKey) overdueFollowUps++;
      else if (dueKey === todayKey) dueTodayFollowUps++;
    }

    const contactedClientIds = new Set<string>();
    let stageTransitions = 0;
    let movedToFinalStage = 0;
    const stageActivityCounts = new Map<string, number>();

    const teamMap = new Map<
      string,
      {
        userId: string;
        name: string;
        email: string;
        followUpsCount: number;
        clientIds: Set<string>;
        latestActivityAt: Date;
      }
    >();

    const serializedAllLogs = logsInRange.map((l) => {
      const sid = l.stageId.toString();
      const stage = stageMap.get(sid);
      const prevStage = l.previousStageId
        ? stageMap.get(l.previousStageId.toString())
        : null;
      const clientObj = l.client as unknown as {
        _id?: { toString(): string };
        name?: string;
      } | null;
      const loggedByObj = l.loggedBy as unknown as {
        _id?: { toString(): string };
        name?: string;
        email?: string;
      } | null;

      const clientIdStr = clientObj?._id?.toString() || "";
      if (clientIdStr) contactedClientIds.add(clientIdStr);

      if (l.previousStageId && l.previousStageId.toString() !== sid) {
        stageTransitions++;
        if (stage?.isFinal) movedToFinalStage++;
      }

      stageActivityCounts.set(sid, (stageActivityCounts.get(sid) || 0) + 1);

      const uid = loggedByObj?._id?.toString() || "unknown";
      const existingMember = teamMap.get(uid);
      if (existingMember) {
        existingMember.followUpsCount++;
        if (clientIdStr) existingMember.clientIds.add(clientIdStr);
        if (l.logDate > existingMember.latestActivityAt) {
          existingMember.latestActivityAt = l.logDate;
        }
      } else {
        teamMap.set(uid, {
          userId: uid,
          name: loggedByObj?.name || "Team Member",
          email: loggedByObj?.email || "",
          followUpsCount: 1,
          clientIds: new Set(clientIdStr ? [clientIdStr] : []),
          latestActivityAt: l.logDate,
        });
      }

      return {
        id: l._id.toString(),
        clientId: clientIdStr,
        clientName: clientObj?.name || "Client",
        logDate: l.logDate.toISOString(),
        previousStageLabel: prevStage?.label || null,
        stageLabel: stage?.label || "Unknown",
        stageColor: stage?.color || "#ea580c",
        whatsPlan: l.whatsPlan || "",
        whatHappened: l.whatHappened || "",
        whatsNext: l.whatsNext || "",
        nextFollowUpDate: l.nextFollowUpDate
          ? l.nextFollowUpDate.toISOString()
          : null,
        loggedByName: loggedByObj?.name || "Team Member",
        loggedByEmail: loggedByObj?.email || "",
      };
    });

    const pagedLogs = includeAll
      ? {
          items: serializedAllLogs,
          pagination: {
            page: 1,
            limit: Math.max(1, serializedAllLogs.length),
            total: serializedAllLogs.length,
            totalPages: 1,
            hasPrevPage: false,
            hasNextPage: false,
          },
        }
      : paginateArray(serializedAllLogs, page, limit);

    return NextResponse.json({
      project: {
        id: project._id.toString(),
        name: project.name,
        description: project.description,
        status: project.status,
      },
      range,
      timezone: tz,
      permissions: {
        canViewClients,
        canViewLogs,
      },
      summary: {
        totalClients: clients.length,
        totalFollowUps: logsInRange.length,
        clientsContacted: contactedClientIds.size,
        newClientsAdded: newClientsInRange.length,
        stageTransitions,
        movedToFinalStage,
        overdueFollowUps,
        dueTodayFollowUps,
      },
      funnelBreakdown: sortedFunnel.map((s) => ({
        id: s._id.toString(),
        label: s.label,
        color: s.color || "#ea580c",
        isFinal: Boolean(s.isFinal),
        currentClients: currentStageCounts.get(s._id.toString()) || 0,
        followUpsInPeriod: stageActivityCounts.get(s._id.toString()) || 0,
      })),
      teamActivity: Array.from(teamMap.values())
        .sort((a, b) => b.followUpsCount - a.followUpsCount)
        .map((m) => ({
          userId: m.userId,
          name: m.name,
          email: m.email,
          followUpsCount: m.followUpsCount,
          clientsContactedCount: m.clientIds.size,
          latestActivityAt: m.latestActivityAt.toISOString(),
        })),
      newClients: newClientsInRange.map((c) => {
        const stage = stageMap.get(c.currentStageId.toString());
        return {
          id: c._id.toString(),
          name: c.name,
          stageLabel: stage?.label || "Unknown",
          createdAt: c.createdAt.toISOString(),
          nextFollowUpDate: c.nextFollowUpDate
            ? c.nextFollowUpDate.toISOString()
            : null,
        };
      }),
      activityLogs: pagedLogs.items,
      logsPagination: pagedLogs.pagination,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
