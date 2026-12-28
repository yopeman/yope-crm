import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  CLIENT_FIELD_TYPES,
  type ClientFieldType,
  type IClientFieldGroup,
  type IClientFieldSchema,
} from "@/lib/types";

export {
  CLIENT_FIELD_TYPES,
  type ClientFieldType,
  type IClientFieldGroup,
  type IClientFieldSchema,
};

export interface IFunnelStage {
  _id: mongoose.Types.ObjectId;
  label: string;
  description?: string;
  color?: string;
  order: number;
  isFinal: boolean;
}

export interface IProject extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  description: string;
  clientInformationGroups: IClientFieldGroup[];
  clientInformationSchema: IClientFieldSchema[];
  funnel: IFunnelStage[];
  createdBy: mongoose.Types.ObjectId;
  status: "active" | "archived";
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ClientFieldGroupSchema = new Schema<IClientFieldGroup>(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const ClientFieldSchema = new Schema<IClientFieldSchema>(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    type: { type: String, enum: CLIENT_FIELD_TYPES, required: true },
    group: { type: String, default: "", trim: true },
    defaultValue: { type: Schema.Types.Mixed, default: undefined },
    min: { type: Number, default: null },
    max: { type: Number, default: null },
    isRequired: { type: Boolean, default: false },
    options: { type: [String], default: [] },
    order: { type: Number, default: 0 },
    showInList: { type: Boolean, default: false },
  },
  { _id: false }
);

const FunnelStageSchema = new Schema<IFunnelStage>(
  {
    label: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    color: { type: String, default: "#ea580c", trim: true },
    order: { type: Number, required: true, default: 0 },
    isFinal: { type: Boolean, default: false },
  },
  { _id: true }
);

const ProjectSchema = new Schema<IProject>(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    clientInformationGroups: { type: [ClientFieldGroupSchema], default: [] },
    clientInformationSchema: { type: [ClientFieldSchema], default: [] },
    funnel: { type: [FunnelStageSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: ["active", "archived"],
      default: "active",
    },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

ProjectSchema.index({ createdBy: 1, deletedAt: 1 });

export function createDefaultFunnel(): Array<Omit<IFunnelStage, "_id"> & { _id: mongoose.Types.ObjectId }> {
  return [
    {
      _id: new mongoose.Types.ObjectId(),
      label: "New Lead",
      description: "Potential client added to the project",
      color: "#ea580c",
      order: 1,
      isFinal: false,
    },
    {
      _id: new mongoose.Types.ObjectId(),
      label: "Contacted",
      description: "Initial outreach completed",
      color: "#d97706",
      order: 2,
      isFinal: false,
    },
    {
      _id: new mongoose.Types.ObjectId(),
      label: "Proposal Sent",
      description: "Waiting on decision or feedback",
      color: "#2563eb",
      order: 3,
      isFinal: false,
    },
    {
      _id: new mongoose.Types.ObjectId(),
      label: "Won",
      description: "Client confirmed and closed",
      color: "#16a34a",
      order: 4,
      isFinal: true,
    },
    {
      _id: new mongoose.Types.ObjectId(),
      label: "Lost",
      description: "Opportunity closed without deal",
      color: "#64748b",
      order: 5,
      isFinal: true,
    },
  ];
}

export const Project: Model<IProject> =
  mongoose.models.Project || mongoose.model<IProject>("Project", ProjectSchema);
