import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { setSessionCookie, signSessionToken, verifyPassword } from "@/lib/auth";
import { serializeUser, zodErrorResponse } from "@/lib/http-helpers";
import { handleApiError } from "@/lib/permissions";
import { User } from "@/models/User";

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error.issues);
    }

    await connectDB();
    const email = parsed.data.email.toLowerCase();
    const user = await User.findOne({ email, deletedAt: null });

    if (!user || user.status !== "active") {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const ok = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!ok) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const token = await signSessionToken({
      userId: user._id.toString(),
      email: user.email,
    });
    await setSessionCookie(token);

    return NextResponse.json({ user: serializeUser(user) });
  } catch (err) {
    return handleApiError(err);
  }
}
