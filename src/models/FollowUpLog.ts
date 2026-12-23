import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IFollowUpLog extends Document {
  _id: mongoose.Types.ObjectId;
  project: mongoose.Types.ObjectId;
  client: mongoose.Types.ObjectId;
  logDate: Date;
  previousStageId: mongoose.Types.ObjectId | null;
  stageId: mongoose.Types.ObjectId;
  whatsPlan: string;
  whatHappened: string;
  whatsNext: string;
  nextFollowUpDate: Date | null;
  loggedBy: mongoose.Types.ObjectId;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const FollowUpLogSchema = new Schema<IFollowUpLog>(
  {
    project: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    client: { type: Schema.Types.ObjectId, ref: "Client", required: true },
    logDate: { type: Date, required: true, default: Date.now },
    previousStageId: { type: Schema.Types.ObjectId, default: null },
    stageId: { type: Schema.Types.ObjectId, required: true },
    whatsPlan: { type: String, default: "", trim: true },
    whatHappened: { type: String, default: "", trim: true },
    whatsNext: { type: String, default: "", trim: true },
    nextFollowUpDate: { type: Date, default: null },
    loggedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

FollowUpLogSchema.index({ client: 1, deletedAt: 1, logDate: -1 });
FollowUpLogSchema.index({ project: 1, deletedAt: 1, logDate: -1 });

export const FollowUpLog: Model<IFollowUpLog> =
  mongoose.models.FollowUpLog ||
  mongoose.model<IFollowUpLog>("FollowUpLog", FollowUpLogSchema);
