import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { generateSecureToken, hashToken } from "@/lib/auth";
import { zodErrorResponse } from "@/lib/http-helpers";
import { handleApiError } from "@/lib/permissions";
import { User } from "@/models/User";

const forgotSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = forgotSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error.issues);
    }

    await connectDB();
    const user = await User.findOne({
      email: parsed.data.email.toLowerCase(),
      deletedAt: null,
      status: "active",
    });

    let devResetLink: string | undefined;

    if (user) {
      const rawToken = generateSecureToken(24);
      user.resetPasswordTokenHash = hashToken(rawToken);
      user.resetPasswordExpiresAt = new Date(Date.now() + 1000 * 60 * 60);
      await user.save();

      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ||
        "http://localhost:3000";
      const resetLink = `${appUrl}/reset-password?token=${rawToken}`;
      console.info(`[Yope CRM Password Reset] ${user.email}: ${resetLink}`);
      if (process.env.NODE_ENV !== "production") {
        devResetLink = resetLink;
      }
    }

    return NextResponse.json({
      ok: true,
      message:
        "If an account exists for that email, a password reset link has been generated.",
      ...(devResetLink ? { devResetLink } : {}),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
