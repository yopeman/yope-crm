import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  DEFAULT_MEMBER_PERMISSIONS,
  ProjectPermissionsSchema,
  type IProjectPermissions,
} from "./ProjectMember";

export interface IInvitation extends Document {
  _id: mongoose.Types.ObjectId;
  project: mongoose.Types.ObjectId;
  projectOwner: mongoose.Types.ObjectId;
  invitedBy: mongoose.Types.ObjectId;
  invitedMethod: "link" | "direct";
  email: string | null;
  token: string;
  permissions: IProjectPermissions;
  status: "pending" | "accepted" | "revoked" | "expired";
  expiresAt: Date;
  acceptedBy: mongoose.Types.ObjectId | null;
  acceptedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const InvitationSchema = new Schema<IInvitation>(
  {
    project: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    projectOwner: { type: Schema.Types.ObjectId, ref: "User", required: true },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    invitedMethod: {
      type: String,
      enum: ["link", "direct"],
      required: true,
    },
    email: { type: String, lowercase: true, trim: true, default: null },
    token: { type: String, required: true, unique: true },
    permissions: {
      type: ProjectPermissionsSchema,
      required: true,
      default: () => DEFAULT_MEMBER_PERMISSIONS,
    },
    status: {
      type: String,
      enum: ["pending", "accepted", "revoked", "expired"],
      default: "pending",
    },
    expiresAt: { type: Date, required: true },
    acceptedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    acceptedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

InvitationSchema.index({ email: 1, status: 1 });
InvitationSchema.index({ project: 1, status: 1 });

export const Invitation: Model<IInvitation> =
  mongoose.models.Invitation ||
  mongoose.model<IInvitation>("Invitation", InvitationSchema);
