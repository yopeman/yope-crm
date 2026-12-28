import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  normalizeClientFieldGroups,
  normalizeClientSchemaDefinitions,
} from "@/lib/client-schema";
import { connectDB } from "@/lib/db";
import { requireAuthUser, zodErrorResponse } from "@/lib/http-helpers";
import { handleApiError, requireProjectPermission } from "@/lib/permissions";
import { Invitation } from "@/models/Invitation";
import { CLIENT_FIELD_TYPES } from "@/models/Project";
import { ProjectMember } from "@/models/ProjectMember";

const groupSchema = z.object({
  key: z.string().optional(),
  label: z.string().trim().min(1, "Group label is required"),
  order: z.number().optional(),
});

const fieldSchema = z.object({
  key: z.string().optional(),
  label: z.string().trim().min(1),
  type: z.enum(CLIENT_FIELD_TYPES),
  group: z.string().optional(),
  defaultValue: z.unknown().optional(),
  min: z.number().nullable().optional(),
  max: z.number().nullable().optional(),
  isRequired: z.boolean().optional(),
  options: z.array(z.string()).optional(),
  order: z.number().optional(),
  showInList: z.boolean().optional(),
});

const stageSchema = z.object({
  id: z.string().optional(),
  _id: z.string().optional(),
  label: z.string().trim().min(1, "Stage label is required"),
  description: z.string().optional(),
  color: z.string().optional(),
  order: z.number().optional(),
  isFinal: z.boolean().optional(),
});

const updateProjectSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  status: z.enum(["active", "archived"]).optional(),
  clientInformationGroups: z.array(groupSchema).optional(),
  clientInformationSchema: z.array(fieldSchema).optional(),
  funnel: z.array(stageSchema).min(1, "At least one funnel stage is required").optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { projectId } = await context.params;
    await connectDB();

    const { project, isOwner, permissions } = await requireProjectPermission(
      projectId,
      user._id.toString(),
      "project",
      "view"
    );

    const [members, pendingInvitations] = await Promise.all([
      ProjectMember.find({ project: project._id, status: "active" })
        .populate("user", "name email")
        .sort({ role: 1, createdAt: 1 }),
      permissions.project.edit
        ? Invitation.find({ project: project._id, status: "pending" }).sort({
            createdAt: -1,
          })
        : Promise.resolve([]),
    ]);

    return NextResponse.json({
      project: {
        id: project._id.toString(),
        name: project.name,
        description: project.description,
        status: project.status,
        createdBy: project.createdBy.toString(),
        isOwner,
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
            description: s.description || "",
            color: s.color || "#ea580c",
            order: s.order,
            isFinal: Boolean(s.isFinal),
          })),
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      },
      members: members.map((m) => {
        const u = m.user as unknown as {
          _id?: { toString(): string };
          name?: string;
          email?: string;
        } | null;
        return {
          id: m._id.toString(),
          userId: u?._id?.toString() || "",
          name: u?.name || "Member",
          email: u?.email || "",
          role: m.role,
          permissions: m.permissions,
          createdAt: m.createdAt,
        };
      }),
      pendingInvitations: pendingInvitations.map((inv) => ({
        id: inv._id.toString(),
        invitedMethod: inv.invitedMethod,
        email: inv.email,
        token: inv.token,
        permissions: inv.permissions,
        expiresAt: inv.expiresAt,
        createdAt: inv.createdAt,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { projectId } = await context.params;
    const body = await req.json();
    const parsed = updateProjectSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error.issues);
    }

    await connectDB();
    const { project, isOwner, permissions } = await requireProjectPermission(
      projectId,
      user._id.toString(),
      "project",
      "edit"
    );

    if (parsed.data.name !== undefined) {
      project.name = parsed.data.name;
    }
    if (parsed.data.description !== undefined) {
      project.description = parsed.data.description;
    }
    if (parsed.data.status !== undefined) {
      project.status = parsed.data.status;
    }

    if (parsed.data.clientInformationGroups !== undefined) {
      const { groups, error: groupError } = normalizeClientFieldGroups(
        parsed.data.clientInformationGroups
      );
      if (groupError) {
        return NextResponse.json({ error: groupError }, { status: 400 });
      }
      project.clientInformationGroups = groups;
    }

    if (parsed.data.clientInformationSchema !== undefined) {
      const { fields, error } = normalizeClientSchemaDefinitions(
        parsed.data.clientInformationSchema
      );
      if (error) {
        return NextResponse.json({ error }, { status: 400 });
      }
      project.clientInformationSchema = fields;
    }

    if (parsed.data.funnel !== undefined) {
      const existingIds = new Set(project.funnel.map((s) => s._id.toString()));
      project.funnel = parsed.data.funnel.map((s, idx) => {
        const candidateId = s.id || s._id;
        const preserveId =
          candidateId &&
          mongoose.isValidObjectId(candidateId) &&
          existingIds.has(candidateId)
            ? new mongoose.Types.ObjectId(candidateId)
            : new mongoose.Types.ObjectId();

        return {
          _id: preserveId,
          label: s.label,
          description: s.description || "",
          color: s.color || "#ea580c",
          order: typeof s.order === "number" ? s.order : idx + 1,
          isFinal: Boolean(s.isFinal),
        };
      });
    }

    await project.save();

    return NextResponse.json({
      project: {
        id: project._id.toString(),
        name: project.name,
        description: project.description,
        status: project.status,
        isOwner,
        permissions,
        clientInformationGroups: [...(project.clientInformationGroups || [])].sort(
          (a, b) => a.order - b.order
        ),
        clientInformationSchema: project.clientInformationSchema,
        funnel: [...project.funnel]
          .sort((a, b) => a.order - b.order)
          .map((s) => ({
            id: s._id.toString(),
            label: s.label,
            description: s.description || "",
            color: s.color || "#ea580c",
            order: s.order,
            isFinal: Boolean(s.isFinal),
          })),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const user = await requireAuthUser();
    const { projectId } = await context.params;
    await connectDB();

    const { project } = await requireProjectPermission(
      projectId,
      user._id.toString(),
      "project",
      "delete"
    );

    project.deletedAt = new Date();
    await project.save();

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
