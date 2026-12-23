import mongoose, { type ClientSession } from "mongoose";
import { Client } from "@/models/Client";
import { FollowUpLog } from "@/models/FollowUpLog";

async function runSync(
  clientId: string | mongoose.Types.ObjectId,
  fallbackStageId?: string | mongoose.Types.ObjectId,
  session?: ClientSession
) {
  const query = FollowUpLog.findOne({
    client: clientId,
    deletedAt: null,
  }).sort({ logDate: -1, createdAt: -1 });

  if (session) query.session(session);
  const latestLog = await query;

  const updateFields: Record<string, unknown> = latestLog
    ? {
        currentStageId: latestLog.stageId,
        lastContactDate: latestLog.logDate,
        nextStep: latestLog.whatsNext || null,
        nextFollowUpDate: latestLog.nextFollowUpDate ?? null,
      }
    : {
        lastContactDate: null,
        nextStep: null,
        nextFollowUpDate: null,
        ...(fallbackStageId ? { currentStageId: fallbackStageId } : {}),
      };

  const clientUpdate = Client.findOneAndUpdate(
    { _id: clientId, deletedAt: null },
    { $set: updateFields },
    { new: true }
  );

  if (session) clientUpdate.session(session);
  return clientUpdate;
}

export async function syncClientFromFollowUpLogs(
  clientId: string | mongoose.Types.ObjectId,
  fallbackStageId?: string | mongoose.Types.ObjectId
) {
  const session = await mongoose.startSession();
  try {
    let result = null;
    await session.withTransaction(async () => {
      result = await runSync(clientId, fallbackStageId, session);
    });
    return result;
  } catch (err: unknown) {
    // Standalone MongoDB instances without a replica set throw code 20 / IllegalOperation
    const message = err instanceof Error ? err.message : "";
    const code = (err as { code?: number })?.code;
    if (
      code === 20 ||
      message.includes("Transaction numbers are only allowed on a replica set")
    ) {
      return runSync(clientId, fallbackStageId);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}
