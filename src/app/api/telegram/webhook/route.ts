import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { linkTelegramByCode, sendTelegramMessage } from "@/lib/telegram";

export async function POST(req: NextRequest) {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (expectedSecret) {
    const headerSecret = req.headers.get("x-telegram-bot-api-secret-token");
    if (headerSecret !== expectedSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const update = (await req.json()) as {
      message?: {
        text?: string;
        chat?: { id: number | string; username?: string };
        from?: { username?: string };
      };
    };

    const text = update.message?.text?.trim() || "";
    const chatId = update.message?.chat?.id;
    if (!chatId || !text) {
      return NextResponse.json({ ok: true });
    }

    const code = text.replace(/^\/start\s+/i, "").trim();
    if (!code) {
      return NextResponse.json({ ok: true });
    }

    await connectDB();
    const username =
      update.message?.chat?.username || update.message?.from?.username || null;
    const user = await linkTelegramByCode(code, String(chatId), username);

    if (user) {
      await sendTelegramMessage(
        String(chatId),
        "Yope CRM Connected",
        `Hi ${user.name}, your Telegram account is now connected for follow-up reminders and team alerts.`
      );
    }

    return NextResponse.json({ ok: true, linked: Boolean(user) });
  } catch (err) {
    console.error("Telegram webhook error:", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
