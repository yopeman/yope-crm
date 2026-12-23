import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireAuthUser, zodErrorResponse } from "@/lib/http-helpers";
import { handleApiError, requireProjectPermission } from "@/lib/permissions";
import { Invitation } from "@/models/Invitation";

const actionSchema = z.object({
  action: z.enum(["revoke", "decline"]),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ invitationId: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { invitationId } = await context.params;
    const body = await req.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error.issues);
    }

    if (!mongoose.isValidObjectId(invitationId)) {
      return NextResponse.json(
        { error: "Invalid invitation ID" },
        { status: 400 }
      );
    }

    await connectDB();
    const invitation = await Invitation.findById(invitationId);
    if (!invitation) {
      return NextResponse.json(
        { error: "Invitation not found" },
        { status: 404 }
      );
    }

    if (parsed.data.action === "revoke") {
      await requireProjectPermission(
        invitation.project.toString(),
        user._id.toString(),
        "project",
        "edit"
      );
      if (invitation.status !== "pending") {
        return NextResponse.json(
          { error: "Only pending invitations can be revoked" },
          { status: 400 }
        );
      }
      invitation.status = "revoked";
      await invitation.save();
      return NextResponse.json({ ok: true });
    }

    // decline
    if (
      !invitation.email ||
      invitation.email.toLowerCase() !== user.email.toLowerCase()
    ) {
      return NextResponse.json(
        { error: "You are not the recipient of this invitation" },
        { status: 403 }
      );
    }

    if (invitation.status !== "pending") {
      return NextResponse.json(
        { error: "Invitation is no longer pending" },
        { status: 400 }
      );
    }

    invitation.status = "revoked";
    await invitation.save();

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
