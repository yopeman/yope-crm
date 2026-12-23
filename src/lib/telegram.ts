import mongoose from "mongoose";
import { Notification, type NotificationCode } from "@/models/Notification";
import { User } from "@/models/User";

export function isTelegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());
}

export async function sendTelegramMessage(
  chatId: string,
  title: string,
  body: string,
  targetLink?: string
): Promise<{ ok: boolean; error?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    return { ok: false, error: "Telegram bot token not configured" };
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const fullUrl =
    targetLink && baseUrl
      ? `${baseUrl.replace(/\/+$/, "")}${targetLink}`
      : targetLink;

  const text = fullUrl
    ? `${title}\n\n${body}\n\nOpen: ${fullUrl}`
    : `${title}\n\n${body}`;

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
        }),
      }
    );

    if (!res.ok) {
      const payload = await res.text();
      return { ok: false, error: `Telegram HTTP ${res.status}: ${payload}` };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Telegram request failed",
    };
  }
}

export async function linkTelegramByCode(
  code: string,
  chatId: string,
  username?: string | null
) {
  const trimmed = code.trim();
  if (!trimmed) return null;

  const user = await User.findOne({
    telegramConnectCode: trimmed,
    telegramConnectCodeExpiresAt: { $gt: new Date() },
    deletedAt: null,
    status: "active",
  });

  if (!user) return null;

  user.telegramChatId = String(chatId);
  user.telegramUsername = username ? String(username) : user.telegramUsername;
  user.telegramConnectCode = null;
  user.telegramConnectCodeExpiresAt = null;
  user.telegramConnectedAt = new Date();
  await user.save();

  return user;
}

export async function pollTelegramUpdatesForCode(code: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    return { ok: false as const, error: "TELEGRAM_BOT_TOKEN is not configured" };
  }

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/getUpdates?limit=100`
    );
    if (!res.ok) {
      if (res.status === 409) {
        return {
          ok: false as const,
          error:
            "A Telegram webhook is currently active on this bot, so polling is disabled until the webhook handles updates or is removed.",
        };
      }
      return { ok: false as const, error: `Telegram API returned ${res.status}` };
    }

    const data = (await res.json()) as {
      ok: boolean;
      result?: Array<{
        message?: {
          text?: string;
          chat?: { id: number | string; username?: string };
          from?: { username?: string };
        };
      }>;
    };

    const updates = data.result ?? [];
    for (const update of updates.reverse()) {
      const text = update.message?.text?.trim() ?? "";
      const chatId = update.message?.chat?.id;
      if (!chatId) continue;

      const normalized = text.replace(/^\/start\s+/i, "").trim();
      if (normalized === code.trim()) {
        const username =
          update.message?.chat?.username ||
          update.message?.from?.username ||
          null;
        const linked = await linkTelegramByCode(code, String(chatId), username);
        if (linked) {
          await sendTelegramMessage(
            String(chatId),
            "Yope CRM Connected",
            "Your Telegram account is now linked for follow-up and invitation alerts."
          );
          return { ok: true as const, user: linked };
        }
      }
    }

    return {
      ok: false as const,
      error: "No matching /start code message found yet in Telegram bot updates",
    };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to poll Telegram",
    };
  }
}

export interface CreateNotificationInput {
  userId: string | mongoose.Types.ObjectId;
  notificationCode: NotificationCode;
  dedupeKey?: string | null;
  projectId?: string | mongoose.Types.ObjectId | null;
  clientId?: string | mongoose.Types.ObjectId | null;
  title: string;
  body: string;
  targetLink?: string;
}

export async function createAndDispatchNotification(
  input: CreateNotificationInput
) {
  let notification;
  try {
    notification = await Notification.create({
      user: input.userId,
      notificationCode: input.notificationCode,
      dedupeKey: input.dedupeKey ?? null,
      project: input.projectId ?? null,
      client: input.clientId ?? null,
      title: input.title,
      body: input.body,
      targetLink: input.targetLink ?? "/notifications",
      telegramStatus: "pending",
      isSentByTelegram: false,
    });
  } catch (err: unknown) {
    const code = (err as { code?: number })?.code;
    if (code === 11000 && input.dedupeKey) {
      return null; // Already notified for this dedupeKey
    }
    throw err;
  }

  const user = await User.findById(input.userId);
  if (!user || !user.telegramChatId) {
    notification.telegramStatus = "skipped";
    notification.telegramFailReason = "User has not connected Telegram";
    await notification.save();
    return notification;
  }

  if (!isTelegramConfigured()) {
    notification.telegramStatus = "skipped";
    notification.telegramFailReason = "Telegram bot not configured";
    await notification.save();
    return notification;
  }

  const sent = await sendTelegramMessage(
    user.telegramChatId,
    input.title,
    input.body,
    notification.targetLink
  );

  if (sent.ok) {
    notification.telegramStatus = "sent";
    notification.isSentByTelegram = true;
    notification.sentAt = new Date();
  } else {
    notification.telegramStatus = "failed";
    notification.isSentByTelegram = false;
    notification.telegramFailReason = sent.error ?? "Unknown Telegram error";
  }

  await notification.save();
  return notification;
}
