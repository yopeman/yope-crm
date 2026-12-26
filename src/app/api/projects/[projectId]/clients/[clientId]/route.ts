import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateAndNormalizeClientInfo } from "@/lib/client-schema";
import { connectDB } from "@/lib/db";
import { requireAuthUser, zodErrorResponse } from "@/lib/http-helpers";
import { handleApiError, requireProjectPermission } from "@/lib/permissions";
import { Client } from "@/models/Client";

const updateClientSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  currentStageId: z.string().optional(),
  information: z.record(z.string(), z.unknown()).optional(),
  lastContactDate: z.string().nullable().optional(),
  nextStep: z.string().trim().max(500).nullable().optional(),
  nextFollowUpDate: z.string().nullable().optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ projectId: string; clientId: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { projectId, clientId } = await context.params;
    await connectDB();

    const { project, permissions } = await requireProjectPermission(
      projectId,
      user._id.toString(),
      "client",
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

    const stage = project.funnel.find(
      (s) => s._id.toString() === client.currentStageId.toString()
    );

    return NextResponse.json({
      client: {
        id: client._id.toString(),
        projectId: client.project.toString(),
        name: client.name,
        information: client.information || {},
        currentStageId: client.currentStageId.toString(),
        stageLabel: stage?.label || "Unknown",
        stageColor: stage?.color || "#ea580c",
        isFinalStage: Boolean(stage?.isFinal),
        lastContactDate: client.lastContactDate,
        nextStep: client.nextStep,
        nextFollowUpDate: client.nextFollowUpDate,
        createdAt: client.createdAt,
        updatedAt: client.updatedAt,
      },
      permissions,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ projectId: string; clientId: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { projectId, clientId } = await context.params;
    const body = await req.json();
    const parsed = updateClientSchema.safeParse(body);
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

    if (parsed.data.name !== undefined) {
      client.name = parsed.data.name;
    }

    if (parsed.data.currentStageId !== undefined) {
      const stage = project.funnel.find(
        (s) => s._id.toString() === parsed.data.currentStageId
      );
      if (!stage) {
        return NextResponse.json(
          { error: "Stage does not belong to this project" },
          { status: 400 }
        );
      }
      client.currentStageId = stage._id;
    }

    if (parsed.data.information !== undefined) {
      const { data: normalizedInfo, errors } = validateAndNormalizeClientInfo(
        project.clientInformationSchema,
        parsed.data.information
      );
      if (Object.keys(errors).length > 0) {
        return NextResponse.json(
          { error: Object.values(errors)[0], fieldErrors: errors },
          { status: 400 }
        );
      }
      client.information = normalizedInfo;
    }

    if (parsed.data.lastContactDate !== undefined) {
      client.lastContactDate = parsed.data.lastContactDate
        ? new Date(parsed.data.lastContactDate)
        : null;
    }
    if (parsed.data.nextStep !== undefined) {
      client.nextStep = parsed.data.nextStep;
    }
    if (parsed.data.nextFollowUpDate !== undefined) {
      client.nextFollowUpDate = parsed.data.nextFollowUpDate
        ? new Date(parsed.data.nextFollowUpDate)
        : null;
    }

    const effectiveStage = project.funnel.find(
      (s) => s._id.toString() === client.currentStageId.toString()
    );
    if (effectiveStage?.isFinal) {
      client.nextStep = null;
      client.nextFollowUpDate = null;
    } else {
      if (!client.nextStep?.trim()) {
        return NextResponse.json(
          { error: "Next Step is required when stage is not final" },
          { status: 400 }
        );
      }
      if (
        !client.nextFollowUpDate ||
        Number.isNaN(client.nextFollowUpDate.getTime())
      ) {
        return NextResponse.json(
          { error: "Next Follow-up Date is required when stage is not final" },
          { status: 400 }
        );
      }
    }

    await client.save();

    return NextResponse.json({
      client: {
        id: client._id.toString(),
        name: client.name,
        information: client.information,
        currentStageId: client.currentStageId.toString(),
        lastContactDate: client.lastContactDate,
        nextStep: client.nextStep,
        nextFollowUpDate: client.nextFollowUpDate,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ projectId: string; clientId: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { projectId, clientId } = await context.params;
    await connectDB();

    const { project } = await requireProjectPermission(
      projectId,
      user._id.toString(),
      "client",
      "delete"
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

    client.deletedAt = new Date();
    await client.save();

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
