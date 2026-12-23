import { Invitation } from "@/models/Invitation";
import { Project } from "@/models/Project";
import { ProjectMember } from "@/models/ProjectMember";
import { User, type IUser } from "@/models/User";
import { createAndDispatchNotification } from "@/lib/telegram";
import { HttpError } from "@/lib/permissions";

export async function acceptInvitationByToken(token: string, user: IUser) {
  const invitation = await Invitation.findOne({ token: token.trim() });
  if (!invitation) {
    throw new HttpError(404, "Invitation not found");
  }

  if (invitation.status === "revoked") {
    throw new HttpError(400, "This invitation has been revoked");
  }

  if (invitation.status === "accepted") {
    if (invitation.acceptedBy?.toString() === user._id.toString()) {
      return { invitation, alreadyAccepted: true };
    }
    throw new HttpError(400, "This invitation has already been used");
  }

  if (invitation.expiresAt.getTime() < Date.now()) {
    invitation.status = "expired";
    await invitation.save();
    throw new HttpError(400, "This invitation has expired");
  }

  if (
    invitation.invitedMethod === "direct" &&
    invitation.email &&
    invitation.email.toLowerCase() !== user.email.toLowerCase()
  ) {
    throw new HttpError(
      403,
      `This invitation was sent to ${invitation.email}. Please sign in with that email.`
    );
  }

  const project = await Project.findOne({
    _id: invitation.project,
    deletedAt: null,
  });

  if (!project) {
    throw new HttpError(404, "The invited project no longer exists");
  }

  const isOwner = project.createdBy.toString() === user._id.toString();
  if (!isOwner) {
    await ProjectMember.findOneAndUpdate(
      { project: project._id, user: user._id },
      {
        $set: {
          role: "member",
          permissions: invitation.permissions,
          invitedBy: invitation.invitedBy,
          invitation: invitation._id,
          status: "active",
        },
      },
      { upsert: true, new: true }
    );
  }

  invitation.status = "accepted";
  invitation.acceptedBy = user._id;
  invitation.acceptedAt = new Date();
  await invitation.save();

  const owner = await User.findById(invitation.projectOwner);
  if (owner && owner._id.toString() !== user._id.toString()) {
    await createAndDispatchNotification({
      userId: owner._id,
      notificationCode: "INVITATION_ACCEPTED",
      projectId: project._id,
      title: `${user.name} joined ${project.name}`,
      body: `${user.email} accepted your project invitation.`,
      targetLink: `/projects/${project._id.toString()}/settings`,
    });
  }

  return { invitation, project, alreadyAccepted: false };
}
