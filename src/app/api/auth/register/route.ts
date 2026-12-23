import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { hashPassword, setSessionCookie, signSessionToken } from "@/lib/auth";
import { serializeUser, zodErrorResponse } from "@/lib/http-helpers";
import { handleApiError } from "@/lib/permissions";
import { User } from "@/models/User";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Please enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  timezone: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return zodErrorResponse(parsed.error.issues);
    }

    await connectDB();
    const email = parsed.data.email.toLowerCase();
    const existing = await User.findOne({ email, deletedAt: null });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await User.create({
      name: parsed.data.name,
      email,
      passwordHash,
      timezone: parsed.data.timezone || "UTC",
      status: "active",
    });

    const token = await signSessionToken({
      userId: user._id.toString(),
      email: user.email,
    });
    await setSessionCookie(token);

    return NextResponse.json({ user: serializeUser(user) }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
