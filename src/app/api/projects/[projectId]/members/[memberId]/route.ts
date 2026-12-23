import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireAuthUser, zodErrorResponse } from "@/lib/http-helpers";
import { handleApiError, requireProjectPermission } from "@/lib/permissions";
import { ProjectMember } from "@/models/ProjectMember";

const permGroup = z.object({
  view: z.boolean(),
  edit: z.boolean(),
  delete: z.boolean(),
});

const updateMemberSchema = z.object({
  permissions: z.object({
    project: permGroup,
    client: permGroup,
    followupLog: permGroup,
  }),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ projectId: string; memberId: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { projectId, memberId } = await context.params;
    const body = await req.json();
    const parsed = updateMemberSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error.issues);
    }

    await connectDB();
    await requireProjectPermission(
      projectId,
      user._id.toString(),
      "project",
      "edit"
    );

    if (!mongoose.isValidObjectId(memberId)) {
      return NextResponse.json({ error: "Invalid member ID" }, { status: 400 });
    }

    const member = await ProjectMember.findOne({
      _id: memberId,
      project: projectId,
      status: "active",
    });

    if (!member) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    if (member.role === "owner") {
      return NextResponse.json(
        { error: "Cannot change owner permissions" },
        { status: 400 }
      );
    }

    member.permissions = parsed.data.permissions;
    await member.save();

    return NextResponse.json({
      member: {
        id: member._id.toString(),
        permissions: member.permissions,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ projectId: string; memberId: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { projectId, memberId } = await context.params;

    await connectDB();
    await requireProjectPermission(
      projectId,
      user._id.toString(),
      "project",
      "edit"
    );

    if (!mongoose.isValidObjectId(memberId)) {
      return NextResponse.json({ error: "Invalid member ID" }, { status: 400 });
    }

    const member = await ProjectMember.findOne({
      _id: memberId,
      project: projectId,
      status: "active",
    });

    if (!member) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    if (member.role === "owner") {
      return NextResponse.json(
        { error: "Cannot remove project owner" },
        { status: 400 }
      );
    }

    member.status = "removed";
    await member.save();

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
