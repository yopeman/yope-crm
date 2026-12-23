# Yope CRM

Yope CRM is a project-based Client Relationship Management (CRM) web application for managing clients, customizable funnel stages, follow-up histories, team collaboration, and follow-up reminders.

## Features

- **Project-Scoped CRMs:** Create multiple projects, each with its own customizable funnel stages (`isFinal` support) and dynamic `clientInformationSchema` custom fields (`string`, `text`, `number`, `bool`, `enum`, `date`, `email`, `phone`, `url`).
- **Client Tracking & Filtering:** Filter clients by funnel stage tabs, text search, follow-up date range, and quick filters (`overdue`, `due today`, `next 7 days`), plus sorting by `name`, `stageOrder`, `createdAt`, or `updatedAt`.
- **Follow-up Logs & Atomic Sync:** Log what was planned, what happened, stage transitions, and next steps; client stage, `lastContactDate`, `nextStep`, and `nextFollowUpDate` automatically stay in sync when logs are added, edited, or deleted.
- **Role-Based Team Collaboration:** Invite collaborators by shareable link or direct email with granular `view` / `edit` / `delete` permissions across `project`, `client`, and `followupLog`.
- **Notifications & Telegram Alerts:** Timezone-aware, deduplicated `FOLLOWUP_DUE_TODAY` and `FOLLOWUP_OVERDUE` notifications plus invitation alerts—viewable in-app and optionally delivered to Telegram.

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript)
- **Styling:** Tailwind CSS v4
- **Database:** MongoDB with Mongoose
- **Auth & Validation:** HTTP-only JWT cookies (`jose`), `bcryptjs`, `zod`
- **Testing:** Vitest

## Themes

- Supported modes: `light`, `dark`, `night`, `system`
- Brand palette (`#ea580c` accent, `#fff7ed` warm light surface): ![brand color](<Screenshot from 2026-11-13 22-46-41.png>)

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your values:
   ```bash
   cp .env.example .env.local
   ```

   | Variable | Description |
   | --- | --- |
   | `MONGODB_URI` | MongoDB connection string (local or Atlas) |
   | `JWT_SECRET` | Secret key used to sign session cookies |
   | `NEXT_PUBLIC_APP_URL` | Base app URL (e.g. `http://localhost:3000`) |
   | `CRON_SECRET` | Secret token protecting `/api/cron/reminders` |
   | `TELEGRAM_BOT_TOKEN` | Optional Telegram Bot API token |
   | `TELEGRAM_WEBHOOK_SECRET` | Optional webhook secret header (`x-telegram-bot-api-secret-token`) |
   | `TELEGRAM_BOT_USERNAME` | Optional bot username (without `@`) for the **Connect in Telegram** link on `/profile` |

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Scripts

- `npm run dev` — Start Next.js development server
- `npm run build` — Build production bundle
- `npm run start` — Start production server
- `npm run lint` — Run ESLint
- `npm test` — Run Vitest unit and integration tests (uses `MONGODB_TEST_URI` or `mongodb://127.0.0.1:27017/yope-crm-test`)

## Telegram & Scheduled Reminders

- **Connecting Telegram:** On `/profile`, click **Generate Connect Code**, then click **Connect in Telegram** (or send `/start <code>` to the bot). The page automatically polls for confirmation every 3 seconds and on tab focus, or you can click **Verify Connection**. In production with HTTPS, point your bot webhook to `POST /api/telegram/webhook`.
- **Scheduled Reminders:** Trigger due-today and overdue notifications via cron using either an `Authorization` header or the `?secret=` query parameter:
  ```bash
  curl -X POST http://localhost:3000/api/cron/reminders \
    -H "Authorization: Bearer <CRON_SECRET>"
  # or
  curl "http://localhost:3000/api/cron/reminders?secret=<CRON_SECRET>"
  ```
  Signed-in users can also trigger a check on demand from `/notifications` (**Check Due Follow-ups**).

## Documentation

- [schema.md](schema.md) — Database collections, relationships, and sync rules
- [pages.md](pages.md) — Application pages and routes
