import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { requireAuthUser } from "@/lib/http-helpers";
import { handleApiError } from "@/lib/permissions";
import { Notification } from "@/models/Notification";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthUser();
    await connectDB();

    const filter = req.nextUrl.searchParams.get("filter") || "all"; // all | unread | read
    const code = req.nextUrl.searchParams.get("code") || "";

    const query: Record<string, unknown> = { user: user._id };
    if (filter === "unread") query.isRead = false;
    if (filter === "read") query.isRead = true;
    if (code) query.notificationCode = code;

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(query).sort({ createdAt: -1 }).limit(100),
      Notification.countDocuments({ user: user._id, isRead: false }),
    ]);

    return NextResponse.json({
      unreadCount,
      notifications: notifications.map((n) => ({
        id: n._id.toString(),
        notificationCode: n.notificationCode,
        title: n.title,
        body: n.body,
        isRead: n.isRead,
        readAt: n.readAt,
        targetLink: n.targetLink,
        telegramStatus: n.telegramStatus,
        isSentByTelegram: n.isSentByTelegram,
        telegramFailReason: n.telegramFailReason,
        createdAt: n.createdAt,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
