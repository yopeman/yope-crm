import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireAuthUser, zodErrorResponse } from "@/lib/http-helpers";
import { handleApiError } from "@/lib/permissions";
import { Notification } from "@/models/Notification";

const readSchema = z.object({
  all: z.boolean().optional(),
  notificationIds: z.array(z.string()).optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuthUser();
    const body = await req.json();
    const parsed = readSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error.issues);
    }

    await connectDB();
    const now = new Date();

    if (parsed.data.all) {
      await Notification.updateMany(
        { user: user._id, isRead: false },
        { $set: { isRead: true, readAt: now } }
      );
    } else if (parsed.data.notificationIds?.length) {
      const validIds = parsed.data.notificationIds.filter((id) =>
        mongoose.isValidObjectId(id)
      );
      if (validIds.length > 0) {
        await Notification.updateMany(
          { _id: { $in: validIds }, user: user._id },
          { $set: { isRead: true, readAt: now } }
        );
      }
    }

    const unreadCount = await Notification.countDocuments({
      user: user._id,
      isRead: false,
    });

    return NextResponse.json({ ok: true, unreadCount });
  } catch (err) {
    return handleApiError(err);
  }
}
