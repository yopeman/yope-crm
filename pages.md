# Pages & Routes

All application routes follow Next.js App Router lowercase kebab-case conventions.

## `/` — Landing Page

- For unauthenticated visitors: explains what Yope CRM does, highlights benefits, and shows how to use it from a client/business perspective without technical or coding jargon.
- Authenticated users visiting `/` see a direct "Go to Dashboard" CTA or redirect to `/dashboard`.

## `/register` — Registration Page

- Create a new user account.
- Preserves `?invitation_token=<token>` (or `callbackUrl`) so users signing up from an invite link are redirected straight back to accept the invitation.

## `/login` — Login Page

- Sign in with email and password.
- Preserves `?invitation_token=<token>` (or `callbackUrl`) across login.

## `/forgot-password` & `/reset-password` — Password Recovery

- Request a password reset link and set a new password.

## `/profile` — Profile Page

- Update profile details (name, timezone) and change password.
- Generate a temporary Telegram connect code, view connection status, and connect/disconnect Telegram notifications.

## `/dashboard` — Dashboard

- For authenticated users.
- Summarizes owned projects and invited projects (`ProjectMembers`), clients across accessible projects (highlighting overdue, due today, and upcoming follow-ups), and recent follow-up logs.

## `/projects` — Projects Page

- Create a new project.
- List owned projects and invited projects.
- Quick-share/invite collaborators to a project via generated link or direct email.

## `/projects/[projectId]/settings` — Project Settings Page

- Requires `project.edit` (or `project.delete` for deletion/archiving).
- Edit project name, description, and archive/delete status.
- Configure `funnel` stages (label, description, color, order, `isFinal`).
- Configure `clientInformationSchema` custom fields (`key`, `label`, `type`, validation, `options`, `order`, `showInList`).
- Manage `ProjectMembers` (update granular `view` / `edit` / `delete` permissions or remove members) and revoke pending invitations.

## `/projects/[projectId]/clients` — Project Clients Page

- Create new client (gated by `client.edit`).
- View/edit client details & custom `information` fields (modal/drawer), or delete client (gated by `client.delete`).
- Client list must include: `name`, current `stage`, `lastContactDate`, `nextStep` (truncated preview), and `nextFollowUpDate`.
- Filter by `funnel` stage tabs, text search, and date range.
- Quick filters: `overdue` (excluding `isFinal` stages by default), `due today`, and `next 7 days`.
- Sort (`ASC` / `DESC`) by `name`, `stage` order, `createdAt`, and `updatedAt`.

## `/projects/[projectId]/clients/[clientId]/followup-logs` — Client Follow-up Logs Page

- Displays the client summary header (stage, next follow-up date, custom `information` fields).
- Lists chronological follow-up history (`FollowUpLogs`).
- Log a new follow-up or edit/delete existing logs (gated by `followupLog.view` / `edit` / `delete` permissions).

## `/invitations` — Invitations Page

- Create new invitations (via direct email or shareable link with granular `project` / `client` / `followupLog` permissions).
- List sent invitations (with revoke/copy-link actions) and received pending invitations (accept/decline).

## `/invitations/accept?invitation_token=<token>` — Accept Invitation Page

- Accept an invitation via token link.
- If unauthenticated, redirects to `/login` or `/register` while preserving `invitation_token`.
- Gracefully handles expired, revoked, already-accepted, or email-mismatched invitations.

## `/notifications` — Notifications Page

- Filter notifications (all / unread / type).
- View notifications, navigate via `targetLink`, and mark individual or all notifications as read.
