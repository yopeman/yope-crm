import mongoose, { Schema, type Document, type Model } from "mongoose";

export const NOTIFICATION_CODES = [
  "FOLLOWUP_DUE_TODAY",
  "FOLLOWUP_OVERDUE",
  "INVITATION_RECEIVED",
  "INVITATION_ACCEPTED",
] as const;

export type NotificationCode = (typeof NOTIFICATION_CODES)[number] | string;

export interface INotification extends Document {
  _id: mongoose.Types.ObjectId;
  user: mongoose.Types.ObjectId;
  notificationCode: NotificationCode;
  dedupeKey: string | null;
  project: mongoose.Types.ObjectId | null;
  client: mongoose.Types.ObjectId | null;
  title: string;
  body: string;
  isRead: boolean;
  readAt: Date | null;
  targetLink: string;
  telegramStatus: "pending" | "sent" | "failed" | "skipped";
  isSentByTelegram: boolean;
  telegramFailReason: string | null;
  sentAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    notificationCode: { type: String, required: true, trim: true },
    dedupeKey: { type: String, default: null },
    project: { type: Schema.Types.ObjectId, ref: "Project", default: null },
    client: { type: Schema.Types.ObjectId, ref: "Client", default: null },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date, default: null },
    targetLink: { type: String, default: "/notifications", trim: true },
    telegramStatus: {
      type: String,
      enum: ["pending", "sent", "failed", "skipped"],
      default: "pending",
    },
    isSentByTelegram: { type: Boolean, default: false },
    telegramFailReason: { type: String, default: null },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

NotificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });
NotificationSchema.index(
  { user: 1, dedupeKey: 1 },
  {
    unique: true,
    partialFilterExpression: { dedupeKey: { $type: "string" } },
  }
);

export const Notification: Model<INotification> =
  mongoose.models.Notification ||
  mongoose.model<INotification>("Notification", NotificationSchema);
