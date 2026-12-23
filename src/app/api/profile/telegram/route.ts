import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthUser, serializeUser, zodErrorResponse } from "@/lib/http-helpers";
import { handleApiError } from "@/lib/permissions";
import { isTelegramConfigured, pollTelegramUpdatesForCode } from "@/lib/telegram";

const actionSchema = z.object({
  action: z.enum(["generate_code", "check_connection", "disconnect"]),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser();
    const body = await req.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error.issues);
    }

    if (parsed.data.action === "generate_code") {
      const code = `YOPE-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      user.telegramConnectCode = code;
      user.telegramConnectCodeExpiresAt = new Date(Date.now() + 1000 * 60 * 15);
      await user.save();
      return NextResponse.json({
        user: serializeUser(user),
        botConfigured: isTelegramConfigured(),
        botUsername:
          process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "") || null,
      });
    }

    if (parsed.data.action === "check_connection") {
      if (user.telegramChatId) {
        return NextResponse.json({
          connected: true,
          user: serializeUser(user),
        });
      }
      if (!user.telegramConnectCode) {
        return NextResponse.json(
          { error: "Generate a connect code first" },
          { status: 400 }
        );
      }
      const result = await pollTelegramUpdatesForCode(user.telegramConnectCode);
      if (!result.ok) {
        return NextResponse.json(
          { connected: false, error: result.error, user: serializeUser(user) },
          { status: 200 }
        );
      }
      return NextResponse.json({
        connected: true,
        user: serializeUser(result.user),
      });
    }

    user.telegramChatId = null;
    user.telegramUsername = null;
    user.telegramConnectCode = null;
    user.telegramConnectCodeExpiresAt = null;
    user.telegramConnectedAt = null;
    await user.save();

    return NextResponse.json({ user: serializeUser(user) });
  } catch (err) {
    return handleApiError(err);
  }
}
