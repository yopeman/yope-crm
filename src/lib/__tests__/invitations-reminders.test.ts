import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { acceptInvitationByToken } from "@/lib/invitations";
import { generateFollowUpReminders } from "@/lib/reminders";
import { Client } from "@/models/Client";
import { Invitation } from "@/models/Invitation";
import { Notification } from "@/models/Notification";
import { createDefaultFunnel, Project } from "@/models/Project";
import { DEFAULT_MEMBER_PERMISSIONS, ProjectMember } from "@/models/ProjectMember";
import { User } from "@/models/User";

describe("invitations and reminders", () => {
  beforeAll(async () => {
    const uri =
      process.env.MONGODB_TEST_URI || "mongodb://127.0.0.1:27017/yope-crm-test";
    await mongoose.connect(uri);
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Project.deleteMany({}),
      ProjectMember.deleteMany({}),
      Invitation.deleteMany({}),
      Client.deleteMany({}),
      Notification.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  it("accepts invitations into ProjectMembers and enforces direct email match", async () => {
    const owner = await User.create({
      name: "Owner",
      email: "owner@example.com",
      passwordHash: "hash",
    });
    const invitee = await User.create({
      name: "Invitee",
      email: "invitee@example.com",
      passwordHash: "hash",
    });
    const wrongUser = await User.create({
      name: "Wrong",
      email: "wrong@example.com",
      passwordHash: "hash",
    });

    const project = await Project.create({
      name: "Collab CRM",
      funnel: createDefaultFunnel(),
      createdBy: owner._id,
    });

    const inv = await Invitation.create({
      project: project._id,
      projectOwner: owner._id,
      invitedBy: owner._id,
      invitedMethod: "direct",
      email: "invitee@example.com",
      token: "tok-direct-123",
      permissions: DEFAULT_MEMBER_PERMISSIONS,
      status: "pending",
      expiresAt: new Date(Date.now() + 86400000),
    });

    await expect(
      acceptInvitationByToken(inv.token, wrongUser)
    ).rejects.toThrow("sent to invitee@example.com");

    const accepted = await acceptInvitationByToken(inv.token, invitee);
    expect(accepted.alreadyAccepted).toBe(false);

    const member = await ProjectMember.findOne({
      project: project._id,
      user: invitee._id,
      status: "active",
    });
    expect(member).not.toBeNull();
    expect(member?.permissions.client.edit).toBe(true);
  });

  it("generates deduplicated due-today & overdue reminders while skipping final stages", async () => {
    const owner = await User.create({
      name: "Owner",
      email: "rem@example.com",
      passwordHash: "hash",
      timezone: "UTC",
    });

    const funnel = createDefaultFunnel();
    const activeStage = funnel[0]._id;
    const finalStage = funnel.find((s) => s.isFinal)!._id;

    const project = await Project.create({
      name: "Reminders Project",
      funnel,
      createdBy: owner._id,
    });

    const now = new Date("2026-12-23T12:00:00Z");

    await Client.create([
      {
        project: project._id,
        name: "Due Today Client",
        currentStageId: activeStage,
        nextFollowUpDate: new Date("2026-12-23T09:00:00Z"),
        createdBy: owner._id,
      },
      {
        project: project._id,
        name: "Overdue Client",
        currentStageId: activeStage,
        nextFollowUpDate: new Date("2026-12-21T09:00:00Z"),
        createdBy: owner._id,
      },
      {
        project: project._id,
        name: "Closed Won Client",
        currentStageId: finalStage,
        nextFollowUpDate: new Date("2026-12-20T09:00:00Z"),
        createdBy: owner._id,
      },
    ]);

    const firstRun = await generateFollowUpReminders(now);
    expect(firstRun.createdCount).toBe(2);
    expect(firstRun.skippedDuplicates).toBe(0);

    const secondRun = await generateFollowUpReminders(now);
    expect(secondRun.createdCount).toBe(0);
    expect(secondRun.skippedDuplicates).toBe(2);
  });
});
