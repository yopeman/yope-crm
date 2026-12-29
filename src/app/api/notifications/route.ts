import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { requireAuthUser } from "@/lib/http-helpers";
import { buildPaginationMeta, parsePaginationParams } from "@/lib/pagination";
import { handleApiError } from "@/lib/permissions";
import { Notification } from "@/models/Notification";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthUser();
    await connectDB();

    const filter = req.nextUrl.searchParams.get("filter") || "all"; // all | unread | read
    const code = req.nextUrl.searchParams.get("code") || "";
    const { page, limit } = parsePaginationParams(
      req.nextUrl.searchParams,
      20,
      100
    );

    const query: Record<string, unknown> = { user: user._id };
    if (filter === "unread") query.isRead = false;
    if (filter === "read") query.isRead = true;
    if (code) query.notificationCode = code;

    const [total, unreadCount] = await Promise.all([
      Notification.countDocuments(query),
      Notification.countDocuments({ user: user._id, isRead: false }),
    ]);

    const pagination = buildPaginationMeta(total, page, limit);
    const skip = (pagination.page - 1) * pagination.limit;

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pagination.limit);

    return NextResponse.json({
      unreadCount,
      pagination,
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
