# Yope CRM — Database Schema

All collections use Mongoose `timestamps: true` (`createdAt`, `updatedAt`). Collections supporting soft delete include `deletedAt: Date | null`.

## Users

- `name`: `string` (required)
- `email`: `string` (required, lowercase, trimmed; partial unique index where `deletedAt === null`)
- `passwordHash`: `string` (required)
- `timezone`: `string` (default `'UTC'`; used for due-today / overdue calculations and reminder delivery)
- `telegramChatId`: `string | null` (captured when the user links via bot `/start <code>`)
- `telegramUsername`: `string | null`
- `telegramConnectCode`: `string | null`
- `telegramConnectCodeExpiresAt`: `Date | null`
- `telegramConnectedAt`: `Date | null`
- `status`: `'active' | 'inactive'` (default `'active'`)
- `timestamps`: `createdAt`, `updatedAt`, `deletedAt`

## Projects

- `name`: `string` (required)
- `description`: `string` (optional)
- `clientInformationSchema`: `Array` of custom field definitions (values stored in `Clients.information` keyed by `key`):
  ```ts
  [
    {
      key: string, // immutable field key (e.g. slug/nanoid) so renaming `label` never orphans client data
      label: string,
      type: 'string' | 'text' | 'number' | 'bool' | 'enum' | 'date' | 'email' | 'phone' | 'url',
      defaultValue?: any,
      min?: number,
      max?: number,
      isRequired: boolean,
      options?: string[], // used when type === 'enum'
      order: number,
      showInList: boolean
    }
  ]
  ```
- `funnel`: `Array` of pipeline stages:
  ```ts
  [
    {
      _id: ObjectId, // stable stage ID referenced by Clients.currentStageId and FollowUpLogs
      label: string,
      description?: string,
      color?: string,
      order: number,
      isFinal: boolean // final stages (e.g. Won/Lost) are excluded from overdue reminders by default
    }
  ]
  ```
- `createdBy`: `ObjectId` ref `Users` (project owner, required)
- `status`: `'active' | 'archived'` (default `'active'`)
- `timestamps`: `createdAt`, `updatedAt`, `deletedAt`

## ProjectMembers

Tracks active access and granular permissions per user/project (separated from pending `Invitations`).

- `project`: `ObjectId` ref `Projects` (required)
- `user`: `ObjectId` ref `Users` (required)
- `role`: `'owner' | 'member'`
- `permissions`:
  - `project`: `{ view: boolean, edit: boolean, delete: boolean }`
  - `client`: `{ view: boolean, edit: boolean, delete: boolean }`
  - `followupLog`: `{ view: boolean, edit: boolean, delete: boolean }`
- `invitedBy`: `ObjectId | null` ref `Users`
- `invitation`: `ObjectId | null` ref `Invitations`
- `status`: `'active' | 'removed'` (default `'active'`)
- `timestamps`: `createdAt`, `updatedAt`
- Indexes: unique `(project, user)`

## Invitations

Tracks invitation lifecycle for both shareable links and direct email invites. Accepting an invitation creates/updates a `ProjectMembers` record.

- `project`: `ObjectId` ref `Projects` (required)
- `projectOwner`: `ObjectId` ref `Users` (required)
- `invitedBy`: `ObjectId` ref `Users` (required)
- `invitedMethod`: `'link' | 'direct'` (required)
- `email`: `string | null` (required for `'direct'`, optional for `'link'`)
- `token`: `string` (required, unique/indexed token for link/email acceptance)
- `permissions`:
  - `project`: `{ view: boolean, edit: boolean, delete: boolean }`
  - `client`: `{ view: boolean, edit: boolean, delete: boolean }`
  - `followupLog`: `{ view: boolean, edit: boolean, delete: boolean }`
- `status`: `'pending' | 'accepted' | 'revoked' | 'expired'` (default `'pending'`)
- `expiresAt`: `Date` (required)
- `acceptedBy`: `ObjectId | null` ref `Users`
- `acceptedAt`: `Date | null`
- `timestamps`: `createdAt`, `updatedAt`

## Clients

- `project`: `ObjectId` ref `Projects` (required)
- `name`: `string` (required)
- `information`: `Mixed` (`Record<string, any>` keyed by `Projects.clientInformationSchema[].key`)
- `currentStageId`: `ObjectId` (references `Projects.funnel[]._id`, required)
- `lastContactDate`: `Date | null`
- `nextStep`: `string | null`
- `nextFollowUpDate`: `Date | null`
- `assignedTo`: `ObjectId | null` ref `Users` (optional)
- `createdBy`: `ObjectId` ref `Users` (required)
- `timestamps`: `createdAt`, `updatedAt`, `deletedAt`

> **Sync rule:** Creating, editing, or deleting a `FollowUpLogs` entry updates `currentStageId`, `lastContactDate`, `nextStep`, and `nextFollowUpDate` on the parent client atomically (via transaction/service layer).

## FollowUpLogs

- `project`: `ObjectId` ref `Projects` (required)
- `client`: `ObjectId` ref `Clients` (required)
- `logDate`: `Date` (required, defaults to `Date.now`)
- `previousStageId`: `ObjectId | null` (references `Projects.funnel[]._id`)
- `stageId`: `ObjectId` (references `Projects.funnel[]._id`, stage after follow-up)
- `whatsPlan`: `string`
- `whatHappened`: `string`
- `whatsNext`: `string`
- `nextFollowUpDate`: `Date | null`
- `loggedBy`: `ObjectId` ref `Users` (required)
- `timestamps`: `createdAt`, `updatedAt`, `deletedAt`

## Notifications

- `user`: `ObjectId` ref `Users` (required)
- `notificationCode`: `'FOLLOWUP_DUE_TODAY' | 'FOLLOWUP_OVERDUE' | 'INVITATION_RECEIVED' | 'INVITATION_ACCEPTED' | string`
- `dedupeKey`: `string | null` (unique sparse index on `(user, dedupeKey)` to prevent duplicate scheduled alerts)
- `project`: `ObjectId | null` ref `Projects`
- `client`: `ObjectId | null` ref `Clients`
- `title`: `string` (required)
- `body`: `string` (required)
- `isRead`: `boolean` (default `false`)
- `readAt`: `Date | null`
- `targetLink`: `string` (app route opened from web or Telegram)
- `telegramStatus`: `'pending' | 'sent' | 'failed' | 'skipped'` (default `'pending'`)
- `isSentByTelegram`: `boolean` (default `false`)
- `telegramFailReason`: `string | null`
- `sentAt`: `Date | null`
- `timestamps`: `createdAt`, `updatedAt`
