import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { syncClientFromFollowUpLogs } from "@/lib/followup-sync";
import { Client } from "@/models/Client";
import { FollowUpLog } from "@/models/FollowUpLog";
import { createDefaultFunnel, Project } from "@/models/Project";
import { User } from "@/models/User";

describe("followup-sync", () => {
  beforeAll(async () => {
    const uri =
      process.env.MONGODB_TEST_URI || "mongodb://127.0.0.1:27017/yope-crm-test";
    await mongoose.connect(uri);
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Project.deleteMany({}),
      Client.deleteMany({}),
      FollowUpLog.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  it("syncs client stage, lastContactDate, nextStep, and nextFollowUpDate on log create/delete", async () => {
    const user = await User.create({
      name: "Owner",
      email: "sync@test.com",
      passwordHash: "hash",
    });

    const funnel = createDefaultFunnel();
    const project = await Project.create({
      name: "Sync Project",
      funnel,
      createdBy: user._id,
    });

    const stage1 = funnel[0]._id;
    const stage2 = funnel[1]._id;
    const stage3 = funnel[2]._id;

    const client = await Client.create({
      project: project._id,
      name: "Client One",
      currentStageId: stage1,
      createdBy: user._id,
    });

    const log1Date = new Date("2026-12-20T10:00:00Z");
    await FollowUpLog.create({
      project: project._id,
      client: client._id,
      logDate: log1Date,
      previousStageId: stage1,
      stageId: stage2,
      whatHappened: "Called client",
      whatsNext: "Send deck",
      nextFollowUpDate: new Date("2026-12-22T10:00:00Z"),
      loggedBy: user._id,
    });

    const log2Date = new Date("2026-12-23T10:00:00Z");
    const log2 = await FollowUpLog.create({
      project: project._id,
      client: client._id,
      logDate: log2Date,
      previousStageId: stage2,
      stageId: stage3,
      whatHappened: "Sent proposal",
      whatsNext: "Follow up on contract",
      nextFollowUpDate: new Date("2026-12-28T10:00:00Z"),
      loggedBy: user._id,
    });

    await syncClientFromFollowUpLogs(client._id, stage1);
    let updated = await Client.findById(client._id);
    expect(updated?.currentStageId.toString()).toBe(stage3.toString());
    expect(updated?.nextStep).toBe("Follow up on contract");
    expect(updated?.lastContactDate?.toISOString()).toBe(log2Date.toISOString());

    // Soft-delete latest log and resync -> reverts to log1
    log2.deletedAt = new Date();
    await log2.save();
    await syncClientFromFollowUpLogs(client._id, stage1);
    updated = await Client.findById(client._id);
    expect(updated?.currentStageId.toString()).toBe(stage2.toString());
    expect(updated?.nextStep).toBe("Send deck");
  });
});
