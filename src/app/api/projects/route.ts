import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  normalizeClientFieldGroups,
  normalizeClientSchemaDefinitions,
} from "@/lib/client-schema";
import { connectDB } from "@/lib/db";
import { requireAuthUser, zodErrorResponse } from "@/lib/http-helpers";
import {
  getAccessibleProjectsForUser,
  handleApiError,
} from "@/lib/permissions";
import { Client } from "@/models/Client";
import {
  CLIENT_FIELD_TYPES,
  createDefaultFunnel,
  Project,
} from "@/models/Project";
import { OWNER_PERMISSIONS, ProjectMember } from "@/models/ProjectMember";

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

const funnelStageInputSchema = z.object({
  _id: z.string().optional(),
  label: z.string().trim().min(1, "Stage label is required"),
  description: z.string().optional(),
  color: z.string().optional(),
  order: z.number().optional(),
  isFinal: z.boolean().optional(),
});

const createProjectSchema = z.object({
  name: z.string().trim().min(1, "Project name is required").max(120),
  description: z.string().trim().max(500).optional(),
  clientInformationGroups: z.array(groupSchema).optional(),
  clientInformationSchema: z.array(fieldSchema).optional(),
  funnel: z.array(funnelStageInputSchema).optional(),
});

export async function GET() {
  try {
    const user = await requireAuthUser();
    await connectDB();

    const { ownedProjects, invitedProjects, membershipByProjectId } =
      await getAccessibleProjectsForUser(user._id.toString());

    const allIds = [...ownedProjects, ...invitedProjects].map((p) => p._id);
    const clientCounts = allIds.length
      ? await Client.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
          { $match: { project: { $in: allIds }, deletedAt: null } },
          { $group: { _id: "$project", count: { $sum: 1 } } },
        ])
      : [];

    const countMap = new Map(
      clientCounts.map((c) => [c._id.toString(), c.count])
    );

    const serialize = (p: (typeof ownedProjects)[number], isOwner: boolean) => {
      const m = membershipByProjectId.get(p._id.toString());
      return {
        id: p._id.toString(),
        name: p.name,
        description: p.description,
        status: p.status,
        isOwner,
        permissions: isOwner ? OWNER_PERMISSIONS : m?.permissions,
        clientCount: countMap.get(p._id.toString()) ?? 0,
        stageCount: p.funnel.length,
        fieldCount: p.clientInformationSchema.length,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      };
    };

    return NextResponse.json({
      ownedProjects: ownedProjects.map((p) => serialize(p, true)),
      invitedProjects: invitedProjects.map((p) => serialize(p, false)),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser();
    const body = await req.json();
    const parsed = createProjectSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error.issues);
    }

    const { groups, error: groupError } = normalizeClientFieldGroups(
      parsed.data.clientInformationGroups ?? []
    );
    if (groupError) {
      return NextResponse.json({ error: groupError }, { status: 400 });
    }

    const { fields, error } = normalizeClientSchemaDefinitions(
      parsed.data.clientInformationSchema ?? []
    );
    if (error) {
      return NextResponse.json({ error }, { status: 400 });
    }

    const funnel =
      parsed.data.funnel && parsed.data.funnel.length > 0
        ? parsed.data.funnel.map((s, idx) => ({
            _id: new mongoose.Types.ObjectId(),
            label: s.label,
            description: s.description || "",
            color: s.color || "#ea580c",
            order: typeof s.order === "number" ? s.order : idx + 1,
            isFinal: Boolean(s.isFinal),
          }))
        : createDefaultFunnel();

    await connectDB();

    const project = await Project.create({
      name: parsed.data.name,
      description: parsed.data.description || "",
      clientInformationGroups: groups,
      clientInformationSchema: fields,
      funnel,
      createdBy: user._id,
      status: "active",
    });

    await ProjectMember.create({
      project: project._id,
      user: user._id,
      role: "owner",
      permissions: OWNER_PERMISSIONS,
      status: "active",
    });

    return NextResponse.json(
      {
        project: {
          id: project._id.toString(),
          name: project.name,
          description: project.description,
          status: project.status,
          funnel: project.funnel.map((s) => ({
            id: s._id.toString(),
            label: s.label,
            description: s.description,
            color: s.color,
            order: s.order,
            isFinal: s.isFinal,
          })),
          clientInformationGroups: project.clientInformationGroups,
          clientInformationSchema: project.clientInformationSchema,
          isOwner: true,
          permissions: OWNER_PERMISSIONS,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
