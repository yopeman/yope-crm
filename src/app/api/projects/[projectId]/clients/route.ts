import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateAndNormalizeClientInfo } from "@/lib/client-schema";
import { connectDB } from "@/lib/db";
import { requireAuthUser, zodErrorResponse } from "@/lib/http-helpers";
import { handleApiError, requireProjectPermission } from "@/lib/permissions";
import { paginateArray, parsePaginationParams } from "@/lib/pagination";
import { getDateKeyInTimezone } from "@/lib/reminders";
import { Client } from "@/models/Client";

const createClientSchema = z.object({
  name: z.string().trim().min(1, "Client name is required").max(160),
  currentStageId: z.string().optional(),
  information: z.record(z.string(), z.unknown()).optional(),
  lastContactDate: z.string().nullable().optional(),
  nextStep: z.string().trim().max(500).nullable().optional(),
  nextFollowUpDate: z.string().nullable().optional(),
});

function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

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
      "client",
      "view"
    );

    const url = req.nextUrl;
    const stageIdParam = url.searchParams.get("stageId") || "";
    const search = (url.searchParams.get("search") || "").trim().toLowerCase();
    const quickFilter = url.searchParams.get("quickFilter") || ""; // overdue | due_today | next_7_days
    const dateFrom = url.searchParams.get("dateFrom") || "";
    const dateTo = url.searchParams.get("dateTo") || "";
    const includeFinal = url.searchParams.get("includeFinal") === "true";
    const sortBy = url.searchParams.get("sortBy") || "updatedAt"; // name | stageOrder | createdAt | updatedAt
    const sortDir = url.searchParams.get("sortDir") === "asc" ? "asc" : "desc";
    const { page, limit } = parsePaginationParams(url.searchParams, 15, 100);

    const allClients = await Client.find({
      project: project._id,
      deletedAt: null,
    });

    const stageMap = new Map(
      project.funnel.map((s) => [s._id.toString(), s])
    );

    const stageCounts: Record<string, number> = {};
    for (const stage of project.funnel) {
      stageCounts[stage._id.toString()] = 0;
    }
    for (const c of allClients) {
      const sid = c.currentStageId.toString();
      stageCounts[sid] = (stageCounts[sid] || 0) + 1;
    }

    const tz = user.timezone || "UTC";
    const todayKey = getDateKeyInTimezone(new Date(), tz);
    const next7Key = addDaysToDateKey(todayKey, 7);

    let filtered = allClients.filter((c) => {
      const sid = c.currentStageId.toString();
      const stage = stageMap.get(sid);

      if (stageIdParam && sid !== stageIdParam) {
        return false;
      }

      if (search) {
        const infoText = Object.values(c.information || {})
          .map((v) => String(v ?? ""))
          .join(" ")
          .toLowerCase();
        const matches =
          c.name.toLowerCase().includes(search) ||
          (c.nextStep || "").toLowerCase().includes(search) ||
          infoText.includes(search);
        if (!matches) return false;
      }

      if (quickFilter) {
        if (!c.nextFollowUpDate) return false;
        const dueKey = getDateKeyInTimezone(c.nextFollowUpDate, tz);
        if (quickFilter === "overdue") {
          if (!includeFinal && stage?.isFinal) return false;
          if (!(dueKey < todayKey)) return false;
        } else if (quickFilter === "due_today") {
          if (dueKey !== todayKey) return false;
        } else if (quickFilter === "next_7_days") {
          if (!(dueKey >= todayKey && dueKey <= next7Key)) return false;
        }
      }

      if (dateFrom || dateTo) {
        if (!c.nextFollowUpDate) return false;
        const dueKey = getDateKeyInTimezone(c.nextFollowUpDate, tz);
        if (dateFrom && dueKey < dateFrom) return false;
        if (dateTo && dueKey > dateTo) return false;
      }

      return true;
    });

    const dir = sortDir === "asc" ? 1 : -1;
    filtered = filtered.sort((a, b) => {
      switch (sortBy) {
        case "name":
          return a.name.localeCompare(b.name) * dir;
        case "stageOrder": {
          const oa = stageMap.get(a.currentStageId.toString())?.order ?? 9999;
          const ob = stageMap.get(b.currentStageId.toString())?.order ?? 9999;
          return (oa - ob) * dir;
        }
        case "createdAt":
          return (a.createdAt.getTime() - b.createdAt.getTime()) * dir;
        case "updatedAt":
        default:
          return (a.updatedAt.getTime() - b.updatedAt.getTime()) * dir;
      }
    });

    const { items: pagedClients, pagination } = paginateArray(
      filtered,
      page,
      limit
    );

    const serializedClients = pagedClients.map((c) => {
      const stage = stageMap.get(c.currentStageId.toString());
      return {
        id: c._id.toString(),
        projectId: c.project.toString(),
        name: c.name,
        information: c.information || {},
        currentStageId: c.currentStageId.toString(),
        stageLabel: stage?.label || "Unknown",
        stageColor: stage?.color || "#ea580c",
        stageOrder: stage?.order ?? 0,
        isFinalStage: Boolean(stage?.isFinal),
        lastContactDate: c.lastContactDate,
        nextStep: c.nextStep,
        nextFollowUpDate: c.nextFollowUpDate,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      };
    });

    return NextResponse.json({
      project: {
        id: project._id.toString(),
        name: project.name,
        description: project.description,
        permissions,
        clientInformationGroups: [...(project.clientInformationGroups || [])].sort(
          (a, b) => a.order - b.order
        ),
        clientInformationSchema: [...project.clientInformationSchema].sort(
          (a, b) => a.order - b.order
        ),
        funnel: [...project.funnel]
          .sort((a, b) => a.order - b.order)
          .map((s) => ({
            id: s._id.toString(),
            label: s.label,
            color: s.color || "#ea580c",
            order: s.order,
            isFinal: Boolean(s.isFinal),
            count: stageCounts[s._id.toString()] ?? 0,
          })),
      },
      totalCount: allClients.length,
      pagination,
      clients: serializedClients,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { projectId } = await context.params;
    const body = await req.json();
    const parsed = createClientSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error.issues);
    }

    await connectDB();
    const { project } = await requireProjectPermission(
      projectId,
      user._id.toString(),
      "client",
      "edit"
    );

    const sortedStages = [...project.funnel].sort((a, b) => a.order - b.order);
    if (sortedStages.length === 0) {
      return NextResponse.json(
        { error: "Project has no funnel stages configured" },
        { status: 400 }
      );
    }

    let selectedStage = sortedStages[0];
    if (parsed.data.currentStageId) {
      const matched = sortedStages.find(
        (s) => s._id.toString() === parsed.data.currentStageId
      );
      if (!matched) {
        return NextResponse.json(
          { error: "Selected stage does not belong to this project" },
          { status: 400 }
        );
      }
      selectedStage = matched;
    }

    const nextStep = selectedStage.isFinal
      ? null
      : (parsed.data.nextStep ?? "").trim() || null;
    const nextFollowUpDate = selectedStage.isFinal
      ? null
      : parsed.data.nextFollowUpDate
      ? new Date(parsed.data.nextFollowUpDate)
      : null;

    if (!selectedStage.isFinal) {
      if (!nextStep) {
        return NextResponse.json(
          { error: "Next Step is required when stage is not final" },
          { status: 400 }
        );
      }
      if (!nextFollowUpDate || Number.isNaN(nextFollowUpDate.getTime())) {
        return NextResponse.json(
          { error: "Next Follow-up Date is required when stage is not final" },
          { status: 400 }
        );
      }
    }

    const { data: normalizedInfo, errors } = validateAndNormalizeClientInfo(
      project.clientInformationSchema,
      parsed.data.information
    );

    if (Object.keys(errors).length > 0) {
      const firstErr = Object.values(errors)[0];
      return NextResponse.json(
        { error: firstErr, fieldErrors: errors },
        { status: 400 }
      );
    }

    const client = await Client.create({
      project: new mongoose.Types.ObjectId(projectId),
      name: parsed.data.name,
      information: normalizedInfo,
      currentStageId: selectedStage._id,
      lastContactDate: parsed.data.lastContactDate
        ? new Date(parsed.data.lastContactDate)
        : null,
      nextStep,
      nextFollowUpDate,
      createdBy: user._id,
    });

    return NextResponse.json(
      {
        client: {
          id: client._id.toString(),
          name: client.name,
          information: client.information,
          currentStageId: client.currentStageId.toString(),
          lastContactDate: client.lastContactDate,
          nextStep: client.nextStep,
          nextFollowUpDate: client.nextFollowUpDate,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
