import { NextResponse } from "next/server";
import { requireAuthUser } from "@/lib/http-helpers";
import {
  getAccessibleProjectsForUser,
  handleApiError,
} from "@/lib/permissions";
import { Client } from "@/models/Client";
import { FollowUpLog } from "@/models/FollowUpLog";

export async function GET() {
  try {
    const user = await requireAuthUser();
    const { ownedProjects, invitedProjects, membershipByProjectId } =
      await getAccessibleProjectsForUser(user._id.toString());

    const allProjects = [...ownedProjects, ...invitedProjects];
    const projectMap = new Map(
      allProjects.map((p) => [p._id.toString(), p])
    );

    const clientViewableProjectIds = [
      ...ownedProjects.map((p) => p._id),
      ...invitedProjects
        .filter((p) => {
          const m = membershipByProjectId.get(p._id.toString());
          return m?.permissions?.client?.view;
        })
        .map((p) => p._id),
    ];

    const logViewableProjectIds = [
      ...ownedProjects.map((p) => p._id),
      ...invitedProjects
        .filter((p) => {
          const m = membershipByProjectId.get(p._id.toString());
          return m?.permissions?.followupLog?.view;
        })
        .map((p) => p._id),
    ];

    const [clients, recentLogs] = await Promise.all([
      clientViewableProjectIds.length
        ? Client.find({
            project: { $in: clientViewableProjectIds },
            deletedAt: null,
          })
            .sort({ nextFollowUpDate: 1, updatedAt: -1 })
            .limit(50)
        : Promise.resolve([]),
      logViewableProjectIds.length
        ? FollowUpLog.find({
            project: { $in: logViewableProjectIds },
            deletedAt: null,
          })
            .populate("loggedBy", "name email")
            .populate("client", "name")
            .sort({ logDate: -1, createdAt: -1 })
            .limit(20)
        : Promise.resolve([]),
    ]);

    const formatProject = (p: (typeof allProjects)[number], isOwner: boolean) => ({
      id: p._id.toString(),
      name: p.name,
      description: p.description,
      status: p.status,
      isOwner,
      stageCount: p.funnel.length,
      updatedAt: p.updatedAt,
    });

    const formattedClients = clients.map((c) => {
      const proj = projectMap.get(c.project.toString());
      const stage = proj?.funnel.find(
        (s) => s._id.toString() === c.currentStageId.toString()
      );
      return {
        id: c._id.toString(),
        projectId: c.project.toString(),
        projectName: proj?.name || "Unknown Project",
        name: c.name,
        stageLabel: stage?.label || "Unknown",
        stageColor: stage?.color || "#ea580c",
        isFinalStage: Boolean(stage?.isFinal),
        lastContactDate: c.lastContactDate,
        nextStep: c.nextStep,
        nextFollowUpDate: c.nextFollowUpDate,
      };
    });

    const formattedLogs = recentLogs.map((l) => {
      const proj = projectMap.get(l.project.toString());
      const stage = proj?.funnel.find(
        (s) => s._id.toString() === l.stageId.toString()
      );
      const clientObj = l.client as unknown as { _id: { toString(): string }; name?: string } | null;
      const loggedByObj = l.loggedBy as unknown as { name?: string } | null;
      return {
        id: l._id.toString(),
        projectId: l.project.toString(),
        projectName: proj?.name || "Unknown Project",
        clientId: clientObj?._id?.toString() || "",
        clientName: clientObj?.name || "Client",
        logDate: l.logDate,
        stageLabel: stage?.label || "Stage",
        whatHappened: l.whatHappened,
        whatsNext: l.whatsNext,
        nextFollowUpDate: l.nextFollowUpDate,
        loggedByName: loggedByObj?.name || "Team Member",
      };
    });

    return NextResponse.json({
      ownedProjects: ownedProjects.map((p) => formatProject(p, true)),
      invitedProjects: invitedProjects.map((p) => formatProject(p, false)),
      clients: formattedClients,
      recentLogs: formattedLogs,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
