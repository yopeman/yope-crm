import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { syncClientFromFollowUpLogs } from "@/lib/followup-sync";
import { requireAuthUser, zodErrorResponse } from "@/lib/http-helpers";
import { handleApiError, requireProjectPermission } from "@/lib/permissions";
import { Client } from "@/models/Client";
import { FollowUpLog } from "@/models/FollowUpLog";

const updateLogSchema = z.object({
  logDate: z.string().optional(),
  stageId: z.string().optional(),
  whatsPlan: z.string().trim().max(2000).optional(),
  whatHappened: z.string().trim().min(1).max(4000).optional(),
  whatsNext: z.string().trim().max(2000).optional(),
  nextFollowUpDate: z.string().nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: {
    params: Promise<{ projectId: string; clientId: string; logId: string }>;
  }
) {
  try {
    const user = await requireAuthUser();
    const { projectId, clientId, logId } = await context.params;
    const body = await req.json();
    const parsed = updateLogSchema.safeParse(body);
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

    if (
      !mongoose.isValidObjectId(clientId) ||
      !mongoose.isValidObjectId(logId)
    ) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    const log = await FollowUpLog.findOne({
      _id: logId,
      project: project._id,
      client: clientId,
      deletedAt: null,
    });

    if (!log) {
      return NextResponse.json(
        { error: "Follow-up log not found" },
        { status: 404 }
      );
    }

    if (parsed.data.stageId !== undefined) {
      const stage = project.funnel.find(
        (s) => s._id.toString() === parsed.data.stageId
      );
      if (!stage) {
        return NextResponse.json(
          { error: "Stage does not belong to this project" },
          { status: 400 }
        );
      }
      log.stageId = stage._id;
    }

    if (parsed.data.logDate !== undefined) {
      log.logDate = new Date(parsed.data.logDate);
    }
    if (parsed.data.whatsPlan !== undefined) {
      log.whatsPlan = parsed.data.whatsPlan;
    }
    if (parsed.data.whatHappened !== undefined) {
      log.whatHappened = parsed.data.whatHappened;
    }
    if (parsed.data.whatsNext !== undefined) {
      log.whatsNext = parsed.data.whatsNext;
    }
    if (parsed.data.nextFollowUpDate !== undefined) {
      log.nextFollowUpDate = parsed.data.nextFollowUpDate
        ? new Date(parsed.data.nextFollowUpDate)
        : null;
    }

    const effectiveStage = project.funnel.find(
      (s) => s._id.toString() === log.stageId.toString()
    );
    if (effectiveStage?.isFinal) {
      log.whatsNext = "";
      log.nextFollowUpDate = null;
    } else {
      if (!log.whatsNext?.trim()) {
        return NextResponse.json(
          { error: "What's Next? is required when stage is not final" },
          { status: 400 }
        );
      }
      if (!log.nextFollowUpDate || Number.isNaN(log.nextFollowUpDate.getTime())) {
        return NextResponse.json(
          { error: "Next Follow-up Date is required when stage is not final" },
          { status: 400 }
        );
      }
    }

    await log.save();
    await syncClientFromFollowUpLogs(clientId);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: {
    params: Promise<{ projectId: string; clientId: string; logId: string }>;
  }
) {
  try {
    const user = await requireAuthUser();
    const { projectId, clientId, logId } = await context.params;

    await connectDB();
    const { project } = await requireProjectPermission(
      projectId,
      user._id.toString(),
      "followupLog",
      "delete"
    );

    if (
      !mongoose.isValidObjectId(clientId) ||
      !mongoose.isValidObjectId(logId)
    ) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    const log = await FollowUpLog.findOne({
      _id: logId,
      project: project._id,
      client: clientId,
      deletedAt: null,
    });

    if (!log) {
      return NextResponse.json(
        { error: "Follow-up log not found" },
        { status: 404 }
      );
    }

    log.deletedAt = new Date();
    await log.save();

    const client = await Client.findById(clientId);
    await syncClientFromFollowUpLogs(clientId, client?.currentStageId);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
