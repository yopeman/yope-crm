import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IClient extends Document {
  _id: mongoose.Types.ObjectId;
  project: mongoose.Types.ObjectId;
  name: string;
  information: Record<string, unknown>;
  currentStageId: mongoose.Types.ObjectId;
  lastContactDate: Date | null;
  nextStep: string | null;
  nextFollowUpDate: Date | null;
  assignedTo: mongoose.Types.ObjectId | null;
  createdBy: mongoose.Types.ObjectId;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ClientSchema = new Schema<IClient>(
  {
    project: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    name: { type: String, required: true, trim: true },
    information: { type: Schema.Types.Mixed, default: {} },
    currentStageId: { type: Schema.Types.ObjectId, required: true },
    lastContactDate: { type: Date, default: null },
    nextStep: { type: String, default: null, trim: true },
    nextFollowUpDate: { type: Date, default: null },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User", default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

ClientSchema.index({ project: 1, deletedAt: 1, nextFollowUpDate: 1 });
ClientSchema.index({ project: 1, deletedAt: 1, currentStageId: 1 });

export const Client: Model<IClient> =
  mongoose.models.Client || mongoose.model<IClient>("Client", ClientSchema);
