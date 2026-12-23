import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { requireAuthUser } from "@/lib/http-helpers";
import { handleApiError } from "@/lib/permissions";
import { generateFollowUpReminders } from "@/lib/reminders";

export async function POST() {
  try {
    await requireAuthUser();
    await connectDB();
    const result = await generateFollowUpReminders();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}
