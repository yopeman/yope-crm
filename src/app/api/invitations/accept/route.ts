import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireAuthUser, zodErrorResponse } from "@/lib/http-helpers";
import { acceptInvitationByToken } from "@/lib/invitations";
import { handleApiError } from "@/lib/permissions";
import { Invitation } from "@/models/Invitation";

const acceptSchema = z.object({
  token: z.string().trim().min(1, "Invitation token is required"),
});

export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("token")?.trim() || "";
    if (!token) {
      return NextResponse.json(
        { error: "Invitation token is required" },
        { status: 400 }
      );
    }

    await connectDB();
    const invitation = await Invitation.findOne({ token })
      .populate("project", "name description deletedAt")
      .populate("invitedBy", "name email");

    if (!invitation) {
      return NextResponse.json(
        { error: "Invitation not found" },
        { status: 404 }
      );
    }

    const proj = invitation.project as unknown as {
      _id?: { toString(): string };
      name?: string;
      description?: string;
      deletedAt?: Date | null;
    } | null;
    const inviter = invitation.invitedBy as unknown as {
      name?: string;
      email?: string;
    } | null;

    const isExpired =
      invitation.status === "expired" ||
      (invitation.status === "pending" &&
        invitation.expiresAt.getTime() < Date.now());

    return NextResponse.json({
      invitation: {
        id: invitation._id.toString(),
        projectId: proj?._id?.toString() || "",
        projectName: proj?.deletedAt ? "Deleted Project" : proj?.name || "Project",
        projectDescription: proj?.description || "",
        invitedByName: inviter?.name || "Owner",
        invitedByEmail: inviter?.email || "",
        invitedMethod: invitation.invitedMethod,
        email: invitation.email,
        permissions: invitation.permissions,
        status: isExpired ? "expired" : invitation.status,
        expiresAt: invitation.expiresAt,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser();
    const body = await req.json();
    const parsed = acceptSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error.issues);
    }

    await connectDB();
    const result = await acceptInvitationByToken(parsed.data.token, user);

    return NextResponse.json({
      ok: true,
      projectId: result.invitation.project.toString(),
      alreadyAccepted: result.alreadyAccepted,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
