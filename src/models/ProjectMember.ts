import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { IProjectPermissions, IResourcePermission } from "@/lib/types";

export type { IProjectPermissions, IResourcePermission };

export interface IProjectMember extends Document {
  _id: mongoose.Types.ObjectId;
  project: mongoose.Types.ObjectId;
  user: mongoose.Types.ObjectId;
  role: "owner" | "member";
  permissions: IProjectPermissions;
  invitedBy: mongoose.Types.ObjectId | null;
  invitation: mongoose.Types.ObjectId | null;
  status: "active" | "removed";
  createdAt: Date;
  updatedAt: Date;
}

export const OWNER_PERMISSIONS: IProjectPermissions = {
  project: { view: true, edit: true, delete: true },
  client: { view: true, edit: true, delete: true },
  followupLog: { view: true, edit: true, delete: true },
};

export const DEFAULT_MEMBER_PERMISSIONS: IProjectPermissions = {
  project: { view: true, edit: false, delete: false },
  client: { view: true, edit: true, delete: false },
  followupLog: { view: true, edit: true, delete: false },
};

export const ResourcePermissionSchema = new Schema<IResourcePermission>(
  {
    view: { type: Boolean, default: true },
    edit: { type: Boolean, default: false },
    delete: { type: Boolean, default: false },
  },
  { _id: false }
);

export const ProjectPermissionsSchema = new Schema<IProjectPermissions>(
  {
    project: { type: ResourcePermissionSchema, required: true },
    client: { type: ResourcePermissionSchema, required: true },
    followupLog: { type: ResourcePermissionSchema, required: true },
  },
  { _id: false }
);

const ProjectMemberSchema = new Schema<IProjectMember>(
  {
    project: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["owner", "member"], default: "member" },
    permissions: {
      type: ProjectPermissionsSchema,
      required: true,
      default: () => DEFAULT_MEMBER_PERMISSIONS,
    },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    invitation: { type: Schema.Types.ObjectId, ref: "Invitation", default: null },
    status: { type: String, enum: ["active", "removed"], default: "active" },
  },
  { timestamps: true }
);

ProjectMemberSchema.index({ project: 1, user: 1 }, { unique: true });
ProjectMemberSchema.index({ user: 1, status: 1 });

export const ProjectMember: Model<IProjectMember> =
  mongoose.models.ProjectMember ||
  mongoose.model<IProjectMember>("ProjectMember", ProjectMemberSchema);
