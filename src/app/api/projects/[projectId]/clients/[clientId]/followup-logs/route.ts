import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { syncClientFromFollowUpLogs } from "@/lib/followup-sync";
import { requireAuthUser, zodErrorResponse } from "@/lib/http-helpers";
import { buildPaginationMeta, parsePaginationParams } from "@/lib/pagination";
import { handleApiError, requireProjectPermission } from "@/lib/permissions";
import { Client } from "@/models/Client";
import { FollowUpLog } from "@/models/FollowUpLog";

const createLogSchema = z.object({
  logDate: z.string().optional(),
  stageId: z.string().min(1, "Stage is required"),
  whatsPlan: z.string().trim().max(2000).optional(),
  whatHappened: z.string().trim().min(1, "Summary of what happened is required").max(4000),
  whatsNext: z.string().trim().max(2000).optional(),
  nextFollowUpDate: z.string().nullable().optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ projectId: string; clientId: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { projectId, clientId } = await context.params;
    await connectDB();

    const { project, permissions } = await requireProjectPermission(
      projectId,
      user._id.toString(),
      "followupLog",
      "view"
    );

    if (!mongoose.isValidObjectId(clientId)) {
      return NextResponse.json({ error: "Invalid client ID" }, { status: 400 });
    }

    const client = await Client.findOne({
      _id: clientId,
      project: project._id,
      deletedAt: null,
    });

    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }

    const { page, limit } = parsePaginationParams(req.nextUrl.searchParams, 10, 100);
    const totalLogs = await FollowUpLog.countDocuments({
      project: project._id,
      client: client._id,
      deletedAt: null,
    });
    const pagination = buildPaginationMeta(totalLogs, page, limit);
    const skip = (pagination.page - 1) * pagination.limit;

    const logs = await FollowUpLog.find({
      project: project._id,
      client: client._id,
      deletedAt: null,
    })
      .populate("loggedBy", "name email")
      .sort({ logDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(pagination.limit);

    const stageMap = new Map(project.funnel.map((s) => [s._id.toString(), s]));
    const currentStage = stageMap.get(client.currentStageId.toString());

    return NextResponse.json({
      project: {
        id: project._id.toString(),
        name: project.name,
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
          })),
      },
      permissions,
      pagination,
      client: {
        id: client._id.toString(),
        name: client.name,
        information: client.information || {},
        currentStageId: client.currentStageId.toString(),
        stageLabel: currentStage?.label || "Unknown",
        stageColor: currentStage?.color || "#ea580c",
        lastContactDate: client.lastContactDate,
        nextStep: client.nextStep,
        nextFollowUpDate: client.nextFollowUpDate,
      },
      logs: logs.map((l) => {
        const stage = stageMap.get(l.stageId.toString());
        const prevStage = l.previousStageId
          ? stageMap.get(l.previousStageId.toString())
          : null;
        const loggedByObj = l.loggedBy as unknown as {
          _id?: { toString(): string };
          name?: string;
          email?: string;
        } | null;

        return {
          id: l._id.toString(),
          logDate: l.logDate,
          previousStageId: l.previousStageId?.toString() || null,
          previousStageLabel: prevStage?.label || null,
          stageId: l.stageId.toString(),
          stageLabel: stage?.label || "Unknown",
          stageColor: stage?.color || "#ea580c",
          whatsPlan: l.whatsPlan,
          whatHappened: l.whatHappened,
          whatsNext: l.whatsNext,
          nextFollowUpDate: l.nextFollowUpDate,
          loggedByName: loggedByObj?.name || "Team Member",
          createdAt: l.createdAt,
        };
      }),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ projectId: string; clientId: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { projectId, clientId } = await context.params;
    const body = await req.json();
    const parsed = createLogSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error.issues);
    }

    await connectDB();
    const { project } = await requireProjectPermission(
      projectId,
      user._id.toString(),
      "followupLog",
      "edit"
    );

    if (!mongoose.isValidObjectId(clientId)) {
      return NextResponse.json({ error: "Invalid client ID" }, { status: 400 });
    }

    const client = await Client.findOne({
      _id: clientId,
      project: project._id,
      deletedAt: null,
    });

    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }

    const targetStage = project.funnel.find(
      (s) => s._id.toString() === parsed.data.stageId
    );
    if (!targetStage) {
      return NextResponse.json(
        { error: "Selected stage does not belong to this project" },
        { status: 400 }
      );
    }

    const whatsNext = targetStage.isFinal ? "" : (parsed.data.whatsNext || "").trim();
    const nextFollowUpDate = targetStage.isFinal
      ? null
      : parsed.data.nextFollowUpDate
      ? new Date(parsed.data.nextFollowUpDate)
      : null;

    if (!targetStage.isFinal) {
      if (!whatsNext) {
        return NextResponse.json(
          { error: "What's Next? is required when stage is not final" },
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

    const log = await FollowUpLog.create({
      project: project._id,
      client: client._id,
      logDate: parsed.data.logDate ? new Date(parsed.data.logDate) : new Date(),
      previousStageId: client.currentStageId,
      stageId: targetStage._id,
      whatsPlan: parsed.data.whatsPlan || "",
      whatHappened: parsed.data.whatHappened,
      whatsNext,
      nextFollowUpDate,
      loggedBy: user._id,
    });

    await syncClientFromFollowUpLogs(client._id, targetStage._id);

    return NextResponse.json(
      {
        log: {
          id: log._id.toString(),
          logDate: log.logDate,
          stageId: log.stageId.toString(),
          whatsPlan: log.whatsPlan,
          whatHappened: log.whatHappened,
          whatsNext: log.whatsNext,
          nextFollowUpDate: log.nextFollowUpDate,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
