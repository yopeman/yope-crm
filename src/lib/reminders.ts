import { Client } from "@/models/Client";
import { Project } from "@/models/Project";
import { ProjectMember } from "@/models/ProjectMember";
import { User } from "@/models/User";
import { createAndDispatchNotification } from "@/lib/telegram";

export function getDateKeyInTimezone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  }
}

export async function generateFollowUpReminders(now = new Date()) {
  const projects = await Project.find({
    deletedAt: null,
    status: "active",
  });

  let createdCount = 0;
  let skippedDuplicates = 0;

  for (const project of projects) {
    const finalStageIds = new Set(
      project.funnel.filter((s) => s.isFinal).map((s) => s._id.toString())
    );

    const clients = await Client.find({
      project: project._id,
      deletedAt: null,
      nextFollowUpDate: { $ne: null },
    });

    const activeClients = clients.filter(
      (c) => !finalStageIds.has(c.currentStageId.toString())
    );
    if (activeClients.length === 0) continue;

    const members = await ProjectMember.find({
      project: project._id,
      status: "active",
    });

    const recipientIds = new Set<string>([project.createdBy.toString()]);
    for (const m of members) {
      if (m.permissions?.client?.view) {
        recipientIds.add(m.user.toString());
      }
    }

    const recipients = await User.find({
      _id: { $in: Array.from(recipientIds) },
      deletedAt: null,
      status: "active",
    });

    for (const user of recipients) {
      const todayKey = getDateKeyInTimezone(now, user.timezone || "UTC");

      for (const client of activeClients) {
        if (!client.nextFollowUpDate) continue;
        const dueKey = getDateKeyInTimezone(
          client.nextFollowUpDate,
          user.timezone || "UTC"
        );

        let code: "FOLLOWUP_DUE_TODAY" | "FOLLOWUP_OVERDUE" | null = null;
        if (dueKey === todayKey) {
          code = "FOLLOWUP_DUE_TODAY";
        } else if (dueKey < todayKey) {
          code = "FOLLOWUP_OVERDUE";
        }

        if (!code) continue;

        const dedupeKey = `${code}:${client._id.toString()}:${todayKey}`;
        const title =
          code === "FOLLOWUP_DUE_TODAY"
            ? `Follow-up due today: ${client.name}`
            : `Overdue follow-up: ${client.name}`;
        const body = client.nextStep
          ? `${project.name} — Next step: ${client.nextStep}`
          : `${project.name} — Follow-up scheduled for ${dueKey}`;

        const created = await createAndDispatchNotification({
          userId: user._id,
          notificationCode: code,
          dedupeKey,
          projectId: project._id,
          clientId: client._id,
          title,
          body,
          targetLink: `/projects/${project._id.toString()}/clients/${client._id.toString()}/followup-logs`,
        });

        if (created) {
          createdCount++;
        } else {
          skippedDuplicates++;
        }
      }
    }
  }

  return { createdCount, skippedDuplicates };
}
