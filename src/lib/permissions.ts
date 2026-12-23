import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { Project, type IProject } from "@/models/Project";
import {
  OWNER_PERMISSIONS,
  ProjectMember,
  type IProjectMember,
  type IProjectPermissions,
} from "@/models/ProjectMember";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function handleApiError(error: unknown) {
  if (error instanceof HttpError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error("API error:", error);
  return NextResponse.json(
    { error: "Internal server error" },
    { status: 500 }
  );
}

export type PermissionResource = keyof IProjectPermissions;
export type PermissionAction = "view" | "edit" | "delete";

export interface ProjectAccessResult {
  project: IProject;
  isOwner: boolean;
  permissions: IProjectPermissions;
  member: IProjectMember | null;
}

export async function getProjectAccess(
  projectId: string,
  userId: string
): Promise<ProjectAccessResult | null> {
  if (!mongoose.isValidObjectId(projectId) || !mongoose.isValidObjectId(userId)) {
    return null;
  }

  const project = await Project.findOne({ _id: projectId, deletedAt: null });
  if (!project) return null;

  const isOwner = project.createdBy.toString() === userId.toString();
  if (isOwner) {
    return {
      project,
      isOwner: true,
      permissions: OWNER_PERMISSIONS,
      member: null,
    };
  }

  const member = await ProjectMember.findOne({
    project: project._id,
    user: userId,
    status: "active",
  });

  if (!member) return null;

  return {
    project,
    isOwner: false,
    permissions: member.permissions,
    member,
  };
}

export async function requireProjectPermission(
  projectId: string,
  userId: string,
  resource: PermissionResource,
  action: PermissionAction
): Promise<ProjectAccessResult> {
  if (!mongoose.isValidObjectId(projectId)) {
    throw new HttpError(400, "Invalid project ID");
  }

  const project = await Project.findOne({ _id: projectId, deletedAt: null });
  if (!project) {
    throw new HttpError(404, "Project not found");
  }

  const isOwner = project.createdBy.toString() === userId.toString();
  if (isOwner) {
    return {
      project,
      isOwner: true,
      permissions: OWNER_PERMISSIONS,
      member: null,
    };
  }

  const member = await ProjectMember.findOne({
    project: project._id,
    user: userId,
    status: "active",
  });

  if (!member) {
    throw new HttpError(403, "You do not have access to this project");
  }

  if (!member.permissions?.[resource]?.[action]) {
    throw new HttpError(
      403,
      `Missing permission: ${resource}.${action}`
    );
  }

  return {
    project,
    isOwner: false,
    permissions: member.permissions,
    member,
  };
}

export async function getAccessibleProjectsForUser(userId: string) {
  const ownedProjects = await Project.find({
    createdBy: userId,
    deletedAt: null,
  }).sort({ updatedAt: -1 });

  const memberships = await ProjectMember.find({
    user: userId,
    status: "active",
  });

  const ownedIds = new Set(ownedProjects.map((p) => p._id.toString()));
  const invitedMembershipIds = memberships
    .filter((m) => !ownedIds.has(m.project.toString()) && m.permissions.project.view)
    .map((m) => m.project);

  const invitedProjects = invitedMembershipIds.length
    ? await Project.find({
        _id: { $in: invitedMembershipIds },
        deletedAt: null,
      }).sort({ updatedAt: -1 })
    : [];

  const membershipByProjectId = new Map<string, IProjectMember>();
  for (const m of memberships) {
    membershipByProjectId.set(m.project.toString(), m);
  }

  return {
    ownedProjects,
    invitedProjects,
    membershipByProjectId,
  };
}
