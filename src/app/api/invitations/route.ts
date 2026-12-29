import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateSecureToken } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { requireAuthUser, zodErrorResponse } from "@/lib/http-helpers";
import { buildPaginationMeta, parsePaginationParams } from "@/lib/pagination";
import { handleApiError, requireProjectPermission } from "@/lib/permissions";
import { createAndDispatchNotification } from "@/lib/telegram";
import { Invitation } from "@/models/Invitation";
import { User } from "@/models/User";

const permGroup = z.object({
  view: z.boolean(),
  edit: z.boolean(),
  delete: z.boolean(),
});

const createInvitationSchema = z.object({
  projectId: z.string().min(1, "Project is required"),
  invitedMethod: z.enum(["link", "direct"]),
  email: z.string().trim().email("Valid email required").optional().or(z.literal("")),
  expiresInDays: z.number().min(1).max(30).optional(),
  permissions: z.object({
    project: permGroup,
    client: permGroup,
    followupLog: permGroup,
  }),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthUser();
    await connectDB();

    const { page, limit } = parsePaginationParams(
      req.nextUrl.searchParams,
      10,
      100
    );
    const totalSent = await Invitation.countDocuments({ invitedBy: user._id });
    const sentPagination = buildPaginationMeta(totalSent, page, limit);
    const skip = (sentPagination.page - 1) * sentPagination.limit;

    const [sent, received] = await Promise.all([
      Invitation.find({ invitedBy: user._id })
        .populate("project", "name")
        .populate("acceptedBy", "name email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(sentPagination.limit),
      Invitation.find({
        email: user.email.toLowerCase(),
        status: "pending",
        expiresAt: { $gt: new Date() },
      })
        .populate("project", "name description")
        .populate("invitedBy", "name email")
        .sort({ createdAt: -1 }),
    ]);

    return NextResponse.json({
      sentPagination,
      sent: sent.map((inv) => {
        const proj = inv.project as unknown as {
          _id?: { toString(): string };
          name?: string;
        } | null;
        const acc = inv.acceptedBy as unknown as {
          name?: string;
          email?: string;
        } | null;
        return {
          id: inv._id.toString(),
          projectId: proj?._id?.toString() || "",
          projectName: proj?.name || "Deleted Project",
          invitedMethod: inv.invitedMethod,
          email: inv.email,
          token: inv.token,
          permissions: inv.permissions,
          status:
            inv.status === "pending" && inv.expiresAt.getTime() < Date.now()
              ? "expired"
              : inv.status,
          expiresAt: inv.expiresAt,
          acceptedByName: acc?.name || null,
          acceptedByEmail: acc?.email || null,
          acceptedAt: inv.acceptedAt,
          createdAt: inv.createdAt,
        };
      }),
      received: received.map((inv) => {
        const proj = inv.project as unknown as {
          _id?: { toString(): string };
          name?: string;
          description?: string;
        } | null;
        const by = inv.invitedBy as unknown as {
          name?: string;
          email?: string;
        } | null;
        return {
          id: inv._id.toString(),
          projectId: proj?._id?.toString() || "",
          projectName: proj?.name || "Project",
          projectDescription: proj?.description || "",
          invitedByName: by?.name || "Owner",
          invitedByEmail: by?.email || "",
          token: inv.token,
          permissions: inv.permissions,
          expiresAt: inv.expiresAt,
          createdAt: inv.createdAt,
        };
      }),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser();
    const body = await req.json();
    const parsed = createInvitationSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error.issues);
    }

    if (parsed.data.invitedMethod === "direct" && !parsed.data.email) {
      return NextResponse.json(
        { error: "Email is required for direct invitations" },
        { status: 400 }
      );
    }

    await connectDB();
    const { project } = await requireProjectPermission(
      parsed.data.projectId,
      user._id.toString(),
      "project",
      "edit"
    );

    const email = parsed.data.email ? parsed.data.email.toLowerCase() : null;
    if (email && email === user.email.toLowerCase()) {
      return NextResponse.json(
        { error: "You cannot invite yourself" },
        { status: 400 }
      );
    }

    const token = generateSecureToken(20);
    const days = parsed.data.expiresInDays ?? 7;
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    const invitation = await Invitation.create({
      project: project._id,
      projectOwner: project.createdBy,
      invitedBy: user._id,
      invitedMethod: parsed.data.invitedMethod,
      email,
      token,
      permissions: parsed.data.permissions,
      status: "pending",
      expiresAt,
    });

    if (email) {
      const targetUser = await User.findOne({
        email,
        deletedAt: null,
        status: "active",
      });
      if (targetUser) {
        await createAndDispatchNotification({
          userId: targetUser._id,
          notificationCode: "INVITATION_RECEIVED",
          projectId: project._id,
          title: `Invitation to ${project.name}`,
          body: `${user.name} invited you to collaborate on ${project.name}.`,
          targetLink: `/invitations/accept?invitation_token=${token}`,
        });
      }
    }

    return NextResponse.json(
      {
        invitation: {
          id: invitation._id.toString(),
          projectId: project._id.toString(),
          projectName: project.name,
          invitedMethod: invitation.invitedMethod,
          email: invitation.email,
          token: invitation.token,
          permissions: invitation.permissions,
          status: invitation.status,
          expiresAt: invitation.expiresAt,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
