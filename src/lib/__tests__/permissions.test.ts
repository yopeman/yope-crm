import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { HttpError, requireProjectPermission } from "@/lib/permissions";
import { createDefaultFunnel, Project } from "@/models/Project";
import { ProjectMember } from "@/models/ProjectMember";
import { User } from "@/models/User";

describe("permissions", () => {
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
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  it("enforces owner full access and granular member permissions", async () => {
    const owner = await User.create({
      name: "Owner",
      email: "owner@test.com",
      passwordHash: "hash",
    });
    const memberUser = await User.create({
      name: "Member",
      email: "member@test.com",
      passwordHash: "hash",
    });
    const outsider = await User.create({
      name: "Outsider",
      email: "outsider@test.com",
      passwordHash: "hash",
    });

    const project = await Project.create({
      name: "Alpha CRM",
      funnel: createDefaultFunnel(),
      createdBy: owner._id,
    });

    await ProjectMember.create({
      project: project._id,
      user: memberUser._id,
      role: "member",
      permissions: {
        project: { view: true, edit: false, delete: false },
        client: { view: true, edit: true, delete: false },
        followupLog: { view: true, edit: false, delete: false },
      },
      status: "active",
    });

    const ownerAccess = await requireProjectPermission(
      project._id.toString(),
      owner._id.toString(),
      "project",
      "delete"
    );
    expect(ownerAccess.isOwner).toBe(true);

    const memberClientEdit = await requireProjectPermission(
      project._id.toString(),
      memberUser._id.toString(),
      "client",
      "edit"
    );
    expect(memberClientEdit.isOwner).toBe(false);

    await expect(
      requireProjectPermission(
        project._id.toString(),
        memberUser._id.toString(),
        "client",
        "delete"
      )
    ).rejects.toBeInstanceOf(HttpError);

    await expect(
      requireProjectPermission(
        project._id.toString(),
        outsider._id.toString(),
        "project",
        "view"
      )
    ).rejects.toThrow("You do not have access");
  });
});
