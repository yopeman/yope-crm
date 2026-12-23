import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, verifyPassword } from "@/lib/auth";
import {
  requireAuthUser,
  serializeUser,
  zodErrorResponse,
} from "@/lib/http-helpers";
import { handleApiError } from "@/lib/permissions";
import { isTelegramConfigured } from "@/lib/telegram";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  timezone: z.string().trim().min(1).max(100).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

export async function GET() {
  try {
    const user = await requireAuthUser();
    const botUsername =
      process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "") || null;
    return NextResponse.json({
      user: serializeUser(user),
      botConfigured: isTelegramConfigured(),
      botUsername,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuthUser();
    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error.issues);
    }

    if (parsed.data.name) {
      user.name = parsed.data.name;
    }

    if (parsed.data.timezone) {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: parsed.data.timezone });
        user.timezone = parsed.data.timezone;
      } catch {
        return NextResponse.json(
          { error: "Invalid IANA timezone identifier" },
          { status: 400 }
        );
      }
    }

    if (parsed.data.newPassword) {
      if (!parsed.data.currentPassword) {
        return NextResponse.json(
          { error: "Current password is required to set a new password" },
          { status: 400 }
        );
      }
      const valid = await verifyPassword(
        parsed.data.currentPassword,
        user.passwordHash
      );
      if (!valid) {
        return NextResponse.json(
          { error: "Current password is incorrect" },
          { status: 400 }
        );
      }
      user.passwordHash = await hashPassword(parsed.data.newPassword);
    }

    await user.save();
    return NextResponse.json({ user: serializeUser(user) });
  } catch (err) {
    return handleApiError(err);
  }
}
